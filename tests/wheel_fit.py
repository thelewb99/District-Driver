"""Check tyre, shell and brake clearances with the actual garage builds.

Run python tests/wheel_fit.py [car ids ...] from the project root.
This samples the tread envelope and shell vertices and long edges.
"""
import os
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from body_fit import CATALOGUE, Local


AUDIT = """async id=>{
  const api=await import('./studio.js');
  api.setup();
  const {build,vehicleSource,T}=api;
  const source=await vehicleSource(id), base=stockConfig('garage',id);
  const levels=Object.fromEntries(catalogues[id].parts.map(([k,,,options])=>[k,options.length]));
  const narrowest={tyre:Infinity,barrel:Infinity,spoke:Infinity,ground:Infinity};
  const point=new T.Vector3();
  function check(model, edges) {
    model.scene.updateMatrixWorld(true);
    if (model.rotors.length!==4) throw Error('Expected four wheels');
    const wheels=model.rotors.map(wheel=>{
      const side=Math.sign(wheel.position.x), inverse=wheel.matrixWorld.clone().invert();
      const tread=wheel.children[0].geometry.attributes.position;
      const spokes=wheel.children.find(o=>o.userData.spoke).geometry.attributes.position;
      // The first bead is 3 mm below the rim. Allow 13 mm for the barrel.
      const bore=tread.getY(0)+.003-.013;
      let contact=Infinity, caliper=-Infinity;
      for(let i=0;i<tread.count;i++)
        contact=Math.min(contact,point.fromBufferAttribute(tread,i).applyMatrix4(wheel.matrixWorld).y);
      if(!(Math.abs(contact)<.001)) throw Error('Wheel contact height '+contact);
      wheel.userData.carrier.traverse(o=>{
        if(!o.isMesh) return;
        const p=o.geometry.attributes.position, relative=inverse.clone().multiply(o.matrixWorld);
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(relative);
          narrowest.barrel=Math.min(narrowest.barrel,bore-Math.hypot(point.y,point.z));
          caliper=Math.max(caliper,side*point.x);
        }
      });
      for(let i=0;i<spokes.count;i++)
        narrowest.spoke=Math.min(narrowest.spoke,side*spokes.getX(i)-caliper);
      return {inverse,half:wheel.userData.halfWidth,x:wheel.position.x,z:wheel.position.z};
    });
    const R=model.R;
    model.body.traverseVisible(o=>{
      if(!o.isMesh) return;
      const p=o.geometry.attributes.position;
      const test=()=>{
        narrowest.ground=Math.min(narrowest.ground,point.y);
        if(point.y>2*R+.05 || Math.abs(point.x)<.43) return;
        const w=wheels.find(w=>w.x*point.x>0 && w.z*point.z>0);
        if(!w || Math.abs(point.x-w.x)>w.half+.03 || Math.abs(point.z-w.z)>R+.035) return;
        point.applyMatrix4(w.inverse);
        const radius=Math.hypot(point.y,point.z);
        if(radius<R-.065) return; // Ignore brake, hub and suspension details.
        // The outer 21 mm of the tread is a rounded shoulder.
        const edge=Math.abs(point.x)-w.half;
        const roll=Math.min(.005,Math.max(0,edge+.021)*.56)+Math.max(0,edge+.012)*1.5;
        narrowest.tyre=Math.min(narrowest.tyre,Math.max(edge,radius-R+roll));
      }
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        test();
      }
      if(!edges) return;
      // Long liner triangles can cross the tread even with clear vertices.
      const end=new T.Vector3(), ix=o.geometry.index?.array;
      for(let i=0;i<(ix?.length??p.count);i++) {
        const j=i%3===2?i-2:i+1;
        point.fromBufferAttribute(p,ix?ix[i]:i);
        end.fromBufferAttribute(p,ix?ix[j]:j);
        if(point.distanceToSquared(end)<.004) continue;
        point.lerp(end,.5).applyMatrix4(o.matrixWorld);
        test();
      }
    });
    for(const [key,gap] of Object.entries(narrowest))
      if(!Number.isFinite(gap)||gap<=0) throw Error(key+' clearance '+gap);
  }
  // Cycle through every rim and suspension setting. Also check air ride at
  // maximum offset with both the largest rims and a tall, upright tyre.
  const keys=['wheels','tyres','pads','brakes','profile','camber','rimSize','fitment','suspension'];
  const count=Math.max(...keys.map(k=>levels[k]));
  for(let i=0;i<count;i++) {
    const mods={...base.mods};
    for(const key of keys) mods[key]=i%levels[key];
    const extreme=i>=count-4;
    const panel=extreme?Math.min(2,i-count+4):Math.floor(i/3);
    for(const key of ['front','rear','skirts','fenders']) mods[key]=Math.min(panel,levels[key]-1);
    if(extreme) {
      const tall=i===count-2;
      Object.assign(mods,{suspension:6,tyres:5,fitment:3,brakes:7,
        profile:tall?1:3,camber:tall?0:3,rimSize:tall?0:3});
    }
    const model=build({...base,mods},source);
    try {check(model,i===0 || extreme);}
    catch(error){throw Error(id+' wheel '+i+' '+error.message);}
    finally {model.dispose();}
  }
  return {count,narrowest};
}"""


def main():
    totals, gaps, errors = 0, {}, []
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
        cars = sys.argv[1:] or page.evaluate('Object.keys(window.catalogues)')
        for car in cars:
            result = page.evaluate(AUDIT, car)
            totals += result['count']
            for part, gap in result['narrowest'].items():
                gaps[part] = min(gaps.get(part, gap), gap)
            print(car, result['count'], 'setups', flush=True)
        browser.close()
        server.shutdown()
    assert totals and not errors, errors
    print(len(cars), 'cars,', totals, 'setups. Minimum sampled gaps (mm)',
          {name: round(gap * 1000, 1) for name, gap in gaps.items()})


if __name__ == '__main__':
    main()
