"""Verify temporary Career parts from the race card through to the simulation."""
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
        options["args"] = ["--disable-webgl"]
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(viewport={"width": 375, "height": 667}, has_touch=True,
                            is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # Inspect the exact inputs received by the six-driver simulation.
    source = Path("race-view.js").read_text()
    marker = "const sim = simulation(stats, e);"
    assert source.count(marker) == 1
    page.route("**/race-view.js?dd=*", lambda r: r.fulfill(
        content_type="text/javascript",
        body=source.replace(marker, "window.gridStats = {stats, event: e.id}; " + marker)))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def inventory():
        return page.evaluate("""() => {
          const read = ({parts, owned, partReceipts}) => ({parts, owned, partReceipts});
          const disk = JSON.parse(localStorage.dragDistrictV2);
          return [read(ddCity.ctx.S), read(disk), read(disk.builds['350z'])];
        }""")

    def power():
        return page.evaluate("ddCity.ctx.stats().hp")

    def forecast():
        return page.locator(".sw-event p").filter(has_text="Forecast ").first.inner_text()

    def capture(label):
        if not os.getenv("CAPTURE"):
            return
        page.locator(".sw-fit").evaluate("el => el.scrollIntoView({block: 'center'})")
        path = Path(os.environ["CAPTURE"]) / f"race-fit-{engine}-{number}-{label}.png"
        path.parent.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=str(path))

    def buy(part, grade):
        tap(f"[data-part={part}]")
        tap(f'[data-preview="{part}:{grade}"]')
        tap(f'[data-buy="{part}:{grade}"]')

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")

    # Check every tier and follow a power shortfall to the right shop preview.
    before = inventory()
    tap("[data-tab=map]")
    tap('[data-world-event="d0-2"]')
    assert page.locator("[data-difficulty]").count() == 3
    assert "290 hp" in page.locator(".sw-power").inner_text().lower()
    targets = []
    for level in (1, 2, 0):
        pick = f'[data-difficulty="{level}"]'
        tap(pick)
        assert page.locator(pick).get_attribute("aria-pressed") == "true"
        assert page.locator("[data-world-start]").is_disabled()
        assert "hp needed" in page.locator(".sw-grade").inner_text().lower()
        targets.append(forecast())
    assert len(set(targets)) == 3
    tip = page.evaluate("ddCity.ctx.powerTip(290)")
    assert tip and tip['hp'] >= 290
    tap("[data-upgrade-part]")
    assert page.locator(".fitActions .buy").get_attribute('data-buy') == f"{tip['part']}:{tip['level']}"
    assert inventory() == before
    tap("[data-return-event]")
    assert inventory() == before
    tap('[data-difficulty="1"]')
    event_name = page.locator(".sw-event h2").inner_text()
    tap("[data-upgrade-part]")
    part, grade = page.locator(".fitActions .buy").get_attribute("data-buy").split(":")
    tap(".fitActions .buy")
    assert page.locator(".sw-event h2").inner_text() == event_name
    assert page.locator('[data-difficulty="1"]').get_attribute("aria-pressed") == "true"
    purchase = inventory()
    assert all(build["parts"][part] == int(grade) for build in purchase)
    paid = purchase[0]["partReceipts"][part + ":" + grade]
    assert paid > 0 and page.evaluate("ddCity.ctx.S.cash") == 1800 - paid
    tap("[data-tab=garage]")
    tap("[data-sub=performance]")
    tap("[data-part=clutch]")
    tap('[data-preview="clutch:3"]')
    assert page.locator(".fitActions .buy").is_disabled()
    assert page.evaluate("ddCity.ctx.S.cash") == 1800 - paid
    page.evaluate("""() => {
      const c = ddCity.ctx;
      c.S.cash = 100000;
      c.city.unlocked = 3;
      for (let i = 0; i < 4; i++) c.city.records['d0-' + i] = {attempts: 3, wins: 3, levels: 7};
      c.city.records['d2-0'] = {attempts: 3, wins: 3, levels: 7};
      c.save();
    }""")
    tap("[data-sub=performance]")
    buy("engine", 6)
    # A power-eligible build on road tyres can still struggle in the Docks.
    # The suggested compound must match the selected grade and the live price.
    page.evaluate("ddCity.go('map', 2)")
    tap('[data-world-event="d2-0"]')
    tap('[data-difficulty="1"]')
    race = page.locator(".sw-event h2").inner_text()
    prior = inventory()
    cash = page.evaluate("ddCity.ctx.S.cash")
    chance = int(page.locator(".sw-match + .ct-row .sw-highlight").inner_text().rstrip("%"))
    tap('[data-suggest="tyres"]')
    assert inventory() == prior
    compound = page.locator(".fitActions .buy").get_attribute("data-buy")
    assert compound.startswith("tyres:")
    tap(".fitActions .buy")
    assert page.locator(".sw-event h2").inner_text() == race
    assert page.locator('[data-difficulty="1"]').get_attribute("aria-pressed") == "true"
    assert int(page.locator(".sw-match + .ct-row .sw-highlight").inner_text().rstrip("%")) > chance
    price = inventory()[0]["partReceipts"][compound]
    assert page.evaluate("ddCity.ctx.S.cash") == cash - price
    tap("[data-advice]")
    tap(".sv-actions [data-return]")
    assert page.locator(".sw-event h2").inner_text() == race
    assert page.locator('[data-difficulty="1"]').get_attribute("aria-pressed") == "true"
    tap("[data-tab=garage]")
    tap("[data-sub=performance]")
    buy("nitrous", 3)
    for number in (9, 10):
        no_gas = number == 9
        if not no_gas:
            tap("[data-tab=garage]")
            tap("[data-sub=performance]")
            buy("engine", 7)
        saved = inventory()
        original = power()
        assert saved[0]["parts"]["nitrous"] == 3
        assert saved[0]["partReceipts"]["engine:6"] > 0
        page.evaluate("ddCity.go('map', 0)")
        event = f'[data-world-event="d0-{number}"]'
        tap(event)
        start = page.locator(".sw-event [data-world-start]")
        assert start.is_disabled()
        cash = page.evaluate("ddCity.ctx.S.cash")
        before = forecast()
        panel = page.locator(".sw-fit").text_content()
        assert ("Twin bottle → No system" if no_gas else "Pro modified → Competition build") in panel
        capture("suggested")
        tap("[data-quick-fit]")
        capture("applied")
        assert start.is_enabled() and forecast() != before
        adjusted = power()
        if no_gas:
            assert adjusted == original
        else:
            assert original > 406 and 276 < adjusted <= 406
            assert f"{original} → {adjusted} hp" in panel
        assert f"{adjusted} hp" in page.locator(".sw-match > div").first.inner_text()
        assert inventory() == saved
        tap("[data-undo-fit]")
        assert start.is_disabled() and forecast() == before
        tap("[data-quick-fit]")
        tap(".sw-event [data-return]")
        tap(event)
        assert start.is_disabled() and power() == original
        tap("[data-quick-fit]")
        prediction = forecast()
        tap("[data-advice]")
        tap("[data-service-tab=setup]")
        assert power() == adjusted
        assert page.locator(".sv-forecast b").first.inner_text() in prediction
        tap(f'[data-setup=height][data-value="{-10 if no_gas else 10}"]')
        preview = page.locator(".sv-forecast b").first.inner_text()
        tap("[data-apply-setup]")
        assert start.is_enabled() and preview in forecast()
        assert inventory() == saved and page.evaluate("ddCity.ctx.S.cash") == cash
        start.tap()
        page.wait_for_selector('.md-screen[data-grid=ready]', timeout=60000)
        grid = page.evaluate("window.gridStats")
        assert grid["event"] == f"d0-{number}" and grid["stats"]["hp"] == adjusted
        assert grid["stats"]["mods"]["engine"] == 6
        assert (grid["stats"]["nitrous"] == 0) == no_gas
        assert inventory() == saved
        tap("[data-md=retire]")
        tap("dialog[open] [data-md=confirm]")
        page.wait_for_selector(".ct-results")
        assert power() == original and page.evaluate("ddCity.ctx.stats().nitrous") > 0
        assert inventory() == saved
        print(engine, grid["event"], original, "→", adjusted, "hp, restored", flush=True)

    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert power() == original and inventory() == saved

    # A stock Camaro exceeds this limit. A legal build cannot be invented.
    page.evaluate("""() => {
      const c = ddCity.ctx;
      c.city.business.property = 2;
      if (!c.add("camaro") || !c.equip("camaro")) throw Error("Could not equip Camaro");
      c.save();
    }""")
    page.evaluate("ddCity.go('map', 0)")
    tap('[data-world-event="d0-10"]')
    assert page.locator("[data-world-start]").is_disabled()
    assert not page.locator("[data-quick-fit]").count()
    capture("no-fit")
    tap("[data-change-car]")
    assert page.evaluate("ddCity.route") == "collection"
    assert not errors, errors
    browser.close()
    server.shutdown()
