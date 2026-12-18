"""Exercise actual stock, race and EV Web Audio graphs in offline Chromium."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    test = """async id => {
        const {engineSpec,motor,createVoice}=await import('/engine.js');
        const levels=[];
        if(engineSpec({id,mods:{exhaust:6}}).overrun!==0)throw Error("cosmetic pops "+id);
        for(const tuned of [false,true]){
            const spec=engineSpec({id,mods:tuned?{engine:5,turbo:4,exhaust:4,intake:2,ecu:3,manifold:2}:{}});
            const drive=motor(spec);
            const sr=44100,ctx=new OfflineAudioContext(2,3*sr,sr);
            const flashes=[];
            const v=createVoice(ctx,spec,()=>.4,{track:tuned,flash:(t,s)=>flashes.push([t,s])});
            v.update(drive.rpm,0,false,false,false);
            const a=ctx.suspend(.33),b=ctx.suspend(.73),c=ctx.suspend(1.55),d=ctx.suspend(2.42);
            const result=ctx.startRendering();
            await a;
            drive.advance(1.6,true);
            if(drive.rev<.93 || drive.rpm>spec.limit)throw Error('limiter '+id);
            v.update(drive.rpm,drive.rev,true,false,false,{gear:1,speed:12,spin:.8});
            await ctx.resume();
            await b;
            v.update(drive.rpm,drive.rev,true,false,false,{gear:2,speed:25,spin:0,nitrous:true});
            await ctx.resume();
            await c;
            const pops=v.lift(drive.rev);
            if(tuned&&!spec.electric ? pops<2||!flashes.length:pops!==0||flashes.length)throw Error('overrun '+id);
            if(flashes.some(([t,s])=>t<0||t>1||s<=0||s>1))throw Error("bad ignition envelope");
            drive.advance(3,false);
            if(drive.rpm!==spec.idle)throw Error('idle '+id);
            v.update(drive.rpm,0,false,false,false);
            await ctx.resume();
            await d;
            v.update(drive.rpm,0,false,false,true);
            await ctx.resume();
            const data=(await result).getChannelData(0);
            const rms=(a,b)=>Math.sqrt(data.slice(a*sr,b*sr).reduce((sum,s)=>sum+s*s,0)/((b-a)*sr));
            const peak=data.reduce((m,s)=>Math.max(m,Math.abs(s)),0);
            const idle=rms(.15,.31),full=rms(.87,1.48),muted=rms(2.8,3);
            if(!(peak<1 && full>idle && idle>.00001 && muted<.00001))throw Error([id,peak,full,idle,muted]);
            levels.push([peak,full,idle,pops].map(n=>n.toFixed(3)));
        }
        return levels;
    }"""
    cars = "c2 crz laguna rcz 406 mustang camaro challenger celica 350z e46 tt clk mini xk8 mgb corvette r33 m3 alpine vantage"
    families = "I3 I4 I5 I6 F4 F6 V6 V8 V10 V12 Rotary EV"
    for car in (cars + ' ' + families).split():
        print(car, page.evaluate(test, car), flush=True)
    page.evaluate("""async () => {
      const {engineSpec, raceAudio, motor}=await import('/engine.js');
      for(const id of ['rcz','r33','mustang','350z']) {
        const turbo=engineSpec({id,mods:{compressor:1,ecu:3}});
        const sc=engineSpec({id,mods:{compressor:2,ecu:3}});
        if(!turbo.turbo||!turbo.antiLag||sc.turbo||sc.antiLag||!sc.blower)throw Error('compressor swap');
        let reference;
        for(const hz of [8,15,30,60,90,120]) {
          const drive=motor(engineSpec({id}));
          let total=0;
          for(let i=0;i<7*hz;i++){
            const step=drive.advance(1/hz,true);
            total+=3/hz+9*step.load+16*step.rise;
          }
          reference??={score:total,rpm:drive.rpm};
          if(Math.abs(total-reference.score)>1e-6||drive.rpm!==reference.rpm)
            throw Error('Frame-dependent throttle on '+id+' at '+hz+'Hz');
        }
      }
      const contexts=[];
      window.AudioContext=class extends AudioContext { constructor(){ super();contexts.push(this) } };
      for(const enabled of [false,true]){
        const s=raceAudio({id:'r33',mods:{ecu:3},enabled});
        s.update({rpm:6000,throttle:1,gear:1,spin:.4,speed:12,boost:.7});
        s.pause();s.resume();
        s.update({rpm:5000,throttle:1,gear:2,speed:34,nitrous:true});
        s.close();
      }
      await new Promise(resolve=>setTimeout(resolve,100));
      if(contexts.length!==1||contexts[0].state!=='closed')throw Error('Race audio leak');
    }""")
    browser.close()
    server.shutdown()
    print('Passed vehicle voices, engine families, limiter physics, race lifecycle and settings')
