"""Compare actual C2 exhaust signals, tailpipe events and other engine modes."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    options = {"executable_path": os.getenv("CHROMIUM")} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    rows = page.evaluate("""async () => {
      const {engineSpec,createVoice,meetAudio,motor}=await import('/engine.js');
      const {FLEET}=await import('/fleet-profiles.js');
      const check=(ok,msg)=>{if(!ok) throw Error(msg)};
      const rate=44100, results=[];
      // Compare matching free-rev lifts with and without the C2 ignition map.
      // A flash alone, a clipped signal or an inaudible bang should fail.
      async function pull(config,c2){
        let seed=315, voice;
        const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
        const ctx=new OfflineAudioContext(1,rate,rate), spec=engineSpec(config), sparks=[];
        const original=Math.random;
        try {
          Math.random=random;
          voice=createVoice(ctx,spec,()=>.43,{c2,live:true,flash:(t,k)=>sparks.push([t,k])});
        } finally { Math.random=original; }
        const rev=.95;
        voice.update(spec.idle+(spec.limit-spec.idle)*rev,rev,true,false,false);
        const pause=ctx.suspend(.4), output=ctx.startRendering();
        await pause;
        const t=ctx.currentTime, count=voice.lift(rev);
        check(count===sparks.length,'Mismatch on '+config.id);
        check(voice.lift(rev)===0, 'Duplicate lift');
        voice.update(spec.idle,0,false,false,false);
        await ctx.resume();
        const data=(await output).getChannelData(0);
        check(data.every(x=>Math.abs(x)<.94),'Clip or invalid signal');
        return {data,t,sparks};
      }
      for(const id of ['mustang','350z','r33','mini']){
        const stock=await pull({id},false), c2=await pull({id},true);
        check(!stock.sparks.length && c2.sparks.length===2,id+' stock lift');
        const impulse=c2.data.map((x,i)=>x-stock.data[i]);
        const rms=(a,b)=>{
          const pcm=impulse.slice(Math.round(a*rate),Math.round(b*rate));
          return Math.sqrt(pcm.reduce((v,x)=>v+x*x,0)/pcm.length);
        };
        const start=c2.t+c2.sparks[0][0], level=rms(start,start+.045);
        check(rms(start-.05,start)<1e-4 && level>.015,id+' pop out of sync '+level);
        const tuned=await pull({id,mods:{system:2,engine:6,ecu:3}},true);
        check(tuned.sparks.length>=3 && tuned.sparks[0][1]>c2.sparks[0][1],id+' tuned response');
        results.push([id,level,c2.sparks.length,tuned.sparks.length]);
      }
      // Check an assistive blip, sustained limiter bounce and a hard lift for
      // every stock and swap engine with no AudioContext or sound permissions.
      const configs=[...Object.keys(FLEET).map(id=>({id})),{id:'EV'}];
      for(const config of configs){
        if(['k20','ls','s85','jz'].includes(config.id)){config.swap=config.id;config.id='350z'}
        const spec=engineSpec(config), drive=motor(spec), flashes=[];
        const sound=meetAudio(spec,{c2:true,flash:(t,k)=>flashes.push([t,k])});
        sound.pause();
        check(!sound.lift(.1),'Idle flame');
        drive.advance(.37,true);
        const blip=sound.lift(drive.rev);
        check(spec.electric ? blip===0 : blip===1,'Blip '+spec.voiceId);
        for(let i=0;i<200;i++){
          drive.advance(1/60,true);
          sound.update(drive.rpm,drive.rev,true,drive.cut,true);
        }
        check(spec.electric ? !flashes.length : flashes.length===2,'Limiter '+spec.voiceId);
        check(flashes.every(([t,k])=>t>=0&&t<.55&&k>0&&k<=1),'Invalid ignition event');
        sound.close();
        check(!sound.lift(1),'Closed meet leaked flames');
      }
      const c=new OfflineAudioContext(1,1024,rate), spec=engineSpec({id:'350z'});
      for(const options of [{track:true},{preview:true},{dyno:true},{c2:true}]){
        const flashes=[], v=createVoice(c,spec,()=>.4,{...options,flash:t=>flashes.push(t)});
        v.update(spec.limit,1,true,true,false);
        v.lift(1);
        check(flashes.length===(options.c2?3:0),'Leaked or missing stock flames '+JSON.stringify(options));
      }
      return results;
    }""")
    for car, level, stock, tuned in rows:
        print(engine, car, "ignition RMS", round(level, 4), "stock", stock, "tuned", tuned)
    browser.close()
    server.shutdown()
