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
      for(const id of ['350z','mini','mustang','camaro','escort']){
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
    # Phase and gain alone cannot change the spectrum of a sustained tone.
    # Compare every pair on each engine using mono, RMS-normalised engine
    # orders. Two steady loads avoid giving a pipe credit for a single notch.
    spectra = page.evaluate("""async () => {
      const {engineSpec,createVoice,setVolume}=await import('/engine.js');
      const {systems}=await import('/exhaust.js');
      const {chassis}=await import('/physics.js');
      const {fleetRows}=await import('/fleet.js');
      setVolume('engine',1);
      setVolume('ambience',0);
      const sr=24000, distances=[], factory={};
      let peak=0, count=0;
      function spectrum(mono,rpm) {
        const energy=mono.reduce((sum,x)=>sum+x*x,0);
        if (!(energy>.1)) throw Error("Silent engine at "+rpm);
        const result=[];
        let tonal=0;
        // Goertzel analysis at exact multiples of the four-stroke cycle.
        // Both RPMs fit a whole number of cycles in the 200 ms window.
        for(let hz=rpm/120;hz<=4000;hz+=rpm/120) {
          const c=2*Math.cos(2*Math.PI*hz/sr);
          let a=0,b=0;
          for(let i=0;i<mono.length;i++){
            const x=mono[i]+c*a-b;
            b=a;
            a=x;
          }
          const power=2*(a*a+b*b-c*a*b)/(energy*mono.length);
          result.push(Math.sqrt(power));
          tonal+=power;
        }
        result.push(Math.sqrt(Math.max(0,1-tonal)));
        return result;
      }
      const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))/Math.SQRT2;
      for(const id of Object.keys(chassis)){
        const previous=[];
        for(const [system,row] of systems(id).entries()){
          const spec=engineSpec({id,mods:{system}});
          const ctx=new OfflineAudioContext(1,.88*sr,sr);
          let seed=12345,voice;
          const original=Math.random;
          try {
            Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
            voice=createVoice(ctx,spec,()=>.4,{preview:true});
          } finally { Math.random=original; }
          const hold=rpm=>voice.update(rpm,(rpm-spec.idle)/(spec.limit-spec.idle),1,false,false);
          hold(3000);
          const pause=ctx.suspend(.44),rendered=ctx.startRendering();
          await pause;
          hold(4800);
          await ctx.resume();
          const mono=(await rendered).getChannelData(0);
          peak=mono.reduce((m,x)=>Math.max(m,Math.abs(x)),peak);
          const curve=[
            ...spectrum(mono.subarray(.23*sr,.43*sr),3000),
            ...spectrum(mono.subarray(.67*sr,.87*sr),4800)
          ];
          if(!system) factory[id]=curve;
          for(const [i,other] of previous.entries()){
            const d=distance(curve,other);
            if(!(d>.18)) throw Error("Similar timbre "+[id,i,row.name,d]);
            distances.push(d);
          }
          previous.push(curve);
          count++;
        }
      }
      if(!(peak<=.934))throw Error("Exhaust headroom "+peak);
      // Include engines sharing a layout and induction type.
      for(const group of [fleetRows.map(row=>row[0]),['mini','alpine','tt'],['camaro','corvette','mustang','m3','vantage'],
                          ['r33','e46','m3touring'],['350z','challenger','rs4'],['celica','escort'],
                          ['trx','trackhawk','temerario','lc500'],['812','f12','v12vantage'],
                          ['golfr','tt','mini','alpine']]){
        for(const a of group)for(const b of group)if(a<b)
          if(!(distance(factory[a],factory[b])>.19)) throw Error("Similar engines "+[a,b]);
      }
      distances.sort((a,b)=>a-b);
      return {count,pairs:distances.length,peak,min:distances[0],median:distances[distances.length>>1]};
    }""")
    print("Mono spectra at 3000 and 4800 rpm", spectra)
    browser.close()
    server.shutdown()
    for car, name, stock, named, straight in results:
        print(f"{car} RMS {stock} stock, {named} {name}, {straight} straight pipe")
    print("Passed distinct exhaust PCM, engine-dependent pops and crowd-free preview.")
