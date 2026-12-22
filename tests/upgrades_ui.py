"""Verify actual phone tuning and worthwhile Trackhawk swaps with a private save."""
import os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--disable-webgl"])
    page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1','done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")
    def tap(q): page.locator(q).first.tap()
    def state(): return page.evaluate("ddCity.ctx.stats()")
    def cash(): return page.evaluate("ddCity.ctx.S.cash")
    def part(key,grade):
        tap(f"[data-part={key}]")
        tap(f'[data-preview="{key}:{grade}"]')
        btn=page.locator(f'[data-buy="{key}:{grade}"]')
        assert btn.is_enabled(),btn.inner_text()
        old=cash();btn.tap()
        assert cash()<old
        assert state()["mods"][key]==grade
    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    page.evaluate("""() => {
      const c=ddCity.ctx;
      c.city.business.property=5;c.city.unlocked=7;c.city.xp=500;c.S.cash=600000;
      if(!c.add("trackhawk")||!c.equip("trackhawk")) throw Error("Trackhawk fixture");
      c.save();
    }""")
    page.reload()
    page.wait_for_function("!!window.ddCity")
    old=state();assert old["hp"]>=700
    tap('[data-sub=performance]')
    part("intake",5);assert state()["hp"]>old["hp"]
    old=state();part("carbonPanels",3);assert state()["weight"]<old["weight"]
    part("rods",3);part("crank",3);part("block",3);part("valvetrain",3)
    old=state();tap("[data-cityto=swaps]")
    if page.locator('[data-tutorial=swaps] .tip-done').count():tap('[data-tutorial=swaps] .tip-done')
    tap('[data-swap=swap-red_eye]');tap('[data-order=swap-red_eye]')
    first=state();assert first["hp"]>old["hp"] and first["swap"]=="red_eye"
    tap('[data-swap=swap-hellephant]');tap('[data-order=swap-hellephant]')
    second=state();assert second["hp"]>first["hp"] and second["swap"]=="hellephant"
    assert second["stockHp"]==1000
    page.reload();page.wait_for_function("!!window.ddCity")
    assert state()["swap"]=="hellephant" and state()["mods"]["rods"]==3
    assert not errors,errors
    print("Trackhawk",round(old["hp"]),round(first["hp"]),round(second["hp"]),"hp; carbon, intake, internals, paid donor upgrades & reload passed")
    browser.close();server.shutdown()
