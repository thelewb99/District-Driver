"""Check fitted front seat geometry against the actual roof, doors and glass.
Run python tests/cabin_fit.py [car ids ...] from the game root.
This exercises the rendered meshes. It cannot check the likeness of a cabin.
"""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys

from playwright.sync_api import sync_playwright
from body_fit import CATALOGUE, Local


AUDIT = """async id => {
  const {build,vehicleSource,T,setup}=await import('./studio.js');
  setup();
  const stock=stockConfig('garage',id), source=await vehicleSource(id);
  const colours={...stock.colors,seat:'#cb3521',trim:'#ba9c55'};
  const obstacles=new Set(['doors','roof','glass','body','fenders']);
  // Test in world coordinates. Each bounding cell is 10 cm across.
  function triangles(obj, visit) {
    const p=obj.geometry.attributes.position;
    const idx=obj.geometry.index?.array;
    const v=[];
    for (let i=0;i<p.count;i++)
      v.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld));
    for(let i=0;i<(idx?.length??p.count);i+=3) {
      const a=v[idx?idx[i]:i], b=v[idx?idx[i+1]:i+1], c=v[idx?idx[i+2]:i+2];
      const min=new T.Vector3().copy(a).min(b).min(c).multiplyScalar(10).floor();
      const max=new T.Vector3().copy(a).max(b).max(c).multiplyScalar(10).floor();
      if(!Number.isFinite(min.x+min.y+min.z+max.x+max.y+max.z)) throw Error(id+' invalid geometry');
      const face={a,b,c,slot:obj.userData.slot};
      for(let x=min.x;x<=max.x;x++)
        for(let y=min.y;y<=max.y;y++)
          for(let z=min.z;z<=max.z;z++) visit(x*10000+y*100+z,face);
    }
  }
  const d=new T.Vector3(), u=new T.Vector3(), v=new T.Vector3(), p=new T.Vector3(),
        t=new T.Vector3(), q=new T.Vector3();
  function crossing(a,b,f) {
    d.subVectors(b,a); u.subVectors(f.b,f.a); v.subVectors(f.c,f.a);
    p.crossVectors(d,v);
    const det=u.dot(p);
    if(Math.abs(det)<1e-12) return false;
    t.subVectors(a,f.a);
    const s=t.dot(p)/det;
    if(s<0||s>1) return false;
    q.crossVectors(t,u);
    const r=d.dot(q)/det;
    if(r<0||r+s>1) return false;
    const dist=v.dot(q)/det;
    return dist>0 && dist<1;
  }
  const edges=(f,g)=>crossing(f.a,f.b,g)||crossing(f.b,f.c,g)||crossing(f.c,f.a,g);
  const issues=[];
  for(const seats of [0,1,2]){
    const model=build({...stock,colors:colours,mods:{...stock.mods,seats}},source);
    model.scene.updateMatrixWorld(true);
    const groups=model.body.children.filter(o=>o.name==='Fitted front seats');
    const factory=model.body.children.filter(o=>o.userData.slot==='seat'&&o.visible);
    if(groups.length+Number(factory.length>0)!==1 || (seats&&factory.length))
      throw Error(id+' incorrect seat count');
    const cells=new Map();
    if(groups.length) {
      for(const mesh of model.body.children)
        if(mesh.visible && mesh.isMesh && obstacles.has(mesh.userData.slot))
          triangles(mesh,(k,f)=>{
            if(!cells.has(k)) cells.set(k,[]);
            cells.get(k).push(f);
          });
      groups[0].traverseVisible(mesh=>{
        if(!mesh.isMesh) return;
        triangles(mesh,(k,f)=>{
          for(const g of cells.get(k)||[]) {
            if(edges(f,g)||edges(g,f)){
              if(!issues.some(r=>r[0]===seats && r[1]===g.slot))
                issues.push([seats,g.slot,f.a.toArray().map(n=>+n.toFixed(3))]);
              break;
            }
          }
        });
      });
    }
    model.dispose();
  }
  return issues;
}"""


def main():
    errors = []
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        page = browser.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        src = Path('index.html').read_text(encoding='utf8')
        pos = src.rindex('render();')
        index = src[:pos] + CATALOGUE + src[pos+9:]
        studio = Path('studio.js').read_text(encoding='utf8') + '\nexport {build,vehicleSource,setup,T};\n'
        page.route('**/index.html', lambda r: r.fulfill(body=index, content_type='text/html'))
        page.route('**/studio.js*', lambda r: r.fulfill(body=studio, content_type='text/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        assert not errors, errors
        cars = sys.argv[1:] or page.evaluate('Object.keys(window.catalogues)')
        for car in cars:
            issues = page.evaluate(AUDIT, car)
            if issues:
                errors.append((car, issues))
                print(car, issues, flush=True)
        browser.close()
        server.shutdown()
    assert cars and not errors, errors
    print(len(cars), 'cars passed all three front seat settings.')


if __name__ == '__main__':
    main()
