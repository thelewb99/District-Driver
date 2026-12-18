"""Exercise the C2 crowd, throttle, tips and one-race boost on a saved career."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1",0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                 args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    page.set_default_timeout(45000)
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    # Load an existing CRZ career. This model is no longer a free starter.
    page.evaluate('''localStorage.dragDistrictV2=JSON.stringify({
        cash:1800,carId:"crz",builds:{"crz":{}}
    })''')
    page.reload()
    page.wait_for_selector("#carview canvas")

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    opening_cash = state()["cash"]
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        s.invite=0;
        s.wins=1;
        Object.assign(s.builds.crz.parts,{engine:5,exhaust:3,intake:2});
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    page.locator('[data-meet=join]').first.click()
    page.wait_for_selector('#rev:enabled')
    assert int(page.locator('#points').inner_text().split()[0]) > 10
    assert int(page.locator('#fans').inner_text().split()[0]) > 1
    # Follow the actual revs on slow CI renderers. Short pulls and proper
    # lifts can still earn every tip without saturating the noise meter.
    page.locator("#rev").focus()
    assert page.locator("#noiseMeter").get_attribute("aria-valuenow") == "0"
    for _ in range(25):
        page.keyboard.down("Space")
        page.wait_for_function("""() => document.querySelector('#tips').textContent==='+£30' ||
            parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>=4500""")
        page.keyboard.up("Space")
        assert not page.locator(".busted").count()
        if page.locator("#tips").inner_text()=="+£30":
            break
        page.wait_for_function("""() => parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<2200
            && Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<30""")
    assert page.locator("#tips").inner_text()=="+£30"
    assert state()['meets']==1 and state()['cash']==opening_cash
    page.locator('#leave').click()
    # No offer, a successful handover and a stolen upgrade
    # must lead back to the garage, with the same single battle payout.
    outcome = '.handover[data-shot=received]:visible, .handover[data-shot=stolen]:visible'
    page.wait_for_selector(f'#skipGift:visible, #carview canvas, {outcome}')
    if page.locator('#skipGift').is_visible():
        page.locator('#skipGift').click()
    if page.locator(outcome).count():
        page.locator('#leave').click()
    page.wait_for_selector('#carview canvas')
    assert state()['meetWins']==1 and state()['meetBoost']
    page.reload()
    s = state()
    assert s['meets']==s['meetWins']==1 and s['invite'] is None
    assert s['meetBest']>141 and s['cash']==opening_cash+30 and s['meetBoost']
    page.locator('[data-action=race]').first.click()
    page.wait_for_selector('#tap:enabled')
    assert state()['meetBoost']
    page.wait_for_function("!JSON.parse(localStorage.getItem('dragDistrictV2')).meetBoost")
    assert state()['meetWins']==1 and not errors,errors
    print('Passed custom build, attendance, once-only win, banked tips and boost consumption on launch')
    browser.close()
    server.shutdown()
