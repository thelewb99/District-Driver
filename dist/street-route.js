// Shared circuit data. All clients use distance along the same tangent-
// continuous centre line, including braking, car positions and the inset map.
const blocks = [
  [[0,0],[176,0],[176,89],[98,89],[98,161],[0,161]],
  [[0,0],[194,0],[194,131],[117,131],[117,67],[0,67]],
  [[0,0],[166,0],[223,56],[223,122],[125,122],[74,177],[0,177]],
  [[0,0],[160,0],[160,76],[230,76],[230,168],[73,168],[0,103]],
  [[0,0],[178,0],[178,146],[94,146],[94,217],[-26,217],[-26,132],[38,80]],
  [[0,0],[185,0],[185,88],[110,156],[110,228],[0,228],[0,143],[55,93]],
  [[0,0],[240,0],[240,82],[166,82],[166,167],[80,167],[80,94],[0,94]],
  [[0,0],[180,0],[240,60],[240,135],[143,135],[143,216],[53,216],[0,160]],
];
const defaults = { roll:805, mile:1609.344, drift:1250, hill:2800, time:2100, circuit:6300, endurance:18000 };
const cache = new Map();
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const direction = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const wrap = (n,span) => (n % span + span) % span;
const offset = (p, angle, n) => ({x:p.x + n*Math.cos(angle),y:p.y + n*Math.sin(angle)});

export function streetRoute(e) {
  const laps = e.mode === "endurance" ? 6 : e.mode === "circuit" ? 3 : 1;
  const raw = Number(e.distance) || defaults[e.mode] || 402.336;
  const total = raw < 600 ? (raw < 300 ? 620 : raw < 450 ? 700 : 780) : raw;
  const key = [e.id,e.mode,e.district,total,laps].join("/");
  if (cache.has(key)) return cache.get(key);
  let seed=11;
  for(const c of String(e.id||e.mode)) seed=(seed*31+c.charCodeAt(0))>>>0;
  const variant = e.id === "d0-0" ? 0 : (seed + (e.district||0)) % blocks.length;
  const mirror = e.id !== "d0-0" && (seed & 16) ? -1 : 1;
  const points=blocks[variant].map(([x,y])=>({x,y:y*mirror}));
  const n=points.length, length=total/laps;
  const corners=points.map((p,i)=>{
    const a=points[(i+n-1)%n],b=points[(i+1)%n];
    const from=direction(a,p), to=direction(p,b);
    const sweep=wrap(to-from+Math.PI,2*Math.PI)-Math.PI;
    const sign=Math.sign(sweep);
    const tangent=Math.tan(Math.abs(sweep)/2);
    const trim=Math.min(Math.min(distance(a,p),distance(p,b))*.42,
      (24+((seed+i*5)%9))*tangent);
    const r=trim/tangent;
    const start=offset(p,from,-trim), end=offset(p,to,trim);
    return {start,end,from,to,sweep,sign,r,center:offset(start,from+sign*Math.PI/2,r)};
  });
  const sections=[];
  let cursor=0;
  for(let i=0;i<n;i++){
    const prev=corners[i],c=corners[(i+1)%n];
    const len=distance(prev.end,c.start);
    sections.push({s:cursor,len,origin:prev.end,heading:prev.to});
    cursor+=len;
    sections.push({s:cursor,len:Math.abs(c.sweep)*c.r,curve:c});
    cursor+=Math.abs(c.sweep)*c.r;
  }
  const scale=length/cursor;
  const origin=sections[0].len*.62;
  const at=progress=>{
    const position=wrap(progress*laps*cursor+origin,cursor);
    let j=sections.length-1;
    while(j>0&&sections[j].s>position) j--;
    const seg=sections[j],d=position-seg.s;
    let p,angle,turn=0;
    if(seg.curve){
      const c=seg.curve;
      angle=c.from+c.sign*d/c.r;
      p=offset(c.center,angle-c.sign*Math.PI/2,c.r);
      // Cornering acceleration rises with inverse radius. Ease in over
      // the last few metres instead of snapping the steering angle.
      const ramp=Math.min(1,d*scale/5,(seg.len-d)*scale/5);
      turn=c.sign*Math.min(1,18/(c.r*scale))*Math.max(0,ramp);
    } else {
      angle=seg.heading;
      p=offset(seg.origin,angle,d);
    }
    return {x:p.x*scale, y:p.y*scale, angle, turn};
  };
  const route={total,laps,length,at,variant,seed};
  if(cache.size>=256)cache.clear();
  cache.set(key,route);
  return route;
}
