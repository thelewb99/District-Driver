"""Run after sh prepare-render.sh with Python Playwright and Chromium installed."""
import json
import os
import subprocess
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

CARS = "c2 crz mustang camaro e46 clk rcz 406 laguna mini escort xk8 vantage golfr rs3 rs4 lc500 m3touring trackhawk trx gt3rs temerario f12 812 v12vantage".split()


REPLACEMENTS = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {replacements} from './models.js'; console.log(JSON.stringify(replacements))",
]))


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Read the displayed canvas. The CSS and drawing buffer must agree even when
# fractional CSS widths round to an integral number of physical pixels.
CHECK = """canvas => {
    const {width, height} = canvas;
    const rect = canvas.getBoundingClientRect();
    const scale = width / rect.width;
    if (Math.abs(height - scale * rect.height) > 3)
        throw Error('Distorted drawing buffer: ' + [width,height,rect.width,rect.height]);
    const data = canvas.getContext('2d').getImageData(0,0,width,height).data;
    let count=0, hash=0;
    for(let i=0;i<data.length;i+=16){
        if(data[i+3]>200) count++;
        hash = Math.imul(hash ^ data[i] ^ (data[i+1]<<8) ^ (data[i+2]<<16),16777619);
    }
    if(count < width*height/80) throw Error('Empty car view');
    return hash;
}"""


with ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2, is_mobile=True, has_touch=True,
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.set_default_timeout(30000)
    garage = f"http://127.0.0.1:{server.server_port}/dist/meet/"
    for index, car in enumerate(CARS):
        replacement = REPLACEMENTS.get(car)
        name = f"{car}-source.glb" if replacement else f"{car}.glb"
        version = replacement["version"] if replacement else "15"
        with page.expect_response(lambda r: r.url.endswith(f"/models/{name}?v={version}")) as asset:
            # Retired vehicles can be reviewed via their direct URLs, but
            # cannot be selected from a fresh dealership or trial list.
            if index and page.locator(f'#testcar option[value="{car}"]').count():
                page.select_option("#testcar", car)
            else:
                page.goto(f"{garage}?car={car}&review=16")
        assert asset.value.ok, car
        assert asset.value.body() == Path(f"models/{name}").read_bytes(), car
        canvas = page.locator("#carview canvas")
        canvas.wait_for()
        assert page.locator("#testcar").input_value() == car
        hashes = set()
        for view in ("front", "side", "top", "rear"):
            page.locator(f"[data-view={view}]").click()
            hashes.add(canvas.evaluate(CHECK))
        assert len(hashes) == 4, (car, "missing camera angle")
        page.locator("[data-expand]").tap()
        page.wait_for_selector(".expanded #carview canvas")
        for angle in ("nose", "tail"):
            page.locator(f"[data-view={angle}]").tap()
            hashes.add(canvas.evaluate(CHECK))
        assert len(hashes) == 6, (car, "missing head-on camera")
        page.locator("[data-expand]").tap()
        page.locator("[data-view=front]").tap()
        page.locator("[data-light]").click()
        dark = page.locator(".afterhours #carview canvas")
        assert dark.evaluate(CHECK) not in hashes, (car, "night mode unchanged")
        assert not errors, errors
        print(car, "passed", flush=True)
    browser.close()
    server.shutdown()
