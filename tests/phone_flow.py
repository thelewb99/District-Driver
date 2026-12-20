"""Use touch to check driver hub history, engine swaps, dyno interruption and saved pulls."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    opts = {"executable_path": os.getenv("CHROMIUM"), "args": ["--disable-webgl"]} if engine == "chromium" else {"executable_path": os.getenv("WEBKIT")}
    browser = getattr(pw, engine).launch(**opts)
    page = browser.new_page(viewport={"width": 375, "height": 667}, is_mobile=True, has_touch=True)
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def app(key):
        tap(f'[data-pulse="{key}"]')

    def back():
        tap('[data-ct=back]')

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    tap('[data-tab=profile]')
    assert page.locator('.ph-hub').is_visible()
    assert page.locator('.tabs [aria-current=page]').get_attribute("data-tab") == "profile"
    assert not page.locator('.records').count()
    tap('[data-tutorial=phone] .tip-done')
    assert page.locator('.ph-row').count() == 11
    assert '75 XP' in page.locator('[data-pulse=sponsors]').inner_text()
    app('sponsors')
    assert page.locator('.ph-hub').count() == 1
    page.evaluate("ddCity.ctx.city.xp=240;ddCity.ctx.save();ddCity.go('phone')")
    assert not page.locator('[data-tutorial=phone]').count()
    if os.getenv('HUB_SHOT'):
        page.screenshot(path=os.getenv('HUB_SHOT'))
    for key in ['messages', 'contacts', 'invites', 'bank', 'achievements',
                'stats', 'rewards', 'sponsors', 'shows', 'audio']:
        app(key)
        assert not page.locator('.ph-hub').count(), key
        assert page.evaluate('''() => {
            const el=document.querySelector('.city-host')
            return el.scrollWidth <= el.clientWidth + 1
        }'''), key
        assert 'undefined' not in page.locator('.city-host').inner_text()
        if key == 'sponsors':
            goals = page.locator('[data-offer=arc] .ph-goals').inner_text()
            assert 'Downtown' in goals and 'Normal, Hard and Driver' in goals, goals
            assert not page.locator('[data-offer=arc] button').count()
            assert not page.locator('[data-offer=vector] .ph-goals').count()
        back()
        assert page.locator('.ph-hub').count() == 1, key
    app('messages')
    app('deliveries')
    back()
    back()
    app('invites')
    app('weather')
    back()
    back()
    app('contacts')
    app('talk:0')
    app('reply:0')
    boss_hp = page.evaluate("async () => (await import('./world.js')).eventsFor(ddCity.ctx,0)[13].hp")
    assert str(boss_hp) + ' hp' in page.locator('.ph-bubble').last.inner_text()
    app('reply:1')
    app('invites')
    app('race:d0-0')
    page.wait_for_selector('[data-world-start]')
    back()
    page.wait_for_selector('[data-pulse="race:d0-0"]')
    back()
    page.wait_for_selector('.ph-out')
    assert state()['city']['phone']['threads']['0'] == 1
    app('home')
    back()
    page.wait_for_selector('.shopList')
    for tab in ["map", "opponents", "dealer"]:
        tap(f'[data-tab={tab}]')
        tap('[data-tab=profile]')
        assert page.locator('.ph-hub').is_visible()
    app('messages')
    tap('[data-tab=profile]')
    assert page.locator('.ph-hub').is_visible()
    app('profile')
    page.wait_for_selector('.records')
    tap('[data-tab=profile]')
    assert page.locator('.ph-hub').is_visible()
    app('profile')
    tap('[data-guide-hub]')
    assert page.locator('.ph-hub').is_visible()

    app('profile')
    tap('[data-cityto=opponents]')
    assert page.locator('.dragLadder').is_visible()
    tap('[data-cityto=guide]')
    tap('[data-guide=phone]')
    assert page.locator('.ph-hub').is_visible()

    page.evaluate("ddCity.go('phone');ddCity.go('swaps')")
    assert not page.locator('[data-eng]').count()
    tap('[data-swap="swap-k20"]')
    assert page.locator('[data-order="swap-k20"]').is_disabled()
    tap('[data-swap-cancel]')
    page.evaluate("ddCity.ctx.S.cash=12000;ddCity.ctx.save()")
    tap('[data-swap="swap-k20"]')
    assert "315 hp" in page.locator('dialog[open]').inner_text()
    if os.getenv('SWAP_SHOT'):
        page.screenshot(path=os.getenv('SWAP_SHOT'))
    tap('[data-order="swap-k20"]')
    assert state()['cash'] == 2410
    assert state()['city']['fleet']['350z']['swap'] == 'k20'
    assert 'swap' not in state()['parts']
    assert 'K20' in page.locator('.swap-current').inner_text()
    for key in ['stock', 'swap-k20']:
        tap(f'[data-swap="{key}"]')
        tap(f'[data-order="{key}"]')
        assert state()['cash'] == 2410
    assert page.evaluate("ddCity.ctx.stats().hp") == 315
    back()
    app('bank')
    bank = page.locator('.ph-wrap').inner_text()
    assert '£14,900' in bank and 'Workshop · K20' in bank and '£9,590' in bank, bank
    back()
    page.evaluate("ddCity.go('dyno')")
    assert not page.locator('[data-dytab], [data-tuning], [data-savetune]').count()
    assert 'K20' in page.locator('.dyPlate').inner_text()
    tap('[data-pull]:enabled')
    page.wait_for_function("document.querySelector('[data-pull]').textContent==='Stop run'")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert 'interrupted' in page.locator('.dyStatus').inner_text()
    assert not state()['city']['fleet']['350z'].get('pulls')
    page.reload()
    page.wait_for_function('!!window.ddCity')
    page.evaluate("ddCity.go('dyno')")
    tap('[data-pull]:enabled')
    page.wait_for_function("document.querySelector('.dyStatus').innerText.includes('Pull saved')", timeout=30000)
    fleet = state()['city']['fleet']['350z']
    assert fleet['swap'] == 'k20' and not fleet.get('tune')
    assert len(fleet['pulls']) == 1 and fleet['pulls'][0]['hp'] > 300
    assert not errors, errors
    browser.close()
    server.shutdown()
    print(engine, 'driver hub links, history, engine swaps, free refits and interrupted and completed dyno pulls passed')
