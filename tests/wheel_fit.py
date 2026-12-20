"""Check tyre, shell and brake clearances with the actual garage builds.

Run python tests/wheel_fit.py [--service] [car ids ...] from the project root.
Use --service to check the extremes of Career race setup as well.
This samples the tread envelope, shell vertices, triangle centres and long edges.
"""
import os
import sys
from contextlib import contextmanager
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from body_fit import CATALOGUE, Local


AUDIT = """async ({id, service})=>{
  const api=await import('./studio.js');
  api.setup();
  const {build,vehicleSource,T}=api;
  const source=await vehicleSource(id), base=stockConfig('garage',id);
  const levels=Object.fromEntries(catalogues[id].parts.map(([k,,,options])=>[k,options.length]));
  const narrowest={tyre:Infinity,barrel:Infinity,spoke:Infinity,ground:Infinity};
  const point=new T.Vector3();
  let contactSite='';
  function check(model) {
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
      return {inverse,world:wheel.matrixWorld,half:wheel.userData.halfWidth,x:wheel.position.x,z:wheel.position.z};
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
        const gap=Math.max(edge,radius-R+roll);
        if(gap<narrowest.tyre) {
          narrowest.tyre=gap;
          contactSite=[o.userData.slot || o.userData.fleetPiece || o.name,
            point.clone().applyMatrix4(w.world).toArray().map(v=>v.toFixed(3))].join(' ');
        }
      }
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        test();
      }
      // Long liner triangles can cross the tread even with clear vertices.
      const tri=[new T.Vector3(),new T.Vector3(),new T.Vector3()], ix=o.geometry.index?.array;
      for(let i=0;i<(ix?.length??p.count);i+=3) {
        for(let j=0;j<3;j++)
          tri[j].fromBufferAttribute(p,ix?ix[i+j]:i+j).applyMatrix4(o.matrixWorld);
        if(tri.every(v=>v.y>2*R+.05)) continue;
        point.addVectors(tri[0],tri[1]).add(tri[2]).multiplyScalar(1/3);
        test();
        for(let j=0;j<3;j++) {
          const start=tri[j],end=tri[(j+1)%3];
          if(start.distanceToSquared(end)<.001) continue;
          for(let n=1;n<=3;n++) {
            point.lerpVectors(start,end,n*.25);
            test();
          }
        }
      }
    });
    for(const [key,gap] of Object.entries(narrowest))
      if(!Number.isFinite(gap)||gap<=0) throw Error(key+' clearance '+gap+(key==='tyre'?' at '+contactSite:''));
  }
  // Cycle through the current shop, including the widest tyres at maximum
  // lowering. Only some shells have optional bumper and arch panels.
  const keys=['wheels','tyres','brakes','rimSize','suspension'];
  const count=Math.max(...keys.map(k=>levels[k]||1));
  let checked=0;
  for(let i=0;i<count;i++) {
    const mods={...base.mods};
    for(const key of keys) if(levels[key]) mods[key]=i%levels[key];
    const extreme=i>=count-4;
    const panel=extreme?Math.min(2,i-count+4):Math.floor(i/3);
    for(const key of ['front','rear','skirts','fenders'])
      if(levels[key]) mods[key]=Math.min(panel,levels[key]-1);
    if(extreme) {
      for(const key of ['suspension','tyres','brakes','rimSize']) {
        if(!levels[key]) continue;
        const last=levels[key]-1;
        mods[key]=key==='suspension' ? Math.min(6,last) :
          key==='rimSize' && i===count-2 ? 0 : last;
      }
    }
    let original;
    const setups = [undefined];
    if (service) {
      for (const height of [-20,20]) for (const camber of [-3,0])
        setups.push({height,camber,rear:40});
    }
    for (const raceSetup of setups) {
      const model=build({...base,mods,raceSetup},source);
      try {
        check(model);
        const y=model.body.position.y;
        const widths=model.rotors.map(w=>w.userData.halfWidth*2000);
        if (!raceSetup) original={y,widths};
        else {
          if (raceSetup.height>0 && Math.abs(y-original.y-.02)>.0001)
            throw Error('Ride height did not rise 20 mm');
          if (raceSetup.height<0 && y>original.y+.0001)
            throw Error('Lowering raised the car');
          model.rotors.forEach((w,j)=>{
            const extra = w.position.z<0 ? raceSetup.rear : 0;
            if (Math.abs(widths[j]-original.widths[j]-extra)>.001)
              throw Error('Incorrect section width');
            const camber = -Math.sign(w.position.x)*w.rotation.z*180/Math.PI;
            if (Math.abs(camber-raceSetup.camber)>.001)
              throw Error('Incorrect wheel angle');
          });
        }
        checked++;
      }
      catch(error){throw Error(id+' wheel '+i+' '+JSON.stringify(raceSetup)+' '+error.message);}
      finally {model.dispose();}
    }
  }
  return {count:checked,narrowest};
}"""


@contextmanager
def garage():
    """Use production car data and geometry, exposed only in local test responses."""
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
        try:
            yield page
        finally:
            browser.close()
            server.shutdown()
    assert not errors, errors


def main():
    totals, gaps = 0, {}
    with garage() as page:
        cars = [a for a in sys.argv[1:] if a != '--service'] or page.evaluate('Object.keys(window.catalogues)')
        for car in cars:
            result = page.evaluate(AUDIT, {'id': car, 'service': '--service' in sys.argv})
            totals += result['count']
            for part, gap in result['narrowest'].items():
                gaps[part] = min(gaps.get(part, gap), gap)
            print(car, result['count'], 'setups', flush=True)
    assert totals
    print(len(cars), 'cars,', totals, 'setups. Minimum sampled gaps (mm)',
          {name: round(gap * 1000, 1) for name, gap in gaps.items()})


if __name__ == '__main__':
    main()
