"""Career regression on an isolated local save. Set ENGINE=webkit for mobile WebKit."""
import os,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Q(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

with ThreadingHTTPServer(('127.0.0.1',0),Q) as srv,sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    eng=os.getenv("ENGINE","chromium")
    opts={"executable_path":os.getenv("CHROMIUM"),"args":["--enable-unsafe-swiftshader","--use-angle=swiftshader"]} if eng=="chromium" else {}
    browser=getattr(pw,eng).launch(**opts)
    page=browser.new_page(viewport={"width":375,"height":667},has_touch=True,is_mobile=True)
    page.set_default_timeout(30000)
    errors=[]
    page.on("response",lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    page.on("pageerror",lambda e:errors.append((str(e),str(e.stack)[:270])))
    page.on("console",lambda m:errors.append(m.text[:270]) if m.type=="error" else None)
    page.goto(f"http://127.0.0.1:{srv.server_port}/?dev=1")
    def tap(k):
        page.locator(k).first.tap()
    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    def snap(name):
        if os.getenv("CAPTURE"):
            page.screenshot(path=str(Path(os.environ["CAPTURE"])/(name+".jpg")),quality=94)
    def garage():
        page.wait_for_selector("#carview canvas")
        assert page.evaluate("!!window.ddCity"),errors
    def pending():
        page.evaluate("""async()=>{const ctx=ddCity.ctx;ctx.event((await import('./world.js')).eventsFor(ctx,0)[12]);}""")
    tap('[data-starter="350z"]')
    garage()
    assert state()["cash"]==1800
    tap('[data-tab=map]')
    page.wait_for_selector('[data-world-event="d0-0"]')
    snap("map")
    tap('[data-world-event="d0-0"]')
    snap("preview")
    tap('[data-world-start]')
    page.wait_for_selector('[data-md=start]:enabled')
    # Duplicate start and rejected navigation must leave the staged race
    # intact. It should still pay out exactly once on the finish screen.
    page.evaluate("()=>{ddCity.go('run');ddCity.go('auction')}")
    assert page.evaluate("ddCity.route === 'run' && ddCity.ctx.city.runs === 1")
    assert not page.locator("#city-toast").count()
    snap("staged")
    opening=state()
    tap('[data-md=start]')
    page.wait_for_selector(".md-scene .launchLights[data-light=red]")
    assert not page.locator("[data-md=charge]").count()
    tap('[data-md=drive]')
    page.wait_for_selector('.md-scene .launchLights[data-light=false]')
    snap("early")
    held=state()
    assert held["cash"] == opening["cash"]-50
    for k in ["wins","losses","runs","xp"]:
        assert held["city"].get(k)==opening["city"].get(k)
    assert '£50' in page.locator('[data-read=prompt]').inner_text()
    assert not page.locator('[data-md=drive]').count()
    tap('[data-md=start]')
    assert state()["cash"] == held["cash"]
    page.wait_for_selector(".md-scene .launchLights[data-light=amber]")
    snap("amber")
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
       input()
    }""")
    page.wait_for_selector('.ct-results', timeout=75000)
    receipt=state()
    snap('payout')
    assert receipt['cash']>1800 and receipt['city']['wins']==1 and receipt['city']['xp']>0,receipt['cash']
    assert receipt['city']['records']['d0-0']['attempts']==1
    assert receipt['city']['fleet']['350z']['condition']['tyres']<100
    assert receipt['invite']==0
    print("First race, payout, invite and component wear verified",flush=True)
    tap('[data-next=engineering]')
    tap('[data-eng=power]')
    tap('[data-buy="stage-1"]')
    tap('[data-order="stage-1"]')
    assert state()['city']['fleet']['350z']['powerStage']==1
    page.reload()
    garage()
    assert state()['city']['xp']==receipt['city']['xp']
    assert page.evaluate("ddCity.ctx.stats().hp")>300
    # Create a post-boss fixture. One car must never be at risk. With two
    # vehicles the game must honour both a cancelled and a confirmed entry.
    page.evaluate("()=>{ddCity.ctx.city.bosses[0]=true;ddCity.ctx.city.business.property=2;ddCity.ctx.save()}")
    pending()
    assert page.locator('[data-world-start]').is_disabled()
    page.evaluate("()=>{ddCity.ctx.add('mini');ddCity.ctx.save()}")
    pending()
    page.once('dialog',lambda d:d.dismiss())
    tap('[data-world-start]')
    assert 'stake' not in state()['city'] and not page.locator('[data-world-start]').is_disabled()
    page.once('dialog',lambda d:d.accept())
    tap('[data-world-start]')
    assert state()['city']['stake']['id']=='350z'
    page.evaluate("()=>ddCity.go('run')")
    assert page.evaluate("ddCity.route === 'run'") and state()['city']['stake']['id']=='350z'
    page.reload()
    garage()
    lost=state()
    assert lost['carId']=='mini' and '350z' not in lost['builds'] and 'stake' not in lost['city']
    page.reload()
    garage()
    assert state()['city']['losses']==1 and state()['carId']=='mini'
    assert not errors,errors
    print("Reload retained engineering. Last car protected. Confirmed pink transfer settled exactly once.")
    browser.close()
    srv.shutdown()
