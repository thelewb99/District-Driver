// A distance-following perspective camera. Projecting onto a 2D canvas
// keeps the garage's WebGL context free for the next vehicle preview.
import { streetRoute } from "./street-route.js";
import { streetCars } from "./street-cars.js";

const {PI,sin,cos,abs,min,max,sqrt} = Math;
const clamp=(v,lo,hi)=>max(lo,min(v,hi));
const angleDiff=(a,b)=>Math.atan2(sin(a-b),cos(a-b));
const mix=(a,b,t)=>a+(b-a)*t;
const PALETTES=[
  ["#323945","#b29176","#9ea2a6","#eb5360","#6dd8ef"],
  ["#323b46","#7d8c94","#a4a5a8","#ffad41","#57ddec"],
  ["#303e4e","#7993a2","#9faeb0","#fc504a","#75e2cf"],
  ["#343646","#778798","#b1a4a1","#ef5583","#69cfff"],
  ["#364043","#998b75","#c3b599","#ffd063","#96eece"],
  ["#383c42","#979797","#b7b5aa","#ff7846","#64cdff"],
  ["#262d3c","#546777","#888894","#ff4747","#5ee2eb"],
  ["#292b3c","#756778","#95909b","#ed375e","#67d6ff"],
];
const sides=[-1,1];
const shift=(p,lateral,forward=0)=>({
  x:p.x+p.nx*lateral+p.tx*forward,y:p.y+p.ny*lateral+p.ty*forward,
  nx:p.nx,ny:p.ny,tx:p.tx,ty:p.ty,angle:p.angle,turn:p.turn
});
function basis(p){
  const tx=cos(p.angle),ty=sin(p.angle);
  return {...p,tx,ty,nx:-ty,ny:tx};
}
// The body points into the bend, not down the velocity vector. Return a
// front-wheel countersteer opposed to that signed body slip.
export function slidePose(mode, turn, speed, actual, id=0){
  if(mode!=="drift"||speed<11) return {slip:0,steer:0};
  const slip=actual==null
    ? Math.sign(turn)*clamp(abs(turn)*2.25,0,.61)*(1-.035*(id%4))
    : clamp(actual,-1.04,1.04);
  return {slip,steer:clamp(-slip*.78,-.52,.52)};
}
function rand(i){
  let x=Math.imul(i|0,1597334677);
  x=Math.imul(x^(x>>>16),2246822507);
  return ((x^(x>>>13))>>>0)/4294967296;
}
function texture(){
  const buf=document.createElement("canvas");
  buf.width=buf.height=128;
  const c=buf.getContext("2d");
  for(let i=1;i<=3300;i++){
    c.fillStyle=i%2?"#edeeff14":"#11111e20";
    c.fillRect(rand(i)*128,rand(i+3991)*128,1,1);
  }
  return buf;
}
// The broadcast camera foreshortens large gaps. The map and race clock
// continue to use the full distance travelled by each driver.
export function positionField(views, sim, dt) {
  const {total}=sim, player=sim.progress*total;
  const step=max(0,player-(views[0]?.raw ?? player));
  // Speed trap and drift standings can change in a corner without
  // anyone overtaking. Keep the camera and lane offsets on road order.
  const sorted=sim.racers.slice().sort((a,b)=>b.progress-a.progress||a.time-b.time||a.id-b.id);
  const target=[];
  let along=0;
  for(let i=0;i<sorted.length;i++){
    const r=sorted[i], raw=r.progress*total;
    if(i){
      const metres=max(0,target[i-1].raw-raw);
      along-=1.1+6.9*Math.tanh(metres/7.2);
      if(i>1)along=min(along,target[i-2].s-6.6);
    }
    target.push({r,s:along,raw});
  }
  const offset=player-target.find(d=>!d.r.id).s;
  const ease=1-Math.exp(-dt*11);
  let front=player, back=player;
  for(const [i,{r,s,raw}] of target.entries()){
    const v=views[r.id] ??= {raw,d:s+offset,lane:(i%2?1:-1)*2.7};
    // A pass can move the desired grid slot back a whole row in one
    // frame. Advance from this car's own odometer, then blend towards
    // that slot without running backwards or stalling at the lights.
    const travel=max(0,raw-v.raw);
    if(!r.id) v.d=player;
    else if(travel || r.finished){
      const delta=mix(travel,s+offset-v.d,ease);
      // Keep the moving field visible during a stationary repair.
      v.d+=clamp(delta,min(travel,step+dt*2)*.55,max(travel,step)*1.45);
    }
    front=max(front,v.d);
    back=min(back,v.d);
    v.raw=raw;
    v.r=r;
  }
  // Pan with the visible cars so a place change cannot jerk the road.
  return {target,focus:mix(front,back,.43)};
}

export function streetScene(canvas, _state, e, sim, configs) {
  const cars = configs && streetCars(configs);
  const c=canvas.getContext('2d',{alpha:false}), route=streetRoute(e);
  const {length,total}=route;
  const palette=PALETTES[e.district]||PALETTES[0];
  const [asphalt,brick,slate,accent,neon]=palette;
  const wet = e.weather==="heavy"||e.weather==="rain", snow=e.weather==="snow";
  const still=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const grain=c.createPattern(texture(),'repeat');
  const point=d=>basis(route.at(d/total));
  const N=Math.ceil(length/2.2), step=length/N;
  const path=Array.from({length:N},(_,i)=>point(i*step));
  const sample=i=>path[(i%N+N)%N];
  // Side streets beyond the barriers, one junction per block. Derive
  // them from the route so the same street reappears on successive laps.
  const junctions=[];
  for(let i=1;i<N;i++){
    if(!path[i].turn)continue;
    const start=i;
    while(i<N-1 && path[i+1].turn)i++;
    const p=sample((i+start)>>1);
    junctions.push({p,side:-Math.sign(p.turn)});
  }
  let w=0,h=0,scale,tilt,lift,co,si,ox,oy,focusY,zoom=0,close=0,camera="follow",clock=0;
  let angle=null,moved=null,look=0,closed=false,views=[],quality=1;
  const speed=new Map();
  const smoke=[];
  let smokeSerial=0;
  function smokeUpdate(dt) {
    if (e.mode!=="drift" || still || !dt) return;
    for(let i=smoke.length-1;i>=0;i--){
      const p=smoke[i];p.life+=dt;
      if(p.life>1.18) smoke.splice(i,1);
      else {p.x+=p.dx*dt;p.y+=p.dy*dt;}
    }
    for(const v of views){
      const slip=v.pose?.slip||0;
      if(abs(slip)<.23 || v.r.mph<14 || v.r.finished) continue;
      v.smokeClock=(v.smokeClock||0)+dt;
      if(v.smokeClock < .075) continue;
      v.smokeClock=0;
      const centre=shift(v.p,v.lateral);
      const yaw=v.p.angle+slip;
      const fx=cos(yaw),fy=sin(yaw),nx=-fy,ny=fx;
      const rear=v.r.id===0 ? 1.35 : 1.25;
      for (const side of sides){
        const seed=++smokeSerial;
        smoke.push({
          x:centre.x-fx*rear+nx*side*.72,
          y:centre.y-fy*rear+ny*side*.72,
          dx:nx*(rand(seed+595)-.5)*1.65-v.p.tx*.47,
          dy:ny*(rand(seed+607)-.5)*1.65-v.p.ty*.47,
          life:0, opacity:.23+.19*abs(slip), radius:.63+rand(seed)*.38,
        });
      }
    }
    if(smoke.length>116)smoke.splice(0,smoke.length-116);
  }
  function drawSmoke(){
    if(e.mode!=="drift"||still) return;
    // Persistent puffs are anchored to the road, rather than glued to the
    // screen or the car. Two rear patches merge as the cloud expands.
    for(const p of smoke){
      const q=project(p,.11+p.life*.54), rx=q.k*(p.radius+p.life*1.45), ry=rx*.69;
      if(!visible(q,rx))continue;
      c.save();c.translate(q.x,q.y);c.scale(rx,ry);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      const a=p.opacity*(1-p.life/1.18);
      g.addColorStop(0,'rgba(219,227,231,'+a.toFixed(3)+')');
      g.addColorStop(.6,'rgba(196,211,218,'+(a*.56).toFixed(3)+')');
      g.addColorStop(1,'rgba(191,209,215,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
  }
  let dirty=true;
  const ro=new ResizeObserver(()=>{dirty=true});
  ro.observe(canvas);
  function resize(){
    w=canvas.clientWidth||360;h=canvas.clientHeight||430;
    quality=min(2,window.devicePixelRatio||1,Math.sqrt(1350000/(w*h)));
    canvas.width=Math.round(w*quality);canvas.height=Math.round(h*quality);
    c.setTransform(quality,0,0,quality,0,0);dirty=false;
  }
  // The distance to the camera increases along the road. Matching the car
  // scale to local depth keeps the pack firmly planted at the apex.
  function project(p,z=0){
    const dx=p.x-ox,dy=p.y-oy;
    const u=dx*co-dy*si, v=dx*si+dy*co;
    const k=scale/(1-clamp((v*lift+z*tilt)*scale/max(700,h*1.62),-.85,.66));
    return {x:w*.5+u*k,y:focusY+(v*tilt-z*lift)*k,k,depth:v};
  }
  function around(p,side,fore=0,z=0){return project(shift(p,side,fore),z)}
  function visible(p,r){
    return p.x>-r&&p.x<w+r&&p.y>-r&&p.y<h+r;
  }
  function poly(fill,...ps){
    c.fillStyle=fill;c.beginPath();c.moveTo(ps[0].x,ps[0].y);
    for(let i=1;i<ps.length;i++)c.lineTo(ps[i].x,ps[i].y);
    c.closePath();c.fill();
  }
  function line(stroke,lw,...ps){
    c.strokeStyle=stroke;c.lineWidth=lw;c.beginPath();
    c.moveTo(ps[0].x,ps[0].y);
    for(let i=1;i<ps.length;i++)c.lineTo(ps[i].x,ps[i].y);
    c.stroke();
  }
  function rect(fill,p,l,r,a,b,z=0){
    poly(fill,around(p,l,a,z),around(p,r,a,z),around(p,r,b,z),around(p,l,b,z));
  }
  function oval(p,rx,ry,colour){
    c.fillStyle=colour;c.beginPath();c.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2);c.fill();
  }
  function light(p,r,col,opacity){
    if(!visible(p,r))return;
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,col+opacity);g.addColorStop(1,col+"00");
    c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r);
  }
  function movingField(dt){
    const {target,focus}=positionField(views,sim,dt);
    const alpha=1-Math.exp(-dt*6);
    look=moved===null?focus-sim.progress*total:mix(look,focus-sim.progress*total,alpha);
    moved=sim.progress*total+look;
    const minimum=min(sim.progress*total,21);
    const spacing=clamp(minimum/21,0,1);
    for(let i=0;i<6;i++){
      const {r}=target[i],id=r.id,v=views[id];
      v.p=point(v.d);
      const preferred=([-2.15,2.4,3.75,-3.75,.7,-.6][id])+.44*sin(v.d*.082+id*2.4);
      // Keep two abreast on the grid. On the move, drivers hold their lane
      // until they approach another car, then seek the nearest open line.
      const line=preferred*spacing+(1-spacing)*v.lane;
      const choices=[line,v.lane,-4.95,-2.48,0,2.48,4.95];
      const candidates=target.slice(0,i).map(x=>views[x.r.id]);
      let best=1e6,desired=line;
      for(const lane of choices){
        let cost=abs(lane-line)+abs(lane-v.lane)*.65;
        for(const other of candidates)if(abs(v.d-other.d)<6.45)
          cost+=max(0,2.55-abs(lane-other.goal))*65;
        if(cost<best){best=cost;desired=lane}
      }
      v.goal=desired;v.lane=mix(v.lane,desired,1-Math.exp(-dt*4.2));
      v.pose=slidePose(e.mode,v.p.turn,r.mph,id===0 ? sim.drift?.angle : null,id);
      // The tail sweeps outward while the tyres keep travelling down the
      // lane. Keep the visual displacement within the collision solver.
      v.apex=clamp(v.p.turn*2.2,-1.12,1.12)*spacing-sin(v.pose.slip)*.74;
      v.lateral=clamp(v.lane+v.apex,-5.65,5.65);
      if(r.mph<(speed.get(id)??0))v.braking=clock+.19;
      speed.set(id,r.mph);
    }
    // An overtake can change two places in one update. Keep cars already
    // alongside each other on their own side, even during that transition.
    // Inside a bend the inner lane covers fewer metres than the centre line.
    for(let pass=0;pass<6;pass++){
      let movedSideways=false;
      for(let i=1;i<views.length;i++)for(let j=0;j<i;j++){
        const a=views[i],b=views[j],distance=abs(a.d-b.d);
        if(distance>10)continue;
        const bend=max(abs(a.p.turn),abs(b.p.turn));
        const slideWidth=e.mode==="drift" ? (abs(sin(a.pose.slip))+abs(sin(b.pose.slip)))*1.08 : 0;
        const required=(2.45+.55*bend+slideWidth)*clamp((7.5+2.5*bend-distance)/2,0,1);
        const overlap=required-abs(a.lateral-b.lateral);
        if(overlap<.002)continue;
        const left=a.lateral<b.lateral?a:b, right=left===a?b:a;
        left.lateral=clamp(left.lateral-overlap*.5,-5.65,5.65-required);
        right.lateral=left.lateral+required;
        movedSideways=true;
      }
      if(!movedSideways)break;
    }
    for(const v of views)v.lane=v.lateral-v.apex;
  }
  function setCamera(dt){
    const ease=still?1:1-Math.exp(-7*dt);
    zoom=mix(zoom,camera==="wide"?1:0,ease);
    close=mix(close,camera==="close"?1:0,ease);
    // Look farther down the street during accelerated multi-lap events.
    const lead=clamp((sim.mph*.447*sim.rate-40)*.12,0,48);
    const me=views[0], centre=mix(moved,me.d,close);
    const focus=point(centre+3), a=point(centre-16-lead*.5),b=point(centre+27+lead);
    const player=shift(me.p,me.lateral,1);
    const forward=Math.atan2(b.y-a.y,b.x-a.x);
    const heading= -PI*.5-forward-.235-close*.28;
    if(angle===null) angle=heading;
    else angle+=angleDiff(heading,angle)*(1-Math.exp(-dt*(still?2.9:5.4+lead*.055)));
    si=sin(angle);co=cos(angle);ox=mix(focus.x,player.x,close);oy=mix(focus.y,player.y,close);
    tilt=.645+.075*zoom-.21*close;lift=sqrt(1-tilt*tilt);
    scale=mix(max(3.8,min(w/32,h/39,16))*(1-.32*zoom),min(w/7.8,h/6,80),close);
    focusY=h*.53;
  }
  function track(){
    c.fillStyle=snow?'#8394a3':'#32474b';
    c.fillRect(0,0,w,h);
    for(const {p,side} of junctions){
      if(!visible(project(p),scale*82))continue;
      const road=(col,a,b,l,r)=>rect(col,p,side*a,side*b,l,r);
      road('#697680',10,110,-9,9);
      road('#232938',10,110,-6.7,6.7);
      road('#333c48',10,110,-6.3,6.3);
      for(const edge of sides){
        road('#adb3ad',11,110,edge*5.8,edge*5.95);
        road('#3b454f',11,110,edge*6.6,edge*6.76);
        road('#929b9e',11,110,edge*6.8,edge*7.2);
      }
      for(let x=21;x<105;x+=7)road('#b7bdba',x,x+3,-.09,.09);
      for(let x=-5.7;x<5.7;x+=1.05)road('#919ba2',13,15.6,x,x+.45);
      road('#bec4c2',16.8,17,-5.76,5.76);
    }
    const focus=Math.round(moved/step);
    // The lower close camera sees farther along the road. Extend both
    // sides of the bend beyond the frame even when the pack is spread out.
    const reach=max(w,h)*1.24/scale+20+close*(42+h*.95/scale);
    const range=min(Math.floor((N-1)/2),Math.ceil(reach/step));
    const pts=[];
    for(let i=focus-range;i<=focus+range;i++){
      const p=sample(i),s=(i%N+N)%N;
      pts.push({p,s,i});
    }
    function band(l,r,colour,z=0){
      c.beginPath();
      for(let i=0;i<pts.length;i++){const q=around(pts[i].p,l,0,z);c.lineTo(q.x,q.y)}
      for(let i=pts.length-1;i>=0;i--){const q=around(pts[i].p,r,0,z);c.lineTo(q.x,q.y)}
      c.closePath();c.fillStyle=colour;c.fill();
    }
    band(-12.3,12.3,snow?'#b4c4ce':'#727d85');
    band(-9.45,9.45,'#202632');
    band(-8.65,8.65,wet?'#293448':asphalt);
    band(-8.5,8.5,grain);
    for(const side of sides){
      band(side*7.45,side*7.59,'#e8e2d3');
      band(side*7.7,side*8.28,'#45515e');
      band(side*8.25,side*8.62,'#191e2a77');
      band(side*8.62,side*9,'#b3bac2');
      band(side*9,side*9.08,'#404450');
      band(side*9.08,side*9.22,'#b2a088');
      for(const lane of [1.8,3.42]){
        band(side*lane,side*(lane+.36),'#12172027');
      }
    }
    const props=[];
    const put=(q,side,kind,n)=>{
      const p=shift(q,side),v=project(p);
      if(visible(v,(kind===0?28:10)*v.k))props.push({p,v,side:Math.sign(side),kind,n});
    };
    for(let j=0;j<pts.length-1;j++){
      const {p,s}=pts[j],next=pts[j+1].p;
      const m=project(p);
      if(!visible(m,m.k*26))continue;
      const strip=(l,r,colour,z=0)=>{
        poly(colour,around(p,l,0,z),around(p,r,0,z),around(next,r,.04,z),around(next,l,.04,z));
      };
      const corner=abs(p.turn)>.01||abs(next.turn)>.01;
      if(s%3===0)strip(-.09,.09,'#f3edddaf');
      if(s%4===1)for(const side of sides)strip(side*4.73,side*4.81,'#cad6da68');
      if(!corner&&s%27===11)for(const side of sides)arrow(shift(p,2.55*side), '#f7f5e28c');
      if(!corner&&s%52===14){
        for(let l=-7;l<7;l+=1.1)rect('#e3e0d160',p,l,l+.53,-.65,1.55);
        rect('#dfebde80',p,-7.48,7.48,-1.83,-1.66);
      }
      for(const side of sides){
        if(corner||s<5||s>N-8)strip(side*7.68,side*8.52,s%2?'#e1e3df':'#cb3644');
        if(!corner&&s%6===0)rect('#232d38',p,side*8.04,side*8.46,0,.77);
        line('#39424d65',.7,around(p,side*9.25),around(p,side*12.25));
        const n=s+(side<0?77:0)+route.seed%71;
        if(!corner&&s%8===2)put(p,side*19.7,0,n);
        if(s%8===5)put(p,side*10.28,1,n);
        if(s%6===1 && (corner||rand(n)>.6))put(p,side*11.2,2,n);
        if((s<12||s>N-16||s%35<8)&&s%2===0)put(p,side*9.8,3,n);
        if(corner&&side*p.turn<0&&s%4===2)put(p,side*9.45,4,n);
        if(s%23===12&&!corner)put(p,side*10.15,5,n);
        // The barrier separates spectators from the course.
        strip(side*8.64,side*8.96,s%7<4?'#293343':'#2b4056',.7);
        line(s%7<4?accent:'#b8cbd5',max(.8,m.k*.114),around(p,side*8.77,0,.83),around(next,side*8.77,0,.83));
      }
    }
    const start=point(0);
    if(visible(project(start),scale*19)){
      for(let row=0;row<2;row++)for(let i=0;i<24;i++)
        rect((row+i)%2?'#161d29':'#f8f6ea',start,-7.5+i*.625,-7.5+(i+1)*.625,row*.625,(row+1)*.625);
      for(let i=0;i<6;i++){
        const d=-2.1-i*3.5,l=i%2?-3:3;
        rect('#f7f5ebbf',start,l-1.55,l+1.55,d-.13,d);
        for(const z of [-1.55,1.42])rect('#f7f5ebca',start,l+z,l+z+.13,d-1.35,d);
      }
      for(const side of sides)put(start,side*9.7,5,0);
    }
    return props;
  }
  function arrow(p,colour){
    poly(colour,...[[0,1.85],[.84,.2],[.24,.6],[.24,-1],[-.24,-1],[-.24,.6],[-.84,.2]].map(([l,d])=>around(p,l,d)));
  }
  function building({p,v,n}){
    const high=8+rand(n+18)*10;
    const half=7.85+rand(n+12)*.75, breadth=6+rand(n+6)*1.4;
    const face=(x,y,z)=>around(p,x,y,z);
    const wall=n%3===0?"#875859":n%3===1?"#606678":"#4b5362";
    // Buildings between the lens and the route are cut down to roof level.
    const height=mix(high,2.5,clamp((v.depth-1)/12,0,1));
    const top=[face(-breadth,-half,height),face(-breadth,half,height),face(breadth,half,height),face(breadth,-half,height)];
    if(!visible(v,v.k*14)&&!top.some(q=>visible(q,60)))return;
    rect("#070f2266",p,-breadth-1.3,breadth+1.4,-half-1.1,half+1.5);
    for(const normal of sides){
      if(normal*(p.nx*si+p.ny*co)>0){
        const x=normal*breadth;
        poly(wall,face(x,-half,0),face(x,half,0),face(x,half,height),face(x,-half,height));
        for(let z=1;z<height-1;z+=3.1){
          const bar=(a,b,y,y2,col)=>poly(col,face(x,a,y),face(x,b,y),face(x,b,y2),face(x,a,y2));
          bar(-half,half,z-.42,z-.2,"#131a2c77");
          for(let j=0;j<6;j++){
            const a=-half+.67+j*2.54;
            bar(a,a+1.9,z,z+1.75,'#203047');
            bar(a+.1,a+1.72,z+.12,z+1.62,rand(n+j*7+z*16)>.73?'#edba81':'#405c79');
            bar(a+.1,a+1.72,z+1.44,z+1.62,'#f9faff55');
          }
        }
        line(neon,1.8,face(x,-half,2.1),face(x,half,2.1));
      }
      if(normal*(p.tx*si+p.ty*co)>0){
        const y=normal*half;
        poly(n%2?slate:brick,face(-breadth,y,0),face(breadth,y,0),face(breadth,y,height),face(-breadth,y,height));
        for(let z=.9;z<height-1.3;z+=3.1){
          poly('#2a3448',face(-breadth+.6,y,z),face(breadth-.6,y,z),face(breadth-.6,y,z+1.9),face(-breadth+.6,y,z+1.9));
          for(let j=-5;j<6;j+=2)line('#aab7c2',1.1,face(j,y,z),face(j,y,z+2));
        }
      }
    }
    poly('#78828d',...top);
    rect('#505661',p,-breadth+.35,breadth-.35,-half+.35,half-.35,height);
    for(let j=0;j<2;j++){
      const d=-half+3.5+4*j;
      rect('#22293b',p,-4.2,-.7,d-1,d+2.2,height+.1);
      rect(slate,p,-4,-1.25,d-1.08,d+1.22,height+.62);
      for(let i=0;i<5;i++)line('#454e5d',1,face(-3.65,d-.7+i*.32,height+.65),face(-1.62,d-.7+i*.32,height+.65));
    }
  }
  function streetProps(props){
    props.sort((a,b)=>a.v.depth-b.v.depth);
    for(const obj of props){
      const {p,side,v,n,kind}=obj, k=v.k;
      if(kind===0){building(obj);continue}
      if(!visible(v,k*8))continue;
      if(kind===1){
        const top=project(p,5.7),lamp=around(p,-side*1.65,0,5.8);
        line('#11182766',k*.27,v,around(p,.53,1.6));
        line('#222d40',k*.13,v,top,lamp);
        line('#adb4c4',.68,v,top);
        const color=n%3? '#ffdca5':neon;
        light(around(p,-side*3.4),k*5.8,color,wet?"44":"23");
        light(lamp,k*1.5,color,"73");
        oval(lamp,k*.37,k*.17,'#fff8e4');
      } else if(kind===2){
        const crown=project(p,3.35);
        oval(v,k*2,k*.94,'#19263066');
        line('#4d4343',k*.25,v,crown);
        for(let i=0;i<10;i++){
          const a=i*2.39,r=k*(i<6?.96:.52);
          oval({x:crown.x+r*sin(a),y:crown.y+r*cos(a)*.84-i*.08*k},k*(.71+rand(n+i)*.45),k*.85,
            snow&&i>4?"#ccdae1":['#142b32','#1a393e','#244949','#24504a','#376356'][i>>1]);
        }
      } else if(kind===3){
        const shirts=['#cdcecf','#f3ab5a','#293748','#72b4ec','#d84360','#583959','#263141'];
        for(let j=0;j<7;j++){
          const r=rand(n+j*34);
          const pos=shift(p,side*(j%2)*.73,(j-3)*.59);
          const f=project(pos), head=project(pos,1.6+r*.24);
          line('#1d2332',k*.27,f,project(pos,1.08));
          line(shirts[Math.floor(r*7)],k*.48,project(pos,.76),head);
          oval(head,k*.187,k*.2,r>.4?'#edb391':'#a26e53');
          oval(project(pos,1.72+r*.24),k*.2,k*.15,r>.6?'#251f2a':'#654a37');
        }
      } else if(kind===4){
        const a=around(p,0,-1.65,1),b=around(p,0,1.65,1);
        poly('#161b29',a,b,around(p,0,1.65,2.26),around(p,0,-1.65,2.26));
        for(let i=-1;i<=1;i++)line('#ffcf56',k*.18,around(p,0,i+.3,2.16),around(p,0,i-.25,1.65),around(p,0,i+.3,1.14));
      } else {
        // Vertical route flags sit on the pavement, not in the driving line.
        const a=project(p,4.8), b=project(p,1.2);
        line('#212336',max(1,k*.13),v,a);
        const bw=max(4,k*.88),fh=b.y-a.y;
        c.fillStyle=n%2?accent:'#181d2b';c.fillRect(a.x,a.y,bw,fh);
        c.save();c.translate(a.x+bw*.19,a.y+fh*.5);c.rotate(-PI/2);
        c.fillStyle='#f6f6fc';c.textAlign='center';c.font='italic 700 '+max(6,bw*.82)+'px BarlowDD,sans-serif';
        c.fillText('REVLINE',0,bw*.56,fh*.9);c.restore();
      }
    }
  }
  function labels(entries){
    const occupied=[[-2,-2,102,88],[w-60,-2,w,61]];
    const font=clamp(w*.027,10,12);
    c.textAlign="left"; c.textBaseline="middle";
    c.font="700 "+font+"px InterDD,sans-serif";
    const lh=Math.ceil(font*1.75);
    // Try the sides before displacing a name to another row. Leader lines
    // remain anchored to each car even when its label has to move.
    const tags=[];
    for(const {v,q} of entries.slice().sort((a,b)=>a.v.r.id-b.v.r.id)){
      const r=v.r;
      if(!visible(q,-3))continue;
      const own=r.id===0;
      const name=own?"YOU":r.name.slice(0,3).toUpperCase();
      const lw=Math.ceil(c.measureText(name).width)+lh+14;
      let best=Infinity,pos;
      const towards=q.x<w*.5?-1:1;
      for(const dir of [towards,-towards]){
        for(const row of [-.18,-1.35,1,-2.45,2.2,-3.6,3.4]){
          const x=clamp(q.x+dir*max(q.k*1.65,16)-(dir<0?lw:0),3,w-lw-3);
          const y=clamp(q.y-q.k*1.04+row*lh-lh/2,5,h-lh-6);
          let cost=abs(row)*2+(dir===towards?0:1);
          const box=[x,y,x+lw,y+lh];
          for(const b of occupied)if(x+lw+2>b[0]&&x<b[2]+2&&y+lh+2>b[1]&&y<b[3]+2)cost+=42;
          for(const {q:k} of entries)if(x+lw>k.x-1.27*k.k&&x<k.x+1.27*k.k&&y+lh>k.y-k.k*2.2&&y<k.y+k.k*1.65)cost+=16;
          if(cost<best){best=cost;pos={x,y,box,dir}}
        }
      }
      occupied.push(pos.box);
      tags.push({...pos,r,q,name,lw,own});
    }
    for(const {x,y,q,lw,own,dir} of tags){
      const a={x:x+(dir<0?lw:0),y:y+lh*.5};
      const b={x:q.x+dir*q.k*.69,y:q.y-q.k};
      line('#0a0e17ad',2,a,b);line(own?'#ffd4df':'#f2f4faa8',1,a,b);
    }
    for(const {x,y,r,name,lw,own} of tags){
      c.fillStyle=own?"#fff":"#090f20ef";
      c.fillRect(x,y,lw,lh);
      c.fillStyle=own?"#ee2849":"#e5eaf6";c.fillRect(x,y,lh,lh);
      c.fillStyle=own?"white":"#161d31";c.textAlign='center';
      c.fillText(r.place,x+lh/2,y+lh*.53);
      c.textAlign='left';c.fillStyle=own?'#131522':'#f1f5fe';
      c.fillText(name,x+lh+5,y+lh*.54);
      c.fillStyle=own?'#ee2849':r.colour;c.fillRect(x+lw-3,y,3,lh);
    }
    c.textBaseline="alphabetic";
  }
  function draw(dt=0){
    if(closed)return;
    if(dirty)resize();
    clock+=dt;
    movingField(dt);setCamera(dt);
    const props=track();
    streetProps(props);
    smokeUpdate(dt);drawSmoke();
    const entries=views.map(v=>({v,q:around(v.p,v.lateral),
      yaw:v.p.angle+angle+(v.pose?.slip||0),steer:v.pose?.steer||0}))
      .filter(({q})=>visible(q,3.5*q.k)).sort((a,b)=>a.q.depth-b.q.depth);
    cars?.update(entries,tilt,close,sim.progress*total);
    for(const {v,q,yaw} of entries){
      const {id,mph}=v.r;
      if(!id&&close<.6){
        c.strokeStyle='#ff5066';c.lineWidth=2;
        c.beginPath();c.ellipse(q.x,q.y,q.k*2.84,q.k*2.84*tilt,0,0,2*PI);c.stroke();
        c.fillStyle='#ed274a25';c.fill();
      }
      cars?.draw(c,id,{x:q.x,y:q.y,scale:q.k,tilt,angle:yaw,speed:mph,brake:v.braking>clock});
    }
    if((wet||snow)&&!still){
      c.strokeStyle=snow?'#f3fcffa1':'#b2d9ff73';c.lineWidth=snow?2:.8;c.beginPath();
      for(let i=0;i<(e.weather==='heavy'?129:58);i++){
        const x=(rand(i)*w+clock*64)%w,y=(rand(i+301)*h+clock*(snow?72:525))%h;
        c.moveTo(x,y);c.lineTo(x+1,y+(snow?2:9));
      }
      c.stroke();
    }
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#080d284a');shade.addColorStop(.28,'#0c0d1900');shade.addColorStop(.78,'#0c0d1900');shade.addColorStop(1,'#060b2640');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    if(close<.6)labels(entries);
  }
  return {draw,ready:cars?.ready,lane(id){return views[id]?.lateral ?? 0},camera(mode){camera=mode},close(){
    closed=true;ro.disconnect();views=[];smoke.length=0;cars?.dispose();
  }};
}
