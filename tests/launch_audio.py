"""Compare driver-held or regulated stock launches with a race ECU two-step."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


RENDER = """async ([id, modified]) => {
  const {createVoice,setVolume}=await import('/engine.js');
  const {systems}=await import('/exhaust.js');
  const {drivetrain,stage,advance,stripTelemetry}=await import('/physics.js');
  for (const channel of ['ambience','effects','music','crowd']) setVolume(channel,0);
  const pipe=systems(id).findIndex(s=>s.name==='Straight pipe');
  if (pipe<0) throw Error('Missing comparison exhaust '+id);
  const mods=modified ? {engine:4,ecu:3,system:pipe} : {};
  const d=drivetrain(id,250,mods);
  const sr=48000, ctx=new OfflineAudioContext(2,4*sr,sr);
  let flashes=0, seed=3785, shots=0;
  const source=ctx.createBufferSource.bind(ctx);
  ctx.createBufferSource=()=>{
    const node=source(), start=node.start.bind(node);
    node.start=(...args)=>{if(!node.loop) shots++; return start(...args)};
    return node;
  };
  const random=Math.random;
  try {
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const voice=createVoice(ctx,d.spec,Math.random,{track:true,flash:()=>flashes++});
    const update=(charge,holding)=>{
      if (charge!=null) stage(d,charge);
      else advance(d);
      const state=stripTelemetry(d);
      if (state.launchControl!==holding) throw Error('Incorrect launch telemetry '+id);
      voice.update(state.rpm,(state.rpm-d.spec.idle)/(d.spec.limit-d.spec.idle),
                   state.throttle,state.cut,false,state);
    };
    update(2,false);
    // Deliberately skip rendering frames while holding. The limiter must
    // continue pulsing on the Web Audio clock even on a stalled display.
    const a=ctx.suspend(.25), b=ctx.suspend(2.2), result=ctx.startRendering();
    await a;
    update(4,true);
    await ctx.resume();
    await b;
    if (!modified && shots) throw Error('Extra burst on a stock launch '+id);
    update(null,false);
    await ctx.resume();
    const out=await result;
    const l=out.getChannelData(0),r=out.getChannelData(1);
    let peak=0;
    const rms=[];
    for(let t=0;t<l.length;t+=480){
      let sum=0;
      for(let i=t;i<t+480;i++){
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
        sum+=(l[i]**2+r[i]**2)/2;
      }
      rms.push(Math.sqrt(sum/480));
    }
    if (!(peak>0 && peak<.94) || (!modified && flashes)) throw Error([id,peak,flashes]);
    return {rms,peak};
  } finally {Math.random=random;}
}"""


def modulation(a):
    # The cut cadence sits well below the crank and firing harmonics.
    window = np.hanning(len(a))
    spectrum = abs(np.fft.rfft((a/a.mean()-1)*window, n=1000)) * 2/window.sum()
    band = spectrum[50:111]
    return float(max(band)), (50 + np.argmax(band))/10


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    options = {"executable_path": os.getenv("CHROMIUM")} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    cars = page.evaluate("async () => Object.keys((await import('/physics.js')).chassis)")
    profiles = []
    for modified in [False, True]:
        for car in cars:
            data = page.evaluate(RENDER, [car, modified])
            samples = np.asarray(data["rms"])
            held, released = samples[55:215], samples[240:]
            cut, hz = modulation(held)
            running, _ = modulation(released)
            gain = 20*np.log10(released.mean()/held.mean())
            print(f"{car} {'tuned' if modified else 'stock'} {hz:.1f} Hz, "
                  f"modulation {cut:.3f} → {running:.3f}, release {gain:+.1f} dB, "
                  f"peak {data['peak']:.3f}", flush=True)
            profiles.append((car, modified, cut, hz, running, gain, held.mean()))
    browser.close()
    server.shutdown()
    assert len({p[3] for p in profiles}) >= 5
    stock = {p[0]:p[2] for p in profiles if not p[1]}
    for profile in profiles:
        car, modified, cut, _, running, gain, level = profile
        assert gain > .3 and level > .001, profile
        if modified:
            # Only the race map should produce pronounced repeating cuts.
            assert cut > .15 and cut > running*2 and cut > stock[car]+.075, profile
        else:
            assert cut < .13, profile
    print(engine, len(profiles), "staging, limiter and launch renders passed")
