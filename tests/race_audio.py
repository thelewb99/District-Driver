"""Check Drag engines, Career engines and road mix, and one-shot mechanical alerts."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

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
  // Capture even brief outputs that a disabled device should never create.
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
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")

    # Feed the real simulation a repeatable draw and worn components. Sample
    # the final audio output during each alert, including the paused dialog or
    # results screen. No live game hooks or mocked audio nodes are needed.
    source = Path("race-view.js").read_text()
    race = "const sim = simulation(stats, e);"
    ready = "sim.racers[0].colour = paint(ctx.S.paint?.body);"
    assert source.count(race) == source.count(ready) == 1
    source = source.replace(race, """
      const sim = window.raceSim = simulation({
        ...stats, condition: {...stats.condition, ...raceCase.wear}
      }, e, () => raceCase.draw);
    """).replace(ready, """
      window.alerts = [];
      if (audio?.warning) {
        const original = audio.warning.bind(audio);
        audio.warning = (...args) => {
          const record = {dnf: !!sim.result?.dnf, level: 0};
          alerts.push(record);
          const mix = window.roadMix;
          const timer = setInterval(() => {
            for (const m of mix) {
              if (m.ctx.state === 'running') record.level = Math.max(record.level, m.rms());
            }
          }, 15);
          setTimeout(() => clearInterval(timer), 550);
          return original(...args);
        };
      }
    """ + ready)
    page.route("**/race-view.js?dd=*", lambda r: r.fulfill(
        content_type="text/javascript", body=source))
    page.goto(f"http://127.0.0.1:{server.server_port}/")

    def tap(selector):
        page.locator(selector).first.tap()

    tap('[data-starter="350z"]')
    page.wait_for_selector("#carview canvas")
    page.evaluate("""async () => {
      const {setVolume} = await import('./engine.js');
      window.volume = setVolume;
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

    def racing(phase, minimum=.0005):
        level = page.wait_for_function("""minimum => {
          if (!roadMix.length || roadMix[0].ctx.state !== 'running') return false;
          const rms = Math.max(...roadMix.map(m => m.rms()));
          return rms > minimum && rms;
        }""", arg=minimum, timeout=4000).json_value()
        assert minimum < level < .8, (phase, level)
        assert page.evaluate("roadMix.every(m => m.ctx === roadMix[0].ctx)")
        print(engine, phase, "RMS", round(level, 5), flush=True)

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

    def start(wear=None, draw=.93):
        if page.locator('.ct-results').count():
            tap('[data-next=event]')
        page.evaluate("data => {window.raceCase = data; window.roadMix = []}",
                      {"wear": wear or {}, "draw": draw})
        tap('[data-world-start]')
        page.wait_for_function("Number(document.querySelector('[data-read=speed]')?.textContent) > 20")
        assert page.evaluate("roadMix.every(m => m.loading < .0001)"), "Audio during grid loading"
        assert page.locator('.md-screen [data-driver]').count() == 6

    def decision(mechanical, effects):
        # With all other channels quiet, step to the exact gate between
        # animation frames. Only a warning can contribute to the reading.
        page.evaluate("effects => {volume('effects', effects); raceSim.step(10000)}", effects)
        page.wait_for_selector('dialog[open] [data-choice=push]')
        assert page.evaluate("raceSim.issue.mechanical") == mechanical
        if mechanical:
            # Let both notes play before checking the pause. The gap between
            # notes is also quiet and must not look like a completed fade.
            page.wait_for_timeout(580)
            assert page.evaluate("alerts.length === 1 && !alerts[0].dnf")
            rms = page.evaluate("alerts[0].level")
            assert (.003 < rms < .8 if effects else rms < .0001), (effects, rms)
        else:
            assert page.evaluate("!alerts.length"), "Warning sounded for a tactical decision"
        quiet("driver decision")

    # Engine only. The ladder's two voices have already closed.
    start()
    page.wait_for_timeout(250)
    racing("Career engine and exhaust", .003)
    page.evaluate("volume('engine', 0)")
    quiet("engine fader off")
    page.evaluate("volume('engine', 1)")
    racing("engine fader restored", .003)
    tap('[data-md=pause]')
    quiet("engine paused")
    tap('[data-md=resume]')
    tap('[data-md=safe]')
    racing("reduced power", .003)
    tap('[data-md=full]')
    racing("full power", .003)
    tap('[data-md=pause]')
    tap('dialog [data-md=retire]')
    tap('dialog [data-md=confirm]')
    settled()
    assert page.evaluate("!alerts.length"), "Voluntary retirement sounded a warning"

    # Road only. Check playback and recovery without any engine masking it.
    page.evaluate("volume('engine', 0); volume('ambience', 1)")
    start()
    racing("moving with engine disabled")
    page.evaluate("volume('ambience', 0)")
    quiet("muted road channel")
    page.evaluate("volume('ambience', 1)")
    racing("road level restored")
    tap('[data-md=pause]')
    quiet("manual pause")
    tap('[data-md=resume]')
    racing("resume")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    quiet("focus loss")
    tap('[data-md=resume]')
    racing("focus restored")
    decision(False, 1)
    tap('dialog[open] [data-choice=push]')
    racing("decision resolved")
    page.evaluate("raceSim.step(10000)")
    settled()
    assert page.evaluate("!alerts.length")

    # Enter with the engine enabled so there is still a live graph when
    # the effects slider is down. This mechanical alert must remain silent.
    page.evaluate("volume('ambience', 0); volume('effects', 0); volume('engine', 1)")
    start({"radiator": 42})
    racing("repeat visit", .003)
    page.evaluate("volume('engine', 0)")
    quiet("all faders down")
    decision(True, 0)
    tap('dialog[open] [data-choice=repair]')
    tap('[data-md=retire]')
    quiet("retirement prompt")
    tap('dialog [data-md=confirm]')
    settled()

    # The same alert must not repeat on reopening a dialog. Pushing a
    # failing shaft to breakage should produce a separate terminal alert.
    page.evaluate("window.healthy = localStorage.dragDistrictV2; volume('effects', 1)")
    start({"shafts": 15}, .001)
    # Engine, road and crowd are all down. Listen for tyre effects in the
    # first bend, then fade them out to get an isolated warning measurement.
    page.evaluate("""() => {
      for (let i=0; i<200 && Math.abs(raceSim.turn)<.45; i++) raceSim.step(.04);
      if (Math.abs(raceSim.turn)<.45 || raceSim.issue) throw Error("Missing first bend");
    }""")
    page.wait_for_timeout(160)
    racing("tyres in first bend")
    page.evaluate("volume('effects', 0)")
    quiet("tyre effects off")
    decision(True, 1)
    tap('dialog[open] [data-md=retire]')
    tap('dialog[open] [data-md=cancel]')
    assert page.evaluate("alerts.length === 1")
    page.evaluate("""() => {
      document.querySelector('dialog[open] [data-choice=push]').click();
      raceSim.step(10000);
    }""")
    settled()
    assert page.evaluate("raceSim.result.dnf && raceSim.result.incident?.severity === 1")
    assert page.evaluate("alerts.length === 2 && alerts[1].dnf && alerts[1].level > .003"), page.evaluate("alerts")
    print(engine, "fault and breakdown RMS", page.evaluate("alerts.map(a => a.level.toFixed(5))"), flush=True)

    # Persist the device-wide mute while leaving the individual channels up.
    page.evaluate("""() => {
      localStorage.dragDistrictV2 = healthy;
      localStorage.dragDistrictDevice1 = JSON.stringify({sound:false});
      localStorage.dragDistrictVolumes1 = JSON.stringify({engine:1, ambience:1, effects:1, crowd:1});
    }""")
    page.reload()
    tap('[data-tab=map]')
    tap('[data-world-event="d0-0"]')
    start({"radiator": 42})
    page.evaluate("raceSim.step(10000)")
    page.wait_for_selector('dialog[open] [data-choice=repair]')
    tap('dialog[open] [data-md=retire]')
    tap('dialog [data-md=confirm]')
    page.wait_for_selector('.ct-results')
    assert page.evaluate("liveOutputs === 0"), "Audio started with game sound disabled"
    print(engine, "Career engines, ambience, mixer, interruptions, alerts, finish and mute passed")
    assert not errors, errors
    browser.close()
    server.shutdown()
