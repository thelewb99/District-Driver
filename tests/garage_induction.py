"""Exercise gang prices, mutually exclusive induction and engine swaps on a phone."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(("127.0.0.1",0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"])
    page = browser.new_page(viewport={"width":375, "height":667}, reduced_motion="reduce",
                            has_touch=True, is_mobile=True)
    page.set_default_timeout(9000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Look at the actual manual race drivetrain, without shipping a debug hook.
    src = Path("index.html").read_text()
    marker = '        render();\n      })();'
    assert src.count(marker) == 1
    page.route("**/index.html?dev=1", lambda r: r.fulfill(content_type="text/html",
               body=src.replace(marker, "window.manualCar = () => race.player;\n" + marker)))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html?dev=1")
    def tap(selector):
        page.locator(selector).first.tap()
    def saved():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    def focus(key):
        tap("[data-part=" + key + "]")
    def preview(key, value):
        tap(f'[data-preview="{key}:{value}"]')
    def fit(key, value):
        preview(key, value)
        tap(f'[data-buy="{key}:{value}"]')
    def stats():
        return page.evaluate("ddCity.ctx.stats()")
    def hp():
        return int(page.locator(".specButton small").inner_text().split(" hp")[0])

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    page.evaluate("""() => {
      ddCity.ctx.S.cash=150000;
      ddCity.ctx.city.xp=500;
      ddCity.ctx.city.unlocked=7;
      ddCity.ctx.city.gangs={active:"switchyard"};
      ddCity.ctx.save();
    }""")
    tap('[data-sub=body]')
    assert not page.locator("[data-part=decal],[data-part=livery],[data-part=camber]").count()
    tap('[data-sub=performance]')
    assert not page.locator("[data-part=pads],[data-part=finalDrive]").count()
    focus("brakes")
    assert "25% off" in page.locator(".shopTerms").inner_text()
    assert "£75" in page.locator('[data-preview="brakes:1"]').inner_text()
    fit("brakes", 1)
    assert saved()["cash"] == 149925
    focus("turbo")
    fit("turbo", 4)
    assert not stats()["blower"] and not stats()["turbo"]
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert not stats()["blower"], "new airflow upgrade converted into old implicit blower"
    tap('[data-sub=performance]')
    focus("compressor")
    fit("compressor", 2)
    assert stats()["blower"] and not stats()["turbo"]
    assert "Blower drive" in page.locator("[data-part=turbo]").inner_text()
    assert "Headers" in page.locator("[data-part=manifold]").inner_text()
    focus("system")
    assert "Turbo-back" not in page.locator(".options").inner_text()
    focus("compressor")
    fit("compressor", 1)
    assert stats()["turbo"] and not stats()["blower"]
    focus("system")
    assert "Turbo-back" in page.locator(".options").inner_text()
    fit("system", 4)
    focus("compressor")
    cash = saved()["cash"]
    fit("compressor", 0)
    assert saved()["cash"] == cash
    assert hp() == stats()["hp"]
    tap('[data-cityto=swaps]')
    if page.locator('[data-tutorial=swaps] .tip-done').count():
        tap('[data-tutorial=swaps] .tip-done')
    tap('[data-swap=swap-jz]')
    tap('[data-order=swap-jz]')
    assert stats()["turbo"] and not stats()["blower"]
    tap("[data-tab=garage]")
    assert hp() == stats()["hp"]
    tap('[data-sub=performance]')
    focus("compressor")
    preview("compressor", 2)
    predicted = int(page.locator(".specButton em").inner_text().split(" hp")[0])
    tap('[data-buy="compressor:2"]')
    assert stats()["hp"] == predicted == hp()
    assert stats()["blower"] and not stats()["turbo"]
    assert stats()["spec"]["voiceId"] == "jz"
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert hp() == predicted
    tap('[data-tab=opponents]')
    tap('[data-rival="0"]')
    page.wait_for_selector("#tap:enabled")
    assert "GRID UNAVAILABLE" not in page.locator("#raceTitle").inner_text()
    d = page.evaluate("manualCar()")
    assert d["hp"] == predicted == stats()["hp"]
    assert d["spec"]["blower"] and not d["spec"]["turbo"]
    assert d["spec"]["voiceId"] == "jz"
    assert not errors, errors
    print("Phone shop prices, saved induction, swapped previews and manual drag drivetrain passed")
    browser.close()
    server.shutdown()
