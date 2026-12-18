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
    draw = 0.411
    def fixture(route):
        code = Path("meet.js").read_text()
        route.fulfill(body=code.replace("sponsorDemo ? 0 : Math.random()", str(draw)),
                      content_type="text/javascript")
    page.route("**/meet.js?dd=17", fixture)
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

    page.goto(home)
    tap('[data-choice="mustang"]')
    tap('[data-starter="mustang"]')
    page.wait_for_selector("#carview canvas")
    before=save()
    invite()
    assert page.locator(".sponsorGift").is_visible()
    after=save()
    assert after["cash"] == before["cash"] and after["parts"] == before["parts"]
    added = [(key,v) for key,row in after["owned"].items() for v in row if v not in before["owned"][key]]
    assert len(added)==1, added
    key,index = added[0]
    assert after["owned"] == after["builds"]["mustang"]["owned"]
    assert after["invite"] is None and after["meets"]==1
    assert int(page.locator(".sponsorGift span").inner_text().split(" ")[0][1:].replace(",",""))>1000
    # Independent engines change score and RPM without throttle input.
    page.wait_for_function("""() => {
      const lanes = document.querySelectorAll('.hypeLane');
      return [0,2].every(i => parseInt(lanes[i].querySelector('strong').textContent)>55);
    }""")
    page.wait_for_selector(".hypeLane.leading")
    assert page.locator(".hypeRail[aria-valuenow]").count()==3
    assert page.locator("#points").inner_text()=="0 pts"
    tap("#viewGift")
    assert page.locator(".fitActions .buy").inner_text()=="Fit free"
    tap(f'[data-buy="{key}:{index}"]')
    assert save()["cash"] == before["cash"] and save()["parts"][key]==index
    page.reload()
    page.wait_for_selector("#carview canvas")
    assert not page.locator("[data-meet=join]").count()
    assert save()["owned"] == after["owned"] and save()["parts"][key]==index
    draw=0.90
    invite()
    assert not page.locator(".sponsorGift").count()
    assert not page.locator("#viewGift").is_visible()
    tap("#leave")
    saved=save()
    assert saved["meets"]==2 and saved["owned"]==after["owned"]
    page.unroute("**/meet.js?dd=17", fixture)
    page.goto(home+"dist/meet/?car=escort&sponsor=17")
    tap("[data-meet=join]")
    page.wait_for_selector(".sponsorGift")
    tap("#viewGift")
    tap(".fitActions .buy")
    assert save()==saved and not errors, errors
    browser.close()
    print(engine,"rare gift, rev battle, fit, reload, no prize and demo isolation passed")
