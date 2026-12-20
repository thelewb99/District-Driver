"""Touch and desktop regression for the same build in three browser engines.

From the repository root run python3 tests/browser_matrix.py --out /tmp/dd-qa
to save screenshots and a JSON summary. Install Playwright's chromium, webkit
and firefox engines first, or select just one with --browser. WebKit here is
mobile browser emulation, never a performance benchmark on a physical iPhone.
"""
import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading
import traceback

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve(root):
    handler = partial(Quiet, directory=root)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()


# CSS viewport sizes, including an older 4-inch device and device rotation.
MOBILE = [(390, 844), (320, 568), (375, 667), (393, 852), (430, 932), (844, 390)]
DESKTOP = [(1366, 768)]
# Track real Web Audio unlocks without changing or simulating browser policy.
AUDIO = """(() => {
    window.testAudio = [];
    if (window.AudioContext) {
        window.AudioContext = class extends AudioContext {
            constructor(...args) { super(...args); testAudio.push(this); }
        };
    }
})()"""
METRICS = """() => {
    const w = document.documentElement.clientWidth;
    const h = document.documentElement.clientHeight;
    const targets = [...document.querySelectorAll('button:enabled')].filter(b => {
        const r = b.getBoundingClientRect();
        return r.width && r.height && r.bottom>0 && r.top<h && r.right>0 && r.left<w;
    });
    const small = targets.filter(b=>{
        const r = b.getBoundingClientRect(); return r.width<40 || r.height<40;
    }).map(b=>b.getAttribute('aria-label') || b.innerText.slice(0, 26));
    const clipped=[];
    for (const sel of ['#carview', '#tap', '#rev', '.fitActions button.buy', '.tabs [data-tab=profile]']) {
        if(sel.startsWith('.tabs') && document.querySelector('.garage.expanded')) continue;
        const el=document.querySelector(sel);
        if(!el) continue;
        const r=el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const hit = document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
        if(r.top< -1 || r.bottom>h+1 || r.left< -1 || r.right>w+1 || !el.contains(hit))
          clipped.push([sel,Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]);
    }
    return {width:w,height:h,overflow:document.documentElement.scrollWidth-w,small,clipped};
}"""


def trial(browser, engine, url, dimensions, output, entry, full):
    w, h = dimensions[0]
    mobile = w < 1000
    kwargs = dict(viewport={"width":w,"height":h}, has_touch=mobile,
                  device_scale_factor=2 if mobile else 1, locale='en-GB')
    if engine != "firefox":
        kwargs["is_mobile"] = mobile
    page = browser.new_page(**kwargs)
    # The independent quiet and noisy patrol cases live in meet_gifts.py.
    def no_patrol(route):
        response = route.fetch()
        source = response.text()
        assert "const patrol = policePatrol();" in source
        route.fulfill(response=response, body=source.replace("const patrol = policePatrol();", "const patrol = policePatrol(1);"))
    page.route("**/meet.js?dd=*", no_patrol)
    page.set_default_timeout(30000)
    page.add_init_script(AUDIO)
    errors = entry["errors"]
    shots = entry["screens"]
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.on("console", lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url}")
            if not any(k in (r.failure or "").lower() for k in ['abort','cancel','interrupt']) else None)

    def act(sel):
        locator = page.locator(sel).first
        if mobile:
            locator.tap()
        else:
            locator.click()

    def save():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    def shot(label, rotate=False):
        for width, height in dimensions if rotate else [(w, h)]:
            if (width,height) != (page.viewport_size["width"],page.viewport_size["height"]):
                page.set_viewport_size(dict(width=width,height=height))
            page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
            key=f"{engine}-{width}x{height}-{label}"
            metric = page.evaluate(METRICS)
            shots[key]=metric
            if metric["overflow"] > 1:
                errors.append(f"{key} overflows horizontally by {metric['overflow']}px")
            if metric["clipped"] and not page.locator("dialog[open]").count():
                errors.append(f"{key} hidden controls {metric['clipped']}")
            if output:
                page.screenshot(path=output/(key+".jpg"), quality=85, scale="css", animations="disabled")
        if rotate and len(dimensions)>1:
            page.set_viewport_size(dict(width=w,height=h))

    try:
        page.goto(url)
        page.wait_for_selector('[data-starter="350z"]')
        assert save() is None
        page.wait_for_function("""() => Array.from(document.querySelectorAll('[data-card]')).every(
            el => el.querySelector('canvas')?.width || el.querySelector('img')?.naturalWidth)""")
        shot("start", True)
        act('[data-starter="350z"]')
        page.wait_for_selector('#carview canvas')
        assert save()["cash"] == 1800 and save()["carId"] == "350z"
        # Seed only the funding for the high-cost collection test.
        page.evaluate("""() => {
            const s=JSON.parse(localStorage.getItem('dragDistrictV2'));
            s.cash=45000;
            localStorage.setItem('dragDistrictV2',JSON.stringify(s));
        }""")
        page.reload()
        page.wait_for_selector("#carview canvas")
        entry["renderer"]=page.evaluate("document.documentElement.dataset.graphics")
        shot("garage",True)
        act('[data-settings]')
        page.wait_for_selector('dialog.device[open]')
        page.select_option('dialog.device select[name=mode]','medium')
        shot("settings",True)
        act('dialog.device button[type=submit]')
        assert page.evaluate("JSON.parse(localStorage.getItem('dragDistrictDevice1')).mode")=="medium"
        act('[data-expand]')
        shot("inspect")
        act('[data-expand]')
        act('[data-kit="0"]')
        assert not page.locator('[data-compare]').count()
        act('.fitActions [data-cancel]')
        assert save()["cash"] == 45000
        act('[data-kit="0"]')
        shot("kit",True)
        act('[data-buykit="0"]')
        assert save()["cash"]<45000
        after_kit=save()["cash"]
        act('[data-sub=body]')
        shot("body")
        act('[data-sub=performance]')
        act('[data-part=brakes]')
        act('[data-cycle="1"]')
        assert 'Drilled rotors' in page.locator('.inspectbar').inner_text()
        shot("brakes",True)
        act('[data-part=wheels]')
        act('[data-preview="wheels:1"]')
        assert save()["cash"]==after_kit and save()["parts"]["wheels"]==0
        act('[data-buy="wheels:1"]')
        assert save()["parts"]["wheels"]==1 and save()["cash"]<after_kit
        act('[data-sub=paint]')
        act('[data-paintpart=body]')
        colour=page.locator('[data-color]').nth(12).get_attribute('data-color')
        act(f'[data-color="{colour}"]')
        cash=save()['cash']
        shot("paint",True)
        act('[data-action=paintbuy]')
        assert save()['cash']==cash-60 and save()['paint']['body']==colour
        act('[data-mode=finish]')
        act('[data-finish="1"]')
        shot("finish")
        act('[data-action=finishbuy]')
        assert save()['finish']['body']=='Metallic'
        cash=save()['cash']
        page.reload()
        page.wait_for_selector('#carview canvas')
        assert save()['cash']==cash and save()['builds']['350z']['paint']['body']==colour
        act('[data-tab=dealer]')
        act('[data-dealercountry=Japan]')
        page.wait_for_selector('[data-card=celica] canvas, [data-card=celica] img')
        shot("dealer",True)
        act('[data-vehicle=celica]')
        assert save()['carId']=='celica' and save()['cash']<cash
        cash=save()['cash']
        act('[data-tab=dealer]')
        act('[data-dealercountry=Japan]')
        act('[data-vehicle="350z"]')
        page.wait_for_selector('#carview canvas')
        assert save()['cash']==cash and save()['parts']['wheels']==1
        act('[data-tab=profile]')
        shot("driver-hub",True)
        act('[data-pulse=profile]')
        shot("profile",True)
        act('[data-tab=opponents]')
        shot("rivals",True)
        if full:
            act('[data-rival="0"]')
            page.wait_for_selector('#tap:enabled')
            assert page.locator('#track canvas').count()==2
            page.evaluate("""() => {
                const tap = document.querySelector('#tap');
                const shift=()=>{
                    if(!tap.isConnected)return;
                    const zone=document.querySelector('#greenZone'),needle=document.querySelector('#needle');
                    if(tap.textContent==='LAUNCH' && document.querySelector('#track .launchLights[data-light=green]')) tap.click();
                    if(tap.textContent==='SHIFT!' && needle && zone && parseFloat(needle.style.left)>=parseFloat(zone.style.left))tap.click();
                    requestAnimationFrame(shift);
                };
                shift();
            }""")
            shot("launch")
            # A full set of rotations while the timer is running can outlast a
            # quarter mile on an overloaded CPU-only CI runner.
            page.wait_for_selector('#shiftUI:not(.hidden), .result',timeout=45000)
            if page.locator('#tap').count():
                shot("race",True)
            page.wait_for_selector(".result",timeout=75000)
            shot("result",True)
            assert save()['wins']==1 and save()['cash']==cash+425
            act('[data-meet=join]')
            page.wait_for_selector('#rev:enabled',timeout=40000)
            assert page.locator('#zone,#round,#tips,.hypeLane').count()==0
            assert page.locator('#points').inner_text()=='+0'
            shot("meet",True)
            page.locator('#rev').hover()
            page.mouse.down()
            page.wait_for_selector('#rpm.redline')
            page.wait_for_function("testAudio.some(ctx=>ctx.state==='running' && ctx.currentTime>0)")
            entry["audio"] = "running"
            shot("redline")
            page.mouse.up()
            earned = int(page.locator('#points').inner_text())
            assert 0 < earned <= 100
            act('#leave')
            page.wait_for_selector('#carview canvas, .showingGift #leave:visible')
            if page.locator('.showingGift #leave').is_visible():
                act('#leave')
            page.wait_for_selector('#carview canvas')
            assert save()['meets']==1 and save()['cash']==cash+425
            assert save()['notoriety']==earned and not save().get('meetBoost')
        print(engine, "screens",len(shots), "issues",len(errors), flush=True)
    except Exception:
        errors.append(traceback.format_exc())
        if output and not page.is_closed():
            page.screenshot(path=output/f"{engine}-{w}-failure.jpg",scale="css")
    finally:
        page.context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', action='append', choices=('chromium','webkit','firefox'))
    parser.add_argument('--out',type=Path)
    parser.add_argument('--skip-race',action='store_true')
    parser.add_argument('--software',action='store_true',help='Force Chromium software fallback')
    parser.add_argument('--source',default='.',help='Root containing the complete game')
    args=parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    results={}
    with serve(args.source) as url, sync_playwright() as pw:
        for engine in args.browser or ['chromium','webkit','firefox']:
            opts={'executable_path':os.getenv(engine.upper())}
            if engine=='chromium':
                opts['args']=['--disable-webgl'] if args.software else ['--enable-unsafe-swiftshader','--use-angle=swiftshader']
            browser=getattr(pw,engine).launch(**opts)
            try:
                matrix={'webkit':[MOBILE], 'firefox':[DESKTOP], 'chromium':[MOBILE,DESKTOP]}
                for dims in matrix[engine]:
                    key=f"{engine}-{dims[0][0]}"
                    results[key]=entry=dict(errors=[],screens={})
                    trial(browser,engine,url,dims,args.out,entry,not args.skip_race)
                    for err in entry['errors']:
                        print(key,err,flush=True)
            finally:
                browser.close()
    if args.out:
        (args.out/'results.json').write_text(json.dumps(results,indent=2))
    if any(item['errors'] for item in results.values()):
        raise SystemExit(1)
    print("All selected browser profiles passed")


if __name__=="__main__":
    main()
