"""Render header and exhaust combinations with the production Web Audio graph.

Run python tests/header_audio.py [--all | car ids ...] from the repository root.
The default covers the added fleet and representative older engines.
Set ENGINE=webkit to repeat in WebKit. CHROMIUM and WEBKIT override browser paths.
"""
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


AUDIT = """async id=>{
  const {engineSpec,createVoice,setVolume}=await import('/engine.js');
  const {systems}=await import('/exhaust.js');
  const {headers}=await import('/headers.js');
  const {fleetRows}=await import('/fleet.js');
  const fleet=fleetRows.some(([key])=>key===id);
  setVolume('engine',1);
  for(const k of ['effects','ambience','music','crowd']) setVolume(k,0);
  const sr=24000, counts={}, minimum={}, problems=[];
  let peak=0, renders=0;

  // A 200 ms window contains complete 720 degree cycles at both speeds.
  // Compare the magnitudes of the firing harmonics after removing gain.
  // Include the remaining energy as a separate band for broadband noise.
  function spectrum(pcm,rpm) {
    const energy=pcm.reduce((sum,x)=>sum+x*x,0);
    if(!(energy/pcm.length>1e-4)) throw Error('Silent output '+[id,rpm]);
    const bands=[];
    let tonal=0;
    for(let hz=rpm/120;hz<=4000;hz+=rpm/120) {
      const c=2*Math.cos(2*Math.PI*hz/sr);
      let a=0,b=0;
      for(let i=0;i<pcm.length;i++) {
        const next=pcm[i]+c*a-b;
        b=a;
        a=next;
      }
      const power=2*(a*a+b*b-c*a*b)/(energy*pcm.length);
      tonal+=power;
      bands.push(Math.sqrt(Math.max(0,power)));
    }
    bands.push(Math.sqrt(Math.max(0,1-tonal)));
    return bands;
  }
  async function render(spec,initial=spec) {
    const ctx=new OfflineAudioContext(1,sr,sr);
    const original=Math.random;
    let seed=12345;
    try {
      // Make jitter and combustion noise identical across installations.
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const voice=createVoice(ctx,initial,Math.random,{preview:true});
      const hold=rpm=>voice.update(rpm,(rpm-spec.idle)/(spec.limit-spec.idle),1,false,false);
      hold(3000);
      const pause=ctx.suspend(.5), done=ctx.startRendering();
      await pause;
      if(initial!==spec && !voice.setSpec(spec)) throw Error('Rejected live change '+id);
      hold(4800);
      await ctx.resume();
      const pcm=(await done).getChannelData(0);
      peak=pcm.reduce((p,x)=>Math.max(p,Math.abs(x)),peak);
      if(!(peak<.94)) throw Error('Invalid PCM or clipped output '+[id,peak]);
      renders++;
      return [spectrum(pcm.subarray(.28*sr,.48*sr),3000),
              spectrum(pcm.subarray(.78*sr,.98*sr),4800)];
    } finally { Math.random=original; }
  }
  const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  function compare(kind,label,a,b,threshold) {
    const distances=a.map((bands,k)=>distance(bands,b[k]));
    const d=Math.hypot(...distances)/Math.sqrt(distances.length);
    counts[kind]=(counts[kind]||0)+1;
    minimum[kind]=Math.min(minimum[kind]??Infinity,d);
    if(!(d>threshold)) problems.push([kind,label,d]);
  }

  const cases=[['factory',{}]];
  if(id==='350z') cases.push(['2JZ',{swap:'jz'}],['turbo',{compressor:1,turbo:5}]);
  let factory;
  for(const [name,mods] of cases) {
    const rows=systems(id,mods);
    const branded=rows.flatMap((row,i)=>row.source?[i]:[]).slice(0,2);
    if(branded.length<(fleet?2:1)) throw Error('Missing branded systems '+id);
    const pipes=[0,...branded], previous=[];
    const build=(system,manifold)=>engineSpec({id,mods:{...mods,system,manifold}});
    for(const system of pipes) {
      const samples=[], heads=headers(id,{...mods,system});
      if(heads.length!==5) throw Error('Expected factory and four headers '+[id,name]);
      for(let h=0;h<heads.length;h++) {
        const spec=build(system,h);
        if(spec.header?.index!==h || spec.header.grade!==heads[h].grade ||
           spec.header.shape!==heads[h].shape || spec.header.turbo!==spec.turbo ||
           spec.exhaustName!==rows[system].name || spec.voiceId!==(mods.swap||id) ||
           (name==='turbo' && !spec.turbo)) throw Error('Wrong build '+[id,name,system,h]);
        const current=await render(spec);
        // Hold the exhaust fixed when comparing headers and vice versa.
        samples.forEach((other,i)=>compare('header',[name,system,i,h],other,current,.08));
        previous.forEach((other,i)=>compare('exhaust',[name,h,pipes[i],system],other[h],current,.10));
        if(name!=='factory' && !system) compare('conversion',[name,h],factory[h],current,.04);
        samples.push(current);
      }
      previous.push(samples);
    }
    if(name==='factory') factory=previous[0];
    // Change a running preview at the RPM transition. Compare its settled
    // second interval with the unchanged build in the identical RPM sweep.
    const header=await render(build(0,4),build(0,0));
    const pipe=await render(build(pipes[1],4),build(0,4));
    if(distance(header[0],previous[0][0][0])>.005 || distance(pipe[0],previous[0][4][0])>.005)
      throw Error('Inconsistent preview before the switch '+[id,name]);
    compare('liveHeader',name,[header[1]],[previous[0][0][1]],.04);
    compare('liveExhaust',name,[pipe[1]],[previous[0][4][1]],.05);
  }
  return {renders,peak,counts,minimum,problems};
}"""


def main():
    engine = os.getenv('ENGINE', 'chromium')
    renders, peak, counts, minimum, failures = 0, 0, {}, {}, []
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        launch = {'webkit': pw.webkit, 'chromium': pw.chromium}[engine]
        browser = launch.launch(executable_path=os.getenv(engine.upper()))
        page = browser.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/engine.js')
        cars = sys.argv[1:]
        if cars == ['--all']:
            cars = page.evaluate("async()=>Object.keys((await import('/physics.js')).chassis)")
        elif not cars:
            fleet = page.evaluate("async()=> (await import('/fleet.js')).fleetRows.map(([id])=>id)")
            cars = [*fleet, '350z', 'mustang', 'mini', 'r33', 'c2', 'camaro']
        for car in cars:
            result = page.evaluate(AUDIT, car)
            renders += result['renders']
            peak = max(peak, result['peak'])
            for kind, n in result['counts'].items():
                counts[kind] = counts.get(kind, 0) + n
                d = result['minimum'][kind]
                minimum[kind] = min(minimum.get(kind, d), d)
            failures.extend((car, *case) for case in result['problems'])
            print(car, {k: round(v, 4) for k, v in result['minimum'].items()},
                  len(result['problems']), 'failures', flush=True)
        browser.close()
        server.shutdown()
    print(engine, renders, 'renders, peak', round(peak, 4), 'comparisons', counts)
    print('Minimum spectral distances', {k: round(v, 4) for k, v in minimum.items()})
    assert renders and not failures, sorted(failures, key=lambda x: x[-1])[:20]


if __name__ == '__main__':
    main()
