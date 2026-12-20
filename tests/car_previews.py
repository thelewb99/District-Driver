"""Tap the real car cards, trace the MP3s into Web Audio and meter the speaker feed."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Follow the network response through decodeAudioData to the actual playing
# node. A prefetch, a synthetic substitute or a disconnected clip cannot pass.
MONITOR = r"""(() => {
  localStorage.dragDistrictVolumes1 ??= JSON.stringify({
    engine:1, ambience:0, interface:0, crowd:0, music:0, effects:0
  });
  const encoded = new WeakMap(), decoded = new WeakMap();
  const outputs = new WeakMap(), path = new WeakMap();
  const request = window.fetch, decode = AudioContext.prototype.decodeAudioData;
  const connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start;
  window.clips = {requests:[], plays:[], outputs:[], raw:0};
  window.fetch = async (input, ...args) => {
    const match = new URL(input.url || input, location.href).pathname.match(/\/audio\/rev-([\w-]+)\.mp3$/);
    if (!match) return request(input, ...args);
    const car = match[1];
    clips.requests.push(car);
    if (car === clips.fail) return new Response('', {status:503});
    const response = await request(input, ...args);
    const read = response.arrayBuffer.bind(response);
    response.arrayBuffer = async () => {
      const bytes = await read();
      encoded.set(bytes, car);
      return bytes;
    };
    return response;
  };
  AudioContext.prototype.decodeAudioData = async function(bytes, ...args) {
    const car = encoded.get(bytes);
    const audio = await decode.call(this, bytes, ...args);
    if (car) {
      decoded.set(audio, car);
      // Finish this particular load only after the player has chosen another car.
      if (car === clips.hold) await new Promise(done => clips.release = done);
    }
    return audio;
  };
  AudioNode.prototype.connect = function(to, ...args) {
    const result = connect.call(this, to, ...args);
    path.set(this, to);
    if (to === this.context.destination) {
      const ctx = this.context, analyser = ctx.createAnalyser();
      const samples = new Float32Array(analyser.fftSize);
      connect.call(this, analyser);
      const out = {ctx, audible() {
        if (ctx.state !== 'running') return false;
        analyser.getFloatTimeDomainData(samples);
        return samples.some(x => Math.abs(x) > .002);
      }};
      outputs.set(ctx, out);
      clips.outputs.push(out);
    }
    return result;
  };
  AudioBufferSourceNode.prototype.start = function(...args) {
    const car = decoded.get(this.buffer);
    if (car) {
      const src = this;
      const filters = [];
      for (let n = path.get(src); n; n = path.get(n)) {
        if (n instanceof BiquadFilterNode) filters.push(n);
      }
      clips.plays.push({car, src, output:outputs.get(src.context),
        tone:() => filters.map(n => [n.type,n.frequency.value,n.Q.value,n.gain.value])});
    } else clips.raw++;
    return start.apply(this, args);
  };
})()"""


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper()),
                                         args=["--disable-webgl"] if engine == "chromium" else [])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.add_init_script(MONITOR)
    page.goto(f"http://127.0.0.1:{server.server_port}/")

    def tap(selector):
        page.locator(selector).first.tap()

    def button(car):
        return f'[data-hear-car="{car}"]'

    def career():
        return page.evaluate("localStorage.getItem('dragDistrictV2')")

    def hear(car):
        before = page.evaluate("clips.plays.length")
        tap(button(car))
        page.wait_for_function("""count => clips.plays.length > count &&
            clips.plays.at(-1).output?.audible()""", arg=before)
        assert page.evaluate("""([car, count]) => {
          const {src} = clips.plays.at(-1);
          return clips.plays.length === count + 1 && clips.plays.at(-1).car === car &&
            src.playbackRate.value === 1 && src.detune.value === 0 && !src.loop &&
            src.buffer.duration > .5;
        }""", [car, before]), car
        assert page.locator('[data-hear-car][aria-pressed=true]').count() == 1
        assert page.locator(button(car)).get_attribute("aria-pressed") == "true"
        page.wait_for_function("clips.outputs.filter(o => o.ctx.state !== 'closed').length === 1")
        return page.evaluate("clips.plays.at(-1).tone()")

    def stopped():
        page.wait_for_function("""!document.querySelector('[data-hear-car][aria-pressed=true]') &&
            clips.outputs.every(out => out.ctx.state === 'closed')""")

    page.wait_for_selector(button("350z"))
    assert page.evaluate("!clips.requests.length && !clips.outputs.length")
    page.evaluate("clips.hold = '350z'")
    tap(button("350z"))
    page.wait_for_function("!!clips.release")
    tap('[data-choice=celica]')
    hear("celica")
    page.evaluate("clips.release()")
    page.wait_for_timeout(180)
    assert page.evaluate("""clips.plays.length === 1 && clips.plays[0].car === 'celica' &&
        clips.plays[0].output.ctx.state === 'running'"""), "A stale load interrupted the selected car"
    tap(button("celica"))
    stopped()
    for action in ("outside", "blur", "visibility", "mute", "pagehide"):
        hear("celica")
        if action == "outside":
            tap(".st-facts dd")
        elif action == "visibility":
            page.evaluate("""() => {
              Object.defineProperty(document,'hidden',{configurable:true, value:true});
              document.dispatchEvent(new Event('visibilitychange'));
              delete document.hidden;
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
        elif action == "mute":
            page.evaluate("async () => (await import('./engine.js')).setVolume('engine', 0)")
        else:
            page.evaluate("event => window.dispatchEvent(new Event(event))", action)
        stopped()
        if action == "mute":
            page.evaluate("async () => (await import('./engine.js')).setVolume('engine', 1)")
    page.evaluate("window.dispatchEvent(new Event('pageshow'))")
    assert career() is None
    assert page.evaluate("clips.requests") == ["350z", "celica"]
    assert not page.evaluate("clips.raw")

    page.reload()
    tap('[data-browse=dealer]')
    ids, tones = [], {}
    for n in range(6):
        page.wait_for_selector('.vehicle [data-hear-car]')
        cards = page.locator('.vehicle [data-hear-car]').evaluate_all("els=>els.map(e=>e.dataset.hearCar)")
        assert page.evaluate("clips.requests") == ids, "An untapped car fetched a clip"
        for car in cards:
            ids.append(car)
            tones[car] = hear(car)
        if n != 5:
            tap('[data-dealerpage="1"]')
            stopped()
    stopped()  # Last card ends naturally.
    assert len(ids) == len(set(ids)) == 26 and career() is None
    assert len({Path(f"audio/rev-{car}.mp3").read_bytes() for car in ids}) == len(ids)
    assert sorted(page.evaluate("clips.requests")) == sorted(ids), "Unexpected fetch or cache miss"
    assert page.evaluate("!clips.raw"), "An unexpected synthesised preview played"
    print(engine, "26 distinct clips played at natural speed. Switching and interruptions passed.", flush=True)

    # Failed loads should permit a retry without leaving two voices running.
    page.reload()
    page.evaluate("clips.fail = '350z'")
    tap(button("350z"))
    page.wait_for_function("clips.raw > 0 && clips.outputs.some(out => out.audible())")
    assert not page.evaluate("clips.plays.length")
    tap(button("350z"))
    stopped()
    page.evaluate("delete clips.fail")
    hear("350z")
    tap(button("350z"))
    stopped()
    assert page.evaluate("clips.requests") == ["350z", "350z"]

    # Fit two parts in succession. Both changes should colour the same take.
    page.reload()
    tap('[data-starter="350z"]')
    previous = tones["350z"]
    for slot, level in (("system", 5), ("manifold", 1)):
        if slot == "manifold":
            tap('[data-tab=garage]')
        tap('[data-sub=performance]')
        tap(f'[data-part="{slot}"]')
        tap(f'[data-preview="{slot}:{level}"]')
        tap(f'[data-buy="{slot}:{level}"]')
        tap('[data-tab=dealer]')
        tap('[data-dealercountry=Japan]')
        saved = career()
        current = hear("350z")
        assert current != previous, f"Fitting the {slot} left the filters unchanged"
        previous = current
        tap(button("350z"))
        stopped()
        assert career() == saved

    for sound, volume in [(False, 1), (True, 0)]:
        page.evaluate("""([sound,engine]) => {
          localStorage.dragDistrictDevice1 = JSON.stringify({sound});
          const mix = JSON.parse(localStorage.dragDistrictVolumes1);
          localStorage.dragDistrictVolumes1 = JSON.stringify({...mix, engine});
        }""", [sound, volume])
        page.reload()
        tap('[data-tab=dealer]')
        page.wait_for_selector('[data-hear-car]')
        assert not page.locator('[data-hear-car]:enabled').count()
        assert page.evaluate("!clips.requests.length && !clips.outputs.length")
        assert career() == saved
    assert not errors, errors
    print(engine, "Fitted exhaust, header, career isolation, game mute and engine mute passed.")
    browser.close()
    server.shutdown()
