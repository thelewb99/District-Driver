"""Bake stock-only WebP cards using the same full-detail game models and camera."""
import base64
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    root = Path("models/cards")
    root.mkdir(exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
            "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page.on('pageerror', lambda e: print(e, flush=True))
        page.on("console",lambda m:print(m.text[:700],flush=True) if m.type=="error" else None)
        page.add_init_script("localStorage.dragDistrictDevice1=JSON.stringify({mode:'high'})")
        src = Path('index.html').read_text()
        pos = src.rindex("render();")
        inject = """window.fleetIds=fleetRows.map(v=>v[0]);
        window.cars=vehicles.map(v=>v[0]);
        window.stockCard=async id=>{
          activateCatalog(id);
          const host=document.createElement("div");
          host.style="width:380px;height:200px";
          document.body.replaceChildren(host);
          preset("front");
          const loaded=await mount([config(host, "garage", id, newBuild(id))]);
          const canvas=host.querySelector("canvas");
          if (!loaded || document.documentElement.dataset.graphics!=="webgl" ||
            !canvas?.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some(v=>v>0)) {
            throw Error("Failed to render "+id);
          }
          return canvas.toDataURL("image/webp",0.92);
        };"""
        page.route("**/index.html",lambda r:r.fulfill(
            body=src[:pos]+inject+src[pos+9:],content_type="text/html"))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        for car in page.evaluate("fleetIds" if os.getenv("FLEET") else "cars"):
            if os.getenv("CARD") and car != os.getenv("CARD"): continue
            url = page.evaluate("id=>stockCard(id)", car)
            prefix, data = url.split(',', 1)
            assert prefix == "data:image/webp;base64"
            (root / (car+".webp")).write_bytes(base64.b64decode(data))
            print(car, flush=True)
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    main()
