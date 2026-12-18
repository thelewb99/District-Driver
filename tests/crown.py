"""Exercise the last title defence on a local post-career fixture."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "webkit")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.set_default_timeout(30000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def snap(name):
        if os.getenv("CAPTURE"):
            path = Path(os.environ["CAPTURE"]) / ("tour-" + name + ".jpg")
            page.screenshot(path=str(path), quality=93)

    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1&career=14")
    page.locator('[data-starter="350z"]').tap()
    page.wait_for_selector(".sw-map")
    assert not page.locator("[data-defence]").count()
    assert page.evaluate("ddCity.ctx.city.sportStart")
    page.evaluate("""()=>{
       const ctx = ddCity.ctx, c = ctx.city;
       Object.assign(c, {unlocked:7, xp:50000, wins:125});
       for(let i=0;i<8;i++) {
          c.bosses[i]=true;
          for(let j=0;j<12;j++) c.records['d'+i+'-'+j]={attempts:1,wins:1};
       }
       c.defence={season:1,mask:253,starts:7};
       const support = Object.fromEntries(Object.keys(ctx.stats().condition).map(k=>[k,3]));
       Object.assign(c.fleet["350z"],{support, powerStage:6, sixSpeed:true, awd:true, compound:"slick"});
       ctx.S.cash=185000;
       ctx.save();
       ddCity.go("map");
    }""")
    page.wait_for_selector('[data-defence="1"]')
    for w, h in [(320,568),(375,667),(393,852),(430,932),(844,390),(390,844)]:
        page.set_viewport_size({"width":w,"height":h})
        box = page.locator(".sw-tour")
        assert box.evaluate("e=>e.scrollWidth <= e.clientWidth+1")
    page.locator(".sw-tour").evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    snap("standings")
    page.locator('[data-defence="1"]').tap()
    page.wait_for_selector('[data-world-start]:enabled')
    assert "pressworks" in page.locator(".sw-event").inner_text().lower()
    snap("challenge")
    page.locator("[data-world-start]").tap()
    page.locator("[data-md=start]").tap()
    page.evaluate("""()=>{
       function input(){
          const btn=document.querySelector('[data-md=drive]');
          if(!btn)return;
          const gauge=document.querySelector('.md-gauge b');
          const signal=document.querySelector('.md-scene .launchLights')?.dataset.light;
          if(btn.textContent==='LAUNCH' && signal==='green')btn.click();
          else if(btn.textContent==='SHIFT' && parseFloat(gauge.style.left)>=90)btn.click();
          requestAnimationFrame(input);
       }
       input();
    }""")
    page.wait_for_selector('.ct-results', timeout=75000)
    snap("win")
    assert page.locator(".ct-results h1").inner_text().lower() == "title defended", page.locator(".ct-results").inner_text()
    receipt = page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    assert receipt["cash"] >= 285000
    assert receipt["city"]["defence"] == {"mask":0,"season":2,"best":8,"starts":0}
    assert "roof:Woven carbon" in receipt["finishOwned"]
    page.reload()
    page.wait_for_selector(".sw-tour")
    assert "season 2" in page.locator(".sw-tour").inner_text().lower()
    assert page.evaluate("JSON.parse(localStorage.dragDistrictV2).cash") == receipt["cash"]
    assert not errors, errors
    print("Won a final Crown Tour stop via live race inputs, confirmed prize, season rollover and reload.")
    browser.close()
    server.shutdown()
