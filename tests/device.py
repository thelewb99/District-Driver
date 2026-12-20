"""Check an existing garage through a version upgrade and an offline relaunch."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=b.new_page(is_mobile=True,has_touch=True,viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(15000)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate("""async ()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}""")
    def click(key):
        page.locator(key).first.tap()
    def state():
        return page.evaluate('JSON.parse(localStorage.dragDistrictV2)')
    # Load an existing RCZ career. This model is no longer a free starter.
    page.evaluate('''localStorage.dragDistrictV2=JSON.stringify({
        cash:1800,carId:"rcz",builds:{"rcz":{}}
    })''')
    page.reload()
    page.wait_for_selector('#carview canvas')
    assert state()['schemaVersion']==4
    page.evaluate("""()=>{
        const s=JSON.parse(localStorage.dragDistrictV2);
        delete s.schemaVersion;
        s.carId='missing-model';s.tier=4;s.cash=5500;s.wins=6;
        s.stripBests={rcz:{quarter:14.3,half:'bad'}};
        s.builds.rcz.parts.wheels=1;s.builds.rcz.parts.fuel=900;
        s.builds.rcz.paintOwned=null;
        s.builds.rcz.finish={roof:'Forged carbon',rim:'<unknown>'};
        localStorage.dragDistrictV2=JSON.stringify(s);
    }""")
    page.reload()
    page.wait_for_selector('#carview canvas')
    click('[data-settings]')
    page.locator('.device select[name=mode]').select_option('ultra')
    click('.device [name=battery]')
    assert page.locator('.device [name=fps]').is_disabled()
    click('.device [name=sound]')
    click('.device button[type=submit]')
    page.reload()
    page.wait_for_selector('#carview canvas')
    assert page.evaluate("""async ()=>{let {settings}=await import('./settings.js');
        let s=settings();return s.battery && s.quality==='low' && s.fps===30 && !s.sound}""")
    click('[data-tab=profile]')
    page.wait_for_selector('.ph-hub')
    click('[data-pulse=profile]')
    assert '14.300' in page.locator('.records').inner_text()
    page.locator('.personal summary').last.tap()
    click('[data-fleet=rcz]')
    s=state()
    assert s['tier']==4 and s['wins']==6 and s['carId']=='rcz'
    assert s['stripBests']['rcz']=={'quarter':14.3}
    assert s['parts']['wheels']==1 and s['parts']['fuel']==0
    assert s['finish']=={'roof':'Forged carbon'}
    click('[data-sub=paint]')
    click('[data-color="#a4adba"]')
    click('[data-action=paintbuy]')
    assert state()['cash']==5440
    click('[data-action=paintreset]')
    assert state()['cash']==5440
    click('[data-color="#a4adba"]')
    click('[data-action=paintbuy]')
    assert state()['cash']==5440
    page.evaluate("localStorage.dragDistrictV2='broken'")
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector('#carview canvas')
    click('[data-tab=profile]')
    page.wait_for_selector('.ph-hub')
    click('[data-pulse=profile]')
    assert '14.300' in page.locator('.records').inner_text()
    # The shared career URL must also work from a saved bookmark offline.
    for release in (16, 22):
        page.goto(f'http://127.0.0.1:{server.server_port}/?career={release}')
        page.wait_for_selector('[data-world-event="d0-0"]')
    click('[data-world-event="d0-0"]')
    page.wait_for_selector('[data-world-start]')
    assert state()['carId']=='rcz' and state()['cash']==5440
    assert not errors,errors
    print('Passed migration, saved device options, collection, free refits, backup recovery and offline boot')
    b.close()
    server.shutdown()
