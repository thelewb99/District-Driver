"""Trace actual garage meshes from a local save to the six-car race canvas."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Observe the real module in this tab only. Every call still goes through
# the garage builder, its renderer and the normal canvas compositor.
PROBE = """
{
  const make = build, load = streetModel, sources = new WeakMap();
  const snapshot = ({id, spec, mods, colors, fin}) =>
    JSON.parse(JSON.stringify({id, spec, mods, colors, fin}));
  build = function(config, ...args) {
    const model = make(config, ...args);
    if (window.probe) {
      let vertices = 0;
      const pieces = new Set();
      const surfaces = {};
      model.scene.traverseVisible(o => {
        if (!o.isMesh || !o.material.visible || !o.geometry.attributes.position.count) return;
        vertices += o.geometry.attributes.position.count;
        if (o.userData.fleetPiece) pieces.add(o.userData.fleetPiece);
        const slot = o.userData.slot;
        if (['seat','seat_leather','trim'].includes(slot)) surfaces[slot] = o.material.color.getHexString();
      });
      probe.meshes.push({config:snapshot(config), vertices, pieces:[...pieces].sort(), surfaces});
    }
    return model;
  };
  streetModel = async function(config) {
    const test = window.probe;
    const row = {config:snapshot(config), renders:0, pixels:0, size:0, disposed:0};
    test.rows.push(row);
    if (test.fail) throw Error('Simulated missing car asset');
    const model = await load(config);
    const render = model.render, dispose = model.dispose;
    model.render = function(...args) {
      const canvas = render.apply(this, args);
      sources.set(canvas, row);
      row.size = Math.max(row.size, canvas.width);
      row.renders++;
      return canvas;
    };
    model.dispose = function() {
      row.disposed++;
      return dispose.call(this);
    };
    // Deliver the first model late to reproduce retiring during a download.
    if (test.block && test.rows[0] === row)
      await new Promise(resolve => test.release = resolve);
    return model;
  };

  // The renderer reuses its output canvas. Follow each model through the
  // cached copies and verify it changes pixels on the visible track itself.
  const ctx = CanvasRenderingContext2D.prototype, blit = ctx.drawImage;
  ctx.drawImage = function(source, ...args) {
    const row = sources.get(source), target = this.canvas;
    if (!row) return blit.call(this, source, ...args);
    if (!target.matches?.('.md-scene canvas')) {
      sources.set(target, row);
      return blit.call(this, source, ...args);
    }
    if (row.pixels) return blit.call(this, source, ...args);
    const read = () => this.getImageData(0, 0, target.width, target.height).data;
    const before = read();
    blit.call(this, source, ...args);
    const after = read();
    for (let i=0; i<before.length; i+=4)
      if (Math.abs(before[i]-after[i]) + Math.abs(before[i+1]-after[i+1])
            + Math.abs(before[i+2]-after[i+2]) > 30) row.pixels++;
  };
}
"""

# A pre-existing career can own a retired RCZ. With a Celica selected,
# this first race includes a stock rival driving the same model.
PREPARE = """async ([id, block]) => {
  const c = ddCity.ctx;
  if (!c.equip(id)) throw Error('Could not equip ' + id);
  const {S} = c;
  const fit = {
    rs4: {splitter:2, front:1, diffuser:2, spoiler:2, seats:2, wheels:1},
    celica: {spoiler:2, wheels:2, tint:1, front:1},
    rcz: {wheels:1, hood:1},
  }[id];
  for (const [slot, level] of Object.entries(fit)) {
    S.parts[slot] = level;
    if (!S.owned[slot].includes(level)) S.owned[slot].push(level);
  }
  S.paint.body = id === 'celica' ? '#ff4390' : '#29ca86';
  S.paint.rim = '#f7b629';
  S.finish = id === 'rcz' ? {hood:'Forged carbon'} : {body:'Metallic'};
  if (id === 'celica') S.finish.roof = 'Woven carbon';
  S.paintOwned = ['body'+S.paint.body, 'rim'+S.paint.rim];
  if (id === 'rs4') {
    S.paint.seat = '#be243c';
    S.paint.trim = '#f4b848';
    S.paintOwned.push('seat'+S.paint.seat, 'trim'+S.paint.trim);
  }
  S.finishOwned = Object.entries(S.finish).map(([k,v]) => k+':'+v);
  c.save();
  const {eventsFor} = await import('./world.js');
  const {gridRoster} = await import('./modes.js');
  const event = eventsFor(c, 0)[0];
  const grid = gridRoster(event, id, S.paint.body);
  const expected = grid.map(driver => {
    const car = driver.car;
    const {spec, mods, colors, fin} = c.config(car);
    if (!driver.id) return {id:car, spec, mods, colors, fin};
    const stock = c.newBuild(car);
    return {id:car, spec, mods:stock.parts, colors:{...stock.paint, body:driver.colour}, fin:stock.finish};
  });
  c.event(event);
  window.probe = {block, rows:[], meshes:[]};
  return JSON.parse(JSON.stringify(expected));
}"""


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-accelerated-2d-canvas"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.route("**/studio.js*", lambda r: r.fulfill(
        body=Path("studio.js").read_text() + PROBE, content_type="text/javascript"))
    page.add_init_script("""localStorage.dragDistrictV2 = JSON.stringify({
      cash:18000, carId:'celica', builds:{celica:{}, rcz:{}, rs4:{}}
    })""")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")
    page.wait_for_selector("#carview canvas")
    page.wait_for_function("!!window.ddCity")

    def retire():
        page.locator(".md-controls [data-md=retire]").tap()
        page.locator("dialog [data-md=confirm]").tap()
        page.wait_for_selector(".ct-results")

    for car in ("celica", "rcz", "rs4"):
        expected = page.evaluate(PREPARE, [car, False])
        assert expected[0]["id"] == car and expected[0]["fin"]
        assert expected[1]["id"] == "celica" and not expected[1]["fin"]
        page.locator("[data-world-start]").tap()
        page.wait_for_selector(".md-screen:not([data-grid=loading])")
        assert page.locator(".md-screen").get_attribute("data-grid") == "ready", errors
        page.wait_for_function("Number(document.querySelector('[data-read=speed]').textContent)>5")
        rows, meshes = page.evaluate("[probe.rows, probe.meshes]")
        assert len(rows) == len(meshes) == 6, (len(rows), len(meshes), errors)
        for index, (row, config) in enumerate(zip(rows, expected)):
            assert row["config"] == config, (index, row["config"], config)
            assert any(m["config"] == config and m["vertices"] > 1000 for m in meshes), index
            assert row["renders"] and row["pixels"] > 50, (index, row)
        if car == "rs4":
            # An installed ABT RS4-S package and the re-trimmed bucket seat
            # pair must reach the race as visible meshes on the player car.
            player = next(m for m in meshes if m["config"] == expected[0])
            assert player["pieces"] == ["diffuser", "front", "splitter", "spoiler"], player
            assert player["surfaces"] == {"seat_leather": "be243c", "trim": "f4b848"}, player
        if car == "celica":
            # The close camera needs the player's full-detail model again.
            camera = page.locator("[data-md=camera]")
            camera.tap()
            camera.tap()
            assert camera.get_attribute("data-view") == "close"
            page.wait_for_function("size => probe.rows[0].size > size", arg=rows[0]["size"])
        retire()
        assert page.evaluate("probe.rows.every(row => row.disposed === 1)")
        print(car, "six garage models on track, changed pixels", [r["pixels"] for r in rows], flush=True)

    page.evaluate(PREPARE, ["celica", True])
    page.locator("[data-world-start]").tap()
    page.wait_for_function("!!probe.release")
    assert page.locator(".md-screen").get_attribute("data-grid") == "loading"
    assert page.locator("[data-read=time]").inner_text() == "0:00.0"
    retire()
    page.evaluate("probe.release()")
    page.wait_for_function("probe.rows.every(row => row.disposed === 1)")
    assert page.evaluate("ddCity.route === 'slip' && ddCity.ctx.city.losses === 4")
    assert not page.locator(".md-screen").count()
    print("Retirement during loading released late models without restarting or settling twice.")

    # A failed download is different from retiring. Retrying must keep the
    # original ticket, then backing out must release that entire entry.
    def receipt():
        return page.evaluate("""() => {
          const {city, cash, invite, builds} = JSON.parse(localStorage.dragDistrictV2);
          return [cash, city.runs, invite, city.stake?.id ?? null, city.losses, Object.keys(builds).sort()];
        }""")

    for pink in (False, True):
        fee = page.evaluate("""async pink => {
          const {ctx:c} = ddCity;
          c.city.records['d0-0'].wins = 1;
          c.city.bosses[0] = true;
          c.city.business.property = 2;
          c.S.invite = 0;
          c.save();
          const {eventsFor} = await import('./world.js');
          const event = eventsFor(c, 0).find(e => pink ? e.mode === 'pink' : e.fee > 0 && !e.locked);
          c.event(event);
          window.probe = {fail:true, rows:[], meshes:[]};
          return event.fee;
        }""", pink)
        before = receipt()
        assert before[2] == 0 and (pink or fee > 0), (before, fee)
        if pink:
            page.once("dialog", lambda d: d.accept())
        page.locator("[data-world-start]").tap()
        page.wait_for_selector(".md-screen[data-grid=error]")
        paid = receipt()
        assert paid[:4] == [before[0] - fee, before[1] + 1, None, "celica" if pink else None], paid
        page.locator("[data-md=retry]").tap()
        page.wait_for_selector(".md-screen[data-grid=error]")
        assert page.evaluate("probe.rows.length === 12") and receipt() == paid
        page.locator("[data-md=back]").tap()
        page.wait_for_selector("[data-world-start]:enabled")
        assert receipt() == before, (receipt(), before)
    print("Retry kept a single entry. Back restored the fee, invitation, runs and pink slip stake.")
    assert not errors, errors
    browser.close()
    server.shutdown()
