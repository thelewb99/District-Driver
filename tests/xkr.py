"""Exercise the XK8 conversion through the shop, save and unsaved garage."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    options = dict(executable_path=os.getenv("CHROMIUM"), args=[
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader"
    ]) if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(viewport={"width": 320, "height": 568},
                            has_touch=True, is_mobile=True)
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    url = f"http://127.0.0.1:{server.server_port}/"

    def tap(selector):
        page.locator(selector).tap()

    def save():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def garage():
        page.wait_for_selector("#carview canvas")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    page.goto(url)
    assert not page.locator("[data-choice=xk8]").count()
    tap('[data-starter="350z"]')
    garage()
    page.evaluate("""()=>{
        const state=JSON.parse(localStorage.dragDistrictV2);
        state.carId="xk8";
        state.builds.xk8=state.builds["350z"];
        delete state.builds["350z"];
        localStorage.dragDistrictV2=JSON.stringify(state);
    }""")
    page.reload()
    garage()
    assert save()["cash"] == 1800
    page.evaluate("""localStorage.dragDistrictV2=JSON.stringify({
        ...JSON.parse(localStorage.dragDistrictV2),cash:7000})""")
    page.reload()
    garage()
    assert "290 hp" in page.locator(".specButton").inner_text()
    before = save()
    tap('[data-kit="3"]')
    garage()
    assert "370 hp" in page.locator(".specButton").inner_text()
    assert save()["cash"] == before["cash"] and save()["parts"] == before["parts"]
    tap('[data-buykit="3"]')
    garage()
    fitted = save()
    assert fitted["cash"] == 3655, fitted["cash"]
    for part, level in dict(front=3, hood=4, spoiler=4, compressor=2, intake=1, manifold=1).items():
        assert fitted["parts"][part] == level, (part, fitted["parts"])
    page.reload()
    garage()
    assert "370 hp" in page.locator(".specButton").inner_text()
    assert save()["parts"] == fitted["parts"] and save()["cash"] == fitted["cash"]
    saved = save()
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(url + "meet-test.html?car=xk8&review=16")
    garage()
    tap('[data-kit="3"]')
    tap('[data-buykit="3"]')
    garage()
    tap('[data-expand]')
    for view in ("nose", "front", "side", "rear", "tail", "top"):
        tap(f"[data-view={view}]")
        garage()
    assert save() == saved, "Trial leaked into the career"
    assert not errors, errors
    print(engine, "XK8 preview, fit, reload, six views and trial isolation passed")
    browser.close()
    server.shutdown()
