"""Run through the public starter list, guide and a migration in an isolated browser."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


starters = {"camaro", "mustang", "challenger", "350z", "celica", "tt", "e46", "escort", "mini"}
later = {"corvette", "r33", "m3", "alpine", "vantage", "golfr", "rs3", "rs4", "lc500", "m3touring", "trackhawk", "trx", "gt3rs", "temerario", "f12", "812", "v12vantage"}
retired = {"crz", "clk", "406", "laguna", "rcz", "c2", "mgb", "xk8"}
gates = {"market": 15, "dyno": 30, "shows": 60, "sponsors": 75, "auction": 120}

with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(is_mobile=True, has_touch=True, viewport={"width": 375, "height": 667})
    page.set_default_timeout(12500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def tap(selector):
        page.locator(selector).first.tap()

    def save():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{srv.server_port}/?dev=1&career=16")
    page.wait_for_selector("[data-choice]")
    assert page.title().startswith("Revline")
    logo = page.locator(".brand")
    assert logo.inner_text() == "REVLINE" and logo.locator("span").inner_text() == "REV"
    assert logo.evaluate("el=>getComputedStyle(el.firstChild).color") == "rgb(255, 53, 75)"
    assert logo.evaluate("el=>getComputedStyle(el).color") == "rgb(255, 255, 255)"
    choices = page.locator("[data-choice]").evaluate_all("els=>els.map(el=>el.dataset.choice)")
    assert len(choices) == 9 and set(choices) == starters
    for chosen in choices:
        assert page.locator("[data-starter]").get_attribute("data-starter") == chosen
        tap('[data-stepcar="1"]')
    tap('[data-starter="350z"]')
    page.wait_for_selector(".sw-map")
    assert save()["cash"] == 1800 and save()["carId"] == "350z"
    tap(".tip-done")
    tap("[data-cityto=guide]")
    assert page.locator("[data-guide=dyno]").is_disabled()
    page.evaluate("ddCity.go('dyno')")
    assert page.locator(".howto").is_visible()
    tap("[data-guide-tips]")
    assert not save()["city"]["guide"]["tips"]
    page.reload()
    page.wait_for_selector(".sw-map")
    assert not page.locator(".first-tip").count()
    tap("[data-cityto=guide]")
    tap("[data-replay-tips]")
    tap("[data-guide=map]")
    page.wait_for_selector("[data-tutorial=map]")
    for key, xp in gates.items():
        assert page.evaluate("""([key, xp]) => {
            const c=ddCity.ctx;
            c.city.xp=xp-1;
            if (c.locked(key)!==xp) return false;
            c.city.xp=xp;
            return !c.locked(key) && c.unlocks(xp-1).length===1 && c.unlocks(xp-1)[0][0]===key;
        }""", [key, xp]), key
    page.evaluate("ddCity.ctx.save()")
    page.reload()
    page.wait_for_selector(".sw-map")
    tap("[data-cityto=guide]")
    assert page.locator("[data-guide][aria-disabled=true]").count() == 0
    tap("[data-guide=dyno]")
    page.wait_for_selector("[data-tutorial=dyno]")
    # Verify the rig has loaded before replacing the save and reloading.
    page.wait_for_selector(".dyRig canvas")
    page.evaluate("""ids => {
        const s=JSON.parse(localStorage.dragDistrictV2);
        delete s.city.guide;
        s.city.v=1;
        s.city.xp=0;
        for (const id of ids) s.builds[id]={};
        s.carId='rcz';
        localStorage.dragDistrictV2=JSON.stringify(s)
    }""", sorted(retired))
    page.reload()
    page.wait_for_selector(".sw-map")
    old = save()
    assert old["carId"] == "rcz" and retired.issubset(old["builds"])
    assert old["city"]["guide"]["legacy"]
    assert page.evaluate("!ddCity.ctx.locked('auction')")
    tap("[data-tab=dealer]")
    tap("[data-dealercountry=All]")
    ids = []
    for i in range(6):
        page.wait_for_selector("[data-card]")
        ids.extend(page.locator("[data-card]").evaluate_all("els=>els.map(el=>el.dataset.card)"))
        if i < 5:
            tap('[data-dealerpage="1"]')
    assert len(ids) == 26 and set(ids) == starters | later, ids
    assert not errors, errors
    print(engine, "passed all nine starter choices, five XP unlocks, tip persistence and eight legacy cars with 26 in the dealer.")
    browser.close()
