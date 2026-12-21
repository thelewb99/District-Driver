"""Sell a fitted exhaust and an unfitted C2 gift in a phone-sized career."""
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def sponsor_draw(route):
    # Fix the offer and theft rolls only. C2 selects and awards the part.
    response = route.fetch()
    source = response.text()
    for original, fixed in [
        ("sponsorDemo ? 0 : Math.random()", "0"),
        ("sponsorOutcome(gift, sponsorDemo)", "sponsorOutcome(gift, sponsorDemo, () => 0.5)"),
    ]:
        assert original in source, original
        source = source.replace(original, fixed)
    route.fulfill(response=response, body=source)


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = dict(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]) if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 375, "height": 667}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/meet.js?dd=*", sponsor_draw)

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def reload_garage():
        page.reload()
        page.wait_for_selector("#carview canvas")
        return state()

    def sell(key, index, value, *, gift=False):
        before = state()
        amount = round(value * 0.6)
        tap("[data-sub=sell]")
        button = f'button[data-sell-part="{key}:{index}"]'
        # Stock parts must never appear, even after a free refit.
        assert page.locator("[data-sell-part]").count() == (2 if gift else 1)
        row = page.locator(button).inner_text().lower()
        assert ("sponsor gift" in row) == gift and f"£{amount:,}" in row
        tap(button)
        dialog = page.locator("dialog#partSale[open]").inner_text()
        assert "60%" in dialog and f"£{value:,}" in dialog and f"£{amount:,}" in dialog
        assert f"£{before['cash'] + amount:,}" in dialog
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        tap("#partSale [data-dismiss]")
        cancelled = state()
        for field in ("cash", "owned", "parts"):
            assert cancelled[field] == before[field], field
        tap(button)
        tap("#partSale [data-confirm-sale]")
        assert page.locator(button).count() == 0
        after = state()
        assert after["cash"] == before["cash"] + amount
        assert index not in after["owned"][key]
        assert f"{key}:{index}" not in after["partReceipts"]
        for field in ("owned", "parts", "partReceipts"):
            assert after["builds"]["350z"][field] == after[field], field
        restored = reload_garage()
        for field in ("owned", "cash", "parts", "sponsorGifts"):
            assert restored[field] == after[field], field
        return restored

    page.goto(f"http://127.0.0.1:{server.server_port}/")
    tap('[data-starter="350z"]')
    tap("[data-sub=performance]")
    stock = state()
    tap('[data-preview="system:5"]')
    tap('[data-buy="system:5"]')
    fitted = state()
    assert fitted["parts"]["system"] == 5 and fitted["cash"] == stock["cash"] - 1020
    sold = sell("system", 5, 1020)
    assert sold["parts"] == stock["parts"] and sold["owned"] == stock["owned"]

    # The refit must charge full price again.
    tap("[data-sub=performance]")
    tap('[data-preview="system:5"]')
    assert "£1,020" in page.locator('[data-buy="system:5"]').inner_text()
    tap('[data-buy="system:5"]')
    rebought = state()
    assert rebought["cash"] == sold["cash"] - 1020 and rebought["parts"] == fitted["parts"]

    # Only supply the invitation. Earn attention and claim a real career gift.
    page.evaluate("""() => {
        const s = JSON.parse(localStorage.dragDistrictV2);
        s.invite = 0;
        localStorage.dragDistrictV2 = JSON.stringify(s);
    }""")
    reload_garage()
    tap("[data-meet=join]")
    page.wait_for_selector("#rev:enabled")
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    page.wait_for_function("parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>2800")
    page.keyboard.up("Space")
    tap("#leave")
    page.wait_for_selector(".handover[data-shot=received]")
    receipt = page.locator("#sceneSub").inner_text()
    value, quote = [int(n.replace(",", "")) for n in re.findall(r"£([\d,]+)", receipt)]
    assert quote == round(value * 0.6)
    tap("#viewGift")
    assert page.locator(".fitActions .buy").inner_text() == "Fit free"
    rewarded = state()
    assert rewarded["cash"] == rebought["cash"] and rewarded["sponsorGifts"] == 1
    [(key, index)] = [(k, i) for k, items in rewarded["owned"].items()
                      for i in items if i not in rebought["owned"][k]]
    reload_garage()
    sold = sell(key, index, value, gift=True)
    assert sold["parts"] == rebought["parts"] and sold["owned"] == rebought["owned"]
    assert sold["sponsorGifts"] == 1 and not errors, errors
    browser.close()
    server.shutdown()
    print(engine, "fitted sale, repurchase, C2 gift sale and persistent balances passed")
