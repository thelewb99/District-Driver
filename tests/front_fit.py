"""Check the number of splitter blades, the mounting seam and wheel clearance."""
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from body_fit import CATALOGUE, Local

AUDIT = """async id => {
  const {setup, vehicleSource, build, T} = await import('./studio.js');
  setup();
  const base = stockConfig('garage', id), source = await vehicleSource(id);
  const choices = Object.fromEntries(catalogues[id].parts.map(([k,,,names]) => [k,[...names.keys()]]));
  const errors = [];
  let builds=0, blades=0, lowest=Infinity, wheelGap=Infinity, seats=0;
  const point = new T.Vector3();

  // Slice the bumper at twelve stations across each new blade. A mounting
  // return has to reach the underside of the shell at each station.
  function sections(shell, wheelEnd) {
    const lines=[];
    for (const o of shell) {
      if (!o.isMesh) continue;
      const attr=o.geometry.attributes.position, ix=o.geometry.index?.array;
      const vertices=new Array(attr.count);
      for(let i=0;i<attr.count;i++){
        point.fromBufferAttribute(attr,i).applyMatrix4(o.matrix);
        if(point.z>wheelEnd && point.y<.55) vertices[i]=point.clone();
      }
      for (let i=0;i<(ix?.length??attr.count);i+=3) {
        for(let j=0;j<3;j++){
          const s=i+j,t=i+(j+1)%3;
          const a=vertices[ix?ix[s]:s], b=vertices[ix?ix[t]:t];
          if(a && b && a.x!==b.x) lines.push(a.x<b.x ? [a,b] : [b,a]);
        }
      }
    }
    return lines;
  }

  function seated(lines, part, station) {
    const attr=part.geometry.attributes.position, {steps,ring}=part.userData.blade;
    const start=Math.round(steps*(station+.5)/12)*(ring+1);
    const x=attr.getX(start)+.000003;
    for(const [a,b] of lines) {
      if (x<a.x || x>b.x) continue;
      const t=(x-a.x)/(b.x-a.x);
      const y=a.y+(b.y-a.y)*t, z=a.z+(b.z-a.z)*t;
      if(y>.4) continue;
      for(let j=start+1;j<=start+ring-5;j++){
        const z0=attr.getZ(j), z1=attr.getZ(j+1);
        if(z<z1-.001 || z>z0+.001) continue;
        const upper=attr.getY(j)+(attr.getY(j+1)-attr.getY(j))*(z-z0)/(z1-z0||1);
        if(y<=upper+.0005) return true;
      }
    }
    return false;
  }
  for(const front of choices.front) for(const fenders of choices.fenders) {
    let lines;
    for(const splitter of choices.splitter){
      const mods={...base.mods,front,splitter,fenders,suspension:fenders?6:0};
      const model=build({...base,mods},source);
      model.scene.updateMatrixWorld();
      const {pieces, shell, wheelEnd}=model.body.userData.fitAudit;
      const mains=pieces.filter(o=>o.userData.blade);
      const expected=!splitter ? 0 : id==='m3' && splitter===1 ? 2 : 1;
      const label=[front,fenders,splitter];
      if(mains.length!==expected || (!splitter && pieces.length))
        errors.push([label,'blade count',mains.length,expected]);
      if(splitter) lines ??= sections(shell,wheelEnd);
      for(const part of mains){
        blades++;
        for(let i=0;i<12;i++){
          if(seated(lines,part,i)) seats++;
          else errors.push([label,'unsupported station',i]);
        }
      }
      for(const part of pieces){
        const p=part.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(part.matrixWorld);
          lowest=Math.min(lowest,point.y);
          wheelGap=Math.min(wheelGap,point.z-wheelEnd);
        }
      }
      builds++;
      model.dispose();
    }
  }
  if (!(lowest>=.0145 && wheelGap>.02)) errors.push(['clearance',lowest,wheelGap]);
  return {builds,blades,seats,errors};
}"""


def main():
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        page = browser.new_page()
        index = Path('index.html').read_text(encoding='utf8')
        pos = index.rindex('render();')
        index = index[:pos] + CATALOGUE + index[pos+9:]
        studio = Path('studio.js').read_text(encoding='utf8')
        edits = {
            'const hull = body.children.filter(': '''
              const fitAudit = body.userData.fitAudit = {
                shell:body.children.slice(), wheelEnd:axles[0]+R
              };''',
            'if (m.splitter) fitSplitter(m.splitter);': 'const startBlade=body.children.length;',
            '// One valance carries': 'fitAudit.pieces=body.children.slice(startBlade);',
            'const g = mesh.geometry,': '''
              if (key === "splitter" && count>=24)
                mesh.userData.blade={steps:count,ring:outline.length};''',
        }
        for marker, extra in edits.items():
            assert studio.count(marker) == 1, marker
            studio = studio.replace(marker, extra + '\n' + marker)
        studio += '\nexport {build,vehicleSource,setup,T};\n'
        page.route('**/index.html', lambda r: r.fulfill(body=index, content_type='text/html'))
        page.route('**/studio.js*', lambda r: r.fulfill(body=studio, content_type='text/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        builds = blades = seats = 0
        errors = []
        for car in page.evaluate('Object.keys(window.catalogues)'):
            result = page.evaluate(AUDIT, car)
            builds += result['builds']
            blades += result['blades']
            seats += result['seats']
            if result['errors']:
                errors.append((car, result['errors'][:5]))
                print(errors[-1], flush=True)
        browser.close()
        server.shutdown()
    print(builds, 'builds,', blades, 'blades,', seats, 'seated samples', flush=True)
    assert blades and seats == blades * 12 and not errors, errors


if __name__ == '__main__':
    main()
