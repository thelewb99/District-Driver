"""Check garage preview actions, cancellation and checkout on a phone."""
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
    options = {"executable_path": os.getenv(engine.upper())}
    if engine == "chromium":
        options["args"] = ["--disable-webgl"]
    browser = getattr(pw, engine).launch(**options)
    errors = []
    for width, height in [(320, 568), (375, 667), (390, 844), (568, 320)]:
        page = browser.new_page(viewport={"width": width, "height": height},
                                is_mobile=True, has_touch=True, reduced_motion="reduce")
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/?career=14")

        def tap(selector):
            page.locator(selector).first.tap()

        def state():
            return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

        def check_preview():
            assert page.locator(".viewState").inner_text() == "Preview"
            assert not page.locator("[data-compare]").count()
            assert page.locator(".fitActions .buy").is_enabled()
            assert page.evaluate("""() => {
                const footer = document.querySelector('.fitActions');
                const visible = el => {
                    const r = el.getBoundingClientRect();
                    return r.height >= 43 && r.width >= 43 && el.contains(
                        document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
                };
                return footer.scrollWidth <= footer.clientWidth+1 &&
                    visible(footer.querySelector('[data-cancel]')) &&
                    visible(footer.querySelector('.buy')) &&
                    document.body.scrollWidth <= innerWidth;
            }""")

        def cancel_preview():
            check_preview()
            tap(".fitActions [data-cancel]")
            assert not page.locator(".fitActions").count()
            saved = state()
            for key in ("cash", "parts", "paint", "finish", "owned"):
                assert saved[key] == initial[key], key

        tap('[data-starter="350z"]')
        page.wait_for_selector('[data-world-event="d0-0"]')
        tap("[data-tab=garage]")
        page.wait_for_selector("#carview canvas")
        initial = state()
        tap('[data-kit="3"]')
        check_preview()
        tap(".kitDetail")
        sheet = page.locator("#packageList[open]")
        # The Z33 has dedicated widebody panels. Its Revline Circuit kit
        # lists the eight parts it actually changes.
        assert sheet.locator("li").all_inner_texts() == [
            "Rear bumper", "Bonnet / hood", "Roof", "Front splitter",
            "Rear diffuser", "Wing mirrors", "Spoiler", "Tailpipes",
        ]
        sheet.locator("[data-dismiss]").tap()
        assert not sheet.count()
        cancel_preview()

        tap("[data-sub=interior]")
        tap('[data-preview="seats:2"]')
        cancel_preview()
        tap("[data-part=seat]")
        tap('[data-color="#ca2437"]')
        cancel_preview()
        tap("[data-sub=paint]")
        page.locator("[data-color]").nth(12).tap()
        cancel_preview()
        tap("[data-mode=finish]")
        tap('[data-finish="1"]')
        cancel_preview()
        tap("[data-sub=performance]")
        # Sound comparisons must still switch between the fitted and previewed parts.
        for part in ("system", "manifold"):
            tap(f'[data-part="{part}"]')
            tap(f'[data-preview="{part}:1"]')
            for side in ("Fitted", "Preview"):
                button = page.locator(".fitActions [data-compare]")
                assert button.text_content() == side
                button.tap()
                assert page.locator(".ex-source").text_content() == side
                assert page.locator(".fitActions .buy").is_disabled() == (side == "Fitted")
            tap(".fitActions [data-cancel]")
        tap("[data-part=wheels]")
        tap('[data-preview="wheels:1"]')
        assert "TE37" in page.locator(".inspectbar b").inner_text()
        assert page.locator(".viewState").inner_text() == "Preview"
        page.wait_for_function("""() => {
            const list = document.querySelector(".shopList").getBoundingClientRect();
            const row = document.querySelector(".choice.selected").getBoundingClientRect();
            return row.bottom <= list.bottom + 1 && row.top >= list.top - 1;
        }""")
        cancel_preview()
        assert "Factory wheels" in page.locator(".inspectbar b").inner_text()
        assert state()["cash"] == initial["cash"] and state()["parts"]["wheels"] == 0
        tap('[data-preview="wheels:1"]')
        tap('[data-buy="wheels:1"]')
        assert state()["parts"]["wheels"] == 1 and state()["cash"] == initial["cash"] - 180
        page.close()
        print(engine, width, "kit, cabin, paint, sound comparison, cancel and checkout passed", flush=True)
    assert not errors, errors
    browser.close()
    server.shutdown()
