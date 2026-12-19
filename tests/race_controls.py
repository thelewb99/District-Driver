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
      const ctx = {
        S:{carId:'350z',cash:150}, save:()=>{}, vehicles:[['350z']], sound:false, raceView:()=>true,
        getCar:()=>['350z','','',0,276],
        stats:()=>({hp:310,nitrous:2,ratios:[3,2,1.5,1.2,1,.9],redline:6500}),
        finish:()=>{}, go:()=>{},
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
          now=Math.max(performance.now(),now)+80;
          fn(now);
        }
      };
      window.showRace = async mode => {
        cleanup?.();
        check(0);
        cleanup = raceScreen(host, ctx, {mode, name:'Crown Tour · South Bank Straight',
          carId:'350z', opponent:'Debbie', hp:318, from:60, to:130, distance:1200});
        await Promise.resolve();
        check(0);
      };
      window.press = key => document.querySelector('[data-md="'+key+'"]').click();
    }""")
    for w, h in [(320, 568), (375, 667), (390, 844), (568, 320), (667, 375), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        issues = page.evaluate("""async () => {
          const issues = [];
          for (const mode of ['drag','roll','bracket','circuit','endurance','drift','hill',
                              'time','mile','sprint','trap','pink']) {
            await showRace(mode);
            for (const phase of ['grid','countdown']) {
              if (phase==='countdown') press('start');
              const host = document.querySelector('.city-host');
              const bottom = document.querySelector('.md-controls').getBoundingClientRect().bottom;
              if (bottom > innerHeight+1 || host.scrollWidth > host.clientWidth+1)
                issues.push([mode,phase,bottom,innerHeight]);
            }
            if (!document.querySelector('[data-md=drive]')) continue;
            const scene=document.querySelector('.md-scene');
            const tree=scene.querySelector('.launchLights');
            const bounds=scene.getBoundingClientRect();
            const pedal=document.querySelector('[data-md=drive]');
            const start=pedal.getBoundingClientRect();
            if (!tree || document.querySelector('.md-panel .launchLights')) {
              issues.push([mode,'missing or duplicate tree']);
              continue;
            }
            for (const signal of ['red','amber','green']) {
              for (let i=0; i<55 && tree.dataset.light!==signal; i++) advance(1);
              if (tree.dataset.light!==signal) {
                issues.push([mode,'expected',signal,'got',tree.dataset.light]);
                break;
              }
              const rows=tree.querySelectorAll('[data-lamp='+signal+']');
              if (rows.length!==2) issues.push([mode,'lamp pairs',signal,rows.length]);
              for (const row of rows) {
                if (getComputedStyle(row.querySelector('.lit')).opacity!=='1')
                  issues.push([mode,'inactive lamp',signal]);
                const b=row.getBoundingClientRect();
                if (!b.width || !b.height || b.left<bounds.left-1 || b.right>bounds.right+1 ||
                    b.top<bounds.top-1 || b.bottom>bounds.bottom+1)
                  issues.push([mode,'clipped lamp',signal,b.toJSON()]);
              }
              const box=pedal.getBoundingClientRect();
              if (pedal.innerText!=='LAUNCH' || Math.abs(box.top-start.top)>1 || Math.abs(box.left-start.left)>1)
                issues.push([mode,'pedal changed',signal,pedal.innerText,box.top,start.top]);
              const cue=document.querySelector('[data-read=prompt]').innerText;
              if (/\\b(red|yellow|amber|green|go)\\b/i.test(cue))
                issues.push([mode,'written start cue',cue]);
            }
          }
        return issues;
        }""")
        assert not issues, (engine, w, h, issues)

    # The career pedal does not turn a second finger, a disabled button or
    # a compatibility click into a launch, shift or fine.
    page.evaluate("""async () => {
      await showRace('drag'); press('start');
      const pedal = document.querySelector('[data-md=drive]');
      const touch = primary => pedal.dispatchEvent(new PointerEvent('pointerdown',
        { bubbles:true, button:0, pointerType:'touch', isPrimary:primary }));
      const signal = () => document.querySelector('.launchLights').dataset.light;
      touch(false); check(1);
      pedal.disabled = true; touch(true); check(1);
      pedal.disabled = false;
      if (signal() !== 'red') throw Error('Invalid inputs advanced the starting tree');
      touch(true); check(0);
      if (document.querySelector('[data-read=prompt]').textContent !== 'False start · £50 fine')
        throw Error('First primary touch did not record one false start');
      press('start');
      for(let i=0; i<42 && signal()!=='green'; i++) advance(1);
      if (signal() !== 'green') throw Error('Tree did not reach green');
      const freshPedal = document.querySelector('[data-md=drive]');
      if (!freshPedal.closest('.md-screen').matches('[data-start-signal=green]'))
        throw Error('Pedal did not show the visible launch window');
      freshPedal.dispatchEvent(new PointerEvent('pointerdown',
        { bubbles:true, button:0, pointerType:'touch', isPrimary:true }));
      freshPedal.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
      if (document.querySelector('[data-read=prompt]').textContent.indexOf('Perfect launch') < 0)
        throw Error('First visible green press did not launch');
      if (freshPedal.textContent !== 'SHIFT' || freshPedal.closest('.md-screen').dataset.startSignal)
        throw Error('Launch did not immediately hand off to the shift control');
      check(1);
    }""")

    # A pit call already suspends the race. Switching apps must not bury
    # an invisible pause beneath the decision or start a second clock.
    page.evaluate("""async () => {
      await showRace('circuit'); press('start'); advance(700); check(0);
      if (!document.querySelector('[data-md=resolve]')) throw Error('No pit call');
      dispatchEvent(new Event('blur'));
      press('resolve'); check(1); advance(2);
      dispatchEvent(new Event('pagehide')); check(0);
      press('resume'); check(1);
    }""")
    page.evaluate("async () => { await showRace('hill'); press('start'); }")
    brake = page.locator('[data-md=brake]')
    box = brake.bounding_box()
    page.mouse.move(box["x"] + 35, box["y"] + 20)
    page.mouse.down()
    page.evaluate("advance(40)")
    assert brake.evaluate("e=>e.classList.contains('pressed')")
    page.mouse.up()
    page.evaluate("advance(14)")
    assert int(page.locator('[data-read=speed]').inner_text()) > 0

    # Send the keys directly to the race listener. The standalone test host
    # has no save, so the start carousel also listens to document key events.
    page.evaluate("""async () => {
      await showRace('drift'); press('start'); advance(35);
      dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowLeft'}));
      dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight'}));
      dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowLeft'}));
      advance(4);
    }""")
    assert "Angle 0°" not in page.locator('[data-read=detail]').inner_text()
    page.evaluate("dispatchEvent(new Event('blur')); check(0);")
    assert not page.locator('.md-controls .pressed').count()
    page.evaluate("dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight'}))")
    page.evaluate("press('resume'); check(1); press('pause'); press('quit'); check(0)")
    assert not errors, errors
    print(engine, "72 race layouts, suspended clocks, app switch, pit call and held controls passed")
    browser.close()
