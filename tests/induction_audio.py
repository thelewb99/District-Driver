"""Check induction hardware in real stereo renders. Run at the repository root."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


RENDER = """async id=>{
 const {engineSpec,createVoice,setVolume}=await import('/engine.js');
 for(const key of ['effects','ambience','crowd','music'])setVolume(key,0);
 const rate=32000;
 async function sample(mods) {
   const spec=engineSpec({id,mods});
   const ctx=new OfflineAudioContext(2,rate*1.6,rate);
   const original=Math.random;
   let seed=83219;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const v=createVoice(ctx,spec,Math.random,{track:true});
   function move(gear,rpm,gas,shift=0) {
     v.update(rpm,(rpm-spec.idle)/(spec.limit-spec.idle),gas,false,false,
       {gear,rpm,speed:19,throttle:gas,boost:gas,shift});
   }
   move(1,4000,1);
   const times=[.8,1,1.25].map(t=>ctx.suspend(t));
   const rendered=ctx.startRendering();
   await times[0];move(2,3100,0,.17);await ctx.resume();
   await times[1];move(2,3100,1);await ctx.resume();
   await times[2];move(1,4000,1);await ctx.resume();
   const out=await rendered;
   Math.random=original;
   const l=out.getChannelData(0), r=out.getChannelData(1);
   if(!l.every(x=>Math.abs(x)<.94)||!r.every(x=>Math.abs(x)<.94))throw Error('Clipping '+id);
   const mono=l.map((x,i)=>.5*(x+r[i]));
   // A first difference weights the transient band over crank harmonics.
   function edge(at) {
     let sum=0;
     for(let k=Math.round(at*rate);k<Math.round((at+.065)*rate);k++) sum+=(mono[k]-mono[k-1])**2;
     return Math.sqrt(sum/(.065*rate));
   }
   const p=mono.slice(.60*rate,.8*rate);
   function tone(hz) {
     let c=2*Math.cos(hz*2*Math.PI/rate),x=0,y=0;
     for(const v of p){const z=v+c*x-y;y=x;x=z;}
     return 2*Math.sqrt(x*x+y*y-c*x*y)/p.length;
   }
   let high=0;
   for(let hz=1650;hz<=3160;hz+=5)high=Math.max(high,tone(hz));
   // Stock IHI HEMI blower: 2.36:1 drive x 3 male rotor lobes, dominant
   // second harmonic is 944 Hz at 4000 crank rpm. Fitted generic blower
   // has a 1160 Hz second order. Test the actual pressure order, not an
   // arbitrary common frequency that would force every blower to sound alike.
   const factoryHemi=spec.factoryBlower && ['trx','trackhawk'].includes(spec.voiceId);
   return {up:edge(.81),down:edge(1.26),belt:tone(factoryHemi?944:1160),high};
 }
 const bare=await sample({}), panel=await sample({intake:1}), kit=await sample({intake:2});
 const sc=await sample({compressor:2}), turbo=await sample({compressor:1}),
   big=await sample({compressor:1,turbo:6,powerStage:6});
 return [kit.up/bare.up,kit.down/bare.down,panel.up/bare.up,sc.belt,big.high,turbo.high];
}"""

with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    engine=os.getenv("ENGINE","chromium")
    b=pw.webkit.launch() if engine=="webkit" else pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p=b.new_page()
    p.goto(f'http://127.0.0.1:{server.server_port}/engine.js')
    ids=p.evaluate("""async()=>{
      const {chassis}=await import('/physics.js'), {retired}=await import('/roster.js');
      return Object.keys(chassis).filter(id=>!retired.has(id));
    }""")
    data={}
    for car in ids:
        data[car]=p.evaluate(RENDER,car)
        print(car, 'airbox up/down, panel up, blower, large and small turbine',
              [round(v,4) for v in data[car]],flush=True)
    b.close()
    server.shutdown()
    for car,(up,down,panel,belt,large,small) in data.items():
        assert up>1.1 and down>1.03 and panel>1.01 and up>panel, (car,up,down,panel)
        assert belt>.004 and large>.004 and large>small*1.08,(car,belt,large,small)
