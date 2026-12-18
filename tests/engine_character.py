"""Measure held-RPM load changes and in-place exhaust swaps on the Web Audio clock.

Run from the game root. Set ENGINE=webkit to exercise the WebKit implementation.
The existing exhaust_audio.py covers every product. Here we vary driving conditions
and operate the live preview on a representative set of engines.
"""
import base64
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import numpy as np
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


RATE = 48_000
FRAME = RATE // 25  # 40 ms = one complete 720° cycle at 3,000 rpm.
HOLD = 18 * FRAME
CARS = ("mini", "celica", "350z", "r33", "camaro", "mustang", "m3")

RENDER = """async ([id, mode, rate, frame, hold]) => {
  const {engineSpec, createVoice, setVolume}=await import('/engine.js');
  const {systems}=await import('/exhaust.js');
  // Remove differences from ambience, tyre noise and gear cues.
  for (const channel of ['ambience','effects','music','interface','crowd']) setVolume(channel,0);
  const compare=mode==='compare', track=mode==='track';
  const stock=engineSpec({id});
  const pipe=systems(id).findIndex(row=>row.name==="Straight pipe");
  if (pipe<0) throw Error('Missing comparison system on '+id);
  const open=engineSpec({id,mods:{system:pipe}});
  const length=hold*(compare?3:2);
  const ctx=new OfflineAudioContext(2,length,rate);
  const originalRandom=Math.random;
  let seed=5241;
  try {
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const voice=createVoice(ctx,compare ? stock : open,Math.random,{track,preview:!track});
    const apply=i=>{
      const elapsed=i*frame;
      if (compare && elapsed===hold) voice.setSpec(open);
      if (compare && elapsed===2*hold) voice.setSpec(stock);
      const pedal=compare || elapsed>=hold ? 1 : .17;
      voice.update(3000,(3000-stock.idle)/(stock.limit-stock.idle),pedal,false,false,
                   {gear:3,speed:22,boost:.48*pedal});
    };
    apply(0);
    const stops=Array.from({length:length/frame-1},(_,i)=>ctx.suspend((i+1)*frame/rate));
    const done=ctx.startRendering();
    for(let i=0;i<stops.length;i++){
      await stops[i];
      apply(i+1);
      await ctx.resume();
    }
    const pcm=await done;
    const l=pcm.getChannelData(0),r=pcm.getChannelData(1),mono=new Float32Array(length);
    let peak=0;
    for(let i=0;i<length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
      mono[i]=.5*(l[i]+r[i]);
    }
    if(!(peak>0 && peak<.94)) throw Error('Headroom '+[id,mode,peak]);
    const bytes=new Uint8Array(mono.buffer);
    let out="";
    for(let i=0;i<bytes.length;i+=8192) out+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(out);
  } finally {
    Math.random=originalRandom;
  }
}"""


def rms(samples):
    return np.sqrt(np.mean(samples ** 2))


def spectrum(samples):
    """RMS per 50 Hz band after normalising away level and phase."""
    power = abs(np.fft.rfft(samples * np.hanning(len(samples)))) ** 2
    # Seven 720° cycles per measurement permit sub-band resolution.
    bands = np.sqrt(power[:-1].reshape(-1, 14).sum(axis=1))
    return bands / np.linalg.norm(bands)


def render(page, car, mode):
    data = page.evaluate(RENDER, [car, mode, RATE, FRAME, HOLD])
    return np.frombuffer(base64.b64decode(data), dtype="<f4").astype(float)


def load_test(page, car):
    track = render(page, car, "track")
    free = render(page, car, "free")
    light, power, stationary = (a[-7*FRAME:] for a in (track[:HOLD], track, free))
    profile = spectrum(power)
    db = 20 * np.log10(rms(power) / rms(light))
    load = np.linalg.norm(profile - spectrum(light))
    fitted = spectrum(stationary)
    mode = np.linalg.norm(profile - fitted)
    print(f"{car} throttle +{db:.2f} dB, normalised load {load:.3f}, free vs race {mode:.3f}", flush=True)
    assert db > .2 and load > .04 and mode > .025, (car, db, load, mode)
    return fitted


def compare_test(page, car, fitted):
    audio = render(page, car, "compare")
    parts = [x[-7*FRAME:] for x in np.split(audio, 3)]
    before, selected, after = map(spectrum, parts)
    change = np.linalg.norm(before - selected)
    restore = np.linalg.norm(before - after)
    # Switching to a straight pipe should converge on the independently
    # rendered version of that same system at the same engine speed.
    error = np.linalg.norm(selected - fitted)
    # Compare 20 ms envelopes across both transitions with settled playback.
    floor = min(map(rms, parts))
    body = audio[HOLD - FRAME:2*HOLD + 3*FRAME].reshape(-1, FRAME // 2)
    drop = np.min(np.sqrt(np.mean(body ** 2, axis=1))) / floor
    jump = np.max(abs(np.diff(body.ravel()))) / max(np.max(abs(np.diff(x))) for x in parts)
    # A reset to idle disrupts the firing cadence. Compare adjacent 720°
    # periods below 450 Hz, excluding high, non-synchronous turbo whistle.
    harmonics = np.fft.rfft(body.reshape(-1, FRAME), axis=1)
    harmonics[:, 19:] = 0  # Each bin spans 25 Hz.
    cycles = np.fft.irfft(harmonics, axis=1)
    cycles /= np.linalg.norm(cycles, axis=1, keepdims=True)
    match = np.sum(cycles[:-1] * cycles[1:], axis=1)
    print(f"{car} swap {change:.3f}, return {restore:.3f}, profile error {error:.3f}, "
          f"envelope floor {drop:.3f}, peak slope {jump:.3f}, cycle match {min(match):.3f}",
          flush=True)
    assert change > .14 and restore < change*.6, (car, change, restore)
    assert error < change*.6, (car, change, error)
    assert drop > .25 and jump < 2 and min(match) > .1, (car, drop, jump, match)


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = (pw.webkit.launch() if os.getenv("ENGINE") == "webkit"
               else pw.chromium.launch(executable_path=os.getenv("CHROMIUM")))
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    controls = {car: load_test(page, car) for car in CARS}
    for car in CARS:
        compare_test(page, car, controls[car])
    browser.close()
    server.shutdown()
    print("Passed sustained load, stationary vs track and live A/B continuity")
