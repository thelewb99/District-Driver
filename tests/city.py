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
    # Keep WebGL for the garage and draw the street directly on CPU. Passing
    # every 2D frame through SwiftShader can starve the live race clock in CI.
    opts={"executable_path":os.getenv("CHROMIUM"),"args":["--enable-unsafe-swiftshader",
          "--use-angle=swiftshader","--disable-accelerated-2d-canvas"]} if eng=="chromium" else {}
    browser=getattr(pw,eng).launch(**opts)
    page=browser.new_page(viewport={"width":375,"height":667},has_touch=True,is_mobile=True)
    page.set_default_timeout(30000)
    errors=[]
    page.on("response",lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    page.on("pageerror",lambda e:errors.append((str(e),str(e.stack)[:270])))
    page.on("console",lambda m:errors.append(m.text[:270]) if m.type=="error" else None)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{srv.server_port}/?dev=1")
    def tap(k):
        page.locator(k).first.tap()
    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    def snap(name):
        if os.getenv("CAPTURE"):
            page.screenshot(path=str(Path(os.environ["CAPTURE"])/(name+".jpg")),quality=94)
    def standings():
        order=page.locator('.ct-standings [data-driver]').evaluate_all(
            "els => els.map(e => [Number(e.dataset.driver), Number(e.dataset.place)])")
        assert sorted(driver for driver,_ in order)==list(range(6)),order
        assert [place for _,place in order]==list(range(1,7)),order
        return order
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
    tap('[data-gangs]')
    assert page.locator(".gang-list .gang-card").count() == 3
    assert "Kling" in page.locator(".gangs").inner_text()
    tap('[data-gang="ferry"] .gang-view')
    tap('.gang-cta')
    assert state()['city']['gangs']['active']=='ferry'
    tap('[data-ct=back]')
    tap('[data-world-event="d0-0"]')
    assert "Night Ferry" in page.locator(".sw-event").inner_text()
    grid=page.locator('.sw-field [data-driver]').evaluate_all(
        "els => els.map(e => Number(e.dataset.driver))")
    assert sorted(grid)==list(range(6)),grid
    snap("preview")
    # A favourable grid draw for this payout/invite fixture.
    page.evaluate("Math.random=()=>.73")
    tap('[data-world-start]')
    page.wait_for_selector('.md-scene canvas')
    assert not page.locator('[data-md=start],[data-md=drive]').count()
    # A duplicate entry or rejected navigation must not discard the race.
    page.evaluate("()=>{ddCity.go('run');ddCity.go('auction')}")
    assert page.evaluate("ddCity.route === 'run' && ddCity.ctx.city.runs === 1")
    assert not page.locator("#city-toast").count()
    tap('[data-md=safe]')
    tap('[data-md=full]')
    tap('[data-md=pause]')
    tap('[data-md=resume]')
    tap('[data-md=order]')
    assert page.locator('dialog[open] .md-order li').count()==6
    tap('[data-md=resume]')
    page.wait_for_function("parseInt(document.querySelector('[data-read=speed]').textContent,10)>5")
    snap("running")
    page.wait_for_selector('dialog[open] [data-choice=push]', timeout=60000)
    snap("decision")
    tap('dialog[open] [data-choice=push]')
    page.wait_for_selector('.ct-results', timeout=90000)
    receipt=state()
    assert standings()[0]==[0,1]
    snap('payout')
    assert receipt['cash']>1800 and receipt['city']['wins']==1 and receipt['city']['xp']>0,receipt['cash']
    assert receipt['city']['records']['d0-0']['attempts']==1
    assert receipt['city']['fleet']['350z']['condition']['tyres']<100
    assert receipt['invite']==0
    print("Six-driver grid, live order, first-place finish, payout, invitation and wear verified",flush=True)
    assert receipt["city"]["gangs"]["ferry"]["wins"] == ["d0-0"]
    tap('[data-next=story]')
    assert "1 / 8" in page.locator('.gang-progress').inner_text()
    tap('[data-ct=back]')
    tap('[data-next=service]')
    snap("service")
    tap('[data-maintain=service]')
    serviced=state()
    assert serviced["cash"] < receipt["cash"]
    assert all(v==100 for v in serviced["city"]["fleet"]["350z"]["condition"].values())
    # From a race report, Back to race now skips the redundant results screen.
    assert page.locator('.sv-actions [data-return]').inner_text().strip().lower() == 'back to race'
    tap('.sv-actions [data-return]')
    page.wait_for_selector('.sw-event')
    assert 'first light' in page.locator('.sw-event h2').inner_text().lower()
    assert page.locator('[data-difficulty="0"]').get_attribute('aria-pressed')=='true'
    assert state()['cash'] == serviced['cash']
    tap('[data-world-start]')
    tap('[data-md=retire]')
    tap('[data-md=confirm]')
    page.wait_for_selector('.ct-results')
    assert 'Did not finish' in page.locator('.ct-results h1').text_content()
    assert standings()[-1]==[0,6]
    assert state()['city']['losses']==1 and state()['city']['wins']==1
    assert state()['city']['records']['d0-0']['best']==receipt['city']['records']['d0-0']['best']
    page.reload()
    garage()
    assert state()['city']['xp']==receipt['city']['xp']
    assert state()['city']['gangs']['active']=='ferry'
    # A penniless driver with a broken shaft must still have a recovery route.
    page.evaluate("""()=>{const c=ddCity.ctx;c.S.cash=0;c.city.fleet['350z'].condition.shafts=0;c.save();c.firstRace()}""")
    assert page.locator('[data-world-start]').is_disabled()
    tap('[data-advice]')
    tap('[data-maintain=recovery]')
    assert state()['cash']==0 and state()['city']['fleet']['350z']['condition']['shafts']==25
    tap('[data-return]')
    assert page.locator('[data-world-start]').is_enabled()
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
    assert state()['city']['losses']==2 and state()['carId']=='mini'
    assert not errors,errors
    print("Reload retained gang, service and wear. Last car protected. Confirmed pink transfer settled exactly once.")
    browser.close()
    srv.shutdown()
