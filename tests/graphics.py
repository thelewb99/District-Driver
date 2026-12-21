"""Verify all 23 available stock previews and changing graphics settings on a loaded car."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server, sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                              args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":390,"height":844},device_scale_factor=2,
                            is_mobile=True,has_touch=True)
    page.set_default_timeout(60000)
    errors=[]
    models=[]
    page.on("pageerror", lambda e:errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    page.on("request", lambda r: models.append(r.url) if ".glb" in r.url else None)
    page.add_init_script("localStorage.dragDistrictDevice1=JSON.stringify({mode:'low'})")
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.wait_for_selector('[data-card="350z"] canvas[data-stock="350z"]')
    assert not models, models
    startup=page.evaluate("performance.now()")
    assert not page.evaluate("document.documentElement.dataset.graphics")
    page.locator("[data-browse=dealer]").first.click()
    cards=set()
    for index in range(5):
        page.wait_for_function('count=>document.querySelectorAll("[data-card] canvas[data-stock]").length===count', arg=5 if index<4 else 3)
        cards.update(page.locator("[data-card] canvas").evaluate_all("""images =>
              images.map(c=>{
                if(!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0))
                  throw Error("empty card "+c.dataset.stock);
                return c.dataset.stock;
              })"""))
        if index<4:
            page.locator('[data-dealerpage="1"]').click()
    assert not models and len(cards)==23
    assert cards == {path.stem for path in Path("models/cards").glob("*.webp") if not path.stem.startswith("crew-")} - {"c2", "crz", "406", "laguna", "mgb", "rcz", "clk", "xk8", "celica", "mini", "escort"}
    print(f"23 stock cards, zero GLBs. Starter visible by {startup:.0f}ms in emulation.",flush=True)
    page.locator('[data-browse="start"]').first.click()
    page.locator('[data-starter="350z"]').click()
    for preset,scale in [("low",.70),("high",1),("medium",.9)]:
        if preset!="low":
            page.locator("[data-settings]").first.click()
            page.select_option('dialog.device [name=mode]',preset)
            page.locator("dialog.device button[type=submit]").click()
        page.wait_for_function("""scale=>{
          const c=document.querySelector('#carview canvas');
          return c && Math.abs(c.width / c.clientWidth - scale*2)<0.02;
        }""",arg=scale)
        assert page.evaluate("document.documentElement.dataset.graphics")== "webgl"
        print(preset,scale,"active",flush=True)
    assert not errors, errors
    browser.close()
    server.shutdown()
