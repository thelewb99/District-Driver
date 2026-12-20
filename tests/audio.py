"""Exercise actual stock, race and EV Web Audio graphs in offline Chromium or WebKit."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    # Both Chromium and WebKit support suspending offline renders mid-pull.
    browser = (pw.webkit.launch() if os.getenv("ENGINE") == "webkit"
               else pw.chromium.launch(executable_path=os.getenv("CHROMIUM")))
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
    cars = "c2 crz laguna rcz 406 mustang camaro challenger celica 350z e46 tt clk mini escort xk8 mgb corvette r33 m3 alpine vantage"
    # Verify the three live engine sources at the Web Audio boundary. Fitting a
    # different exhaust must leave the same three loops running.
    page.evaluate("""async cars => {
      const {engineSpec,createVoice}=await import('/engine.js');
      const {FLEET}=await import('/fleet-profiles.js');
      const swaps=['k20','ls','s85','jz'];
      const ctx=new OfflineAudioContext(1,1024,44100);
      const start=AudioBufferSourceNode.prototype.start;
      const loops=[];
      AudioBufferSourceNode.prototype.start=function(...args) {
        if(this.loop && this.buffer?.sampleRate===24000) loops.push(this);
        return start.apply(this,args);
      };
      try {
        for(const key of [...cars,...swaps]) {
          const config=swaps.includes(key)?{id:'mini',swap:key}:{id:key};
          const spec=engineSpec(config);
          if(!FLEET[spec.voiceId])throw Error('Missing engine profile '+key);
          loops.length=0;
          const voice=createVoice(ctx,spec,()=>.4,{preview:true});
          const frames=spec.voiceId==='350z'?1280*23:1440*19;
          if(loops.length!==3||loops.some(n=>n.buffer.length!==frames))throw Error('Missing light, loaded or intake signal '+key);
          const rpm=3100;
          voice.update(rpm,(rpm-spec.idle)/(spec.limit-spec.idle),true,false,false);
          const changed=voice.setSpec(engineSpec({...config,mods:{system:2}}));
          if(!changed||loops.length!==3)throw Error('Exhaust restarted engine '+key);
        }
      } finally { AudioBufferSourceNode.prototype.start=start; }
    }""",cars.split())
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
    # At 3,000 rpm a complete four-stroke cycle takes 40 ms. Measure
    # harmonics after a 400 ms settling time over ten complete cycles.
    orders = page.evaluate("""async () => {
      const {engineSpec,createVoice,setVolume}=await import('/engine.js');
      setVolume("ambience",0);
      const sr=48000;
      async function render(id,mods={}) {
        const ctx=new OfflineAudioContext(2,sr*.8,sr);
        const spec=engineSpec({id,mods});
        const original=Math.random;
        let seed=381919,voice;
        try {
          Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
          voice=createVoice(ctx,spec,()=>.4,{preview:true});
        } finally { Math.random=original; }
        voice.update(3000,(3000-spec.idle)/(spec.limit-spec.idle),true,false,false);
        const pcm=await ctx.startRendering();
        const [l,r]=[0,1].map(i=>pcm.getChannelData(i).subarray(sr*.4));
        if (![l,r].every(d=>d.every(x=>Math.abs(x)<1))) throw Error("Invalid sample "+id);
        const mono=l.map((x,i)=>(x+r[i])*.5);
        const energy=mono.reduce((a,x)=>a+x*x,0);
        if (!(energy>1)) throw Error("Silent mono mix "+id);
        // RMS of the band of interest divided by overall RMS.
        function order(hz) {
          let re=0,im=0;
          const w=2*Math.PI*hz/sr;
          for(let i=0;i<mono.length;i++) {
            re+=mono[i]*Math.cos(w*i);
            im+=mono[i]*Math.sin(w*i);
          }
          return Math.hypot(re,im)*Math.sqrt(2/(energy*mono.length));
        }
        // Include exhaust and intake harmonics through 1,525 Hz.
        // Both six-cylinder engines have the same 150 Hz firing frequency.
        return [75,100,125,150,175,200,225,275,870,...Array.from({length:50},(_,i)=>25*(12+i))].map(order);
      }
      const ids=['mustang','camaro','mini','xk8','350z','e46','F4','m3'];
      const rows={};
      for (const id of ids) rows[id]=await render(id);
      const swapped=await render('mustang',{swap:'jz'});
      const blower=await render('mustang',{compressor:2});
      // Even firing I4/I6, uneven boxer collectors and cross-plane V8s
      // should remain distinguishable after normalising and summing to mono.
      if(!(rows.mini[1]>.2 && rows.e46[3]>.45 && swapped[3]>.4))
        throw Error("Lost inline firing order or donor sound");
      // Check the actual firing order and collector spectra at 3,000 rpm.
      const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
      if(!(rows.F4[4]>rows.mini[4]+.15 && rows['350z'][3]>.1 &&
           distance(rows['350z'],rows.e46)>.35))
        throw Error("Lost boxer or V6 collector character");
      const v8s=[rows.mustang,rows.camaro,rows.xk8,rows.m3];
      if(!(v8s.every(row=>row[5]>.15) && rows.mustang[5]>.4 &&
           rows.m3[5]>rows.camaro[5]+.06 &&
           v8s.every((a,i)=>v8s.slice(i+1).every(b=>distance(a,b)>.19))))
        throw Error("V8 profiles too similar");
      if (!(blower[8]>rows.mustang[8]+.02)) throw Error("Missing shaft whine");
      return { ...rows, swapped, blower };
    }""")
    for car, values in orders.items():
        print(car, "normalised engine harmonics", [round(x, 3) for x in values[:9]])
    # Continuous timing is significant here. A single event on a suspended
    # context cannot test ignition cycling, clutch release or throttle lift.
    race = page.evaluate("""async () => {
      const {engineSpec,createVoice,setVolume}=await import('/engine.js');
      setVolume('effects',0);
      setVolume('ambience',0);
      const sr=44100,results={};
      for(const id of ['camaro','mustang','mini','350z','r33','e46','celica']){
        const spec=engineSpec({id,mods:{system:2,engine:4,ecu:3}});
        const ctx=new OfflineAudioContext(2,2*sr,sr), flashes=[];
        let seed=314159,voice;
        const original=Math.random;
        try {
          Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
          voice=createVoice(ctx,spec,()=>.4,{track:true,flash:(t,size)=>flashes.push(size)});
        } finally { Math.random=original; }
        voice.start();
        const frame=i=>{
          const limiting=i>=24&&i<51, shifting=i>=51&&i<62;
          const rev=limiting ? 1 : i<24 ? .25+.75*i/24 : shifting ? 1-(i-51)*.034 :
            i<90 ? .63+.29*(i-62)/28 : .92-.7*(i-90)/30;
          const rpm=spec.idle+rev*(spec.limit-spec.idle);
          // The clutch cut lasts two frames. Torque returns during the rest
          // of the shift and the engine keeps turning throughout.
          const cut=shifting ? Math.max(0,(53-i)/60) : 0;
          const pedal=limiting ? .04 : cut||i>=90 ? 0 : shifting ? (i-52)/10 : 1;
          voice.update(rpm,rev,pedal,limiting,false,{
            gear:i>=51?2:1,shift:shifting?(62-i)/60:0,shiftCut:cut,boost:rev,speed:30,
          });
        };
        frame(0);
        const stops=Array.from({length:119},(_,i)=>ctx.suspend((i+1)/60));
        const done=ctx.startRendering();
        for(let i=1;i<=stops.length;i++){
          await stops[i-1];
          frame(i);
          await ctx.resume();
        }
        const pcm=await done;
        let peak=0;
        for(let c=0;c<2;c++)
          peak=pcm.getChannelData(c).reduce((m,x)=>Math.max(m,Math.abs(x)),peak);
        const data=pcm.getChannelData(0);
        function rms(a,b){
          const segment=data.subarray(Math.round(a*sr),Math.round(b*sr));
          return Math.sqrt(segment.reduce((s,x)=>s+x*x,0)/segment.length);
        }
        const pulses=Array.from({length:18},(_,i)=>rms(.445+.021*i,.466+.021*i));
        const bounce=Math.max(...pulses)/Math.min(...pulses);
        const clutch=rms(.855,.883), power=rms(1.18,1.44),coast=rms(1.86,1.99);
        if(!(peak<.934 && bounce>1.8 && clutch>power*.6 && clutch<power*1.4 && power>coast*1.3 && flashes.length>=3))
          throw Error('Race transients '+[id,peak,bounce,clutch,power,coast,flashes.length]);
        results[id]=[peak,bounce,clutch,power,coast,flashes.length];
      }
      return results;
    }""")
    for car, values in race.items():
        print(car, "peak, limiter ratio, shift, power, coast, ignitions", [round(x, 3) for x in values])
    # Isolate the two parked cars, then mix all three engines at high load.
    # A silent, reversed or unpanned rival must fail even if the player sounds right.
    levels=page.evaluate("""async () => {
      const {engineSpec,battleMix}=await import('/engine.js');
      const sr=44100, results=[];
      const rivals=["350z","tt"].map(id=>engineSpec({id,mods:{engine:3,system:2}}));
      const player=engineSpec({id:"mustang",mods:{engine:4,system:2}});
      for (const mode of [0,1,2]) {
        const ctx=new OfflineAudioContext(2,sr,sr);
        const voice=battleMix(ctx,player,{rivals});
        if(mode===2) voice.update(player.limit*.96,.95,true,false,false);
        for (let side=0;side<2;side++) {
          if(mode===2 || mode===side)
            voice.rival(side,{rpm:rivals[side].limit*.94,rev:.93,cut:false},true,mode===2 ? .95 : 0);
        }
        const sound=await ctx.startRendering();
        let peak=0;
        const rms=[0,1].map(ch=>{
          const channel=sound.getChannelData(ch);
          let ss=0;
          for(const sample of channel) {
            peak=Math.max(peak,Math.abs(sample));
            ss+=sample*sample;
          }
          return Math.sqrt(ss/sr);
        });
        if (!(peak>0 && peak<.94 && Math.max(...rms)>.002) ||
            (mode<2 && !(rms[mode]>rms[1-mode]*1.8)))
          throw Error("C2 stereo mix "+[mode,...rms,peak]);
        results.push([...rms,peak]);
      }
      return results;
    }""")
    print("C2 left, right and all engines (L/R RMS, peak)",levels)
    browser.close()
    server.shutdown()
    print('Passed vehicle voices, engine families, limiter physics, race lifecycle and settings')
