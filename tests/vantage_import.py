"""Verify the imported Vantage fitted to an existing garage save and its Career grid."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Inspect the actual fitted meshes. A GLB download alone would still pass if
# the old procedural Vantage were being drawn instead of the imported car.
PROBE = """
{
  const make = build;
  window.vantageBuilds = [];
  build = function(config, source) {
    const model = make(config, source);
    if (config.id !== 'vantage') return model;
    model.scene.updateMatrixWorld(true);
    const parts = model.body.children.filter(o => o.visible && o.userData.slot);
    const point = new T.Vector3();
    const bounds = (objects, axis) => {
      let lo = Infinity, hi = -Infinity;
      for (const obj of objects) obj.traverse(m => {
        if (!m.isMesh || !m.visible) return;
        const p = m.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const v = point.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)[axis];
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      });
      return Number.isFinite(lo) ? [lo, hi] : null;
    };
    const depth = slot => bounds(parts.filter(p => p.userData.slot === slot), 'z');
    const wheels = model.rotors.filter(w => w.visible).map(w =>
      [...w.position.toArray(), bounds([w], 'y')[0]]);
    const paint = parts.filter(o => o.userData.slot === 'body')
      .map(o => o.material.color.getHexString());
    vantageBuilds.push({wheels, paint, bonnet:depth('hood'), lamps:depth('bulb'), tails:depth('tail')});
    return model;
  };
}
"""


def check(car):
    assert car["paint"] and set(car["paint"]) == {"ff4f42"}, car
    assert car["bonnet"][1] > 1.5 and car["lamps"][0] > 1 and car["tails"][1] < -1, car
    # Axle centres measured on the N400 upload, in metres. Check both
    # sides independently and make sure each tyre meets the ground.
    assert len(car["wheels"]) == 4
    for z in (1.33, -1.29):
        for x in (-.78, .78):
            assert any(abs(cx-x) < .04 and abs(cz-z) < .03 and abs(cy-.335) < .02
                       and abs(floor) < .015 for cx, cy, cz, floor in car["wheels"]), car


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                 args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/studio.js*", lambda r: r.fulfill(
        body=Path("studio.js").read_text() + PROBE, content_type="text/javascript"))
    page.add_init_script("""localStorage.dragDistrictV2 = JSON.stringify({
      carId:'vantage', cash:1800, builds:{vantage:{paint:{body:'#ff4f42'}, paintOwned:['body#ff4f42']}}
    })""")
    with page.expect_response("**/models/vantage-source.glb*") as asset:
        page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")
    assert asset.value.ok and asset.value.body() == Path("models/vantage-source.glb").read_bytes()
    canvas = page.locator("#carview canvas")
    canvas.wait_for()
    check(page.evaluate("vantageBuilds.at(-1)"))
    assert canvas.evaluate("""c => {
      const rgba = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let red = 0;
      for (let i=0; i<rgba.length; i+=4)
        if (rgba[i+3] > 200 && rgba[i] > rgba[i+1]+40 && rgba[i] > rgba[i+2]+40) red++;
      return red > c.width*c.height*.01;
    }"""), "Saved red paint is not visible on the garage canvas"
    page.wait_for_function("!!window.ddCity")
    page.evaluate("ddCity.ctx.firstRace()")
    page.evaluate("vantageBuilds.length = 0")
    page.locator("[data-world-start]").tap()
    page.wait_for_selector(".md-screen[data-grid=ready]", timeout=60000)
    check(page.evaluate("vantageBuilds.find(car => car.paint.includes('ff4f42'))"))
    assert not errors, errors
    print("Vantage N400 import, lights, four tyres, saved paint and Career grid passed.")
    browser.close()
    server.shutdown()
