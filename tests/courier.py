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
    page = browser.new_page(viewport={'width': 375, 'height': 667}, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
        localStorage.setItem('revline.tutorial.v1','done');
        Date.now = () => +sessionStorage.testTime || Date.UTC(2026, 11, 20, 11, 7);
        window.advance = minutes => {sessionStorage.testTime = Date.now() + minutes * 60000};
        window.visibility = hidden => {
          Object.defineProperty(document, 'hidden', {configurable:true, value:hidden});
          document.dispatchEvent(new Event('visibilitychange'));
        };
    """)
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
    assert not errors, errors
    print(engine, 'active play, partial shifts, one-hour return, card, bank, overnight and reload passed')
    browser.close()
