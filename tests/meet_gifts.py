"""Exercise a rare gift, leave/reload, no prize and an isolated sponsor demo."""
import os
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = dict(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]) if engine=="chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e:errors.append(str(e)))
    page.set_default_timeout(35000)
    home = f"http://127.0.0.1:{server.server_port}/"
    # Stub only the award ticket on the local career copy. Demo on dist
    # and the rest of the game's randomness stay untouched.
    draw, risk = 0.411, 0.5
    def fixture(route):
        code = Path("meet.js").read_text()
        route.fulfill(body=code.replace("sponsorDemo ? 0 : Math.random()", str(draw)).replace("sponsorOutcome(gift, sponsorDemo)","sponsorOutcome(gift, sponsorDemo, ()=>"+str(risk)+")"),
                      content_type="text/javascript")
    page.route("**/meet.js?dd=*", fixture)
    def save():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    def tap(selector):
        page.locator(selector).first.tap()
    def invite():
        page.evaluate("""() => {
          const s=JSON.parse(localStorage.dragDistrictV2);
          s.invite=0; localStorage.dragDistrictV2=JSON.stringify(s)
        }""")
        page.reload()
        tap("[data-meet=join]")
        page.wait_for_selector("#rev:enabled")
        assert not page.locator(".handover").is_visible()
        assert not page.locator("#viewGift").is_visible()
        assert page.locator("#noiseMeter").get_attribute("aria-valuenow") == "0"

    def end_with_gift(skip=False):
        tap("#leave")
        page.wait_for_selector("#skipGift")
        assert page.locator("#rev").is_disabled()
        assert not page.locator("#leave").is_visible()
        assert not page.locator("#viewGift").is_visible()
        if skip:
            tap("#skipGift")
        page.wait_for_selector("#leave:visible")
        assert not page.locator("#rev").is_visible()

    page.goto(home)
    tap('[data-choice="mustang"]')
    tap('[data-starter="mustang"]')
    page.wait_for_selector("#carview canvas")
    before=save()
    invite()
    assert save()["owned"]==before["owned"]
    # Independent engines change score and RPM without throttle input.
    page.wait_for_function("""() => {
      const lanes = document.querySelectorAll('.hypeLane');
      return [0,2].every(i => parseInt(lanes[i].querySelector('strong').textContent)>55);
    }""")
    page.wait_for_selector(".hypeLane.leading")
    assert page.locator(".hypeRail[aria-valuenow]").count()==3
    assert page.locator("#points").inner_text()=="0 pts"
    end_with_gift(True)
    assert int(page.locator("#sceneSub").inner_text().split("£")[1].split()[0].replace(",",""))>1000
    rewarded=save()
    tap("#viewGift")
    after=save()
    assert rewarded["owned"] == after["owned"]
    assert after["cash"] == before["cash"] and after["parts"] == before["parts"]
    added = [(key,v) for key,row in after["owned"].items() for v in row if v not in before["owned"][key]]
    assert len(added)==1, added
    key,index = added[0]
    assert after["owned"] == after["builds"]["mustang"]["owned"]
    assert after["invite"] is None and after["meets"]==1
    assert page.locator(".fitActions .buy").inner_text()=="Fit free"
    tap(f'[data-buy="{key}:{index}"]')
    assert save()["cash"] == before["cash"] and save()["parts"][key]==index
    page.reload()
    page.wait_for_selector("#carview canvas")
    assert not page.locator("[data-meet=join]").count()
    assert save()["owned"] == after["owned"] and save()["parts"][key]==index
    draw=0.90
    invite()
    assert not page.locator("#viewGift").is_visible()
    tap("#leave")
    saved=save()
    assert saved["meets"]==2 and saved["owned"]==after["owned"]
    draw,risk=.2,.099
    invite()
    end_with_gift(True)
    assert page.locator(".handover[data-shot=stolen]").is_visible()
    assert not page.locator("#viewGift").is_visible()
    tap("#leave")
    assert save()["owned"]==saved["owned"] and save()["cash"]==saved["cash"]
    # Safe gift but a shutdown. Existing parts and balance must be isolated.
    risk=.1
    invite()
    assert not page.locator("#viewGift").is_visible()
    page.keyboard.down("Space")
    page.wait_for_selector("#call.policeWarning")
    page.keyboard.up("Space")
    charge = int(page.locator("#noiseMeter").get_attribute("aria-valuenow"))
    assert 40 < charge < 100
    page.wait_for_function("Number(document.querySelector('#noiseMeter').getAttribute('aria-valuenow')) < " + str(charge-3))
    assert int(page.locator("#noiseMeter").get_attribute("aria-valuenow"))>0
    assert int(page.locator("#tips").inner_text()[2:])>0
    page.keyboard.down("Space")
    page.wait_for_selector(".busted")
    page.keyboard.up("Space")
    assert save()["cash"]==saved["cash"]-250
    assert not page.locator("#skipGift").is_visible()
    assert "Police" in page.locator(".handoverHead span").text_content()
    assert page.locator("#noiseMeter").get_attribute("aria-valuenow") == "100"
    assert not page.locator("#viewGift").is_visible()
    for k in ("parts","owned","meetWins","meetBest","meetBoost"):
        assert save()[k]==saved[k], k
    tap("#leave")
    page.reload()
    page.wait_for_selector("#carview canvas")
    assert save()["cash"]==saved["cash"]-250 and save()["invite"] is None
    # Reduced motion skips the scene, but keeps the same random outcome.
    page.emulate_media(reduced_motion="reduce")
    risk=.01
    invite()
    tap("#leave")
    assert page.locator(".handover[data-shot=stolen]").is_visible()
    assert not page.locator("#skipGift").is_visible()
    tap("#leave")
    saved=save()
    page.emulate_media(reduced_motion="no-preference")
    page.unroute("**/meet.js?dd=*", fixture)
    page.goto(home+"dist/meet/?car=escort&sponsor=19")
    tap("[data-meet=join]")
    page.wait_for_selector("#rev:enabled")
    assert not page.locator(".handover").is_visible()
    tap("#leave")
    page.wait_for_selector(".handover[data-shot=part]")
    page.wait_for_selector(".handover[data-shot=received]")
    page.wait_for_selector("#viewGift")
    tap("#viewGift")
    tap(".fitActions .buy")
    assert save()==saved and not errors, errors
    browser.close()
    server.shutdown()
    print(engine,"rare gift, rev battle, fit, reload, no prize, theft, shutdown, fine, reduced motion and demo isolation passed")
