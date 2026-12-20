"""Check the pre-race Service bay on an isolated phone save.

Run from the project root with ENGINE=chromium or ENGINE=webkit.
Set CAPTURE to a directory for phone screenshots.
"""
import os
import re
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
        options["args"] = ["--disable-webgl"]
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(viewport={"width": 375, "height": 667},
                            has_touch=True, is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def fleet():
        saved = state()
        return saved["city"]["fleet"][saved["carId"]]

    def inspect(label):
        assert page.evaluate("""() => {
          const host = document.querySelector('.city-host');
          return host && host.scrollWidth <= host.clientWidth + 1 &&
            document.documentElement.scrollWidth <= innerWidth + 1;
        }"""), label
        if os.getenv("CAPTURE"):
            path = Path(os.environ["CAPTURE"]) / f"service-{engine}-{label}.png"
            path.parent.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(path))

    def pay(key):
        button = page.locator(f'[data-maintain="{key}"]')
        price = re.search(r"£([\d,]+)", button.inner_text())
        assert price, (key, button.inner_text())
        due = int(price[1].replace(",", ""))
        assert due > 0
        before = state()
        button.tap()
        after = state()
        assert before["cash"] - after["cash"] == due, key
        for field in ("parts", "owned", "partReceipts"):
            assert after[field] == before[field], (key, field)

    def setup():
        tap(".sw-event [data-advice]")
        tap("[data-service-tab=setup]")
        page.wait_for_selector(".ct-service .sv-forecast")

    def select(key, value):
        tap(f'[data-setup="{key}"][data-value="{value}"]')

    def apply():
        before = state()
        tap("[data-apply-setup]")
        assert state()["cash"] == before["cash"]
        assert state()["parts"] == before["parts"]
        page.wait_for_selector(".sw-event [data-world-start]")

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    tap("[data-sub=performance]")
    for part in ("clutch", "tyres", "intake"):
        tap(f"[data-part={part}]")
        tap(f'[data-preview="{part}:1"]')
        tap(f'[data-buy="{part}:1"]')
        assert state()["parts"][part] == 1

    # Seed damage on the active car only. A spare Z and an AWD Skyline
    # let us check setup isolation independently of the dealership.
    page.evaluate("""() => {
      const c = ddCity.ctx;
      c.city.business.property = 5;
      c.S.cash = 5000;
      if (!c.add('350z') || !c.add('r33')) throw Error("Could not add test builds");
      const f = c.city.fleet['350z'];
      f.condition = {engine:72, clutch:0, shafts:91, radiator:82, tyres:72.75};
      f.oil = 35;
      f.filter = 43;
      f.tyreHealth = {fl:42, fr:82, rl:79, rr:88};
      c.save();
    }""")
    tap("[data-tab=map]")
    tap('[data-world-event="d0-0"]')
    title = page.locator(".sw-event h2").inner_text()
    assert page.locator(".sw-event [data-advice]").count() == 1
    assert "service" in page.locator(".sw-event [data-advice]").inner_text().lower()
    assert not page.locator(".sw-event :is([data-garage], [data-dyno], [data-swaps])").count()
    assert page.locator("[data-world-start]").is_disabled()
    page.locator(".sw-event [data-advice]").scroll_into_view_if_needed()
    inspect("locked")
    tap(".sw-event [data-advice]")
    inspect("repairs")
    pay("clutch")
    assert fleet()["condition"]["clutch"] == 100 and fleet()["condition"]["engine"] == 72
    assert fleet()["oil"] == 35 and fleet()["filter"] == 43
    pay("oil")
    assert fleet()["oil"] == 100 and fleet()["filter"] == 43
    pay("filter")
    assert fleet()["filter"] == 100
    pay("fl")
    assert fleet()["tyreHealth"] == {"fl": 100, "fr": 82, "rl": 79, "rr": 88}
    assert fleet()["condition"]["tyres"] == 87.25
    inspect("tyres")
    tap(".ct-service [data-return]")
    assert page.locator(".sw-event h2").inner_text() == title
    assert page.locator("[data-world-start]").is_enabled()

    saved = fleet()
    setup()
    assert not page.locator("[data-setup=split]:visible").count()
    select("rear", 20)
    assert fleet().get("setup") == saved.get("setup")
    tap(".ct-service [data-return]")
    assert fleet() == saved, "Leaving without applying must discard the preview"
    setup()
    # A preview note appears even for a neutral change. Compare the actual
    # predicted time, then check the event uses that same prediction.
    forecast = page.locator(".sv-forecast b").first.inner_text()
    for key, value in (("height", -10), ("camber", -2), ("rear", 20)):
        select(key, value)
    preview = page.locator(".sv-forecast b").first.inner_text()
    assert preview != forecast
    inspect("setup")
    apply()
    assert page.locator(".sw-event h2").inner_text() == title
    assert preview in page.locator(".sw-event").inner_text()
    tuned = fleet()["setup"]
    assert [tuned[k] for k in ("height", "camber", "rear")] == [-10, -2, 20]
    tap(".sw-event [data-advice]")
    pay("service")
    assert all(value == 100 for value in fleet()["condition"].values())
    assert all(value == 100 for value in fleet()["tyreHealth"].values())
    assert fleet()["setup"] == tuned
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert page.evaluate("ddCity.ctx.stats().setup")["rear"] == 20
    assert page.evaluate("ddCity.ctx.city.parked[0].fleet.setup?.rear || 0") == 0

    # An independent AWD car exposes front/rear power distribution.
    page.evaluate("""() => {
      const c = ddCity.ctx;
      if (!c.equip('r33')) throw Error("Could not equip the AWD fixture");
      c.save();
      c.firstRace();
    }""")
    setup()
    for width, height in ((320, 568), (390, 844), (568, 320)):
        page.set_viewport_size({"width": width, "height": height})
        # scroll_into_view_if_needed doesn't account for the sticky footer.
        # Check the actual hit targets at each viewport, including rotation.
        select("split", 40)
        select("split", 60)
        choice = page.locator('[data-setup=split][data-value="60"]')
        choice.evaluate("button => button.scrollIntoView({block:'center'})")
        assert choice.get_attribute("aria-pressed") == "true"
        assert choice.evaluate("""button => {
          const r = button.getBoundingClientRect();
          return r.width >= 43 && r.height >= 43 &&
            button.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
        }""")
        inspect(f"awd-{width}")
    page.set_viewport_size({"width": 375, "height": 667})
    apply()
    assert fleet()["setup"]["split"] == 60
    assert page.evaluate("ddCity.ctx.stats().setup.split") == 60

    # Race through to the first decision. Even a partial run should leave
    # service wear on this car alone and preserve the applied AWD split.
    tap("[data-world-start]")
    page.wait_for_selector("dialog[open] [data-choice=push]", timeout=60000)
    tap("dialog[open] [data-md=retire]")
    tap("dialog[open] [data-md=confirm]")
    page.wait_for_selector(".ct-results")
    used = fleet()
    assert used["oil"] < 100 and used["filter"] < 100
    assert used["tyreHealth"]["fl"] < used["tyreHealth"]["rl"] < 100
    assert used["setup"]["split"] == 60
    assert state()["city"]["fleet"]["350z"]["setup"] == tuned
    assert state()["city"]["fleet"]["350z"]["oil"] == 100
    assert not errors, errors
    print(engine, "Individual repairs, RWD and AWD setup, preview, reload, isolation and race wear passed")
    browser.close()
    server.shutdown()
