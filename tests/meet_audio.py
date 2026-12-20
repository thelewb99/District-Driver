"""Exercise real soundtrack decoding, mix levels and C2 audio ownership."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Observe existing connections. Parallel analysers listen after each fader,
# so silent decoding, zeroed gain and a disconnected bus all fail the test.
MONITOR = """(() => {
  const destinations=new WeakMap();
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(to,...args){
    destinations.set(this,to);
    return connect.call(this,to,...args);
  };
  const start=AudioBufferSourceNode.prototype.start;
  window.samples={};
  window.counts={};
  function monitor(bus) {
    const ctx=bus.context;
    const analyser=ctx.createAnalyser();
    const data=new Float32Array(analyser.fftSize);
    connect.call(bus,analyser);
    return {ctx, rms(){
      analyser.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((a,x)=>a+x*x,0)/data.length);
    }};
  }
  AudioBufferSourceNode.prototype.start=function(...args){
    const buffer=this.buffer;
    if(buffer?.numberOfChannels===2 && buffer.duration>4) {
      const key=buffer.duration>30?'beat':buffer.duration>10?'chatter':'cheer';
      const bus=destinations.get(this);
      if (!destinations.has(bus)) throw Error(key+' has no output');
      counts[key]=(counts[key]||0)+1;
      samples[key]={...monitor(bus),duration:buffer.duration,loop:this.loop};
    }
    return start.apply(this,args);
  };
  const sound=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
    if(document.querySelector('.busted')) {
      const bus=destinations.get(destinations.get(this));
      if(bus && !samples.patrol) samples.patrol=monitor(bus);
    }
    return sound.apply(this,args);
  };
})()"""


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.set_default_timeout(45000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(MONITOR)

    def patrol_fixture(route):
        # Exercise the real hazard clock without random sirens interrupting
        # the crowd recording or an unusually long wait in the police tests.
        response = route.fetch()
        source = response.text()
        draw = "const patrol = policePatrol();"
        assert draw in source
        route.fulfill(response=response, body=source.replace(
            draw, "const patrol = policePatrol(window.patrolDraw ?? .5);"))

    page.route("**/meet.js?dd=*", patrol_fixture)

    def tap(selector):
        page.locator(selector).first.tap()

    def signal(key, maximum):
        page.wait_for_function("""key=>{
          const s=samples[key];
          if(!s || s.ctx.state!=='running') return false;
          s.since ??= s.ctx.currentTime;
          s.level=Math.max(s.level||0,s.rms());
          return s.ctx.currentTime-s.since>.46 && s.level>.002;
        }""", arg=key)
        level = page.evaluate("key=>samples[key].level", key)
        assert 0.002 < level < maximum, (key, level)
        page.evaluate("key=>{samples[key].level=0; delete samples[key].since}", key)
        print(engine, key, "post-fader RMS", round(level, 4), flush=True)

    def context(key, state):
        page.wait_for_function("([key,state])=>samples[key]?.ctx.state===state", arg=[key, state])

    page.goto(f"http://127.0.0.1:{server.server_port}/meet-test.html?car=mustang&sponsor=19")
    page.wait_for_selector("#carview canvas")
    assert page.evaluate("Object.keys(samples).length") == 0
    tap("[data-settings]")
    signal("beat", .10)
    assert page.evaluate("samples.beat.loop")
    for name, value in [("music", 27), ("crowd", 33)]:
        page.locator(f'.device [data-mix="{name}"]').fill(str(value))
    tap(".device [type=submit]")
    levels = page.evaluate("JSON.parse(localStorage.dragDistrictVolumes1)")
    assert levels["music"] == .27 and levels["crowd"] == .33
    page.evaluate("window.patrolDraw=1")
    tap("[data-meet=join]")
    context("beat", "suspended")
    signal("chatter", .045)
    assert page.evaluate("samples.chatter.loop")
    page.wait_for_selector("#rev:enabled")
    assert page.locator("#points").inner_text() == "+0"
    assert not page.locator("#skipGift").is_visible()
    assert not page.locator("#viewGift").is_visible()
    assert not page.evaluate("counts.cheer")
    tap("#mute")
    context("chatter", "suspended")
    context("beat", "suspended")
    tap("#mute")
    context("chatter", "running")
    page.locator("#rev").focus()
    for _ in range(7):
        page.keyboard.down("Space")
        page.wait_for_function("parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>=4000")
        page.keyboard.up("Space")
        page.wait_for_function("""() => parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<1700
            && Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<20""")
        if page.evaluate("counts.cheer"):
            break
    signal("cheer", .05)
    assert page.evaluate("!samples.cheer.loop && samples.chatter.ctx===samples.cheer.ctx")
    notoriety = int(page.locator("#points").inner_text())
    assert 0 < notoriety <= 100
    tap("#leave")
    page.wait_for_selector(".handover[data-shot=received]")
    assert f"+{notoriety} notoriety" in page.locator(".handoverHead span").text_content()
    assert page.locator("#rev").is_disabled()
    context("beat", "suspended")
    page.wait_for_selector("#viewGift")
    tap("#leave")
    context("chatter", "closed")
    signal("beat", .10)

    # Force a shutdown in the same demo. There must be no part handover.
    page.evaluate("window.patrolDraw=.5")
    tap("[data-meet=join]")
    page.wait_for_selector("#rev:enabled")
    context("beat", "suspended")
    context("chatter", "running")
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    page.wait_for_selector(".policeWarning")
    page.wait_for_selector(".busted")
    page.keyboard.up("Space")
    assert not page.locator("#skipGift").is_visible()
    assert not page.locator("#viewGift").is_visible()
    signal("patrol", .12)
    assert page.evaluate("samples.patrol.ctx===samples.chatter.ctx")
    tap("#mute")
    context("patrol", "suspended")
    tap("#mute")
    context("patrol", "running")
    tap("#leave")
    context("patrol", "closed")
    signal("beat", .10)
    assert page.evaluate("counts.beat===1 && counts.chatter===2 && counts.cheer>=1")
    assert page.evaluate("localStorage.getItem('dragDistrictV2')") is None
    # In a separate, muted career, the fine caps at the player's cash.
    # Charge on arrival only. Preserve banked notoriety and remove the old boost.
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    tap('[data-starter="350z"]')
    page.wait_for_selector("#carview canvas")
    page.evaluate("""()=>{
      const s=JSON.parse(localStorage.dragDistrictV2);
      Object.assign(s,{cash:73,invite:0,meetBoost:true,notoriety:48});
      localStorage.dragDistrictV2=JSON.stringify(s);
      localStorage.dragDistrictDevice1=JSON.stringify({sound:false});
    }""")
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    tap("[data-meet=join]")
    page.wait_for_selector("#rev:enabled")
    assert page.locator("#mute").inner_text()=="Sound off"
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    page.wait_for_selector(".busted")
    page.keyboard.up("Space")
    assert "£73" in page.locator("#sceneLine").inner_text()
    assert page.evaluate("Object.keys(samples).length") == 0
    assert page.evaluate("JSON.parse(localStorage.dragDistrictV2).cash") == 0
    tap("#leave")
    page.reload()
    page.wait_for_selector("#carview canvas")
    saved=page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    assert saved["cash"] == saved["sponsorGifts"] == 0
    assert saved["notoriety"] == 48 and saved["invite"] is None
    assert not saved.get("meetBoost") and not saved.get("meetWins")
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Menu music, sponsor, chatter, cheers, mute, siren clean exit and low-balance fine passed")
