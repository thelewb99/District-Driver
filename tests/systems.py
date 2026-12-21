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
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(base + "/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    tap('[data-starter="350z"]')
    tap("[data-sub=performance]")
    page.wait_for_selector(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
    assert "Turbo-back" not in page.locator(".shopList").inner_text()
    assert "Headers" in page.locator(".category").inner_text()
    # Listen after the final limiter. A silent graph or a second voice that
    # merely draws the same RPM during a comparison must fail this check.
    page.evaluate("""() => {
        const connect = AudioNode.prototype.connect;
        window.engines = [];
        AudioNode.prototype.connect = function(to, ...args) {
            if (this instanceof WaveShaperNode && to === this.context.destination) {
                const analyser = this.context.createAnalyser();
                connect.call(this, analyser);
                engines.push(analyser);
            }
            return connect.call(this, to, ...args);
        };
        window.audible = () => {
            if (engines.length !== 1 || engines[0].context.state !== 'running') return false;
            const wave = new Float32Array(engines[0].fftSize);
            engines[0].getFloatTimeDomainData(wave);
            return wave.some(sample => Math.abs(sample) > .003);
        };
    }""")
    # The visual list groups branded parts ahead of the generic options.
    # Next from factory must pick the first visible product, not save index 1.
    assert page.locator(".shopList .choice").nth(1).get_attribute("data-preview") == "system:5"
    tap('[data-cycle="1"]')
    assert "HKS Full Dual" in page.locator(".inspectbar").inner_text()
    assert "/15325" in page.locator(".ex-strip a").get_attribute("href")
    assert state()["cash"] == 1800 and state()["parts"]["system"] == 0
    # Choosing a part automatically sweeps under load. Latch a sustained note
    # and keep the very same RPM across parts and both sides of A/B.
    assert page.locator("[data-listen=sweep]").get_attribute("aria-pressed") == "true"
    page.wait_for_function("audible()")
    tap("[data-listen=hold]")
    rpm = "parseInt(document.querySelector('.ex-listen').textContent.slice(2))"
    page.wait_for_function(f"{rpm} > 3700")
    page.wait_for_timeout(200)
    held = page.evaluate(rpm)
    for choice in [1, 5]:
        tap(f'[data-preview="system:{choice}"]')
        assert page.locator(".ex-source").text_content() == "Preview"
        assert page.evaluate(rpm) == held and state()["parts"]["system"] == 0
    for source in ["Fitted", "Preview"]:
        tap("[data-compare]")
        assert page.locator(".ex-source").text_content() == source
        assert page.locator(".fitActions .buy").is_disabled() == (source == "Fitted")
        assert page.locator("[data-listen=hold]").get_attribute("aria-pressed") == "true"
        page.wait_for_function("audible()")
        assert page.evaluate(rpm) == held and state()["parts"]["system"] == 0
    tap("[data-listen=hold]")  # Lift
    page.wait_for_function(f"{rpm} < 1100")
    tap("[data-listen=blip]")
    page.wait_for_function(f"{rpm} > 2300")
    page.wait_for_function(f"{rpm} < 1500")
    tap("[data-listen=sweep]")
    page.wait_for_function(f"{rpm} > 3500")
    tap("[data-listen=idle]")
    page.wait_for_function(f"{rpm} < 1100")
    tap('[data-buy="system:5"]')
    page.wait_for_function("engines[0].context.state === 'closed'")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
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
    # Short portrait viewport with the browser toolbars open. Compare and
    # checkout must be reachable without dragging the outer shop panel.
    page.set_viewport_size({"width":320, "height":480})
    tap("[data-sub=performance]")
    tap('[data-cycle="1"]')
    assert page.locator(".choice.selected").get_attribute("data-preview") == "system:6"
    assert page.evaluate("""() => [...document.querySelectorAll('.fitActions button')].every(b => {
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })""")
    tap('[data-cycle="-1"]')
    assert page.locator(".fitActions").count() == 0
    page.set_viewport_size({"width":320, "height":568})
    tap('[data-part=wheels]')
    page.locator(".choice").last.tap()
    assert page.locator(".shopList").evaluate("e=>e.scrollTop") > 100
    tap(".fitActions [data-cancel]")
    assert page.locator(".shopList").evaluate("e=>e.scrollTop") > 100
    before = state()
    page.goto(base + "/dist/meet/?car=mustang&v=16")
    for car, option, name in [
        ("mustang", 6, "MagnaFlow Street 3″"),
        ("mini", 6, "Milltek GT-90 Titanium"),
        ("camaro", 5, "ARH Z/28 Full System"),
        ("escort", 5, "Sportex S3"),
    ]:
        if car in {"mini", "escort"}:
            # Legacy exhausts remain available through saved trial links.
            assert not page.locator(f'#testcar option[value="{car}"]').count()
            page.goto(base + f"/dist/meet/?car={car}&v=16")
        elif car != "mustang":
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
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
    tap(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "true"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    tap(".ex-listen")
    assert page.locator(".ex-listen").get_attribute("aria-pressed") == "false"
    page.evaluate("localStorage.dragDistrictDevice1 = JSON.stringify({sound:false})")
    page.reload()
    tap('[data-preview="system:5"]')
    assert page.locator(".ex-listen").is_disabled()
    assert before == state() and not errors, errors
    print(engine, "passed audition, compare, purchase, reload, refit, power, all four imports and R33 trial isolation")
    browser.close()
