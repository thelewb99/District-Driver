"""Exercise real race logic, interruptions and both timing slips at 12.5 fps."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1",0),Quiet) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--disable-webgl"])
    page=browser.new_page(viewport={"width":375,"height":667},has_touch=True,is_mobile=True)
    errors=[]
    page.on("pageerror",lambda exc:(errors.append(str(exc)),print(exc,flush=True)))
    page.set_default_timeout(15000)
    page.add_init_script("""(()=>{
        const request=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
        let queue=new Map(),id=0,now;
        window.requestAnimationFrame=fn=>{
            if(fn.name!=='frame')return request(fn);
            if(!queue.size && now===undefined)now=performance.now();
            queue.set(--id,fn);
            return id;
        };
        window.cancelAnimationFrame=token=>{
            if(token>=0)return cancel(token);
            if(queue.delete(token)) now=undefined;
        };
        window.fastFrame=()=>{
            if(queue.size>1)throw Error("duplicate race clock");
            const frames=[...queue.values()];
            queue.clear();
            if(frames.length)now+=80;
            for(const frame of frames)frame(now);
        };
    })()""")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator('[data-choice=celica]').tap()
    page.locator('[data-starter=celica]').tap()
    page.wait_for_selector("#carview canvas")

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    def finish(perfect):
        page.evaluate("""perfect=>{
            const $=s=>document.querySelector(s);
            if(perfect)for(let i=0;i<16;i++)$('#tap').click();
            for(let i=0;i<1100&&$('#tap');i++){
                fastFrame();
                if(!perfect)continue;
                if($('#tap')?.textContent==='LAUNCH!') $('#tap').click();
                if($('#tap')?.textContent!=='SHIFT!') continue;
                const n=parseFloat($('#needle').style.left);
                if(n>=parseFloat($('#greenZone').style.left)&&
                    n<=100-parseFloat($('#greenZone').style.right))$('#tap').click();
            }
        }""",perfect)
        page.wait_for_selector(".result")
        assert not errors,errors
        page.locator('.stripSlip summary').click()
        assert '0–60 mph' in page.locator('.stripSlip').inner_text().lower()

    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        s.tier=1;s.wins=1;s.meetBoost=true;s.best='invalid';
        s.stripBests={celica:{quarter:'INVALID',half:-1}};
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    page.locator('[data-tab=opponents]').tap()
    page.locator('[data-rival="0"]').tap()
    page.wait_for_selector('#tap:enabled')
    page.locator('#tap').tap()
    assert page.locator('#raceTitle').inner_text()=='1/16 TAPS'
    page.evaluate("""()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
        for(let i=0;i<100;i++)fastFrame();
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.locator('#tap').inner_text()=='RESUME' and state()['meetBoost']
    page.keyboard.press('Space')
    assert page.locator('#raceTitle').inner_text()=='1/16 TAPS'
    finish(True)
    saved=state()
    assert saved['cash']==1800+285 and saved['wins']==2 and saved['tier']==1
    assert not saved['meetBoost'] and 'Replay won' in page.locator('.result').inner_text()
    quarter=saved['stripBests']['celica']['quarter']
    assert 12<quarter<18
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        s.tier=11;s.wins=11;
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    page.locator('[data-action=race]').first.tap()
    page.wait_for_selector('#tap:enabled')
    finish(False)
    assert state()['losses']==1 and state()['cash']==saved['cash'] and state()['tier']==11
    slower=state()['stripBests']['celica']['half']
    assert 'AUTO' in page.locator('.stripSlip').inner_text().upper()
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
        Object.assign(s.builds.celica.parts,{engine:6,turbo:6,gearbox:6,tyres:5,intake:2});
        localStorage.setItem('dragDistrictV2',JSON.stringify(s));
    }""")
    page.reload()
    page.locator('[data-action=race]').first.tap()
    page.wait_for_selector('#tap:enabled')
    finish(True)
    assert state()['tier']==12 and state()['cash']==saved['cash']+2735
    assert state()['stripBests']['celica']['half']<slower
    assert state()['stripBests']['celica']['quarter']==quarter
    assert page.locator('.result [data-action=race]').inner_text()=='REPLAY DISTRICT KING'
    assert page.locator('.result > .scoregrid .stat b').nth(4).inner_text()=='0'
    assert not errors,errors
    print('Passed interruption, independent slips, replay payout, auto launch, defeat and King completion')
    browser.close()
    server.shutdown()
