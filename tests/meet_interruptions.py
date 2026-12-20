"""Check C2 redline, rear camera, page lifecycle and repeated visits."""
import os
from pathlib import Path
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                 args=["--disable-webgl"])
    page = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True,has_touch=True)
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
    page.add_init_script("""window.voices=[];
        window.AudioContext=class extends AudioContext {constructor(){super();voices.push(this)}};
    """)
    page.goto(f"http://127.0.0.1:{server.server_port}/meet-test.html?car=rcz&sponsor=19")

    def photograph(name):
        if os.getenv("C2_SHOTS"):
            page.screenshot(path=str(Path(os.environ["C2_SHOTS"]) / (name+".png")))

    page.locator("[data-meet=join]").first.tap()
    page.wait_for_selector("#rev:enabled")
    assert not page.locator("#zone,#round,#tach").count()
    assert page.evaluate("voices[0].state")== "running"
    throttle = page.locator("#rev")
    throttle.focus()
    page.keyboard.down("Enter")
    page.wait_for_selector("#rpm.redline")
    meter = page.locator("#noiseMeter")
    assert meter.get_attribute("role")=="meter"
    page.wait_for_selector(".policeWarning")
    assert page.locator('#rpm.redline').count()
    page.keyboard.up("Enter")
    noise = float(meter.get_attribute("aria-valuenow"))
    assert 40 < noise < 100, noise
    # A lift cools the meter gradually. Releasing and immediately reapplying
    # the pedal must not clear accumulated noise in a single frame.
    page.wait_for_function("n=>Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<n-6",arg=noise)
    page.wait_for_selector(".policeWarning",state="hidden")
    page.keyboard.down("Enter")
    page.wait_for_selector("#rpm.redline")
    photograph("c2-front")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert throttle.get_attribute("aria-pressed")=="false"
    assert page.locator("#rpm").inner_text()=="805 RPM"
    score=page.locator("#points").inner_text()
    page.wait_for_timeout(300)
    assert page.locator("#points").inner_text()==score
    page.keyboard.up("Enter")
    page.evaluate("window.dispatchEvent(new Event('pageshow'))")
    assert throttle.evaluate("el=>{el.click();return el.getAttribute('aria-pressed')}")=="true"
    page.wait_for_selector('#rev[aria-pressed="false"]')
    assert int(page.locator('#points').inner_text().split()[0])>int(score.split()[0])
    page.locator("#mute").tap()
    assert page.locator("#mute").inner_text()=="Sound off"
    page.wait_for_function("voices[0].state==='suspended'")
    page.wait_for_function("Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<20")
    for _ in range(6):
        page.keyboard.down('Space')
        page.wait_for_timeout(110)
        page.keyboard.up('Space')
        page.wait_for_function("parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<1800")
    page.locator("#mute").tap()
    page.locator("#tailcam").tap()
    assert page.locator("#tailcam").get_attribute("aria-pressed")=="true"
    page.keyboard.down("Space")
    page.wait_for_selector("#rpm.redline")
    photograph("c2-exhaust")
    page.keyboard.up("Space")
    for _ in range(25):
        page.wait_for_function("""() => parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<2200
            && Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow'))<30""")
        page.keyboard.down("Space")
        page.wait_for_function("""() => document.querySelector('#points').textContent==='+100' ||
            parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>=4500""")
        assert throttle.get_attribute("aria-pressed")=="true"
        page.keyboard.up("Space")
        if page.locator("#points").inner_text()=="+100":
            break
    assert page.locator("#points").inner_text()=="+100"
    # High complaints increase the chance of police, but even 100% noise
    # cannot force a shutdown on a visit where the patrol never passes.
    page.keyboard.down("Space")
    page.wait_for_selector('#noiseMeter[aria-valuenow="100"]')
    page.wait_for_timeout(300)
    page.keyboard.up("Space")
    assert page.locator("#points").inner_text()=="+100"
    assert not page.locator(".busted").count()
    assert not page.locator("#viewGift").is_visible()
    page.locator("#leave").tap()
    assert not page.locator("#skipGift").count()
    page.wait_for_selector("#viewGift")
    page.locator("#leave").tap()
    page.wait_for_function("voices[0].state==='closed'")
    page.locator("[data-meet=join]").first.tap()
    page.wait_for_selector("#rev:enabled")
    assert not page.locator("#tips").count()
    assert page.locator("#points").inner_text()=="+0"
    assert page.locator("#interestMeter").get_attribute("aria-valuenow")=="0"
    assert throttle.get_attribute("aria-pressed")=="false"
    assert meter.get_attribute("aria-valuenow")=="0"
    page.locator("#leave").tap()
    page.wait_for_selector("#viewGift:visible, #carview canvas")
    if page.locator("#leave").is_visible():
        page.locator("#leave").tap()
    page.wait_for_selector("#carview canvas")
    assert page.evaluate("localStorage.getItem('dragDistrictV2')") is None
    assert not errors,errors
    browser.close()
    server.shutdown()
    print("Passed redline, interruption, assistive blip, mute, notoriety cap, maximum noise without police, camera and repeat visits")
