"""Compare rendered exhaust audio at identical engine speed and noise seed."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    # Both Chromium and WebKit support suspending offline renders mid-pull.
    browser = (pw.webkit.launch() if os.getenv("ENGINE") == "webkit"
               else pw.chromium.launch(executable_path=os.getenv("CHROMIUM")))
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    results = page.evaluate("""async () => {
      const {engineSpec,createVoice,setVolume}=await import('/engine.js');
      const {systems}=await import('/exhaust.js');
      const rms=s=>Math.sqrt(s.reduce((sum,x)=>sum+x*x,0)/s.length);
      const diff=(a,b)=>rms(a.map((x,i)=>x-b[i]));
      async function sample(id,system,preview=true,tuned=false){
        const ctx=new OfflineAudioContext(1,12000,24000);
        const spec=engineSpec({id,mods:{system,engine:tuned?6:0}});
        // Hold combustion jitter and room noise constant between fittings.
        let seed=12345, voice, flashes=0;
        const random=Math.random;
        try {
          Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
          voice=createVoice(ctx,spec,()=>.4,{preview,flash:()=>flashes++});
        } finally { Math.random=random; }
        const rev=.91;
        voice.update(spec.idle+(spec.limit-spec.idle)*rev,rev,true,false,false);
        const pause=ctx.suspend(.37), result=ctx.startRendering();
        await pause;
        const pops=voice.lift(rev);
        if(tuned ? !pops||!flashes : pops||flashes||spec.overrun)
          throw Error('Unexpected overrun '+[id,system,tuned,pops,flashes]);
        voice.update(spec.idle,0,false,false,false);
        await ctx.resume();
        const pcm=(await result).getChannelData(0);
        if(!pcm.every(x=>Math.abs(x)<1)) throw Error('Invalid PCM '+id);
        return pcm.slice(3600,8400); // Stable load before the throttle lift.
      }
      const results=[];
      for(const id of ['350z','mini','mustang']){
        const rows=systems(id);
        const fitted=[0,rows.findIndex(r=>r.source),rows.findIndex(r=>r.name==='Straight pipe')];
        if(fitted.includes(-1)) throw Error('Missing system '+id);
        const samples=[];
        for(const index of fitted){
          const pcm=await sample(id,index), level=rms(pcm);
          if(!(level>.01)) throw Error('Silent exhaust '+id);
          // Reject a gain-only change as well as identical output.
          for(const other of samples){
            const ref=rms(other);
            if(diff(pcm,other)<.002 || diff(pcm.map(x=>x/level),other.map(x=>x/ref))<.02)
              throw Error('Indistinguishable exhaust '+[id,index]);
          }
          samples.push(pcm);
        }
        if (!(rms(samples[2])>rms(samples[0])*1.06))
          throw Error('Straight pipe no louder than stock '+id);
        results.push([id,rows[fitted[1]].name,...samples.map(x=>rms(x).toFixed(4))]);
      }
      await sample('mustang',2,true,true);
      // Isolate the room bus. Preview should omit the meet's cheering.
      setVolume('engine',0);
      const shop=await sample('350z',0,true), meet=await sample('350z',0,false);
      if(!(rms(meet)>rms(shop) && diff(shop,meet)>.0001)) throw Error('Preview crowd');
      return results;
    }""")
    browser.close()
    server.shutdown()
    for car, name, stock, named, straight in results:
        print(f"{car} RMS {stock} stock, {named} {name}, {straight} straight pipe")
    print("Passed distinct exhaust PCM, engine-dependent pops and crowd-free preview.")
