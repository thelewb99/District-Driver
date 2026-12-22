"""Verify all street grids and camera, race decisions and timing on a controlled RAF clock."""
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
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.evaluate("""async () => {
      const {raceScreen} = await import('./modes.js');
      const {streetRoute} = await import('./street-route.js');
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
      window.markers = () => [...host.querySelectorAll('.md-scene [data-driver]')].map(node => {
        const {x,y} = node.getBoundingClientRect();
        return {id:Number(node.dataset.driver),place:Number(node.dataset.place),x,y};
      });
      window.showRace = (mode, wear = {}, draw=.73) => {
        cleanup?.();
        check(0);
        window.results = [];
        condition = wear;
        const e={mode, name:'Crown Tour · South Bank',
          carId:'350z', opponent:'Debbie', hp:318, weather:'dry', from:60, to:130};
        // Even the shortest events and the old drag slots should cross
        // multiple streets and return to the same point for a new lap.
        const route=streetRoute(e);
        const first=route.at(0), last=route.at(1/route.laps);
        const samples=Array.from({length:120},(_,i)=>route.at(i/(route.laps*120)));
        if(Math.hypot(first.x-last.x,first.y-last.y)>.01 ||
           !samples.some(p=>Math.abs(p.turn)>.01) ||
           !samples.some(p=>Math.cos(first.angle-p.angle)<-.75))
          throw Error('Missing street loop for '+mode);
        // The sim captures its random source on entry. Keep the ordinary
        // driving and exceptional failure checks independently reproducible.
        const rng=Math.random;
        try {
          Math.random=()=>draw;
          cleanup = raceScreen(host, ctx, e);
        } finally { Math.random=rng; }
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
            const drift=host.querySelector('[data-md=drift]');
            if (!!drift !== (mode==='drift')) issues.push([mode,'incorrect drift control']);
            if (drift) controls.push(drift);
            const dots=markers();
            if (dots.map(d=>d.id).sort().join()!=='0,1,2,3,4,5' ||
                dots.map(d=>d.place).sort().join()!=='1,2,3,4,5,6')
              issues.push([mode,'invalid running order',dots]);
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

    page.set_viewport_size({"width":375,"height":667})
    page.evaluate("""() => {
      showRace('drift');
      for (let i=0;i<220;i++) {
        if (document.querySelector('dialog[open]')) choose('push');
        if (['PREPARE','HOLD'].includes(document.querySelector('[data-read=driftCue]').textContent)) break;
        advance(1);
      }
      if (!['PREPARE','HOLD'].includes(document.querySelector('[data-read=driftCue]').textContent))
        throw Error('No bend cue');
    }""")
    drift = page.locator('[data-md=drift]')
    if engine == "chromium":
        # Real touchscreen events exercise browser pointer capture and release.
        box = drift.bounding_box()
        touch = page.context.new_cdp_session(page)
        xy = {"x": box["x"]+box["width"]/2, "y": box["y"]+box["height"]/2}
        touch.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[xy]})
        assert drift.get_attribute("aria-pressed") == "true"
        page.evaluate("advance(4)")
        assert int(page.locator('[data-read=driftAngle]').inner_text().rstrip("°")) > 0
        touch.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
        assert drift.get_attribute("aria-pressed") == "false"
        touch.send("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[xy]})
        assert drift.get_attribute("aria-pressed") == "true"
        touch.send("Input.dispatchTouchEvent", {"type":"touchCancel", "touchPoints":[]})
        assert drift.get_attribute("aria-pressed") == "false"
    # Keyboard also works; a pause cancels all captured inputs. Replaying
    # this check via WebKit exercises the same simulation and release path.
    page.keyboard.down('Space')
    assert drift.get_attribute("aria-pressed") == "true"
    page.evaluate("press('pause')")
    assert drift.get_attribute("aria-pressed") == "false"
    page.keyboard.up('Space')
    page.evaluate("press('resume')")
    assert drift.get_attribute("aria-pressed") == "false"
    print("Drift input, angle, release, cancel and pause checks passed.")

    page.evaluate("""() => {
      // Check the six actual position tags painted on the street, separately
      // from the six SVG markers on the route inset.
      showRace('drag');
      const scene=document.querySelector('.md-scene canvas');
      const ctx=scene.getContext('2d'), fillText=ctx.fillText, tags=[];
      ctx.fillText=function(text,x,y,...rest) {
        if (/^[1-6]$/.test(text) && x>0 && x<scene.clientWidth && y>0 && y<scene.clientHeight)
          tags.push(Number(text));
        return fillText.call(this,text,x,y,...rest);
      };
      advance(1);
      ctx.fillText=fillText;
      if (tags.sort().join()!=='1,2,3,4,5,6') throw Error('Incomplete on-street grid: '+tags);
      advance(29);
      const follow=scene.toDataURL();
      // Replay the same thirty frames with the wide camera enabled at frame
      // 26 so normal movement alone cannot make the camera test pass.
      showRace('drag');
      const initial=markers();
      advance(26);
      const live=markers();
      const places=new Set(live.map(d=>d.place));
      const position=document.querySelector('[data-read=place]').textContent;
      if(position!=='P'+live.find(d=>d.id===0).place) throw Error('Player position disagrees with map');
      if(places.size!==6 || live.some(d=>{
        const at=initial.find(point=>point.id===d.id);
        return !at || Math.hypot(d.x-at.x,d.y-at.y)<.05;
      })) throw Error('All six cars must move on the map');
      const camera=document.querySelector('[data-md=camera]');
      const canvas=document.querySelector('.md-scene canvas');
      press('camera'); check(1);
      advance(4);
      if (camera.getAttribute('aria-pressed')!=='true' || canvas.toDataURL()===follow)
        throw Error('Wide camera unavailable');
      press('camera'); check(1);
      if (camera.getAttribute('aria-pressed')!=='false')
        throw Error('Could not restore follow camera');
      press('order'); check(0);
      const list=document.querySelectorAll('dialog[open] .md-order li');
      if (list.length!==6 || new Set([...list].map(el=>el.querySelector('b').textContent)).size!==6 ||
          ![...list].every((el,i) => Number(el.querySelector('strong').textContent) === i + 1))
        throw Error('Incorrect running order');
      const frozen = JSON.stringify(markers());
      advance(50);
      if(frozen!==JSON.stringify(markers()))throw Error('Cars moved with standings open');
      press('resume'); check(1);
    }""")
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
      const {place,win,standings} = results[0];
      if (standings.length !== 6 || standings[place-1].id !== 0 ||
          win !== (place === 1) || !standings.every(s=>s.finished))
        throw Error('Missing or incorrect result after repair');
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
      const last=results[0].standings.at(-1);
      if (last.id!==0 || last.place!==6 || last.finished) throw Error('Wrong retirement result');
    }""")
    page.evaluate("""() => {
      showRace('drag', {shafts:15}, .001);
      advance(600); check(0);
      choose('push');
      advance(600); check(0);
      const lost=results[0];
      if (!lost?.dnf || lost.condition.shafts!==0 || lost.place!==6 || !/driveshaft/i.test(lost.reason))
        throw Error('Mechanical DNF not recorded after pushing through a shaft fault');
    }""")
    assert not errors, errors
    print(engine, "72 street layouts, six moving cars, race order, cameras, repair, low boost and retirement passed")
    browser.close()
    server.shutdown()
