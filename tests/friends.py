"""Real two-browser C2 meet. Run from the repo root. Set LIVE=1 to check Render."""
import os
import socket
import subprocess
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def servers():
    if os.getenv("LIVE"):
        yield "https://district-driver.onrender.com", "/meet/", None
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as web:
        Thread(target=web.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{web.server_port}"
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
        proc = subprocess.Popen(["node", "c2/server.mjs"], stdout=subprocess.PIPE,
                                env={**os.environ, "PORT": port, "GAME_ORIGIN": origin})
        try:
            assert b"C2 ready" in proc.stdout.readline()
            source = Path("friends.js").read_text(encoding="utf-8")
            yield origin, "/meet-test.html", source.replace("https://revline-c2.onrender.com", "ws://127.0.0.1:" + port)
        finally:
            proc.terminate()
            proc.wait()
            web.shutdown()


with servers() as (origin, trial, source), sync_playwright() as pw:
    args = ["--disable-background-timer-throttling", "--disable-renderer-backgrounding",
            "--disable-backgrounding-occluded-windows"]
    args += ["--disable-webgl"] if os.getenv("SOFTWARE") else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
    host = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    guest = browser.new_page(viewport={"width": 1170, "height": 760})
    errors = []

    def screenshot(p, name):
        if os.getenv("SHOTS"):
            p.screenshot(path=str(Path(os.environ["SHOTS"]) / (name + ".png")))

    for page in [host, guest]:
        page.set_default_timeout(45000 if not source else 18000)
        if source:
            page.route("**/friends.js*", lambda r: r.fulfill(body=source, content_type="text/javascript"))
        page.on("pageerror", lambda e: (errors.append(str(e)), print("Page error", e)))
        page.on("console", lambda m: print(m.text[:180]) if m.type == "error" else None)
        page.on("websocket", lambda ws: print("Connected to", ws.url))
    try:
        host.goto(origin + "/?revline=22", wait_until="domcontentloaded")
        for query in ["[data-choice=mustang]", "[data-starter=mustang]", "[data-sub=body]",
                      "[data-part=spoiler]", '[data-preview="spoiler:1"]', '[data-buy="spoiler:1"]']:
            host.locator(query).first.tap()
        save = host.evaluate("localStorage.dragDistrictV2")
        assert host.evaluate("JSON.parse(localStorage.dragDistrictV2).parts.spoiler") == 1
        screenshot(host, "garage")
        host.tap("[data-friends]")
        screenshot(host, "lobby")
        host.tap(".fr-create")
        guest.goto(origin + trial + "?car=mini&review=22&friends=1", wait_until="domcontentloaded")
        host.wait_for_selector(".fr-invite strong", timeout=99000)
        code = host.inner_text(".fr-invite strong")
        assert len(code) == 7
        guest.fill("#friend-code", code.lower())
        guest.click(".fr-options form button")
        for page in (host, guest):
            page.wait_for_selector(".fr-live", timeout=60000 if not source else 25000)
            page.wait_for_function("""() => {
              const c=document.querySelector('.fr-window canvas');
              return c.width && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x);
            }""")
        bay = '[data-bay="1"]'
        assert host.inner_text(bay+" b") == guest.inner_text('[data-bay="0"] b')
        assert guest.inner_text(bay+" b") == host.inner_text('[data-bay="0"] b')
        print("Paired", host.inner_text(bay+" b"), guest.inner_text(bay+" b"))
        screenshot(host, "pair")
        screenshot(guest, "pairwide")
        rpm = r"""() => parseInt(document.querySelector('[data-bay="1"] strong').textContent.replace(/\D/g,''))"""
        guest.keyboard.down("Space")
        host.wait_for_function(f"() => ({rpm})() > 4000")
        loc = host.locator(".fr-rev").bounding_box()
        host.mouse.move(loc["x"] + 15, loc["y"] + 15)
        host.mouse.down()
        guest.wait_for_function(f"() => ({rpm})() > 4000")
        guest.wait_for_timeout(4100)
        for page in (host, guest):
            assert page.is_visible(".fr-live") and not page.is_visible("#noiseMeter")
            print("Peer RPM", page.evaluate(rpm))
        host.mouse.up()
        guest.keyboard.up("Space")
        guest.wait_for_function(f"() => ({rpm})() < 1600")
        host.wait_for_function(f"() => ({rpm})() < 1600")
        host.tap(bay)
        guest.click(bay)
        guest.click(".fr-rear")
        guest.wait_for_timeout(550)
        screenshot(guest, "fitted")
        screenshot(host, "inspect")
        c = guest.locator(".fr-window canvas")
        before = c.screenshot()
        loc = c.bounding_box()
        guest.mouse.move(loc["x"]+140, loc["y"]+120)
        guest.mouse.down()
        guest.mouse.move(loc["x"]+270, loc["y"]+155, steps=4)
        guest.mouse.up()
        guest.mouse.wheel(0, -120)
        guest.wait_for_timeout(600)
        assert before != c.screenshot()
        guest.click(".fr-both")
        guest.click(".fr-exit")
        host.wait_for_selector(".fr-invite strong")
        assert host.inner_text(".fr-invite strong") == code
        host.tap(".fr-exit")
        host.wait_for_selector("[data-friends]")
        assert host.evaluate("localStorage.dragDistrictV2") == save
        assert not guest.evaluate("localStorage.dragDistrictV2")
        host.goto(origin + "/?friends=1", wait_until="domcontentloaded")
        host.wait_for_selector(".fr-create")
        assert "MUSTANG" in host.inner_text(".fr-hero h2").upper()
        host.tap(".fr-exit")
        host.wait_for_selector("#carview canvas")
        assert not errors, errors
        print("C2 two-way revs, 3D inspection, exit and career isolation passed")
    except Exception:
        for idx, page in enumerate((host, guest)):
            print(page.locator("body").inner_text()[-340:])
            screenshot(page, "failed"+str(idx))
        raise
    finally:
        browser.close()
