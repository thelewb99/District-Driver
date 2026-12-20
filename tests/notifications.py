"""Check that bottom tabs acknowledge only their own news across a reload."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]} if engine == "chromium" else {"executable_path": os.getenv("WEBKIT")}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 375, "height": 667}, is_mobile=True, has_touch=True)
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def app(key):
        tap(f'[data-pulse="{key}"]')

    def back():
        tap('[data-ct=back]')

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def count(tab):
        badge = page.locator(f'.tabs [data-tab={tab}] .rl-nav-count')
        if not badge.count():
            return 0
        assert badge.count() == 1
        assert badge.evaluate("""badge => {
            const a = badge.getBoundingClientRect(), b = badge.parentElement.getBoundingClientRect()
            return a.width > 0 && a.height > 0 && a.left >= b.left && a.right <= b.right
                && a.top >= b.top && a.bottom <= b.bottom
        }""")
        return int(badge.inner_text())

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    assert count('profile') >= 1
    tap('[data-tab=profile]')
    assert page.locator('.ph-hub').is_visible()
    assert count('profile') >= 1
    app('messages')
    assert count('profile') == 0
    page.evaluate("""() => {
        const c = ddCity.ctx;
        c.city.xp = 15;
        c.S.tier = 1;
        c.city.records['d0-0'] = {wins: 1, attempts: 1};
        c.log("Test delivery");
        c.save();
    }""")
    assert count('dealer') == 1 and count('opponents') == 1
    assert count('profile') == 1 and count('map') >= 2
    tap('.tabs [data-tab=opponents]')
    assert not count('opponents')
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert not count('opponents') and count('dealer') == 1 and count('profile') == 1
    tap('.tabs [data-tab=map]')
    assert not count('map')
    page.evaluate("ddCity.ctx.city.xp=30;ddCity.ctx.save()")
    assert count('garage') == 1
    tap('.tabs [data-tab=dealer]')
    assert not count('dealer') and count('garage') == 1
    tap('.tabs [data-tab=garage]')
    assert not count('garage') and count('profile') == 1
    tap('.tabs [data-tab=profile]')
    app('messages')
    assert not count('profile')
    assert not errors, errors
    print(engine, 'all five notification counts, selective reading and persistence passed')
    browser.close()
