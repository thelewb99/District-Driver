// Original loops. Decode only on demand, share buffers across visits, and
// never block gameplay on a fetch, a codec or browser audio permissions.
const buffers = new Map();
export function sample(ctx, name) {
  // Keep only a few decoded dealership takes on mobile. The compressed
  // files remain available via the service worker after the first listen.
  if (name.startsWith("rev-") && !buffers.has(name)) {
    const cars = Array.from(buffers.keys()).filter(key => key.startsWith("rev-"));
    if (cars.length >= 4) buffers.delete(cars[0]);
  }
  if (!buffers.has(name)) {
    const task = fetch(new URL("./audio/"+name+".mp3",import.meta.url))
      .then(r => { if(!r.ok) throw Error(r.status); return r.arrayBuffer(); })
      .then(data => ctx.decodeAudioData(data))
      .catch(() => { if (buffers.get(name) === task) buffers.delete(name); return null; });
    buffers.set(name, task);
  }
  return buffers.get(name);
}
const gain = (ctx, dest) => {
  const g=ctx.createGain();
  g.gain.value=0;
  g.connect(dest);
  return g;
};
function play(ctx, buffer, dest, loop, rate=1) {
  const src=ctx.createBufferSource();
  src.buffer=buffer;
  src.loop=loop;
  src.playbackRate.value=rate;
  src.connect(dest);
  src.start();
  return src;
}
let foreground=0, syncMusic;
export function takeFocus() {
  foreground++;
  syncMusic?.();
  let active=true;
  return () => {
    if (!active) return;
    active=false;
    foreground--;
    syncMusic?.();
  };
}
export function updateMusic() { syncMusic?.(); }
export function installScore(enabled, levels) {
  let ctx, fader, track, loading, suspendTimer, engaged=false;
  let away=false, suspended=false, target=0;
  const allowed = () => !away && !document.hidden && enabled() && !foreground &&
    !["meet","race"].includes(document.body.dataset.screen) &&
    !document.querySelector("#app [data-gameplay]") && levels.music>0;
  function pause() {
    suspendTimer=null;
    if (!ctx || suspended || ctx.state==="closed") return;
    suspended=true;
    const owner=ctx;
    owner.suspend().catch(()=>{if(ctx===owner) suspended=false;});
  }
  function sync() {
    if (!engaged || away) return;
    if (!allowed()) {
      if (!ctx || ctx.state==="closed" || suspended) return;
      if (target) {
        target=0;
        fader.gain.setTargetAtTime(0,ctx.currentTime,.035);
      }
      if (document.hidden) {
        clearTimeout(suspendTimer);
        pause();
      } else if (!suspendTimer) suspendTimer=setTimeout(pause,220);
      return;
    }
    clearTimeout(suspendTimer);
    suspendTimer=null;
    try {
      if (!ctx || ctx.state==="closed") {
        ctx=new (window.AudioContext || window.webkitAudioContext)();
        fader=gain(ctx,ctx.destination);
        track=loading=null;
        target=0;
      }
      // A suspend may still be queued while Safari reports "running".
      if(suspended || ctx.state!=="running") ctx.resume().catch(()=>{});
      suspended=false;
      if(target!==levels.music*.55) {
        target=levels.music*.55;
        fader.gain.setTargetAtTime(target,ctx.currentTime,.12);
      }
      if (!track && !loading) {
        const owner=ctx;
        loading=sample(ctx,"after-hours").then(buffer=>{
          if(ctx!==owner || owner.state==="closed") return;
          loading=null;
          if(buffer) track=play(owner,buffer,fader,true);
        });
      }
    } catch { /* The game also runs with audio disabled. */ }
  }
  // Direct entry into C2 must not briefly start the menu track.
  const unlock = e => {
    if (e.repeat || e.target.closest?.("[data-meet=join],[data-action=race],.basement,[data-trymix],.racebody,[data-gameplay]")) return;
    engaged=true;
    sync();
  };
  const route = new MutationObserver(() => {
    if(!engaged && !["meet","race"].includes(document.body.dataset.screen) && foreground===0) return;
    sync();
  });
  route.observe(document.body,{attributes:true,attributeFilter:["data-screen","data-city"]});
  syncMusic=sync;
  const events=["click","keydown","pointerup"];
  for(const type of events) document.addEventListener(type,unlock,true);
  document.addEventListener("visibilitychange",sync);
  const restore=()=>{away=false;sync();};
  window.addEventListener("pageshow",restore);
  const stop=()=>{
    // Focus can be released by a preview's pagehide handler after ours.
    away=true;
    clearTimeout(suspendTimer);
    suspendTimer=null;
    suspended=false;
    ctx?.close().catch(()=>{});
    ctx=track=loading=null;
  };
  window.addEventListener("pagehide",stop);
  return ()=>{
    route.disconnect();
    for (const type of events) document.removeEventListener(type,unlock,true);
    document.removeEventListener("visibilitychange",sync);
    window.removeEventListener("pageshow",restore);
    window.removeEventListener("pagehide",stop);
    syncMusic=null;
    stop();
  };
}

// Short yelps followed by a falling wail. Drive from the same clock and mute
// controls as the meet, including when the page is interrupted mid-scene.
export function siren(ctx, output, level, onEnd) {
  if (!level) return;
  const start=ctx.currentTime;
  const bus=gain(ctx,output);
  bus.gain.linearRampToValueAtTime(.087*level,start+.64);
  bus.gain.linearRampToValueAtTime(.064*level,start+3.68);
  bus.gain.exponentialRampToValueAtTime(.0001,start+4.85);
  for(const h of [1,2,3]){
    const tone=ctx.createOscillator(), volume=gain(ctx,bus);
    volume.gain.value=[0,1,.26,.115][h];
    tone.connect(volume);
    tone.frequency.setValueAtTime(543*h,start);
    for(let i=0;i<12;i++)
      tone.frequency.exponentialRampToValueAtTime((i%2?562:1170)*h,start+(i+1)*.17);
    tone.frequency.exponentialRampToValueAtTime(1040*h,start+3.34);
    tone.frequency.exponentialRampToValueAtTime(514*h,start+4.75);
    if (h===1 && onEnd) tone.onended=onEnd;
    tone.start(start);tone.stop(start+4.9);
  }
}

export function spectators(ctx, output, levels) {
  const room=gain(ctx,output), reactions=gain(ctx,output);
  let cheers, next=0, milestone=0, ended=false, last=-1;
  if(levels.crowd) {
    sample(ctx,"c2").then(buffer=>{
      if(buffer && !ended && ctx.state!=="closed") play(ctx,buffer,room,true);
    });
    sample(ctx,"applause").then(buffer=>{cheers=buffer;});
  }
  return {
    update(fans, hype, rpm, scene) {
      const t=ctx.currentTime;
      if (ended || t-last<.095) return;
      last=t;
      const size=Math.min(1,fans/14);
      const step=Math.floor(hype/.24);
      // Chatter stays underneath the engines, even with a full crowd.
      room.gain.setTargetAtTime(levels.crowd*(scene ? .094 : .181+.096*size)*(1-.27*rpm),t,.23);
      if (!scene && cheers && step>milestone && t>=next) {
        milestone=step;
        next=t+3.65;
        reactions.gain.setTargetAtTime(levels.crowd*(.18+.14*size),t,.05);
        play(ctx,cheers,reactions,false,.91+Math.random()*.18);
      }
    },
    disperse() {
      ended=true;
      room.gain.setTargetAtTime(0,ctx.currentTime,.6);
      reactions.gain.setTargetAtTime(0,ctx.currentTime,.11);
    },
  };
}
