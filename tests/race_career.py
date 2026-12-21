"""Exercise launch timing, penalties, interruptions and both slips at 12.5 fps."""
import os
import re
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]}
    browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT")) if engine == "webkit" else pw.chromium.launch(**opts)
    page=browser.new_page(viewport={"width":375,"height":667},has_touch=True,is_mobile=True)
    errors=[]
    page.on("pageerror",lambda exc:(errors.append(str(exc)),print(exc,flush=True)))
    page.set_default_timeout(15000)
    page.add_init_script("""(()=>{
        const request=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
        // The touch handler interpolates between frames using performance.now.
        // Keep both clocks in sync even on a slow test machine.
        const clock=performance.now.bind(performance);
        let queue=new Map(),id=0,now;
        performance.now=()=>now??clock();
        window.requestAnimationFrame=fn=>{
            if(fn.name!=='frame')return request(fn);
            if(now===undefined)now=clock();
            queue.set(--id,fn);
            return id;
        };
        window.cancelAnimationFrame=token=>{
            if(token>=0)return cancel(token);
            queue.delete(token);
            if(!queue.size)now=undefined;
        };
        window.fastFrame=()=>{
            if(queue.size>1)throw Error("duplicate race clock");
            const frames=[...queue.values()];
            queue.clear();
            if(frames.length)now+=80;
            for(const frame of frames)frame(now);
        };
    })()""")
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator('[data-choice=celica]').tap()
    page.locator('[data-starter=celica]').tap()
    page.wait_for_selector("#carview canvas")

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    def advance(count):
        page.evaluate("n=>{for(let i=0;i<n;i++)fastFrame()}",count)

    tree = page.locator('#track #launchUI.launchLights')
    def light(expected):
        assert tree.is_visible()
        assert tree.get_attribute('data-light') == expected
        lit=tree.evaluate("""tree=>Array.from(tree.querySelectorAll('[data-lamp]'))
          .filter(row=>getComputedStyle(row.querySelector('.lit')).opacity==='1')
          .map(row=>row.dataset.lamp)""")
        colour='red' if expected=='false' else expected
        assert lit==([] if expected=='late' else [colour,colour]),(expected,lit)
        assert page.locator('#raceHint').inner_text()
        button=page.locator('#tap')
        if expected=='false':
            assert button.inner_text()=='RETRY'
        elif expected=='late':
            assert 'LAUNCH' in button.inner_text()
        else:
            assert button.inner_text()=='LAUNCH'
            cues=' '.join(page.locator(el).inner_text() for el in ('#raceTitle','#raceHint','#feedback'))
            assert not re.search(r'\b(red|yellow|amber|green|go)\b', cues, re.I), cues
        return button.bounding_box()

    def grid():
        page.wait_for_selector('#tap:enabled')
        light('red')
        assert page.locator('.racebody .launchLights').count()==0
        assert not tree.inner_text().strip()
        assert tree.evaluate("""tree=>Array.from(tree.querySelectorAll('[data-lamp]'),
          row=>[row.dataset.lamp,row.querySelectorAll('.lit use').length])""")==[
            [colour,2] for colour in ('red','amber','green') for _ in range(2)
        ]

    def king():
        page.locator('[data-tab=opponents]').tap()
        page.locator('[data-rival="11"]').tap()
        grid()

    def replay(level="normal"):
        page.locator('[data-tab=opponents]').tap()
        page.locator(f'[data-drag-level="{level}"]').tap()
        assert page.locator(f'[data-drag-level="{level}"]').get_attribute("aria-pressed") == "true"
        page.locator('[data-rival="0"]').tap()
        grid()
        assert level.upper() in page.locator('#phase').inner_text().upper()

    def interrupt():
        page.evaluate("""()=>{
            Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
            for(let i=0;i<100;i++)fastFrame();
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
        }""")

    def false_start():
        before=state()
        page.locator('#tap').tap()
        light('false')
        assert page.locator('#raceTitle').inner_text()=='FALSE START'
        fine=min(before['cash'],50)
        assert f'£{fine}' in page.locator('#feedback').inner_text()
        advance(100)
        interrupt()
        light('false')
        assert page.locator('#raceTitle').inner_text()=='FALSE START'
        after=state()
        assert after['cash']==before['cash']-fine
        for key in ('wins','losses','tier','notoriety'):
            assert after[key]==before[key],key

    def green(pause=False):
        advance(16)  # 1.28 seconds
        button=light('red')
        advance(1)
        assert light('amber')==button
        if pause:
            interrupt()
            assert page.locator('#tap').inner_text()=='RESUME' and state()['notoriety']==72
            page.keyboard.press('Space')
            light('amber')
        advance(12)  # 2.32 seconds
        light('amber')
        advance(1)
        assert light('green')==button

    def start(grade, expected_width=8):
        page.locator('#tap').tap()
        feedback=page.locator('#feedback').inner_text().upper()
        assert grade+' LAUNCH' in feedback,feedback
        assert ('+5%' in feedback)==(grade=='PERFECT'),feedback
        assert not state().get('meetBoost')
        width=page.locator('#greenZone').evaluate(
            'el => 100 * el.getBoundingClientRect().width / el.parentElement.clientWidth')
        assert abs(width-expected_width)<.05,(width,expected_width)

    def finish(perfect):
        page.evaluate("""perfect=>{
            const $=s=>document.querySelector(s);
            for(let i=0;i<1100&&$('#tap');i++){
                fastFrame();
                if(!perfect)continue;
                if($('#tap')?.textContent!=='SHIFT!') continue;
                const n=parseFloat($('#needle').style.left);
                if(n>=parseFloat($('#greenZone').style.left)&&
                    n<=100-parseFloat($('#greenZone').style.right))$('#tap').click();
            }
        }""",perfect)
        page.wait_for_selector(".result")
        assert not errors,errors
        if perfect:
            counts=page.locator('.result > .scoregrid .stat b').all_inner_texts()
            assert int(counts[2])>0 and counts[3:5]==['0','0'],counts
        page.locator('.stripSlip summary').click()
        assert '0–60 mph' in page.locator('.stripSlip').inner_text().lower()

    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        s.tier=1;s.wins=1;s.meetBoost=true;s.notoriety=72;s.best='invalid';
        s.stripBests={celica:{quarter:'INVALID',half:-1}};
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    page.locator('[data-tab=opponents]').tap()
    assert not page.locator('[data-rival="1"]').count()
    assert "Win 1 more Career event" in page.locator(".opp.active").inner_text()
    page.locator('.opp.active [data-cityto="map"]').tap()
    page.wait_for_selector("[data-world-event]")
    replay()
    false_start()  # Top pair of rows
    assert not state()['stripBests']['celica']  # Corrupt entries repaired on first save.
    page.locator('#tap').tap()
    grid()
    assert state()['cash']==1750
    advance(19)
    light('amber')
    false_start()
    page.reload()
    replay("driver")
    baseline=state()
    assert baseline['cash']==1700 and not baseline.get('meetBoost') and not baseline['losses']
    # On Driver the stock Celica cannot walk past Rookie even with perfect
    # shifts. Rebuild the same replay fixture with a modest £1,250 setup.
    green()
    start('PERFECT',5.2)
    finish(True)
    assert state()['losses']==1 and state()['wins']==1
    assert state()['cash']==1700 and state()['tier']==1
    assert 'DEFEAT' in page.locator('.result').inner_text()
    baseline['builds']['celica']['parts'].update(tyres=4, engine=2)
    page.evaluate('s=>localStorage.dragDistrictV2=JSON.stringify(s)',baseline)
    page.reload()
    replay()
    green(pause=True)
    assert state()['notoriety']==72
    start('PERFECT')
    finish(True)
    saved=state()
    # A replay or a post-win button must not skip the first street win.
    assert not page.locator('.result [data-action=race]').count()
    assert page.locator('.result [data-tab=map]').is_visible()
    assert saved['cash']==1700 + 425 // 10 and saved['wins']==2 and saved['tier']==1
    assert saved["city"]["dragLevels"]["0"] == 1
    assert saved['notoriety']==72 and not saved.get('meetBoost') and 'Replay won' in page.locator('.result').inner_text()
    quarter=saved['stripBests']['celica']['quarter']
    assert 12<quarter<18

    # Strip times exclude reaction. Repeat with the same car, notoriety
    # and shifts to measure the extra acceleration separately from timing.
    page.evaluate('s=>localStorage.dragDistrictV2=JSON.stringify(s)',baseline)
    page.reload()
    replay()
    green()
    advance(2)  # 160 ms still earns a clean launch but misses the 150 ms bonus.
    light('green')
    start('GOOD')
    finish(True)
    clean=state()['stripBests']['celica']['quarter']
    assert clean>quarter,(clean,quarter)

    page.evaluate('s=>localStorage.dragDistrictV2=JSON.stringify(s)',baseline)
    page.reload()
    replay()
    green()
    advance(5)  # 400 ms is the last clean launch.
    light('green')
    advance(1)
    light('late')
    assert state()['notoriety']==72
    start('LATE')
    finish(True)
    assert state()['stripBests']['celica']['quarter']>clean
    page.evaluate('s=>localStorage.dragDistrictV2=JSON.stringify(s)',saved)
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        s.tier=11;s.wins=11;
        s.carId="350z";s.builds["350z"]={parts:{}};
        for(let i=0;i<18;i++) s.city.records["d"+Math.floor(i/10)+"-"+(i%10)]={wins:1,attempts:1};
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    king()
    green()
    advance(24)
    light('late')
    advance(1)
    assert 'AUTO LAUNCH' in page.locator('#feedback').inner_text().upper()
    finish(False)
    assert state()['losses']==1 and state()['cash']==saved['cash'] and state()['tier']==11
    slower=state()['stripBests']['350z']['half']
    assert 'AUTO' in page.locator('.stripSlip').inner_text().upper()
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        Object.assign(s.builds["350z"].parts,{engine:8,gearbox:6,tyres:5,differential:3,launch:2,weight:3,clutch:3});
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    king()
    green()
    start('PERFECT',6.24)
    finish(True)
    assert state()['tier']==12 and state()['cash']==saved['cash']+2735
    assert state()["city"]["dragLevels"]["11"] == 1
    assert state()['stripBests']['350z']['half']<slower
    assert state()['stripBests']['celica']['quarter']==quarter
    assert page.locator('.result [data-action=race]').inner_text()=='REPLAY DISTRICT KING'
    assert page.locator('.result > .scoregrid .stat b').nth(4).inner_text()=='0'
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.dragDistrictV2);
        s.cash=27;
        localStorage.dragDistrictV2=JSON.stringify(s);
    }""")
    page.reload()
    replay()
    false_start()
    page.reload()
    page.wait_for_selector('#carview canvas')
    assert state()['cash']==0 and state()['losses']==1
    assert not errors,errors
    print(engine,'passed false starts, capped fines, interruption, launch power, automatic launch, slips, replay, defeat and King completion')
    browser.close()
    server.shutdown()
