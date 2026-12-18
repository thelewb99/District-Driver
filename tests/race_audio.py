"""Measure both live engine outputs at the grid and after launch. ENGINE=webkit for WebKit."""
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
  AudioNode.prototype.connect = function(to, ...args) {
    const result = connect.call(this, to, ...args);
    next.set(this, to);
    if (to instanceof GainNode && next.get(to) instanceof WaveShaperNode &&
        next.get(next.get(to)) === this.context.destination) {
      const analyser = this.context.createAnalyser();
      const data = new Float32Array(analyser.fftSize);
      connect.call(this, analyser);
      const key = this instanceof WaveShaperNode ? 'player' : 'rival';
      voices[key] = {ctx: this.context, rms() {
        analyser.getFloatTimeDomainData(data);
        return Math.sqrt(data.reduce((acc, x) => acc+x*x, 0)/data.length);
      }};
    }
    return result;
  };
})()"""


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]}
    browser = pw.webkit.launch() if engine == "webkit" else pw.chromium.launch(**opts)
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
    tap('[data-world-start]')
    tap('[data-md=start]:enabled')
    signal("career grid")
    page.wait_for_function("document.querySelector('.md-scene .launchLights')?.dataset.light==='green'")
    tap('[data-md=drive]')
    # Use the event clock. The opening rival waits 1.7 s after green.
    page.wait_for_function("parseFloat(document.querySelector('[data-read=time]').textContent) > 2.1")
    signal("career launch")
    tap('[data-md=pause]')
    page.wait_for_function("voices.player.ctx.state === 'suspended'")
    tap('[data-md=resume]')
    signal("career resume")
    tap('[data-md=pause]')
    tap('[data-md=quit]')
    page.wait_for_function("voices.player.ctx.state === 'closed'")
    assert not errors, errors
    browser.close()
