"""Check the main city screens on small and large phones, including rotation."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


sizes = [(320, 568), (375, 667), (390, 844), (393, 852), (430, 932), (844, 390)]
screens = ['map', 'phone', 'sponsors', 'shows', 'auction', 'market', 'guide', 'collection',
           'workshop', 'story', 'service', 'swaps', 'dyno', 'audio', 'event', 'run']
with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv('ENGINE', 'webkit')
    opts = {'executable_path': os.getenv('CHROMIUM'),
            'args': ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']} if engine == 'chromium' else {}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={'width':390, 'height':844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
    page.goto(f'http://127.0.0.1:{server.server_port}/?dev=1&career=13')
    page.locator('[data-starter="350z"]').tap()
    page.wait_for_selector('[data-world-event="d0-0"]')
    page.evaluate("ddCity.ctx.city.xp=240")
    for screen in screens:
        if screen == 'event':
            page.evaluate("ddCity.go('map')")
            page.locator('[data-world-event="d0-0"]').first.tap()
        elif screen == 'run':
            page.locator('[data-world-start]').tap()
            page.wait_for_selector('.md-scene canvas')
        elif screen != 'map':
            page.evaluate('(s) => ddCity.go(s)', screen)
        page.wait_for_selector(f'body[data-city="{screen}"] .city-host')
        for w,h in sizes:
            page.set_viewport_size({'width': w, 'height': h})
            page.wait_for_timeout(145)
            dims = page.evaluate("""() => {
              const host = document.querySelector('.city-host')
              return [innerWidth, innerHeight, document.documentElement.scrollWidth,
                      host.scrollWidth - host.clientWidth, host.clientHeight]
            }""")
            if screen == 'event' and page.locator('.sw-field [data-driver]').count() != 6:
                errors.append((screen,w,h,"Missing grid"))
            if screen == 'run':
                clipped = page.evaluate("""() => [...document.querySelectorAll(
                    '.md-screen button[data-md]:not(dialog button)'
                )].filter(b => {
                    const r=b.getBoundingClientRect();
                    return r.width && (r.right>innerWidth+1 || r.left < -1 || r.top < -1 || r.bottom>innerHeight+1);
                }).map(b=>b.dataset.md)""")
                if clipped:
                    errors.append((screen,w,h,clipped))
            if dims[:2] != [w,h] or dims[2] > w+1 or dims[3] > 1 or dims[4] < 100:
                errors.append((screen, w, h, dims))
        print(engine, screen, 'issues', len(errors), flush=True)
    browser.close()
    server.shutdown()
    assert not errors, errors
    print('Passed', len(sizes)*len(screens), 'city layouts')
