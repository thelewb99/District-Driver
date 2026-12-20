"""Exercise duplicate purchases and irreversible transitions on an isolated save."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    engine = os.getenv('ENGINE','chromium')
    opts = {'executable_path': os.getenv('CHROMIUM'), 'args':['--enable-unsafe-swiftshader','--use-angle=swiftshader']} if engine=='chromium' else {'executable_path': os.getenv('WEBKIT')}
    browser = getattr(pw, engine).launch(**opts)
    p=browser.new_page(is_mobile=True,has_touch=True,viewport={'width':390,'height':844})
    p.set_default_timeout(18000)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("response",lambda r: errors.append((r.url,r.status)) if r.status>=400 else None)
    def tap(sel):
        p.locator(sel).first.tap()
    def state():
        return p.evaluate("JSON.parse(localStorage.dragDistrictV2)")
    def ready():
        p.wait_for_function("!!window.ddCity")
    def builds():
        tap('[data-tab=dealer]')
        tap('[data-cityto=collection]')
        p.wait_for_selector('[data-col=drive]')
    def shot(name):
        if os.getenv('CAPTURE'):
            p.wait_for_timeout(650)
            p.screenshot(path=os.environ['CAPTURE']+'/'+name+'-'+engine+'.jpg',quality=93)
    p.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    p.goto(f'http://127.0.0.1:{srv.server_port}/?dev=1')
    tap('[data-choice=celica]')
    tap('[data-starter=celica]')
    ready()
    # Start from a tuned, coloured car in an upgraded garage.
    p.evaluate("""() => {
      const c=ddCity.ctx;
      c.S.cash=20000;c.city.xp=180;
      c.S.paint.body='#891534';
      c.city.business.property=5;
      c.city.fleet.celica.swap='k20';
      c.city.fleet.celica.condition={brakes:71};
      c.S.stripBests.celica={quarter:10.88};
      c.save()
    }""")
    builds()
    p.once('dialog',lambda d:d.accept('K20 sleeper'))
    tap('[data-col=name]')
    p.once('dialog',lambda d:d.dismiss())
    tap('[data-col=new]')
    assert state()['cash']==20000 and not state()['city']['parked']
    p.once('dialog',lambda d:d.accept())
    tap('[data-col=new]')
    assert len(state()['city']['parked'])==1
    assert state()['cash']==20000-p.evaluate("ddCity.ctx.getCar('celica')[5]")
    assert p.locator('[data-chassis]').count()==2
    assert 'K20 sleeper' in p.locator('.coll-list').inner_text()
    assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
    shot('collection')
    tap('[data-chassis="2"] [data-col=drive]')
    assert state()['paint']['body']!='#891534' and not state()['stripBests']['celica']
    assert 'swap' not in state()['city']['fleet']['celica']
    # A damaged half-mile must not break the profile when a duplicate is
    # restored to the primary slot, or cost it its valid quarter-mile time.
    p.evaluate("""() => {
        const c=ddCity.ctx;
        c.city.parked[0].best.half='invalid';
        c.save();
    }""")
    p.reload()
    ready()
    builds()
    p.locator('.coll-controls input').fill('sleeper')
    assert p.locator('[data-chassis]').count()==1
    tap('[data-chassis="1"] [data-col=drive]')
    s=state()
    assert s['paint']['body']=='#891534' and s['stripBests']['celica']=={'quarter':10.88}
    assert s['city']['fleet']['celica']['condition']['brakes']==71
    assert s['city']['fleet']['celica']['swap']=='k20'
    # Repairs lock a physical build. Clearing the order allows it to move again.
    assert p.evaluate("""()=>{let c=ddCity.ctx;c.city.business.orders.celica={due:Date.now()+20000};
        let ok=c.selectBuild(2);delete c.city.business.orders.celica;return !ok}""")
    p.evaluate("ddCity.go('market','sell')")
    p.once('dialog',lambda d:d.accept())
    tap('[data-trade=sell]')
    s=state()
    assert s['carId']=='celica' and s['city']['fleet']['celica']['serial']==2
    assert not s['city']['parked'] and 'swap' not in s['city']['fleet']['celica']
    assert p.locator('[data-trade=sell]').first.is_disabled()
    tap('[data-tab=map]')
    p.wait_for_selector('[data-world-event]')
    # Win or buy 49 identical cars, then ensure capacity is enforced.
    assert p.evaluate("""()=>{
       let c=ddCity.ctx;for(let i=0;i<49;i++) if(!c.add('celica')) return false;
       c.save();return c.countCars()===50 && !c.add('celica') && c.space()===0;
    }""")
    p.reload()
    ready()
    assert p.evaluate("new Set(ddCity.ctx.entries().map(x=>x.serial)).size")==50
    # Recover from a confirmed interrupted pink slip with same-model spares.
    p.evaluate("""()=>{let c=ddCity.ctx;c.city.parked.splice(1);c.city.stake={id:'celica',event:'d0-12'};c.save()}""")
    p.reload()
    ready()
    assert p.evaluate("ddCity.ctx.countCars()")==1
    assert state()['city']['losses']==1 and state()['city']['fleet']['celica']['serial']==3
    p.reload()
    ready()
    assert state()['city']['losses']==1 and not errors,errors

    # Sell a duplicate by chassis without equipping it, even if a *different*
    # copy is being restored. Preserve the driving car and the pending order.
    spare, first, second = p.evaluate("""()=>{
        const c=ddCity.ctx, now=Date.now();
        const spare=c.deliver('celica',null,{nickname:'Track spare'});
        const first=c.deliver('350z'), second=c.deliver('350z',null,{nickname:'Daily'});
        c.city.fleet.celica.used={ticket:77, paid:1200, miles:74000};
        c.city.business.orders.celica={ticket:77,stage:3,arrival:now+90000,due:now+120000};
        c.city.parked.find(row=>row.fleet.serial===second.serial).best={quarter:11.5};
        c.save();
        return [spare.serial,first.serial,second.serial];
    }""")
    builds()
    def sell(serial):
        return p.locator(f'[data-chassis="{serial}"] [data-col=sell]')
    def quote(serial):
        return int(sell(serial).get_attribute('data-price'))
    def accept(serial):
        p.once('dialog',lambda d:d.accept())
        sell(serial).tap()
    assert sell(3).count()==0
    before=state()
    price=quote(spare)
    prompt=[]
    def decline(d):
        prompt.append(d.message)
        d.dismiss()
    p.once('dialog',decline)
    sell(spare).tap()
    assert 'Track spare' in prompt[0] and f'#{spare:02d}' in prompt[0] and f'£{price:,}' in prompt[0]
    assert state()['cash']==before['cash'] and sell(spare).is_visible()
    shot('parked-sale')
    accept(spare)
    s=state()
    assert s['cash']==before['cash']+price and not sell(spare).count()
    assert s['city']['business']['orders']['celica']['ticket']==77
    assert s['city']['fleet']['celica']==before['city']['fleet']['celica']
    assert s['builds']['celica']==before['builds']['celica']
    assert p.locator('[data-bays]').inner_text()=='3 / 50 bays'
    # A changed offer needs a fresh confirmation. Selling the primary of an
    # inactive model promotes its other chassis with its own timing records.
    old=quote(first)
    p.evaluate("ddCity.ctx.city.fleet['350z'].condition={engine:12,clutch:40,tyres:20}")
    accept(first)
    assert quote(first)<old and state()['cash']==s['cash']
    price=quote(first)
    accept(first)
    sold=state()
    assert sold['cash']==s['cash']+price and sold['carId']=='celica'
    assert sold['city']['fleet']['350z']['serial']==second
    assert sold['stripBests']['350z']=={'quarter':11.5}
    # A repeated sale must not sell the remaining chassis by model ID.
    p.evaluate("""async ([serial,price])=>{
        const {trade}=await import('./business.js');
        trade(ddCity.ctx,'sell-build',{id:'350z',serial,price});
    }""",[first,price])
    assert state()['cash']==sold['cash'] and state()['city']['fleet']['350z']['serial']==second
    price=quote(second)
    accept(second)
    p.reload()
    ready()
    assert state()['cash']==sold['cash']+price and list(state()['builds'])==['celica']
    assert state()['city']['fleet']['celica']['serial']==3 and not errors,errors
    print(engine,'Passed independent builds, cancellation, selection, paint, timing, service, numbered sales, capacity and pink slip recovery')
    browser.close()
    srv.shutdown()
