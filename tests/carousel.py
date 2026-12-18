"""Inspect the starter carousel on small screens with a fresh, isolated save."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = dict(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"]) if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 320, "height": 568}, is_mobile=True, has_touch=True)
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/?career=16")
    page.wait_for_selector(".st-main")

    def check(car):
        page.wait_for_selector(f'.st-main canvas[data-stock="{car}"]')
        assert page.locator(".st-line [aria-pressed=true]").get_attribute("data-choice") == car
        assert page.locator("[data-starter]").get_attribute("data-starter") == car
        assert page.locator("[data-demo]").get_attribute("data-demo") == car
        assert page.locator(".st-facts dd").count() == 6
        assert page.evaluate("""() => {
          const canvas=document.querySelector('.st-main canvas');
          const art=document.querySelector('.st-art');
          return document.documentElement.scrollWidth<=innerWidth &&
            canvas.offsetHeight<=art.clientHeight+1 && canvas.offsetWidth<=art.clientWidth+1 &&
            [...document.querySelectorAll('.st-facts dd')].every(el=>el.scrollWidth<=el.clientWidth+1);
        }"""), car

    check("350z")
    page.keyboard.press('ArrowLeft')
    check("mini")
    page.locator('[data-stepcar="1"]').tap()
    check("350z")
    page.wait_for_timeout(280)
    page.mouse.move(210, 153)
    page.mouse.down()
    page.mouse.move(82, 155, steps=5)
    page.mouse.up()
    check("celica")
    for car, hp, axle in [("camaro", 505, "RWD"), ("escort", 105, "FWD"),
                          ("mini", 178, "FWD"), ("mustang", 225, "RWD")]:
        page.locator(f'[data-choice="{car}"]').tap()
        check(car)
        facts = page.locator('.st-facts dd').all_inner_texts()
        assert facts[0] == f'{hp} hp' and facts[2] == axle, facts

    for width, height in [(390, 844), (844, 390), (1366, 768)]:
        page.set_viewport_size(dict(width=width, height=height))
        check("mustang")
        page.evaluate("window.scrollTo(0,0)")
        assert page.locator(".st-actions").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight"), width
    page.set_viewport_size(dict(width=390, height=844))
    page.locator("[data-demo]").tap()
    page.locator("[data-exit]").tap()
    check("mustang")
    assert not page.evaluate("localStorage.dragDistrictV2")
    page.evaluate('localStorage.dragDistrictV2=JSON.stringify({cash:3421,carId:"mini"})')
    saved = page.evaluate("localStorage.dragDistrictV2")
    page.goto(f"http://127.0.0.1:{server.server_port}/?showroom=16")
    page.locator('[data-choice="escort"]').tap()
    assert not page.locator('[data-starter]').count()
    page.locator('[data-demo="escort"]').tap()
    page.locator('[data-exit]').tap()
    page.wait_for_selector('[data-demo="escort"]')
    assert saved == page.evaluate("localStorage.dragDistrictV2")
    assert not errors, errors
    print(engine, "Starter stats, drag, wrap, test drive and responsive layouts passed.")
    browser.close()
