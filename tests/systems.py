"""Check a complete exhaust purchase, sound preview and isolated test drive."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(is_mobile=True, has_touch=True, viewport={"width": 390, "height": 844})
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    base = f"http://127.0.0.1:{srv.server_port}"
    page.goto(base + "/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    tap('[data-starter="350z"]')
    tap("[data-sub=performance]")
    page.wait_for_selector(".ex-listen")
    assert "Turbo-back" not in page.locator(".shopList").inner_text()
    assert "Headers" in page.locator(".category").inner_text()
    tap('[data-preview="system:5"]')
    assert "HKS Full Dual" in page.locator(".inspectbar").inner_text()
    assert "/15325" in page.locator(".ex-strip a").get_attribute("href")
    assert state()["cash"] == 1800 and state()["parts"]["system"] == 0
    tap(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "true"
    page.wait_for_function("document.querySelector('.ex-listen').textContent.startsWith('■ ')")
    # Re-selecting a different exhaust during a pull should audition it too.
    for choice in [1, 5]:
        tap(f'[data-preview="system:{choice}"]')
        assert page.locator(".ex-listen").get_attribute("aria-pressed") == "true"
        assert state()["parts"]["system"] == 0
    tap("[data-compare]")
    assert page.locator(".fitActions .buy").is_disabled()
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
    tap("[data-compare]")
    tap('[data-buy="system:5"]')
    assert state()["cash"] == 780 and state()["parts"]["system"] == 5
    page.reload()
    tap("[data-sub=performance]")
    assert "HKS Full Dual" in page.locator(".inspectbar").inner_text()
    assert page.evaluate("ddCity.ctx.stats().hp") == 288
    tap(".ex-listen")
    page.wait_for_function("""() => {
        const button = document.querySelector('.ex-listen');
        const rpm = parseInt(button.textContent.slice(2));
        if(rpm > 6200) window.hitLimiter = true;
        if(window.hitLimiter && rpm < 3500) window.lifted = true;
        return window.lifted && button.getAttribute('aria-pressed')==='false';
    }""", timeout=8500)
    for option in [0, 5]:
        tap(f'[data-preview="system:{option}"]')
        tap(f'[data-buy="system:{option}"]')
        assert state()["cash"] == 780 and state()["parts"]["system"] == option
    before = state()
    page.set_viewport_size({"width":320, "height":568})
    page.goto(base + "/dist/meet/?car=mustang&v=16")
    for car, option, name in [
        ("mustang", 6, "MagnaFlow Street 3″"),
        ("mini", 6, "Milltek GT-90 Titanium"),
        ("camaro", 5, "ARH Z/28 Full System"),
        ("escort", 5, "Sportex S3"),
    ]:
        if car != "mustang":
            page.select_option("#testcar", car)
            page.wait_for_url(f"**/?car={car}*")
        tap("[data-sub=performance]")
        tap(f'[data-preview="system:{option}"]')
        assert name in page.locator(".inspectbar").inner_text(), car
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        tap(f'[data-buy="system:{option}"]')
        assert before == state()
    page.select_option("#testcar", "r33")
    page.wait_for_selector('[data-sub=performance]')
    tap("[data-sub=performance]")
    assert "Turbo-back" in page.locator(".shopList").inner_text()
    tap('[data-preview="system:4"]')
    tap('[data-buy="system:4"]')
    page.goto(base + "/dist/meet/?car=mustang&sound=16")
    page.wait_for_selector(".ex-listen")
    page.select_option("#testcar", "camaro")
    page.wait_for_url("**/?car=camaro&sound=16")
    page.wait_for_selector(".ex-listen")
    tap(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "true"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    tap(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
    assert before == state() and not errors, errors
    print(engine, "passed audition, compare, purchase, reload, refit, power, all four imports and R33 trial isolation")
    browser.close()
