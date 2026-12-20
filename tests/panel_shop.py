"""Shop regression for mutually fitted panels, body-only links and free refits."""
import os
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv('ENGINE', 'chromium')
    options = {'executable_path': os.getenv(engine.upper())}
    if engine == 'chromium':
        options['args'] = ['--disable-webgl']
    browser = getattr(pw, engine).launch(**options)
    p = browser.new_page(viewport={'width': 375, 'height': 667},
                         has_touch=True, is_mobile=True, reduced_motion='reduce')
    p.set_default_timeout(16000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    base = f'http://127.0.0.1:{server.server_port}/meet-test.html?car=mustang&panel='

    def tap(query):
        p.locator(query).first.tap()

    def render():
        p.wait_for_function("""() => {
          const c=document.querySelector('#carview canvas');
          return c?.width && (c.getContext('2d')?.getImageData(0,0,c.width,c.height).data.some(x=>x) ?? true);
        }""")
        p.wait_for_timeout(380)
        return p.locator('#carview canvas').evaluate('c=>c.toDataURL()')

    def fit(part, index):
        tap(f'[data-part="{part}"]')
        tap(f'[data-preview="{part}:{index}"]')
        tap(f'[data-buy="{part}:{index}"]')
        p.wait_for_selector('.choice[data-cancel]')

    def cash():
        return p.locator('.top strong').inner_text()

    p.goto(base + 'spoiler&option=1&review=22')
    assert 'Classic ducktail' in p.locator('.inspectbar b').inner_text()
    assert '150,000' in cash()
    after = render()
    assert not p.locator('[data-compare]').count()
    tap('.fitActions [data-cancel]')
    assert render() != after and not p.locator('.fitActions').count()
    assert '150,000' in cash()
    tap('[data-preview="spoiler:1"]')
    tap('[data-buy="spoiler:1"]')
    paid = cash()
    assert '150,000' not in paid
    fit('spoiler', 0)
    fit('spoiler', 1)
    assert cash() == paid
    for main, trim in [('front', 'splitter'), ('rear', 'diffuser')]:
        builds = []
        for order in [(main, trim), (trim, main)]:
            p.goto(base + main + '&option=0')
            for key in order:
                fit(key, 2)
            tap(f'[data-part="{trim}"]')
            assert 'Fitted' in p.locator('.choice[data-cancel]').first.inner_text()
            builds.append((cash(), render()))
            fit(trim, 0)
            assert render() != builds[-1][1], trim
            tap(f'[data-part="{main}"]')
            assert 'Circuit' in p.locator('.choice[data-cancel]').first.inner_text()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert builds[0] == builds[1], (engine, main, 'installation order changed the price or the render')
        p.goto(base + trim + '&bumper=2&option=2&review=22')
        assert '150,000' in cash()
        assert render() == builds[0][1], 'Demo differs from purchased parts'
        assert not p.locator('[data-compare]').count()
        tap('.fitActions [data-cancel]')
        assert render() != builds[0][1]
        tap(f'[data-part="{main}"]')
        assert 'Circuit' in p.locator('.choice[data-cancel]').first.inner_text()
        print(engine, main, trim, 'same price and pixels in both orders', flush=True)
    assert not errors and not p.evaluate("localStorage.dragDistrictV2"), errors
    browser.close()
    server.shutdown()
