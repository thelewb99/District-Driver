"""C2 sponsor attention, persistent notoriety, optional revs and isolated gifts."""
import os
import threading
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
    page.on("pageerror", lambda e:errors.append(e.stack or str(e)))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.set_default_timeout(35000)
    home = f"http://127.0.0.1:{server.server_port}/"
    # Control sponsor and theft draws in career only. Use the visit's
    # actual score in this test while leaving it out of the player HUD.
    draw, risk = 0.0, 0.5
    def fixture(route):
        response = route.fetch()
        code = response.text()
        score = "pts = Math.floor(attention);"
        assert score in code
        code = code.replace(score, score+" window.earnedC2 = pts;")
        if "/dist/" not in route.request.url:
            offer_roll = "sponsorDemo ? 0 : Math.random()"
            theft_roll = "sponsorOutcome(gift, sponsorDemo)"
            assert offer_roll in code and theft_roll in code, "Sponsor fixture no longer matches the game"
            code = code.replace(offer_roll, str(draw)).replace(
                theft_roll, f"sponsorOutcome(gift, sponsorDemo, ()=>{risk})")
        route.fulfill(response=response, body=code)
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
        assert not page.locator("#points, #noiseMeter, #sponsorChance, #interestMeter").count()

    def rev_to(target):
        # Follow engine speed rather than assuming a particular frame rate.
        # Lift before the limiter, then wait for the revs and complaints to fall.
        page.locator("#rev").focus()
        for _ in range(25):
            page.wait_for_function("""() => parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<2200""")
            page.keyboard.down("Space")
            page.wait_for_function("""target => window.earnedC2>=target ||
                parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>=4500""", arg=target)
            page.keyboard.up("Space")
            earned = page.evaluate("window.earnedC2")
            if earned >= target:
                return earned
        raise AssertionError(f"Did not reach {target} notoriety")

    def end_with_gift():
        tap("#leave")
        assert not page.locator("#skipGift").count()
        assert page.locator(".handover").is_visible()
        assert page.locator("#leave").is_visible()
        assert not page.locator("#rev").is_visible()

    page.goto(home)
    tap('[data-choice="mustang"]')
    tap('[data-starter="mustang"]')
    page.wait_for_selector("#carview canvas")
    before=save()
    invite()
    assert save()["owned"]==before["owned"]
    # The other cars rev on their own. With the best possible sponsor draw,
    # sitting back still leaves the car, bank and reputation untouched.
    page.wait_for_timeout(1250)
    assert not page.locator(".hypeLane, #tips").count()
    assert page.evaluate("window.earnedC2")==0
    tap("#leave")
    page.wait_for_selector("#carview canvas")
    quiet=save()
    assert quiet["meets"]==1 and quiet["invite"] is None
    for key in ("cash", "owned", "notoriety", "sponsorGifts", "wins", "losses"):
        assert quiet[key]==before[key], key
    assert not quiet.get("meetBoost") and not quiet.get("meetWins")

    draw=0.411
    invite()
    assert rev_to(100)==100
    assert save()["notoriety"]==0
    end_with_gift()
    assert int(page.locator("#sceneSub").inner_text().split("£")[1].split()[0].replace(",",""))>1000
    rewarded=save()
    assert rewarded["notoriety"]==100 and rewarded["sponsorGifts"]==1
    tap("#viewGift")
    after=save()
    assert rewarded["owned"] == after["owned"]
    assert after["notoriety"]==100 and after["sponsorGifts"]==1
    assert after["cash"] == before["cash"] and after["parts"] == before["parts"]
    added = [(key,v) for key,row in after["owned"].items() for v in row if v not in before["owned"][key]]
    assert len(added)==1, added
    key,index = added[0]
    assert after["owned"] == after["builds"]["mustang"]["owned"]
    assert after["invite"] is None and after["meets"]==2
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
    gained=rev_to(8)
    tap("#leave")
    page.wait_for_selector("#carview canvas")
    saved=save()
    assert saved["meets"]==3 and saved["owned"]==after["owned"]
    assert saved["notoriety"]==100+gained and saved["sponsorGifts"]==1
    assert saved["cash"]==before["cash"]
    draw,risk=0,.099
    invite()
    gained=rev_to(8)
    end_with_gift()
    assert page.locator(".handover[data-shot=stolen]").is_visible()
    assert not page.locator("#viewGift").is_visible()
    tap("#leave")
    assert save()["owned"]==saved["owned"] and save()["cash"]==saved["cash"]
    assert save()["notoriety"]==saved["notoriety"]+gained and save()["sponsorGifts"]==1
    saved=save()
    # Only sustained revving can cause a shutdown. Check a brief noisy
    # pull, a cooling pause, then an uninterrupted pull with a single fine.
    risk=.1
    invite()
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    page.wait_for_selector("#rpm.redline")
    page.keyboard.up("Space")
    page.wait_for_function("parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))<2000")
    assert not page.locator(".busted, .policeWarning").count()
    assert page.evaluate("window.earnedC2") > 0
    page.keyboard.down("Space")
    page.wait_for_selector(".busted")
    page.keyboard.up("Space")
    assert save()["cash"]==saved["cash"]-250
    assert not page.locator("#skipGift").is_visible()
    assert "Police" in page.locator(".handoverHead span").text_content()
    assert not page.locator("#viewGift").is_visible()
    for k in ("parts","owned","notoriety","sponsorGifts","wins","losses"):
        assert save()[k]==saved[k], k
    tap("#leave")
    page.reload()
    page.wait_for_selector("#carview canvas")
    assert save()["cash"]==saved["cash"]-250 and save()["invite"] is None
    # The immediate receipt is also used with reduced motion.
    page.emulate_media(reduced_motion="reduce")
    risk=.01
    invite()
    rev_to(8)
    tap("#leave")
    assert page.locator(".handover[data-shot=stolen]").is_visible()
    assert not page.locator("#skipGift").is_visible()
    tap("#leave")
    saved=save()
    page.emulate_media(reduced_motion="no-preference")
    page.goto(home+"dist/meet/?car=escort&sponsor=19")
    tap("[data-meet=join]")
    page.wait_for_selector("#rev:enabled")
    assert not page.locator(".handover").is_visible()
    tap("#leave")
    page.wait_for_selector(".handover[data-shot=received]")
    page.wait_for_selector("#viewGift")
    tap("#viewGift")
    tap(".fitActions .buy")
    assert save()==saved and not errors, errors
    browser.close()
    server.shutdown()
    print(engine,"idle visit, notoriety, rare gift, free fit, reload, no offer, theft, quiet visits and noisy shutdowns, fines, reduced motion and demo isolation passed")
