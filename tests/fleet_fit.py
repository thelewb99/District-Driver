"""Check fitted panels on the actual imported garage cars in software Chromium.

Run python tests/fleet_fit.py [car ids ...] from the project root. Exercise
individual purchases, complete packages, combined kits and cross-slot pairs.
The tests check mounting contact and sample clearance, not artistic likeness.
Use wheel_fit.py too for the stock shell, tyre shoulder and brake envelopes.
"""
import sys
from collections import Counter

from wheel_fit import garage


AUDIT = """async id=>{
  const {build,vehicleSource,setup,T}=await import('./studio.js');
  setup();
  const source=await vehicleSource(id), base=stockConfig('garage',id);
  const {parts,kits}=catalogues[id];
  const rows=Object.fromEntries(parts.map(([key,,,labels])=>[key,labels]));
  const slots=new Set(kits.flatMap(([, ,mods])=>Object.keys(mods)));
  const options=[], issues=new Set();
  for(const slot of slots) {
    if(base.mods[slot]!==0 || !rows[slot]?.[1]) throw Error(id+' bad stock '+slot);
    for(let i=1;i<rows[slot].length;i++) options.push([slot,i]);
  }
  if(!options.length) throw Error(id+' no fitted parts');
  const mm=p=>p.toArray().map(n=>Math.round(n*1000)).join(',');
  const V=()=>new T.Vector3();

  // Broad phase in world space. Index only drawn triangles, since imported
  // materials can share position buffers with very different footprints.
  function faces(node) {
    const {attributes:{position:p},index}=node.geometry;
    const at=i=>V().fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld);
    const points=Array.from({length:p.count},(_,i)=>at(i));
    const triangles=[];
    for(let i=0;i<(index?.count??p.count);i+=3){
      const a=points[index?index.getX(i):i], b=points[index?index.getX(i+1):i+1],
            c=points[index?index.getX(i+2):i+2];
      triangles.push({a,b,c,min:V().copy(a).min(b).min(c),max:V().copy(a).max(b).max(c)});
    }
    return {points,triangles};
  }
  function cells({min,max},e,visit) {
    const bin=n=>Math.floor(n*10);
    for(let x=bin(min.x-e);x<=bin(max.x+e);x++)
      for(let y=bin(min.y-e);y<=bin(max.y+e);y++)
        for(let z=bin(min.z-e);z<=bin(max.z+e);z++)
          if(visit((x*128+y)*128+z)) return true;
    return false;
  }
  function addFaces(grid,triangles) {
    for(const face of triangles) cells(face,0,key=>{
      if(!grid.has(key)) grid.set(key,[]);
      grid.get(key).push(face);
    });
  }

  // Segment/triangle intersection. For independent parts, count only actual
  // crossings. For mount points include contact at the ends and seams.
  const dir=V(), ab=V(), ac=V(), h=V(), s=V(), q=V();
  function crosses(p,end,{a,b,c},eps) {
    dir.subVectors(end,p); ab.subVectors(b,a); ac.subVectors(c,a);
    h.crossVectors(dir,ac);
    const det=ab.dot(h);
    if(Math.abs(det)<1e-13) return false;
    s.subVectors(p,a);
    const u=s.dot(h)/det;
    if(u<eps || u>1-eps) return false;
    q.crossVectors(s,ab);
    const v=dir.dot(q)/det, t=ac.dot(q)/det;
    return v>=eps && u+v<=1-eps && t>=eps && t<=1-eps;
  }
  function pierces({a,b,c},other,eps) {
    return crosses(a,b,other,eps)||crosses(b,c,other,eps)||crosses(c,a,other,eps);
  }
  function touches(triangles,grid,mount=false) {
    // Tolerate 3 mm across a mounting seam on the simplified models.
    const e=mount?.003:0, eps=mount?-1e-6:1e-5;
    return triangles.find(t=>cells(t,e,key=>grid.get(key)?.some(f=>{
      if(t.min.x>f.max.x+e || t.max.x<f.min.x-e || t.min.y>f.max.y+e ||
         t.max.y<f.min.y-e || t.min.z>f.max.z+e || t.max.z<f.min.z-e) return false;
      if(pierces(t,f,eps)||pierces(f,t,eps)) return true;
      if(!mount) return false;
      // A short orthogonal probe through a nearly flush joint.
      const n=V().crossVectors(ab.subVectors(f.b,f.a),ac.subVectors(f.c,f.a)).setLength(e);
      return [t.a,t.b,t.c].some(p=>crosses(V().copy(p).sub(n),V().copy(p).add(n),f,eps));
    })));
  }

  const shell=new Map(), verified=new Map();
  let ground=Infinity, tyre=Infinity, pairings=0, combined=0;
  function check(model,mods,label) {
    model.scene.updateMatrixWorld(true);
    const body=model.body, tips=body.userData.tips;
    const expect=Object.keys(mods).filter(k=>slots.has(k) && mods[k]);
    if(!tips?.length || tips.some(t=>!(t.radius>0 && t.z<0 && t.y>0 &&
       Number.isFinite(t.x+t.y+t.z+t.radius))))
      throw Error(id+' invalid exhaust outlets');
    const lowered=body.position.y;
    if(!shell.has(lowered)) {
      const grid=new Map();
      for(const node of body.children)
        if(node.visible && node.userData.slot) addFaces(grid,faces(node).triangles);
      if(!grid.size) throw Error(id+' missing imported shell');
      shell.set(lowered,grid);
    }
    const groups=new Map(), seen=new Set();
    body.traverseVisible(node=>{
      const key=node.userData.fleetPiece;
      if(!node.isMesh || !key || !node.material.visible) return;
      const shape=faces(node);
      let hash=shape.triangles.length;
      for(const p of shape.points) {
        if(!(p.y>0 && p.y<model.height+.3 && Math.abs(p.x)<model.width/2+.28 &&
             Math.abs(p.z)<model.length/2+.28)) throw Error(id+' '+key+' bounds '+mm(p));
        ground=Math.min(ground,p.y);
        for(const n of p.toArray()) hash=Math.imul(hash^Math.round(1e5*n),16777619);
      }
      if(!shape.triangles.length || seen.has(hash)) throw Error(id+' empty/duplicate '+key);
      seen.add(hash);
      shape.hash=hash;
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(shape);
    });
    if(expect.sort().join()!==[...groups.keys()].sort().join())
      throw Error(id+' '+label+' expected '+expect+' got '+[...groups.keys()]);

    const installed=[];
    for(const [key,shapes] of groups) {
      // Reuse a result only for identical world geometry on the same chassis.
      const signature=[key,lowered,...shapes.map(s=>s.hash)].join('/');
      if(!verified.has(signature)) {
        const grid=new Map(), slot=key+' '+mods[key];
        let loose=shapes;
        while(loose.length) {
          const next=loose.filter(({triangles})=>{
            if(!touches(triangles,shell.get(lowered),true) && !touches(triangles,grid,true)) return true;
            addFaces(grid,triangles);
            return false;
          });
          if(next.length===loose.length) {
            for(const shape of loose) issues.add(slot+' detached at '+mm(shape.points[0]));
            break;
          }
          loose=next;
        }
        const wheels=model.rotors.map(w=>({inv:w.matrixWorld.clone().invert(),half:w.userData.halfWidth}));
        const outlets=tips.map(t=>({start:new T.Vector3(t.x,t.y+lowered,t.z+.03),r:t.radius}));
        const q=V(), probe=V();
        const sample=p=>{
          for(const {inv,half} of wheels) {
            q.copy(p).applyMatrix4(inv);
            const d=Math.max(Math.abs(q.x)-half,Math.hypot(q.y,q.z)-model.R);
            tyre=Math.min(tyre,d);
            if(d<=0) issues.add(slot+' in tyre at '+mm(p));
          }
          for(const {start,r} of outlets)
            if(p.z<=start.z && Math.hypot(p.x-start.x,p.y-start.y)<r)
              issues.add(slot+' obstructs exhaust at '+mm(p));
        };
        for(const {points,triangles} of shapes) {
          points.forEach(sample);
          for(const f of triangles) {
            sample(probe.addVectors(f.a,f.b).add(f.c).multiplyScalar(1/3));
            for(const [a,b] of [[f.a,f.b],[f.b,f.c],[f.c,f.a]])
              if(a.distanceToSquared(b)>.001) sample(probe.lerpVectors(a,b,.5));
            for(const {start} of outlets)
              if(crosses(start,probe.copy(start).setZ(start.z-1),f,0))
                issues.add(slot+' covers outlet at '+mm(start));
          }
        }
        verified.set(signature,grid);
      }
      for(const [other,grid] of installed) {
        for(const shape of shapes) {
          const hit=touches(shape.triangles,grid);
          if(hit) issues.add(key+' '+mods[key]+' crosses '+other+' '+mods[other]+' at '+mm(hit.a));
        }
      }
      installed.push([key,verified.get(signature)]);
    }
  }

  function run(mods,label) {
    const model=build({...base,mods:{...base.mods,...mods}},source);
    try {check(model,mods,label);}
    finally {model.dispose();}
  }
  const low={suspension:6,tyres:rows.tyres.length-1,rimSize:rows.rimSize.length-1};
  run({},'stock');
  for(const [k,i] of options) run({[k]:i},rows[k][i]);
  for(const [label,,mods,,kit] of kits) {
    if(!kit.pieces.length || kit.pieces.some(k=>!mods[k] || !rows[k]?.[mods[k]]?.startsWith(label)))
      throw Error(id+' incomplete kit '+label);
    run(mods,label);
    run({...mods,...low},label+' lowered');
    // Buying a second package replaces only the slots it contains.
    for(const [name,,other] of kits) if(name!==label) {
      run({...mods,...other,...low},label+' then '+name);
      combined++;
    }
  }
  for(const [i,[a,n]] of options.entries()) {
    for(const [b,m] of options.slice(i+1)) if(a!==b) {
      run({[a]:n,[b]:m,...low},a+' + '+b);
      pairings++;
    }
  }
  return {parts:options.length,kits:kits.length,pairings,combined,tyre,ground,issues:[...issues]};
}"""


def main():
    counts = Counter()
    gaps, issues = {}, []
    with garage() as page:
        cars = sys.argv[1:] or page.evaluate("async()=>Object.keys((await import('./fleet.js')).fleetSpecs)")
        for car in cars:
            result = page.evaluate(AUDIT, car)
            for key in ('parts', 'kits', 'pairings', 'combined'):
                counts[key] += result[key]
            for key in ('ground', 'tyre'):
                gaps[key] = min(gaps.get(key, result[key]), result[key])
            issues.extend((car, issue) for issue in result.pop('issues'))
            print(car, result, flush=True)
    print(len(cars), 'cars,', dict(counts), 'minimum sampled gaps (mm)',
          {key: round(value * 1000, 1) for key, value in gaps.items()})
    assert counts['parts'] and not issues, issues[:30]


if __name__ == '__main__':
    main()
