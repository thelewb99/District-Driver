"""Advance the wall clock around real visibility and page lifecycle handlers."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv('ENGINE', 'chromium')
    browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper()),
        args=['--disable-webgl'] if engine == 'chromium' else [])
    context = browser.new_context(viewport={'width': 375, 'height': 667}, is_mobile=True, has_touch=True)
    page = context.new_page()
    errors = []
    context.on('weberror', lambda e: errors.append(str(e.error)))
    clock = """
        localStorage.setItem('revline.tutorial.v1','done');
        Date.now = () => +sessionStorage.testTime || Date.UTC(2026, 11, 20, 11, 7);
        window.advance = minutes => {sessionStorage.testTime = Date.now() + minutes * 60000};
        window.visibility = hidden => {
          Object.defineProperty(document, 'hidden', {configurable:true, value:hidden});
          document.dispatchEvent(new Event('visibilitychange'));
        };
    """
    page.add_init_script(clock)
    page.goto(f'http://127.0.0.1:{server.server_port}/?dev=1')

    def tap(selector):
        page.locator(selector).first.tap()

    def saved():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def tab(name):
        tap(f'.tabs [data-tab={name}]')

    tap('[data-starter="350z"]')
    page.wait_for_function('!!window.ddCity')
    base = saved()['cash']
    assert base == 1800
    # Active play, changing menus and repeat visible signals earn nothing.
    page.evaluate('advance(120); visibility(false); ddCity.ctx.save()')
    tab('dealer')
    tap('[data-cityto=workshop]')
    assert saved()['cash'] == base
    assert '£15/h' in page.locator('.bz-courier').inner_text()
    tab('garage')
    page.evaluate('visibility(true); advance(3); visibility(false)')
    assert saved()['cash'] == base
    page.evaluate('visibility(true); advance(1); visibility(false)')
    assert saved()['cash'] == base + 1
    assert page.locator('.wallet strong').inner_text() == '£1,801'
    page.evaluate("""visibility(true); advance(20); dispatchEvent(new Event('pagehide'));
                     advance(40); visibility(false);
                     dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))""")
    assert saved()['cash'] == base + 16
    assert saved()['city']['courier'] == {'total':16, 'last':15}
    tab('dealer')
    assert page.locator('[data-cityto=workshop] .rl-item-count').is_visible()
    tap('[data-cityto=workshop]')
    assert page.locator('.bz-courier h3 .rl-item-count').inner_text() == '1'
    assert 'Last shift +£15' in page.locator('.bz-pay').inner_text()
    assert '£16 earned' in page.locator('.bz-pay').inner_text()
    tab('profile')
    tap('[data-pulse=bank]')
    assert '£16' in page.locator('.ph-line').filter(has_text='Parts courier').inner_text()
    page.evaluate('visibility(true); advance(4); visibility(false)')
    assert '£17' in page.locator('.ph-line').filter(has_text='Parts courier').inner_text()
    assert page.locator('.ph-amount').inner_text() == '£1,817'
    tab('garage')
    # A closed page also pays. Staff have an 8-hour cap, the courier does not.
    page.evaluate('visibility(true); advance(12 * 60)')
    page.reload()
    page.wait_for_function('!!window.ddCity')
    assert saved()['cash'] == base + 197
    assert saved()['city']['courier'] == {'total':197, 'last':180}
    page.reload()
    page.wait_for_function('!!window.ddCity')
    assert saved()['cash'] == base + 197
    assert sum('Parts courier' in m['text'] for m in saved()['city']['inbox']) == 4

    # The replay uses a practice car. Defer payment until the real garage
    # returns, and don't pay for the twelve minutes spent using the tutorial.
    tap('[data-cityto=guide]')
    tap('[data-replay-tour]')
    page.wait_for_selector('#rl-tour[open]')
    page.evaluate('visibility(true); advance(4); visibility(false); advance(12)')
    assert saved()['cash'] == base + 197
    tap('#rl-tour[open] [data-tour-skip]')
    page.wait_for_selector('[data-replay-tour]')
    assert saved()['cash'] == base + 198
    assert saved()['city']['courier'] == {'total':198, 'last':1}

    # Hide A with a spare 350Z. Sell that exact chassis in B, sharing the
    # browser's localStorage but synchronising the two tabs' fake clocks.
    serial = page.evaluate("""() => {
        const c = ddCity.ctx;
        c.city.business.property = 1;
        const spare = c.deliver('350z');
        c.save();
        visibility(true);
        return spare.serial;
    }""")
    now = page.evaluate('Date.now()')
    other = context.new_page()
    other.add_init_script(clock + f'sessionStorage.testTime = {now}')
    other.goto(page.url)
    other.wait_for_function('!!window.ddCity')
    other.evaluate("ddCity.go('collection')")
    sell = other.locator(f'[data-chassis="{serial}"] [data-col=sell]')
    price = int(sell.get_attribute('data-price'))
    other.once('dialog', lambda dialog: dialog.accept())
    sell.tap()
    sold = saved()
    assert not sold['city']['parked'] and sold['cash'] == base + 198 + price
    other.evaluate('visibility(true)')
    other.close()

    # Only now are both tabs away. A must reload before collecting the
    # shift, or it will accidentally undo B's sale with its old garage.
    page.evaluate('advance(4)')
    with page.expect_navigation(wait_until='domcontentloaded'):
        page.evaluate('visibility(false)')
    page.wait_for_function('!!window.ddCity')
    assert page.evaluate('ddCity.ctx.countCars()') == 1
    assert page.evaluate('ddCity.ctx.S.cash') == sold['cash'] + 1
    page.reload()
    page.wait_for_function('!!window.ddCity')
    assert not saved()['city']['parked'] and saved()['cash'] == sold['cash'] + 1
    assert saved()['city']['courier'] == {'total':199, 'last':1}
    assert not errors, errors
    print(engine, 'active play, partial shifts, card, bank, overnight, replay and two-tab sale passed')
    browser.close()
