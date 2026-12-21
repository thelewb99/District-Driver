"""Fit a C2 flame kit and carry actual petrol use into Career and Drag."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                 args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width": 375, "height": 667}, has_touch=True,
                            is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(40000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    tap("[data-sub=performance]")
    tap("[data-part=flameKit]")
    tap('[data-preview="flameKit:1"]')
    assert state()["parts"]["flameKit"] == 0
    tap('[data-buy="flameKit:1"]')
    wallet = state()["cash"]
    assert wallet == 1450 and state()["builds"]["350z"]["parts"]["flameKit"] == 1
    assert not page.locator("[data-refuel]").count()
    page.evaluate("() => { ddCity.ctx.S.invite = 0; ddCity.ctx.save(); ddCity.go('meet'); }")
    page.wait_for_selector("#flame:enabled")
    tap("#flame")
    assert state()["fuelPct"] == 90 and state()["cash"] == wallet
    tap("#leave")
    page.wait_for_selector(".shopList [data-refuel]")
    page.reload()
    page.wait_for_selector(".shopList [data-refuel]")
    assert "90%" in page.locator("[data-refuel]").inner_text()
    assert state()["builds"]["350z"]["fuelPct"] == 90
    tap("[data-tab=opponents]")
    assert page.locator('[data-rival="0"]').is_disabled()
    assert "£6" in page.locator("[data-refuel]").inner_text()
    tap("[data-tab=map]")
    tap('[data-world-event="d0-0"]')
    assert page.locator("[data-world-start]").is_disabled()
    # Even a stale launch action cannot debit an entry or start the clock.
    assert page.evaluate("""async () => {
        const c = ddCity.ctx, { eventsFor } = await import('./world.js');
        const e = eventsFor(c, 0)[0], cash = c.S.cash, runs = c.city.runs;
        ddCity.go('run', {...e, fee: 90});
        return ddCity.route === 'event' && c.S.cash === cash && c.city.runs === runs;
    }""")
    tap("[data-refuel]")
    assert state()["cash"] == wallet - 6 and state()["fuelPct"] == 100
    assert page.locator("[data-world-start]").is_enabled()
    tap("[data-tab=opponents]")
    assert page.locator('[data-rival="0"]').is_enabled()
    assert not page.locator("[data-refuel]").count()
    # A driver with no cash can still refill and reach the free races.
    page.evaluate("""() => {
        const c = ddCity.ctx;
        c.S.cash = c.S.fuelPct = 0;
        c.save();
        ddCity.go("opponents");
    }""")
    assert "free" in page.locator("[data-refuel]").inner_text().lower()
    tap("[data-refuel]")
    assert state()["cash"] == 0 and state()["fuelPct"] == 100
    assert page.locator('[data-rival="0"]').is_enabled()
    assert not errors, errors
    print("C2 Flame kit, fuel use, reload, Career and Drag entry checks and emergency top-up passed.")
    browser.close()
    server.shutdown()
