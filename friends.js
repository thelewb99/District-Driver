import {engineSpec, motor, meetAudio} from "./engine.js";
import {settings} from "./settings.js";
import {stopListening} from "./listen.js";

const server = "https://revline-c2.onrender.com";
const cleanCode = v => v.toUpperCase().replace(/[\s-]/g,"");
const clamp = (n,a,b)=>Math.min(b,Math.max(a,n));

// Reconstruct the other car from local catalogue data. Remote input never
// provides HTML, asset URLs, geometry, prices, or a writable career object.
function decode(raw, api) {
  const {id}=raw;
  if (!api.vehicles.some(v=>v[0]===id)) throw Error("Unknown car");
  const build=api.newBuild(id);
  for(const [key,,,names] of api.vehicleCatalog(id).parts){
    const i=raw.mods[key];
    if(Number.isInteger(i) && i>=0 && i<names.length) build.parts[key]=i;
  }
  for (const key of Object.keys(build.paint)) {
    if(/^#[0-9a-f]{6}$/i.test(raw.colors[key]))build.paint[key]=raw.colors[key];
    if(api.materials.includes(raw.fin[key]))build.finish[key]=raw.fin[key];
  }
  const result=api.config(null,"meet",id,build);
  const {swap,tune,powerStage,legacyPipe}=raw.mods;
  Object.assign(result.mods,{swap,tune,powerStage,legacyPipe});
  return result;
}

export function openFriends(api) {
  if(document.getElementById("c2friends"))return;
  stopListening();
  const {id,mods,colors,fin}=api.car;
  const {limiter,boost}=mods.tune||{};
  const build={id,colors,fin,mods:{...mods,tune:{limiter,boost}}};
  const title=key=>api.vehicles.find(v=>v[0]===key)[2];
  const local=engineSpec(api.car), drive=motor(local);
  const sound=meetAudio(local,{social:true,flash:(delay,size)=>{
    if(settings().particles) pulses.push({at:performance.now()+delay*1000,size});
  }});
  const dialog=document.createElement("dialog");
  dialog.id="c2friends";
  dialog.setAttribute("aria-label","C2 with friends");
  dialog.innerHTML=`
    <div class="fr-head"><div><b>C2</b> / FRIENDS</div>
      <button class="fr-exit" type="button">Close</button></div>
    <section class="fr-lobby">
      <div class="fr-hero">
        <img alt="" src="./models/cards/${id}.webp?v=16">
        <div><small>YOUR BUILD</small><h2></h2></div>
      </div>
      <div class="fr-pad">
        <h3>Private meet</h3>
        <p>Park up with a friend, inspect both builds and rev together. No cops, scores or time limit.</p>
        <div class="fr-options">
          <button class="fr-create fr-red">Create friend code</button>
          <form><label for="friend-code">Have a code?</label>
            <div><input id="friend-code" type="text" maxlength="12" spellcheck="false" autocapitalize="characters" autocomplete="off" placeholder="Enter code" required>
            <button type="submit">Join C2</button></div></form>
        </div>
        <div class="fr-invite" hidden>
          <small>FRIEND CODE</small>
          <div><strong></strong><button class="fr-copy">Copy code</button></div>
          <p>Send this to your friend. They can enter it in Garage → Friends.</p>
        </div>
        <p class="fr-message" role="status"></p>
      </div>
    </section>
    <section class="fr-live" hidden>
      <div class="fr-window">
        <canvas aria-label="C2 3D car viewer"></canvas>
        <div class="fr-caption">Together at C2</div>
        <div class="fr-zoom"><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button></div>
      </div>
      <div class="fr-dash">
        <div class="fr-bays">${["You","Friend"].map((label,i)=>`
          <button data-bay="${i}" aria-pressed="false">
            <small>${label} · Inspect</small><b></b><span></span>
            <strong>—</strong> <small>RPM</small><i></i>
          </button>`).join("")}</div>
        <div class="fr-tools"><button class="fr-both" aria-pressed="true">Both cars</button>
          <button class="fr-rear">Rear view</button>
          <button class="fr-mute"></button></div>
        <button class="fr-rev fr-red" aria-pressed="false">Hold to rev</button>
        <div class="fr-hint">Pick a car to inspect · Hold Space or the button to rev</div>
      </div>
    </section>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s);
  const lobby=$(".fr-lobby"), live=$(".fr-live"), exit=$(".fr-exit"), field=$("#friend-code");
  const canvas=$("canvas"), rev=$(".fr-rev"), msg=$(".fr-message"), code=$(".fr-invite");
  const bays=[...dialog.querySelectorAll("[data-bay]")], pulses=[];
  let ws, stage, frame, attempt=0, scene=0, deadline, closed=false, muted=!settings().sound;
  let input=null, other, latest=0, sent=0, last=0, lastRead=0;
  const peer={down:false,rev:0,target:0,cut:false}, sparks=[0,0];
  const view={focus:-1,angle:0,elevation:.125,zoom:1};
  const signal=new AbortController();
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:signal.signal});
  $(".fr-hero h2").textContent=title(id);
  function muteLabel(){ $(".fr-mute").textContent=muted?"Sound off":"Sound on"; }
  muteLabel();
  function sendRev(){
    if(ws?.readyState!==1 || live.hidden || ws.bufferedAmount>8192)return;
    ws.send(JSON.stringify({type:"rev",down:!!input,rev:+drive.rev.toFixed(4),cut:drive.cut}));
    sent=performance.now();
  }
  function hold(key){
    if(!stage || input || document.hidden)return;
    if(!muted)sound.resume();
    input=key;
    rev.setAttribute("aria-pressed","true");
    sendRev();
  }
  function release(){
    if(!input)return;
    input=null;
    rev.setAttribute("aria-pressed","false");
    if(!muted)sound.lift(drive.rev);
    sendRev();
  }
  function clearStage(){
    ++scene;
    release();
    cancelAnimationFrame(frame);
    stage?.dispose();
    stage=null;
    live.hidden=true;
    lobby.hidden=false;
    drive.reset();
    sound.pair(null);
    pulses.length=0;
    sparks.fill(0);
    Object.assign(peer,{down:false,rev:0,target:0,cut:false});
    dialog.classList.remove("fr-connected");
  }
  function reset(message=""){
    ++attempt;
    clearTimeout(deadline);
    clearStage();
    ws?.close();
    ws=null;
    code.hidden=true;
    other=null;
    $(".fr-options").hidden=false;
    exit.textContent="Close";
    msg.textContent=message;
    sound.pause();
  }
  function close(){
    if(closed)return;
    closed=true;
    reset();
    signal.abort();
    sound.close();
    dialog.close();
    dialog.remove();
    api.leave();
  }
  function inspect(i){
    Object.assign(view,{focus:i,angle:i<0?0:.69,elevation:.125,zoom:1});
    bays.forEach((b,j)=>b.setAttribute("aria-pressed",j===i));
    $(".fr-both").setAttribute("aria-pressed",i<0);
    $(".fr-caption").textContent=i<0?"Together at C2":title(i?other.id:id);
    $(".fr-hint").textContent=i<0?"Pick a car to inspect · Hold Space or the button to rev":"Drag to rotate · Pinch or scroll to zoom";
    $(".fr-rear").textContent="Rear view";
  }
  function draw(now){
    if(!stage)return;
    const dt=clamp((now-last)/1000,0,.2);
    last=now;
    drive.advance(dt,!!input);
    if((input || drive.rev>0) && now-sent>=125)sendRev();
    if(now-latest>850){peer.down=false;peer.cut=false;peer.target=0;}
    peer.rev+=(peer.target-peer.rev)*(1-Math.exp(-dt*23));
    peer.rpm=Math.round(other.spec.idle+peer.rev*(other.spec.limit-other.spec.idle));
    if(!muted){
      sound.update(drive.rpm,drive.rev,!!input,drive.cut,false);
      sound.rival(0,peer,peer.down,drive.rev);
    }
    for(let k=0;k<2;k++)sparks[k]*=Math.exp(-dt*18);
    while(pulses.length && pulses[0].at<=now)sparks[0]=pulses.shift().size;
    stage.draw(now*.001,view,[drive.rev,peer.rev],sparks);
    if(now-lastRead>55){
      lastRead=now;
      [drive,peer].forEach((d,i)=>{
        bays[i].querySelector("strong").textContent=d.rpm.toLocaleString("en-GB");
        bays[i].querySelector("i").style.transform="scaleX("+(.06+.94*d.rev)+")";
        bays[i].classList.toggle("fr-limit",d.rev>.925);
      });
    }
    frame=requestAnimationFrame(draw);
  }
  async function paired(data){
    const ticket=++scene;
    code.hidden=true;
    msg.textContent="Parking both cars in C2…";
    try{
      const car=decode(data,api);
      other={id:car.id,spec:engineSpec(car)};
      const [{friendStage},{carpark}]=await Promise.all([import("./studio.js"),import("./carpark.js")]);
      if(ticket!==scene)return;
      const result=await friendStage(canvas,[api.car,car],carpark);
      if(ticket!==scene){result.dispose();return;}
      stage=result;
      sound.pair(other.spec);
      if(!muted && !document.hidden)sound.resume();
      bays.forEach((b,i)=>{
        b.querySelector("b").textContent=title(i?car.id:id);
        b.querySelector("span").textContent=(i?other.spec:local).label;
      });
      inspect(-1);
      dialog.classList.add("fr-connected");
      exit.textContent="Leave C2";
      lobby.hidden=true;
      live.hidden=false;
      last=performance.now();
      draw(last);
      rev.focus({preventScroll:true});
    }catch(e){
      if(ticket===scene){console.error(e);reset("The cars could not load. Check your connection and try again.");}
    }
  }
  function enter(invite){
    const ticket=++attempt;
    if(!muted)sound.resume();
    $(".fr-options").hidden=true;
    msg.textContent="Opening C2… The first connection may take a minute.";
    exit.textContent="Cancel";
    const started=performance.now();
    const retry=()=>{
      if(ticket!==attempt)return;
      if(performance.now()-started<85000)setTimeout(connect,1800);
      else reset("C2 is unavailable. Try again in a moment.");
    };
    function connect(){
      if(ticket!==attempt)return;
      let joined=false;
      const socket=ws=new WebSocket(server.replace("https:","wss:")+"/room");
      socket.onopen=()=>{if(ticket===attempt)socket.send(JSON.stringify({type:invite?"join":"create",code:invite,build}));};
      socket.onmessage=event=>{
        if(ticket!==attempt || socket!==ws)return;
        const m=JSON.parse(event.data);
        joined=true;
        clearTimeout(deadline);
        if(m.type==="error"){
          reset(({missing:"Code not found. Check it with your friend.",full:"Both bays are taken. Ask your friend for a new code."})[m.reason] || "Could not join. Try again.");
        }else if(m.type==="waiting"){
          const again=!!other;
          clearStage();
          code.hidden=false;
          $(".fr-invite strong").textContent=m.code;
          $(".fr-copy").textContent="Copy code";
          msg.textContent=again?"Your friend left. They can rejoin with this code.":"Waiting for your friend…";
          exit.textContent="Close room";
        }else if(m.type==="paired")paired(m.build);
        else if(m.type==="ended")reset("Your friend closed the room.");
        else if(m.type==="rev"){
          if(peer.down && !m.down && stage){
            if(!muted)sound.rivalLift(0,peer.rev);
            if(peer.rev>.7 && settings().particles)sparks[1]=.55;
          }
          latest=performance.now();
          Object.assign(peer,{down:m.down,target:m.rev,cut:m.cut});
        }
      };
      socket.onclose=()=>{
        if(ticket!==attempt || socket!==ws)return;
        if(!joined)retry();
        else reset("Connection lost. Create or join another room.");
      };
    }
    deadline=setTimeout(()=>{if(ticket===attempt)reset("C2 couldn't connect. Check your connection and retry.");},90000);
    connect();
  }
  $(".fr-create").onclick=()=>enter("");
  $("form").onsubmit=e=>{
    e.preventDefault();
    const value=cleanCode(field.value);
    if(!/^[A-HJ-NP-Z2-9]{7}$/.test(value)){msg.textContent="Enter the seven characters from your friend.";field.focus();return;}
    field.blur();
    enter(value);
  };
  $(".fr-copy").onclick=async()=>{
    const label=$(".fr-invite strong");
    try{await navigator.clipboard.writeText(label.textContent); $(".fr-copy").textContent="Copied";}
    catch{window.getSelection().selectAllChildren(label);msg.textContent="Select and copy the code to share it.";}
  };
  exit.onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  on(window,"pagehide",close);
  on(window,"blur",release);
  on(document,"visibilitychange",()=>{
    if(document.hidden){release();sound.pause();}
    else if(!muted && ws){last=performance.now();sound.resume();}
  });
  $(".fr-mute").onclick=()=>{
    muted=!muted;
    if(muted)sound.pause();else sound.resume();
    muteLabel();
  };
  rev.onpointerdown=e=>{
    if(e.button!==0)return;
    rev.setPointerCapture(e.pointerId);
    hold("p"+e.pointerId);
  };
  rev.onpointercancel=rev.onpointerup=rev.onlostpointercapture=e=>{
    if(input==="p"+e.pointerId)release();
  };
  rev.oncontextmenu=e=>e.preventDefault();
  on(window,"keydown",e=>{
    if(!live.hidden && (e.code==="Space" || (e.code==="Enter" && e.target===rev))){
      e.preventDefault();
      if(!e.repeat)hold(e.code);
    }
  });
  on(window,"keyup",e=>{if(input===e.code)release();});
  bays.forEach((b,i)=>b.onclick=()=>inspect(i));
  $(".fr-both").onclick=()=>inspect(-1);
  $(".fr-rear").onclick=()=>{
    const rear=Math.cos(view.angle)>0;
    view.angle=rear?Math.PI:0;
    $(".fr-rear").textContent=rear?"Front view":"Rear view";
  };
  const zoom=f=>view.zoom=clamp(view.zoom*f,.8,2.1);
  $(".fr-zoom button").onclick=()=>zoom(.85);
  $(".fr-zoom button:last-child").onclick=()=>zoom(1.18);
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001));};
  const fingers=new Map();
  const span=()=>{
    const [a,b]=fingers.values();
    return b?Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)):1;
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    const old=fingers.get(e.pointerId);
    if(!old)return;
    const was=span();
    fingers.set(e.pointerId,e);
    if(fingers.size>1)zoom(span()/was);
    else {
      const both=view.focus<0,dx=e.x-old.x;
      if(!both)view.angle+=dx*.013;
      view.elevation=clamp(view.elevation+(e.y-old.y)*.0025,.04,.24);
      $(".fr-rear").textContent=Math.cos(view.angle)>0?"Rear view":"Front view";
    }
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  dialog.showModal();
}
