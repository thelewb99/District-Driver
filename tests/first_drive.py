"""Start with an empty browser, race the opening events and spend earned cash."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    options = {"executable_path": os.getenv(engine.upper())}
    if engine == "chromium":
        options["args"] = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader",
                           "--disable-accelerated-2d-canvas"]
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            is_mobile=True, has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(35000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    # Reproducible draws and faster playback. Use the same physics, grids,
    # prompts, payouts, saves, shop and gates as the shipped build.
    source = Path("race-view.js").read_text()
    marker = "const sim = simulation(stats, e);"
    assert source.count(marker) == 1 and "sim.step(dt * sim.rate);" in source
    source = source.replace(marker, """
      let seed = window.testSeed || 123;
      const sim = simulation(stats, e, () =>
        (window.testSeed = seed = seed * 16807 % 2147483647) / 2147483647);
    """).replace("sim.step(dt * sim.rate);", "sim.step(dt * sim.rate * 12);")
    page.route("**/race-view.js?dd=*", lambda r: r.fulfill(
        content_type="text/javascript", body=source))

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    def trace(*items):
        print("DRIVE", *items, flush=True)

    try:
        page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")
        tap("#rl-tour[open] [data-tour-skip]")
        assert state() is None
        tap('[data-starter="350z"]')
        assert state()["cash"] == 1800
        tap("[data-tab=map]")
        for number in range(3):
            event = f"d0-{number}"
            if number == 1:
                tap(f'[data-next="continue"][data-round="{event}"]')
            else:
                tap(f'[data-world-event="{event}"]')
            start = page.locator(".sw-event [data-world-start]")
            start.wait_for()
            trace(event, page.locator(".sw-grade").first.inner_text().replace("\n", " "),
                  "start button y", round(start.bounding_box()["y"]))
            if number == 2:
                assert start.is_disabled()
                before = state()["cash"]
                tap("[data-upgrade-part]")
                tap(".fitActions .buy")
                start.wait_for()
                trace("first part", before - state()["cash"], "hp", page.evaluate("ddCity.ctx.stats().hp"))
                assert state()["cash"] < before and page.evaluate("ddCity.ctx.stats().hp") >= 290
            assert start.is_enabled()
            tap("[data-world-start]")
            for _ in range(8):
                page.locator("dialog[open] [data-choice=push], .ct-results").first.wait_for()
                if page.locator(".ct-results").count():
                    break
                tap("dialog[open] [data-choice=push]")
            slip = state()
            trace(event, page.locator(".ct-results h1").inner_text(),
                  page.locator(".ct-payout").inner_text().replace("\n", " "), "cash", slip["cash"])
            assert slip["city"]["records"][event]["attempts"] == 1
            if number == 1:
                tap("[data-next=map]")
        page.reload()
        page.wait_for_function("!!window.ddCity")
        restored = state()
        for key in ("cash", "carId", "parts"):
            assert restored[key] == slip[key]
        assert restored["city"]["records"] == slip["city"]["records"]
        # A separate fault fixture starts AFTER the genuine fresh playthrough.
        # Break a driveshaft with too little cash to pay for it. No auto-grants.
        page.evaluate("""() => {
          const c = ddCity.ctx;
          c.S.cash = 90;
          c.city.fleet['350z'].condition.shafts = 0;
          c.save();
        }""")
        tap("[data-tab=map]")
        tap('[data-world-event="d0-0"]')
        assert page.locator("[data-world-start]").is_disabled()
        assert state()["cash"] == 90
        tap("[data-delivery=help]")
        assert state()["cash"] == 390
        tap("[data-maintain=service]")
        assert 0 < state()["cash"] < 390
        tap(".sv-actions [data-return]")
        assert page.locator("[data-world-start]").is_enabled()
        assert page.locator("[data-delivery=help]").count() == 0
        assert state()["city"]["records"] == restored["city"]["records"]
        trace("Delivery, full repair and return to event", state()["cash"])
        assert not errors, errors
    except Exception:
        trace(errors, page.locator("body").inner_text()[:1100])
        raise
    finally:
        browser.close()
