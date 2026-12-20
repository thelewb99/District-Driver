"""Exercise career controls with a deterministic RAF clock and no model downloads."""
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
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]}
    browser = pw.webkit.launch() if engine == "webkit" else pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 375, "height": 667}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.evaluate("""async () => {
      const {raceScreen} = await import('./modes.js');
      const host = document.createElement('div');
      host.className = 'city-host';
      host.dataset.gameplay = '';
      document.body.dataset.screen = 'city';
      document.body.dataset.city = 'run';
      document.querySelector('#app').replaceChildren(host);
      let condition;
      const ctx = {
        S:{carId:'350z',paint:{body:'#ff2244'}}, sound:false,
        stats:()=>({hp:310,boost:1,nitrous:2,ratios:[3,2,1.5,1.2,1,.9],redline:6500, condition}),
        finish: r => window.results.push(r),
      };
      const request = requestAnimationFrame, cancel = cancelAnimationFrame;
      const queue = new Map();
      let now = performance.now(), token = 0, cleanup;
      window.requestAnimationFrame = fn => {
        if (fn.name !== 'frame') return request(fn);
        queue.set(--token, fn);
        return token;
      };
      window.cancelAnimationFrame = id => id < 0 ? queue.delete(id) : cancel(id);
      window.check = count => {
        if (queue.size !== count) throw Error('Expected '+count+' clocks, found '+queue.size);
      };
      window.advance = count => {
        for (let i=0; i<count && queue.size; i++) {
          check(1);
          const [fn] = queue.values();
          queue.clear();
          now=Math.max(performance.now(),now)+150;
          fn(now);
        }
      };
      window.showRace = (mode, wear = {}) => {
        cleanup?.();
        check(0);
        window.results = [];
        condition = wear;
        cleanup = raceScreen(host, ctx, {mode, name:'Crown Tour · South Bank Straight',
          carId:'350z', opponent:'Debbie', hp:318, weather:'dry', from:60, to:130});
        check(1);
      };
      window.press = key => {
        const scope = document.querySelector('dialog[open]') || host;
        scope.querySelector('[data-md="'+key+'"]').click();
      };
      window.choose = key => document.querySelector('dialog[open] [data-choice="'+key+'"]').click();
    }""")
    for w, h in [(320, 568), (375, 667), (390, 844), (568, 320), (667, 375), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        issues = page.evaluate("""() => {
          const issues = [];
          for (const mode of ['drag','roll','bracket','circuit','endurance','drift','hill',
                              'time','mile','sprint','trap','pink']) {
            showRace(mode);
            advance(2);
            const host = document.querySelector('.city-host');
            const bounds = host.querySelector('.md-scene canvas').getBoundingClientRect();
            const controls = [...host.querySelectorAll('.md-controls button')];
            if (host.scrollWidth > host.clientWidth + 1 || bounds.width < 200 || bounds.height < 180)
              issues.push([mode, 'scene', bounds.toJSON()]);
            if (controls.length !== 3 || host.querySelector('.launchLights, [data-md=drive]'))
              issues.push([mode, 'incorrect controls']);
            for (const b of controls) {
              const box = b.getBoundingClientRect();
              if (box.bottom > innerHeight + 1 || box.right > innerWidth + 1 ||
                  box.width < 44 || box.height < 44)
                issues.push([mode, b.innerText, box.toJSON()]);
            }
            if (/undefined|NaN/.test(host.innerText)) issues.push([mode, host.innerText]);
          }
          return issues;
        }""")
        assert not issues, (engine, w, h, issues)

    # A decision pauses the only race clock. Backgrounding the app or
    # cancelling a retirement must leave the original choices intact.
    page.evaluate("""() => {
      showRace('drag', {radiator:42});
      advance(6);
      press('safe');
      if (!document.querySelector('[data-md=safe][aria-pressed=true]')) throw Error('No low boost');
      press('full');
      advance(600); check(0);
      const read = key => document.querySelector('[data-read='+key+']').textContent;
      const snapshot = read('time');
      dispatchEvent(new Event('blur'));
      press('retire'); press('cancel'); check(0);
      if (read('time') !== snapshot || results.length) throw Error('Race advanced beneath dialog');
      choose('repair'); check(1);
      if (!document.querySelector('[data-md=safe]:disabled')) throw Error('Pace enabled in pit');
      advance(2);
      dispatchEvent(new Event('pagehide')); check(0);
      press('resume'); check(1);
      advance(1500); check(0);
      if (results.length !== 1 || !results[0].repaired || results[0].dnf)
        throw Error('Repair did not rejoin the race');
    }""")
    page.evaluate("""() => {
      showRace('circuit', {shafts:50});
      advance(600); check(0);
      if (document.querySelector('[data-choice=repair]')) throw Error('Shaft repair available on track');
      choose('ease'); check(1);
      advance(2);
      press('pause'); check(0);
      press('retire'); press('cancel'); check(0);
      press('resume'); check(1);
      press('retire'); press('confirm'); check(0);
      advance(500);
      if (results.length !== 1 || !results[0].dnf) throw Error('Expected one retirement');
    }""")
    assert not errors, errors
    print(engine, "72 simulated layouts, pause, repair, low boost and retirement passed")
    browser.close()
