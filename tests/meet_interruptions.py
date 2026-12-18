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
    page.set_default_timeout(30000)
    page.add_init_script("""window.voices=[];
        window.AudioContext=class extends AudioContext {constructor(){super();voices.push(this)}};
    """)
    page.goto(f"http://127.0.0.1:{server.server_port}/meet-test.html?car=rcz")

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
    page.wait_for_timeout(650)
    assert page.locator('#rpm.redline').count()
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
    for _ in range(6):
        page.keyboard.down('Space')
        page.wait_for_timeout(110)
        page.keyboard.up('Space')
    page.locator("#mute").tap()
    page.locator("#tailcam").tap()
    assert page.locator("#tailcam").get_attribute("aria-pressed")=="true"
    page.keyboard.down("Space")
    page.wait_for_selector("#rpm.redline")
    # Lift before the noise limit. Repeated blips still earn full tips.
    for _ in range(4):
        page.wait_for_function("document.querySelector('.policeWarning') || document.querySelector('#tips').textContent==='+£30'")
        if page.locator('#tips').inner_text()=='+£30':
            break
        page.keyboard.up("Space")
        page.wait_for_timeout(215)
        page.keyboard.down("Space")
    page.wait_for_function("document.querySelector('#tips').textContent==='+£30'")
    photograph("c2-exhaust")
    assert throttle.get_attribute("aria-pressed")=="true"
    page.keyboard.up("Space")
    page.locator("#leave").tap()
    page.wait_for_function("voices[0].state==='closed'")
    page.locator("[data-meet=join]").first.tap()
    page.wait_for_selector("#rev:enabled")
    assert page.locator("#tips").inner_text()=="+£0"
    assert page.locator("#points").inner_text()=="0 pts"
    assert throttle.get_attribute("aria-pressed")=="false"
    page.locator("#leave").tap()
    assert page.evaluate("localStorage.getItem('dragDistrictV2')") is None
    assert not errors,errors
    browser.close()
    server.shutdown()
    print("Passed redline, interruption, assistive blip, mute, payout cap, camera and repeat visits")
