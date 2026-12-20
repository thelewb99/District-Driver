"""Exercise every body option, package and bumper/aero pairing on the shipping 3D models.

From the repository root run python tests/body_fit.py [car ids ...].
Set ROLE=player or ROLE=meet to exercise those builds instead of the garage.
The contact check catches broad gaps between added panels and the body.
It does not certify every triangle intersection or artistic likeness.
"""
import os
import sys
import time
from collections import Counter
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Local(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Keep the real catalogue, stock indices, imports, renderer and save defaults.
# Expose them only in the local browser's responses, never in a release.
CATALOGUE = """
window.legacyBodies = vehicles.map(([id]) => id).filter(id => !fleetSpecs[id]);
window.catalogues = Object.fromEntries(vehicles.map(([id]) => [id,vehicleCatalog(id)]));
window.stockConfig = (role,id) => config(null,role,id,newBuild(id));
"""

AUDIT = """async ([id,role,focus])=>{
  const api=await import('./studio.js');
  api.setup();
  const {build,vehicleSource,renderer,T}=api;
  const base=stockConfig(role,id), source=await vehicleSource(id);
  if (role==='meet') base.night=true;
  const {parts,kits}=catalogues[id];
  const rows=[], problems=[], counts={};
  const choices=Object.fromEntries(parts.map(([k,,,labels])=>[k,labels]));

  function add(group,label,mods) {
    if (focus && !focus.split(',').includes(group)) return;
    for (const [key,n] of Object.entries(mods))
      if (!choices[key]?.[n]) throw Error(id+' '+label+' unknown part '+key+' '+n);
    rows.push({group,label,mods});
    counts[group]=(counts[group]||0)+1;
  }
  for (const [key,,category,labels] of parts) {
    if (category!=='body') continue;
    labels.forEach((name,i)=>{
      if (base.mods[key]!==i) add(key,name,{[key]:i});
    });
  }
  kits.forEach(([name,,mods])=>add('kit',name,mods));
  // Stock-on-stock and the two single changes were already covered above.
  for (const [panel,lip] of [['front','splitter'],['rear','diffuser']]) {
    if (!choices[panel] || !choices[lip]) continue;
    choices[panel].forEach((name,i)=>choices[lip].forEach((trim,j)=>{
      if (i!==base.mods[panel] && j!==base.mods[lip])
        add(panel+'+'+lip,name+' + '+trim,{[panel]:i,[lip]:j});
    }));
  }

  // The same viewpoint and lighting for all options of a part. Use the
  // software rasterizer to get repeatable depth and material comparisons.
  const w=288,h=168;
  renderer.setSize(w,h);
  const camera=new T.PerspectiveCamera(16,w/h,.01,40);
  function angle(key) {
    if (['diffuser','rear','rear+diffuser','exhaust','spoiler'].includes(key)) return 'rear';
    if (['hood','roof'].includes(key)) return 'top';
    if (['skirts','fenders','decal','fitment','camber','profile'].includes(key)) return 'side';
    return 'front';
  }
  function capture(model,view) {
    const a={front:.71,rear:2.45,side:1.24,top:.61}[view], e=view==='top'?.64:.17;
    const d=model.length*2.28,y=model.height*.49;
    camera.position.set(d*Math.sin(a)*Math.cos(e),y+d*Math.sin(e),d*Math.cos(a)*Math.cos(e));
    camera.lookAt(0,y,0);
    renderer.render(model.scene,camera);
    return renderer.domElement.getContext('2d').getImageData(0,0,w,h).data;
  }
  function different(a,b) {
    let changes=0;
    for(let i=0;i<a.length;i+=4){
      const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+
        Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3]);
      if (diff>=8 && ++changes>=4) return true;
    }
    return false;
  }

  // Compare added meshes with the car they are actually fitted to. Use
  // triangle bounds on the shell side, so a hollow boot or curved nose
  // cannot pass simply because the overall car boxes touch. Include supports
  // and endplates connected through other pieces of the assembly.
  function overlap(a,b) {
    const e=.012;
    return a[0]<=b[3]+e && a[3]+e>=b[0] && a[1]<=b[4]+e &&
      a[4]+e>=b[1] && a[2]<=b[5]+e && a[5]+e>=b[2];
  }
  function touches(mesh,box) {
    if (!overlap(mesh.box,box)) return false;
    const o=mesh.node, g=o.geometry, p=g.attributes.position, ix=g.index?.array;
    const pt=new T.Vector3();
    for (let i=0;i<(ix?.length??p.count);i+=3) {
      let x=99,y=99,z=99,X=-99,Y=-99,Z=-99;
      for (let j=i;j<i+3;j++) {
        pt.fromBufferAttribute(p,ix?ix[j]:j).applyMatrix4(o.matrixWorld);
        x=Math.min(x,pt.x);y=Math.min(y,pt.y);z=Math.min(z,pt.z);
        X=Math.max(X,pt.x);Y=Math.max(Y,pt.y);Z=Math.max(Z,pt.z);
      }
      if (overlap([x,y,z,X,Y,Z],box)) return true;
    }
    return false;
  }
  const originals=new Set();
  function validate(model,key,label) {
    const {body,length,width,height,scene}=model;
    const shell=[], added=[], panels=new Set();
    scene.updateMatrixWorld(true);
    const pt=new T.Vector3();
    scene.traverseVisible(node=>{
      if (!node.isMesh || !node.material.visible || node.userData.shadow || node.name==='LED pool') return;
      const g=node.geometry,{position:p,normal:n}=g.attributes;
      if (!p || !n || n.count!==p.count) throw Error(id+' invalid attributes '+label);
      const ix=g.index?.array;
      if ((ix?.length??p.count)%3) throw Error(id+' incomplete triangles '+label);
      // Imported materials sometimes share a vertex buffer. Their drawn
      // triangles must agree too before treating them as duplicate panels.
      let hash=p.count;
      if (ix) for(let i=0;i<ix.length;i++) {
        if (ix[i]>=p.count) throw Error(id+' invalid triangle '+label);
        hash=Math.imul(hash^ix[i],16777619);
      }

      let lowX=99,lowY=99,lowZ=99,highX=-99,highY=-99,highZ=-99;
      for (let i=0;i<p.count;i++) {
        pt.fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld);
        if (!Number.isFinite(pt.x+pt.y+pt.z+n.getX(i)+n.getY(i)+n.getZ(i)))
          throw Error(id+' nonfinite mesh '+label);
        lowX=Math.min(lowX,pt.x);highX=Math.max(highX,pt.x);
        lowY=Math.min(lowY,pt.y);highY=Math.max(highY,pt.y);
        lowZ=Math.min(lowZ,pt.z);highZ=Math.max(highZ,pt.z);
        hash=Math.imul(hash^Math.round(1e5*pt.x),16777619);
        hash=Math.imul(hash^Math.round(1e5*pt.y),16777619);
        hash=Math.imul(hash^Math.round(1e5*pt.z),16777619);
      }
      const box=[lowX,lowY,lowZ,highX,highY,highZ];
      if (Math.max(highX,-lowX)>width/2+.34 || highY>height+.48 ||
          Math.max(highZ,-lowZ)>length/2+.45 || lowY<-.035)
        throw Error([id,label,'out of bounds',box]);
      if (node.parent!==body || !p.count) return;
      const fingerprint=hash+':'+p.count+':'+(ix?.length??0);
      if (panels.has(fingerprint) && !originals.has(fingerprint))
        problems.push([label,'duplicate overlapping panels',box]);
      panels.add(fingerprint);
      if (key==='stock') originals.add(fingerprint);
      else if (model.body.userData.shell.has(node)) shell.push({box,node});
      else if (!originals.has(fingerprint)) added.push({box,node});
    });
    if (!['spoiler','front','splitter','rear','diffuser','skirts','mirrors',
          'hood','roof','front+splitter','rear+diffuser','fenders','kit'].includes(key)) return;
    // A ducktail must be bonded along the boot. A suspended wing would
    // touch the shell at its posts but leave a gap through the middle.
    const primary=added.find(m=>m.node.userData.aero)?.node;
    const kind=primary?.userData.aero;
    if (key==='spoiler' && !added.some(m=>m.node.userData.fleetPiece)) {
      const expected=/ducktail/i.test(label)?'ducktail':/boot lip|short roof lip/i.test(label)?'lip':
        /swan-neck/i.test(label)?'swan':/roof/i.test(label)?'roof':/GT wing/i.test(label)?'gt':null;
      if (expected && kind!==expected) problems.push([label,'unexpected spoiler shape',kind]);
    }
    if (['ducktail','lip','roof'].includes(kind)) {
      const p=primary.geometry.attributes.position, rows=new Map();
      for (let i=0;i<p.count;i++) {
        pt.fromBufferAttribute(p,i).applyMatrix4(primary.matrixWorld);
        const prev=rows.get(pt.x);
        if (!prev || pt.z>prev.z || (pt.z===prev.z && pt.y<prev.y)) rows.set(pt.x,pt.clone());
      }
      if (rows.size<9) problems.push([label,'insufficient leading-edge samples']);
      // Intersect a vertical line with the fitted shell at every leading
      // edge station. Keep the closest contact to avoid picking a radio
      // aerial over the roof. Only drawn indices contribute to the surface.
      const probes=[...rows.values()];
      const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
      for (const {node,box} of shell) {
        if (!probes.some(q=>overlap(box,[q.x,q.y,q.z,q.x,q.y,q.z]))) continue;
        const g=node.geometry, attr=g.attributes.position, ix=g.index?.array;
        const vertex=(v,i)=>v.fromBufferAttribute(attr,ix?ix[i]:i).applyMatrix4(node.matrixWorld);
        for(let i=0;i<(ix?.length??attr.count);i+=3) {
          vertex(a,i); vertex(b,i+1); vertex(c,i+2);
          const dx=b.x-a.x, dz=b.z-a.z, ex=c.x-a.x, ez=c.z-a.z;
          const det=dx*ez-dz*ex;
          if (Math.abs(det)<1e-12) continue;
          for (const q of probes) {
            if (q.seated || q.z<Math.min(a.z,b.z,c.z) || q.z>Math.max(a.z,b.z,c.z)) continue;
            const u=((q.x-a.x)*ez-(q.z-a.z)*ex)/det, v=((q.z-a.z)*dx-(q.x-a.x)*dz)/det;
            if (u< -1e-6 || v< -1e-6 || u+v>1.000001) continue;
            const gap=q.y-(a.y+(b.y-a.y)*u+(c.y-a.y)*v);
            if (gap>=-.012 && gap<=.002) q.seated=true;
          }
        }
        if (probes.every(q=>q.seated)) break;
      }
      const missed=probes.filter(q=>!q.seated);
      if (missed.length) problems.push([label,'unsupported lip edge',missed.length,missed[0].toArray()]);
    }
    if (!added.length) return;  // Some changes use only a material or stock deformation.
    const support=[];
    // Start with the largest pieces to avoid searching the entire shell
    // separately for the small pieces mounted on those parts.
    added.sort((a,b)=>b.node.geometry.attributes.position.count-a.node.geometry.attributes.position.count);
    let remaining=added;
    while (remaining.length) {
      const loose=remaining.filter(part=>{
        if (!support.some(m=>overlap(m.box,part.box)) &&
            !shell.some(m=>touches(m,part.box))) return true;
        support.push(part);
        return false;
      });
      if (loose.length===remaining.length) {
        problems.push([label,'isolated meshes',loose.length,loose[0].box.map(n=>+n.toFixed(3))]);
        break;
      }
      remaining=loose;
    }
  }

  const stock=build(base,source), photos={}, seen=new Map();
  validate(stock,'stock','Factory');
  for (const v of ['front','side','rear','top']) photos[v]=capture(stock,v);
  stock.dispose();
  for (const {group,label,mods} of rows) {
    const model=build({...base,mods:{...base.mods,...mods}},source);
    try {
      validate(model,group,label);
      const v=angle(group), image=capture(model,v);
      if (!different(image,photos[v])) problems.push([group,label,'unchanged from factory']);
      // A bumper with an added lip must differ from both items worn alone.
      const bank=['splitter','front+splitter'].includes(group)?'front':
        ['diffuser','rear+diffuser'].includes(group)?'rear':group;
      if (!seen.has(bank)) seen.set(bank,[]);
      const previous=seen.get(bank);
      for (const [name,pixels] of previous)
        if (!different(image,pixels)) problems.push([group,label,'matches',name]);
      previous.push([label,image]);
    } finally {model.dispose();}
  }
  return {problems,counts};
}"""


def main():
    role = os.getenv('ROLE', 'garage')
    focus = os.getenv('FOCUS', '')
    totals, errors = Counter(), []
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        page = browser.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        src = Path('index.html').read_text(encoding='utf8')
        pos = src.rindex('render();')
        index = src[:pos] + CATALOGUE + src[pos+9:]
        studio = Path('studio.js').read_text(encoding='utf8')
        marker = 'const hull = body.children.filter('
        assert marker in studio
        studio = studio.replace(marker, 'body.userData.shell = new Set(body.children); ' + marker)
        studio += '\nexport {build,vehicleSource,setup,T,renderer};\n'
        page.route('**/index.html', lambda r: r.fulfill(body=index, content_type='text/html'))
        page.route('**/studio.js*', lambda r: r.fulfill(body=studio, content_type='text/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        cars = sys.argv[1:] or page.evaluate('Object.keys(window.catalogues)')
        for car in cars:
            start = time.monotonic()
            result = page.evaluate(AUDIT, [car, role, focus])
            totals.update(result['counts'])
            for issue in result['problems']:
                errors.append((car, issue))
                print(car, *issue, flush=True)
            print(car, sum(result['counts'].values()), 'variants', round(time.monotonic()-start, 1), 's', flush=True)
        browser.close()
        server.shutdown()
    assert sum(totals.values()), 'No combinations tested'
    kits = totals.pop('kit', 0)
    pairs = totals.pop('front+splitter', 0) + totals.pop('rear+diffuser', 0)
    print(role, len(cars), 'cars,', sum(totals.values()), 'options,', kits, 'kits,', pairs, 'pairings', flush=True)
    assert not errors, errors


if __name__ == '__main__':
    main()
