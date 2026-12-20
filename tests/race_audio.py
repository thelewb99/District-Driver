"""Verify Drag engine audio and engine-free Career race ambience on a phone."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Tap the two inputs to the shared race mix. The rival meter is after its
# distance attenuation, so a disconnected or muted opponent fails this test.
MONITOR = """(() => {
  const connect = AudioNode.prototype.connect, next = new WeakMap();
  window.voices = {};
  function meter(bus) {
    const analyser = bus.context.createAnalyser();
    const data = new Float32Array(analyser.fftSize);
    connect.call(bus, analyser);
    return {ctx: bus.context, rms() {
      analyser.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((acc, x) => acc+x*x, 0)/data.length);
    }};
  }
  // Count connections, not just the last sampled frame. A short engine
  // burst between starting Career and pausing it would otherwise escape.
  window.liveOutputs = 0;
  AudioNode.prototype.connect = function(to, ...args) {
    const result = connect.call(this, to, ...args);
    next.set(this, to);
    if (to === this.context.destination) {
      liveOutputs++;
      if (window.roadMix) {
        const out = meter(this);
        roadMix.push(out);
        out.loading = 0;
        requestAnimationFrame(function sampleGrid() {
          if (document.querySelector('.md-screen[data-grid=loading]')) {
            out.loading = Math.max(out.loading, out.rms());
            requestAnimationFrame(sampleGrid);
          }
        });
      }
    }
    if (to instanceof GainNode && next.get(to) instanceof WaveShaperNode &&
        next.get(next.get(to)) === this.context.destination) {
      const key = this instanceof WaveShaperNode ? 'player' : 'rival';
      voices[key] = meter(this);
    }
    return result;
  };
})()"""


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]}
    browser = (pw.webkit.launch(executable_path=os.getenv("WEBKIT"))
               if engine == "webkit" else pw.chromium.launch(**opts))
    page = browser.new_page(viewport={"width": 375, "height": 667}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(MONITOR)
    page.goto(f"http://127.0.0.1:{server.server_port}/")

    def tap(selector):
        page.locator(selector).first.tap()

    tap('[data-starter="350z"]')
    page.wait_for_selector("#carview canvas")
    page.evaluate("""async () => {
      const {setVolume} = await import('./engine.js');
      for (const channel of ['ambience','effects','music','interface','crowd']) setVolume(channel,0);
    }""")

    def signal(phase):
        value = page.wait_for_function("""() => {
          const {player, rival} = voices;
          if (!player || !rival || player.ctx.state !== 'running') return false;
          if (player.ctx !== rival.ctx) throw Error('Two race contexts');
          const levels = [player.rms(), rival.rms()];
          return levels.every(x => x > .0002 && x < 1) && levels;
        }""", timeout=3500).json_value()
        print(engine, phase, "player and rival RMS", [round(v, 5) for v in value], flush=True)

    tap('[data-tab=opponents]')
    tap('[data-rival="0"]')
    page.wait_for_selector('#tap:enabled')
    signal("ladder grid")
    # The rival can move while the player is still at the lights.
    # Start on green and sample only once both engines are under load.
    page.wait_for_function("document.querySelector('#track .launchLights')?.dataset.light==='green'")
    tap('#tap')
    page.wait_for_function("""() => ['#speed','#aispeed'].every(
        id => Number(document.querySelector(id).textContent) > 8)""")
    signal("ladder launch")
    page.once('dialog', lambda dialog: dialog.accept())
    tap('[data-action=quit]')
    page.wait_for_function("voices.player.ctx.state === 'closed'")

    tap('[data-tab=map]')
    tap('[data-world-event="d0-0"]')
    # Only engine audio remains enabled. Drag's already-closed race
    # context cannot be replaced by another during any Career operation.
    baseline = page.evaluate("liveOutputs")
    assert baseline > 0
    def silent(phase):
        assert page.evaluate("""n => liveOutputs === n &&
            voices.player.ctx.state === 'closed' && voices.rival.ctx.state === 'closed'
        """, baseline), f"Unexpected audio during Career {phase}"

    tap('[data-world-start]')
    page.wait_for_selector('.md-scene canvas')
    silent('start')
    page.wait_for_function("""() => parseInt(document.querySelector('[data-read=speed]').textContent,10)>5""")
    assert page.locator('.md-screen [data-driver]').count() == 6
    silent('launch')
    tap('[data-md=pause]')
    silent('pause')
    tap('[data-md=resume]')
    tap('[data-md=safe]')
    tap('[data-md=full]')
    silent('resume and power changes')
    tap('[data-md=pause]')
    tap('dialog [data-md=retire]')
    tap('dialog [data-md=confirm]')
    page.wait_for_selector('.ct-results')
    silent('finish')
    print(engine, "No Career engine outputs on start, launch, pause, power changes or retirement")

    # Turn only road ambience on. The destination tap measures the final
    # output after all gains, including the silent tail of a paused race.
    def volume(value):
        page.evaluate("""async value => {
          const {setVolume} = await import('./engine.js');
          setVolume('engine', 0);
          setVolume('ambience', value);
        }""", value)

    def racing(phase):
        level = page.wait_for_function("""() => {
          if (!roadMix.length || roadMix[0].ctx.state !== 'running') return false;
          const rms = Math.max(...roadMix.map(m => m.rms()));
          return rms > .0005 && rms;
        }""", timeout=4000).json_value()
        assert .0005 < level < .8, (phase, level)
        assert page.evaluate("roadMix.every(m => m.ctx === roadMix[0].ctx)")
        print(engine, phase, "road RMS", round(level, 5), flush=True)

    def quiet(phase):
        # Allow the ramp and a full analyser window to expire. A suspended
        # context can still hold the last audible sample in its analyser.
        page.wait_for_function("""() => roadMix.length > 0 && roadMix.every(m =>
            m.ctx.state === 'suspended' || (m.ctx.state === 'running' && m.rms() < .0001))
        """, timeout=900)
        page.wait_for_timeout(110)
        assert page.evaluate("""roadMix.every(m => m.ctx.state === 'suspended' ||
            (m.ctx.state === 'running' && m.rms() < .0001))"""), f"Audio resumed during {phase}"

    def settled():
        page.wait_for_selector('.ct-results', timeout=90000)
        page.wait_for_function("""roadMix.length > 0 &&
            roadMix.every(m => m.ctx === roadMix[0].ctx && m.ctx.state === 'closed')""",
                               timeout=3000)

    def start_again():
        tap('[data-next=event]')
        page.evaluate("window.roadMix = []")
        tap('[data-world-start]')
        page.wait_for_function("Number(document.querySelector('[data-read=speed]')?.textContent) > 20")
        assert page.evaluate("roadMix.every(m => m.loading < .0001)"), "Audio during grid loading"

    volume(1)
    start_again()
    racing("moving with engine disabled")
    volume(0)
    quiet("muted road channel")
    volume(1)
    racing("road level restored")
    tap('[data-md=pause]')
    quiet("manual pause")
    tap('[data-md=resume]')
    racing("resume")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    quiet("focus loss")
    tap('[data-md=resume]')
    racing("focus restored")
    page.wait_for_selector('dialog[open] [data-choice=push]', timeout=60000)
    quiet("driver decision")
    tap('dialog[open] [data-choice=push]')
    racing("decision resolved")
    settled()
    start_again()
    racing("repeat visit")
    tap('[data-md=retire]')
    quiet("retirement prompt")
    tap('dialog [data-md=confirm]')
    settled()

    # Persist the device-wide mute while leaving the individual channels up.
    page.evaluate("""() => {
      localStorage.dragDistrictDevice1 = JSON.stringify({sound:false});
      localStorage.dragDistrictVolumes1 = JSON.stringify({engine:1, ambience:1, effects:1, crowd:1});
    }""")
    page.reload()
    tap('[data-tab=map]')
    tap('[data-world-event="d0-0"]')
    tap('[data-world-start]')
    page.wait_for_function("Number(document.querySelector('[data-read=speed]')?.textContent) > 20")
    tap('[data-md=retire]')
    tap('dialog [data-md=confirm]')
    page.wait_for_selector('.ct-results')
    assert page.evaluate("liveOutputs === 0"), "Audio started with game sound disabled"
    print(engine, "Career ambience, mixer, interruptions, finish, retirement and device mute passed")
    assert not errors, errors
    browser.close()
