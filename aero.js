// Rear edge measurements on the aligned game shells in mm. Half span,
// centre inset, corner sweep, bonded length, lip rise, wing foot inset,
// expected height at the lip. Wings sit further forward on the lid.
const decks = {
  mustang: [727,106, 39,156,112,290, 833],
  camaro:  [738,142,202,132, 93,348,1000],
  challenger:[799,185,41,136,79,304,1055],
  celica:  [630,149,148,108, 78,298, 990],
  "350z":  [655,224,140,123, 74,360, 987],
  crz:     [572,301,135,116, 72,401,1145],
  e46:     [639,118,152,100, 68,279,1000],
  m3:      [659,152,159,104, 73,294,1003],
  tt:      [577,167,215,116, 80,378, 985],
  clk:     [628,185,134,108, 67,326,1084],
  rcz:     [668,177,181,103, 70,341, 910],
  "406":   [665,204,122,101, 66,317, 988],
  laguna:  [629,238,151,112, 72,352,1026],
  c2:      [572,353, 55,125, 39,461,1391],
  mini:    [513,637, 92,111, 38,758,1391],
  escort:  [673,137, 45,104, 75,211, 867],
  xk8:     [685,178,119,124, 64,325, 880],
  mgb:     [525,185, 69, 87, 84,305, 709],
  corvette:[718, 76, 97,123, 83,189, 949],
  r33:     [676,192,139,107, 85,303, 999],
  alpine:  [656,113,188, 99, 80,306, 911],
  vantage: [645,106,158,110, 70,280, 964],
};

export function spoilerKind(id, n) {
  if (id === "r33") return ["none","wing","factory","wing","wing","gt","flap","flap"][n];
  if (!n) return "factory";
  if (n === 4) return "lip";
  if (n === 3) return "swan";
  if (n === 2) return "gt";
  if (id === "350z" || id === "crz") return "wing";
  if (id === "mini" || id === "c2") return "roof";
  return "ducktail";
}

// The 289 import contains a braced metal spoiler in the same material
// as the boot. Separate that connected piece once at load time. Weld
// positions for this search only so hard normals and UV seams stay intact.
export function separateMustang(geo, slot, pieces) {
  const p=geo.attributes.position, ix=geo.index.array;
  const body=slot==="body";
  if (!body && slot!=="black") return;
  let onSpoiler;
  if (body) {
    const ids=new Map(), parent=new Int32Array(p.count);
    const find=i=>{
      while (parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; }
      return i;
    };
    let seed;
    for (let i=0;i<p.count;i++) {
      parent[i]=i;
      const z=p.getZ(i), y=p.getY(i);
      if (z> -2.17 || y<.79) continue;
      const k=(p.getX(i)*10000|0)*1e8+(y*10000|0)*10000+(z*10000|0);
      if (ids.has(k)) parent[i]=ids.get(k);
      else ids.set(k,i);
      if (z< -2.275 && y>.899) seed=i;
    }
    if (seed===undefined) return;
    for(let i=0;i<ix.length;i+=3){
      parent[find(ix[i+1])]=find(ix[i]);
      parent[find(ix[i+2])]=find(ix[i]);
    }
    const root=find(seed);
    onSpoiler=i=>find(ix[i])===root;
  } else {
    onSpoiler=i=>p.getY(ix[i])>.784 && p.getZ(ix[i])< -2.20;
  }
  const kept=[], removed=[];
  for(let i=0;i<ix.length;i+=3) {
    (onSpoiler(i) ? removed : kept).push(ix[i],ix[i+1],ix[i+2]);
  }
  if (!removed.length || !kept.length) return;
  pieces.push({geo:geo.clone().setIndex(removed),key:"factory_"+slot,name:"factory_"+slot});
  geo.setIndex(kept);
}

// Flap options retain the two original Skyline pylons and the pivot.
// Only the trailing section extends and gains incidence behind the hinge.
export function wingFlap(geo) {
  const g=geo.clone(), p=g.attributes.position;
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),z=p.getZ(i);
    if (y<1.14 || Math.abs(p.getX(i))>.597) continue;
    const aft=Math.max(0,-z-2.027);
    p.setY(i,y+.24*aft);
    p.setZ(i,z-.31*aft);
  }
  g.computeVertexNormals();
  return g;
}

// One indexed pass over the rear panel for all contact points. This follows
// the actual curved deck and the hatch roof, including hard colour seams.
function land(shell, rows) {
  let furthest=-Infinity, lowest=Infinity;
  for (const row of rows) for (const q of row.points) {
    furthest=Math.max(furthest,q.z);
    lowest=Math.min(lowest,q.y-.145);
  }
  const step=rows[1].x-rows[0].x;
  for (const mesh of shell) {
    const g=mesh.geometry, p=g.attributes.position, ix=g.index?.array;
    const count=ix?.length ?? p.count;
    for(let i=0;i<count;i+=3) {
      const a=ix?ix[i]:i, b=ix?ix[i+1]:i+1, c=ix?ix[i+2]:i+2;
      const z0=p.getZ(a),z1=p.getZ(b),z2=p.getZ(c);
      if (z0>furthest && z1>furthest && z2>furthest) continue;
      const y0=p.getY(a),y1=p.getY(b),y2=p.getY(c);
      if (Math.max(y0,y1,y2)<lowest) continue;
      const x0=p.getX(a),x1=p.getX(b),x2=p.getX(c);
      const lo=Math.max(0,Math.ceil((Math.min(x0,x1,x2)-rows[0].x)/step-1e-6));
      const hi=Math.min(rows.length-1,Math.floor((Math.max(x0,x1,x2)-rows[0].x)/step+1e-6));
      if(lo>hi)continue;
      const det=(x1-x0)*(z2-z0)-(x2-x0)*(z1-z0);
      if(Math.abs(det)<1e-10)continue;
      for(let r=lo;r<=hi;r++){
        const dx=rows[r].x-x0;
        for(const q of rows[r].points){
          const u=(dx*(z2-z0)-(q.z-z0)*(x2-x0))/det;
          const v=((x1-x0)*(q.z-z0)-(z1-z0)*dx)/det;
          if (u< -1e-5||v< -1e-5||u+v>1.00001)continue;
          const h=y0+(y1-y0)*u+(y2-y0)*v;
          if (Math.abs(h-q.y)<.145 && h>q.top) q.top=h;
        }
      }
    }
  }
  for (const row of rows) for(const q of row.points) {
    if(Number.isFinite(q.top))q.y=q.top;
  }
}

export function fitSpoiler({id,n,W,L,flare,shell,sweepPart,blade,frame,drop}) {
  const kind=spoilerKind(id,n);
  const [width,edge,bow,chord,rise,seat,deck]=(decks[id]||decks.e46).map(v=>v*.001);
  const hatch=id==="mini" || id==="c2", small=kind==="lip", roof=kind==="roof" || (small && hatch);
  const skyline=id==="r33", swan=kind==="swan";
  if (frame) {
    frame[1]=deck+.078-drop;
    frame[2]=-L+edge+.06;
    frame[3]=hatch ? 1.18 : 1.33;
    frame[5]=hatch ? .31 : .21;
  }
  if (!n || kind==="factory" || kind==="flap")return;
  if (kind==="ducktail" || roof || small) {
    // A closed wedge, rolled up from a thin, bonded leading edge. Points
    // aft of the seam are the overhang. There is no separate blade or strut.
    const count=40, half=width*(small?.89:1);
    const base=small?.039:rise, depth=chord*(small?.68:1);
    const over=roof ? small?.078:id==="mini"?.233:.139 : small?.026:id==="escort"?.080: .058;
    const rows=Array.from({length:count+1},(_,i)=>{
      const t=i*2/count-1, x=half*t, z=-L+edge+bow*t*t;
      return {x,z,t,points:[0,.25,.5,.75,1].map(f=>({
        z:z+depth*f,y:deck-.036*t*t,top:-Infinity,
      }))};
    });
    land(shell,rows);
    const section=[[1,-.005],[1,.001],[.96,.004],[.75,.009],[.5,.024],[.25,.044],
      [0,.068],[-.67,.095],[-.95,.10],[-1,.094],[-.96,.079],[-.55,.043],
      [0,-.008],[.25,-.007],[.5,-.007],[.75,-.006]];
    const part=sweepPart("spoiler",count,section,(u,f,h)=>{
      const {x,z,t,points}=rows[Math.round(u*count)];
      const taper=1-.49*t**6;
      const pos=Math.max(0,f*4),j=Math.min(3,Math.floor(pos));
      const y=points[j].y+(points[j+1].y-points[j].y)*(pos-j);
      const lift=roof && h>0 ? Math.sqrt(h*10)*base : h*10*base;
      return [x,y+(h>0?lift*taper:h), z+(f>=0?depth:over*taper)*f];
    });
    part.userData.aero=kind;
    return;
  }
  const simple=kind==="wing", tall=swan || (skyline && n===5);
  const half=(W+.2*flare(1))*(hatch?.83:simple?.857:tall?1.015:.943);
  const post=hatch ? .393 : half*(simple?.70:.535);
  const chordW=simple?.188:tall?.272:.236;
  const seatZ=seat-L;
  const z=seatZ-(hatch ? .294 : tall ? .19 : .129);
  const rows=Array.from({length:3},(_,i)=>({
    x:post*(i-1),points:[-.061,0,.061].map(d=>({z:seatZ+d,y:deck,top:-Infinity}))
  }));
  land(shell,rows);
  const y=Math.max(...rows.map(r=>r.points[1].y))+
    (hatch?(tall?.161:.113):simple?(skyline?.152:.147):tall?.264:.193);
  const camber=x=>.029*x*x;
  const main=sweepPart("spoiler",36,blade,(u,t,v)=>{
    const x=u*2-1;
    return [x*half,y+.032*v+(t-.5)*.038+camber(x),z+(.5-t)*chordW+.055*x*x];
  });
  main.userData.aero=kind;
  for(const sign of [-1,1]){
    const points=rows[1+sign].points;
    const foot=Math.max(...points.map(q=>q.y))+.014;
    const top=y+camber(post/half);
    const target=z+.055*(post/half)**2;
    const key=simple?"spoiler":"black",thick=simple?.047:.023;
    // Pad and riser sit on the individual left and right mounting patches.
    sweepPart(key,4,[[-.061,0],[0,0],[.061,0],[.056,1],[-.056,1]],(u,d,v)=>{
      const seam=points[1+Math.round(d/.061)].y;
      return [sign*post+(u-.5)*.096,v?foot:seam-.009,seatZ+d];
    });
    // Keep the entire neck ahead of the leading edge. A swan neck
    // returns to the top surface, leaving the underside uninterrupted.
    const anchor=seatZ-target, dy=top-foot;
    const outline=swan ? [
      [anchor+.054,-.005],[anchor+.04,.031],[.207,dy*.72],
      [.202,dy+.048],[.176,dy+.078],[.128,dy+.092],
      [.019,dy+.092],[-.019,dy+.071],[-.025,dy+.024],
      [.021,dy+.024],[.024,dy+.049],[.047,dy+.058],
      [.121,dy+.058],[.153,dy+.047],[.164,dy+.029],
      [.167,dy-.042],[anchor-.044,.03],[anchor-.054,-.005],
    ] : [
      [anchor+.056,-.004],[anchor+.042,.035],[.064,dy+.006],
      [-.042,dy+.006],[-.032,dy-.027],[anchor-.054,-.004],
    ];
    sweepPart(key,3,outline,(u,d,v)=>[
      sign*post+thick*(u-.5),foot+v,target+d,
    ]);
    if (!simple || (skyline&&n>=3)) sweepPart("spoiler",3,
      [[.50,-.04],[.49,.051],[.23,.08],[-.54,.108],[-.55,-.05],[-.32,-.065]],
      (u,q,d)=>[sign*(half+.013*(u-.5)),y+camber(1)+d,z+.055+chordW*q]);
  }
}
