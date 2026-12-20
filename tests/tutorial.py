"""Run the first-launch tutorial with touch controls and replay it from a real career."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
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
    page.set_default_timeout(12500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: print(m.text[:350], flush=True) if m.type in ("error", "warning") else None)
    tour = page.locator("#rl-tour[open]")
    focus = tour.locator("[data-tour-focus]")
    title = tour.locator("#tour-title")
    starter = page.locator('[data-starter="350z"]')

    def layout():
        return page.evaluate("""() => {
          const d = document.querySelector('#rl-tour[open]');
          if (!d) return {closed: true};
          const rect = el => {
            const {left, top, right, bottom} = el.getBoundingClientRect();
            return [left, top, right, bottom].map(Math.round);
          };
          const fits = ([l,t,r,b]) =>
            l >= 0 && t >= 0 && r <= innerWidth && b <= innerHeight && r > l && b > t;
          const overlaps = ([l,t,r,b], [x,y,u,v]) => l < u && x < r && t < v && y < b;
          const ring = rect(d.querySelector('[data-tour-focus]'));
          const panel = rect(d.querySelector('.tour-panel'));
          const selector = d.dataset.target;
          const targets = selector ? Array.from(document.querySelectorAll(selector), rect) : [];
          return {title: d.querySelector('#tour-title').textContent, selector, ring, panel,
            targets: targets.slice(0, 6), viewport: [innerWidth, innerHeight],
            ok: fits(ring) && fits(panel) && !overlaps(ring,panel)
              && targets.some(t => fits(t) && overlaps(t,ring))};
        }""")

    def move(direction="next"):
        old = title.inner_text()
        tour.locator(f"[data-tour-{direction}]").tap()
        page.wait_for_function("""old => {
          const d = document.querySelector('#rl-tour[open]');
          const title = d?.querySelector('#tour-title')?.innerText;
          return !d || (!!title && title !== old);
        }""", arg=old)

    def reveal():
        focus.wait_for()
        if tour.get_attribute("data-open") != "true":
            focus.tap()
        page.wait_for_selector('#rl-tour[open][data-open="true"]')
        assert tour.locator("#tour-copy").inner_text().strip()
        box = layout()
        assert box["ok"], box

    def check_start():
        tour.wait_for(state="hidden")
        starter.wait_for()
        assert page.evaluate("localStorage.getItem('revline.tutorial.v1')") == "done"
        assert page.evaluate("localStorage.getItem('dragDistrictV2')") is None

    def progress():
        return page.evaluate("""() => {
          const read = ({cash, carId, builds, parts, owned, city}) =>
            ({cash, carId, builds, parts, owned, xp: city.xp, records: city.records});
          return [read(ddCity.ctx.S), read(JSON.parse(localStorage.dragDistrictV2))];
        }""")

    try:
        page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1&career=34")
        tour.locator("[data-tour-skip]").tap()
        check_start()
        page.reload()
        check_start()

        page.evaluate("localStorage.removeItem('revline.tutorial.v1')")
        page.reload()
        first = title.inner_text()
        reveal()
        move()
        move("back")
        assert title.inner_text() == first
        for count in range(1, 81):
            reveal()
            if count in (1, 8, 18, 27, 34):
                import base64
                jpg = page.screenshot(type="jpeg", quality=60)
                print("VISUAL", count, base64.b64encode(jpg).decode("ascii"), flush=True)
            for width, height in [(320,568), (844,390), (393,852)]:
                page.set_viewport_size(dict(width=width,height=height))
                page.evaluate("""() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))""")
                b = layout()
                if not b['ok']: print("Rotation", b, flush=True)
            assert page.evaluate("localStorage.getItem('dragDistrictV2')") is None
            move()
            if not tour.count():
                break
        else:
            raise AssertionError("Tour did not finish")
        assert count >= 20, count
        check_start()

        page.locator('[data-stepcar="1"]').tap()
        page.locator('[data-starter="celica"]').tap()
        page.wait_for_selector(".sw-map")
        assert page.evaluate("ddCity.ctx.S.carId") == "celica"
        assert page.evaluate("ddCity.ctx.S.cash") == 1800
        page.evaluate("""() => {
          const c = ddCity.ctx;
          c.S.cash = 2242;
          c.city.xp = 459;
          c.city.records['d0-0'] = {attempts: 2, wins: 1};
          c.save();
          localStorage.removeItem('revline.tutorial.v1');
        }""")
        page.reload()
        page.wait_for_selector(".sw-map")
        assert not tour.count(), "Existing players must opt in"
        page.locator("[data-cityto=guide]").first.tap()
        replay = page.locator("[data-replay-tour]")
        replay.wait_for()
        saved = progress()
        replay.tap()
        for _ in range(8):
            reveal()
            move()
        tour.locator("[data-tour-skip]").tap()
        tour.wait_for(state="hidden")
        replay.wait_for()
        assert progress() == saved, "Replaying the tutorial changed career progress"
        assert not [e for e in errors if not e.startswith("ResizeObserver")], errors
        print(engine, count, "tutorial steps passed including Back, Skip and saved career replay")
    except Exception:
        print("Tour failure", layout(), "page errors", errors, flush=True)
        raise
    finally:
        browser.close()
