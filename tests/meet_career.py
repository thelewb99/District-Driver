"""A modified car can gain C2 notoriety without a race, payout or power boost."""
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
    # The independent quiet and noisy patrol cases live in meet_gifts.py.
    def no_patrol(route):
        response = route.fetch()
        source = response.text()
        assert "const patrol = policePatrol();" in source
        route.fulfill(response=response, body=source.replace("const patrol = policePatrol();", "const patrol = policePatrol(1);"))
    page.route("**/meet.js?dd=*", no_patrol)
    page.set_default_timeout(45000)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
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
    assert page.locator('#points').inner_text()=='+0'
    assert not page.locator('#tips, .hypeLane').count()
    assert 'Rev battle' not in page.locator('.basement').inner_text()
    assert int(page.locator('#fans').inner_text().split()[0]) > 1
    # Follow the actual revs on slow CI renderers. Short pulls and proper
    # lifts can still draw attention without saturating the noise meter.
    page.locator("#rev").focus()
    assert page.locator("#noiseMeter").get_attribute("aria-valuenow") == "0"
    for _ in range(25):
        page.keyboard.down("Space")
        page.wait_for_function("""() => document.querySelector('#points').textContent==='+100' ||
            parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>=4500""")
        page.keyboard.up("Space")
        assert not page.locator(".busted").count()
        if page.locator("#points").inner_text()=="+100":
            break
        page.wait_for_function("""() => parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<2200
            && Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<30""")
    assert page.locator("#points").inner_text()=="+100"
    assert page.locator('#interestMeter').get_attribute('aria-valuenow')=='100'
    assert state()['meets']==1 and state()['cash']==opening_cash
    fitted = state()['parts']
    assert state()['notoriety']==0
    page.locator('#leave').click()
    # An offer or theft may add a receipt. All outcomes bank exactly the
    # notoriety shown, and a gift never changes the fitted build on its own.
    outcome = '.handover[data-shot=received]:visible, .handover[data-shot=stolen]:visible'
    page.wait_for_selector(f'#carview canvas, {outcome}')
    if page.locator(outcome).count():
        page.locator('#leave').click()
    page.wait_for_selector('#carview canvas')
    assert state()['notoriety']==100
    page.reload()
    page.wait_for_selector('#carview canvas')
    s = state()
    assert s['meets']==1 and s['invite'] is None
    assert s['notoriety']==100 and s['cash']==opening_cash
    assert not s.get('meetWins') and not s.get('meetBoost')
    assert s['parts']==fitted
    assert s['wins']==1 and s['losses']==0
    assert 'crowd boost' not in page.locator('#app').inner_text().lower()
    page.locator('[data-tab=opponents]').click()
    page.locator('[data-rival="0"]').click()
    page.wait_for_selector('#tap:enabled')
    assert not state().get('meetBoost')
    assert state()['notoriety']==100 and not errors,errors
    print('Custom build, attendance, notoriety cap and reload passed. No cash or race boost awarded.')
    browser.close()
    server.shutdown()
