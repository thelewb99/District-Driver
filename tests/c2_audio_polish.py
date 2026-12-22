"""Test limiter events missed by display-frame cut sampling and render audition WAVs.
Run at repository root. Optional REVLINE_AUDITION_DIR writes original offline samples.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
import wave
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

TEST = """async ({id, fps, swap, intake=0, audition=false, track=false})=>{
  const {engineSpec,createVoice}=await import('/engine.js');
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const rate=32000,duration=2.6;
  const ctx=new OfflineAudioContext(1,Math.round(rate*duration),rate);
  const spec=engineSpec({id,swap,mods:{intake,...(swap?{compressor:2}:{})}});
  let seed=12345;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const events=[];
  const voice=createVoice(ctx,spec,random,{c2:!track,track,live:true,
    preview:track,noiseRandom:random,flash:(delay,size)=>events.push([ctx.currentTime+delay,size])});
  const move=(rev,pedal,gear=1,shift=0,silent=false)=>voice.update(
    spec.idle+(spec.limit-spec.idle)*rev,rev,pedal,false,silent,
    track?{gear,shift,shiftCut:shift,throttle:pedal,speed:20+gear*13}:{});
  // Deliberate no-cut frames: a 15 Hz video can miss every 51 ms ignition
  // cut, but the redline limiter should be audible as long as held.
  move(.2,1);
  const count=Math.floor(2.4*fps);
  const waits=Array.from({length:count},(_,i)=>ctx.suspend((i+1)/fps));
  const result=ctx.startRendering();
  let lifted=false;
  for(let i=0;i<count;i++){
    await waits[i]; const t=(i+1)/fps;
    if(track){
      if(t<.86)move(.2+t*.87,1,1);
      else if(t<.97)move(.59,.25,2,Math.max(0,.05-(t-.86)));
      else if(t<1.74)move(.59+(t-.97)*.44,1,2);
      else if(t<1.85)move(.6,.2,3,Math.max(0,.05-(t-1.74)));
      else move(.6+(t-1.85)*.52,1,3);
    } else if(t<.5)move(.2+t*1.5,1);
    else if(t<1.92)move(.945+.054*(Math.sin(t*18)*.5+.5),1);
    else {
      if(!lifted){voice.lift(.97);lifted=true;}
      move(Math.max(.1,.95-(t-1.92)*1.35),0);
    }
    await ctx.resume();
  }
  const pcm=(await result).getChannelData(0);
  let peak=0,sum=0;
  for(const x of pcm){check(Number.isFinite(x),'nonfinite '+id);peak=Math.max(peak,Math.abs(x));sum+=x*x}
  check(peak<.94 && Math.sqrt(sum/pcm.length)>.002,'silent/clip '+id+' '+peak);
  const rpmEvents=events.filter(([t])=>t>.48&&t<1.92);
  if(!track){
    check(!events.some(([t])=>t<.48),'premature pop '+id);
    check(spec.electric?!events.length:rpmEvents.length>=4&&rpmEvents.length<=8,
      'limiter cadence '+id+' '+fps+' '+JSON.stringify(events));
    for(let i=1;i<rpmEvents.length;i++)
      check(rpmEvents[i][0]-rpmEvents[i-1][0]>.15,'stacked pop '+id);
  }
  function rms(a,b){let acc=0;const lo=Math.floor(a*rate),hi=Math.floor(b*rate);
    for(let i=lo;i<hi;i++)acc+=pcm[i]**2;return Math.sqrt(acc/(hi-lo));}
  const shift=[rms(.89,.96),rms(1.77,1.84)];
  if(track)check(shift.every(v=>v>.002),'silent shift '+id+' '+shift);
  let bytes='';
  if(audition){
    const out=new Int16Array(pcm.length);
    for(let i=0;i<pcm.length;i++)out[i]=Math.round(pcm[i]*32767);
    const view=new Uint8Array(out.buffer);
    for(let i=0;i<view.length;i+=8192)bytes+=String.fromCharCode(...view.slice(i,i+8192));
    bytes=btoa(bytes);
  }
  return {id,swap,fps,track,pops:rpmEvents.length,peak,rms:rms(.6,1.8),shift,bytes};
}"""

with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p=browser.new_page()
    p.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    auditions=os.getenv("REVLINE_AUDITION_DIR")
    configs=[{"id":car} for car in ("350z","mustang","trackhawk","r33","rs3","f12","gt3rs","EV")]
    configs.extend({"id":"trackhawk","swap":motor,"intake":5} for motor in ("red_eye","hellephant"))
    for config in configs:
        for fps in (15,60):
            row=p.evaluate(TEST, dict(config,fps=fps,audition=bool(auditions and fps==60 and config["id"] in ("350z","trackhawk","r33"))))
            raw=row.pop("bytes")
            if raw:
                f=Path(auditions)/(f"C2-{config.get('swap',config['id'])}.wav")
                with wave.open(str(f),"wb") as out:
                    out.setnchannels(1);out.setsampwidth(2);out.setframerate(32000);out.writeframes(base64.b64decode(raw))
            print(row,flush=True)
    for config in configs[:-3]+configs[-2:]:
        row=p.evaluate(TEST,dict(config,fps=60,track=True,audition=bool(auditions and config["id"] in ("350z","trackhawk","r33"))))
        raw=row.pop("bytes")
        if raw:
            f=Path(auditions)/(f"Race-{config.get('swap',config['id'])}.wav")
            with wave.open(str(f),"wb") as out:
                out.setnchannels(1);out.setsampwidth(2);out.setframerate(32000);out.writeframes(base64.b64decode(raw))
        print(row,flush=True)
    browser.close()
    server.shutdown()

