"""Follow notification counts from the bottom bar to individual items."""
from datetime import datetime, timezone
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
    # Start between hourly features and listing rotations, with a running clock.
    page.clock.install(time=datetime(2026, 6, 6, 0, 1, tzinfo=timezone.utc))
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/?dev=1")

    def tap(selector):
        page.locator(selector).first.tap()

    def app(key):
        tap(f'[data-pulse="{key}"]')

    def tab(key):
        tap(f'.tabs [data-tab="{key}"]')

    def back():
        tap('[data-ct=back]')

    def state():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    def count(tab):
        badge = page.locator(f'.tabs [data-tab={tab}] .rl-nav-count')
        if not badge.count():
            return 0
        assert badge.count() == 1
        assert badge.evaluate("""badge => {
            const a = badge.getBoundingClientRect(), b = badge.parentElement.getBoundingClientRect()
            return a.width > 0 && a.height > 0 && a.left >= b.left && a.right <= b.right
                && a.top >= b.top && a.bottom <= b.bottom
        }""")
        return int(badge.inner_text())

    def item(selector, expected=1):
        marker = page.locator(selector).locator('.rl-item-count')
        assert marker.count() == int(expected > 0), (selector, expected, marker.all_inner_texts())
        if expected:
            assert marker.is_visible() and marker.inner_text() == str(expected), selector

    tap('[data-starter="350z"]')
    page.wait_for_function("!!window.ddCity")
    assert count('profile') >= 1
    tab('profile')
    assert page.locator('.ph-hub').is_visible()
    assert count('profile') >= 1
    item('[data-pulse=messages]', count('profile'))
    unread = count('profile')
    app('messages')
    assert page.locator('.rl-new-message').count() == unread
    assert count('profile') == 0
    tab('garage')
    page.evaluate("""() => {
        const c = ddCity.ctx;
        c.city.xp = 15;
        c.S.tier = 1;
        c.S.wins = 2;
        c.city.wins = 1;
        c.log("Routine receipt", {quiet: true});
        c.city.records['d0-0'] = {wins: 1, attempts: 1};
        c.log("Test delivery");
        c.save();
    }""")
    assert count('dealer') == 0 and count('opponents') == 1
    assert count('profile') == 1 and count('map') == 2
    tab('opponents')
    item('.opp.active')
    assert not count('opponents')
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert not count('opponents') and count('dealer') == 0 and count('profile') == 1
    tab('map')
    first, second = '[data-world-event="d0-4"]', '[data-world-event="d0-5"]'
    item(first)
    item(second)
    tap(first)
    assert count('map') == 1
    back()
    item(first, 0)
    item(second)
    tap(second)
    assert not count('map')
    page.evaluate("ddCity.ctx.city.xp=30;ddCity.ctx.save()")
    # Menu unlocks already appear on the race results and in Guide.
    assert not count('garage') and not count('dealer')
    tab('dealer')
    item('[data-cityto=market]', 0)
    item('[data-cityto=workshop]', 0)
    tab('garage')
    assert "3 wins" in page.locator('.specButton small').inner_text()
    assert page.locator('#specSheet .stats .stat').last.locator('b').text_content() == '3'
    split = page.locator('#specSheet .winBreakdown').text_content()
    assert 'Career · 1' in split and 'Drag · 2' in split, split
    item('[data-sub=performance]', 0)
    tap('[data-sub=performance]')
    item('[data-cityto=dyno]', 0)
    page.evaluate("ddCity.ctx.city.xp=75;ddCity.ctx.save()")
    tab('profile')
    item('[data-pulse=messages]')
    item('[data-pulse=shows]', 0)
    item('[data-pulse=sponsors]', 0)
    assert count('profile') == 1
    app('messages')
    assert page.locator('.rl-new-message').count() == 1
    assert "Routine receipt" in page.locator('.ph-wrap').inner_text()
    assert not count('profile')
    # A real offer still leads to the specific card.
    page.evaluate("ddCity.ctx.city.xp=250;ddCity.ctx.save()")
    tab('profile')
    assert count('profile') == 1
    item('[data-pulse=messages]', 0)
    item('[data-pulse=sponsors]')
    app('sponsors')
    item('[data-offer=apex]')
    assert not count('profile')

    # Accept an actual customer job. Shorten only the countdown after
    # leaving the Workshop, then wait for an alert without navigating.
    workshop = '[data-cityto=workshop]'
    tab('dealer')
    tap(workshop)
    tap('[data-trade=job][data-key="0"]')
    before = state()
    job, = before['city']['business']['jobs']
    assert job['index'] == 0 and job['reward'] > 0
    tab('garage')
    page.evaluate("""() => {
        const c = ddCity.ctx;
        c.city.business.jobs[0].due = Date.now() + 800;
        c.save();
    }""")
    assert not count('dealer')
    page.wait_for_selector('.tabs [data-tab=dealer] .rl-nav-count')
    assert count('dealer') == 1
    tab('dealer')
    item(workshop)
    item('[data-cityto=market]', 0)
    assert count('dealer') == 1
    tap(workshop)
    oil = 'article:has([data-trade=job][data-key="0"])'
    item('.bz-tabs [data-key=jobs]')
    item(oil)
    receipt = page.locator(oil + ' .rl-completion')
    assert receipt.is_visible() and f"£{job['reward']}" in receipt.inner_text()
    assert not count('dealer')
    assert not count('profile'), 'Workshop receipts must not also alert Driver'
    assert not state()['city']['business']['jobs']
    assert state()['cash'] == before['cash'] + job['reward']
    page.reload()
    page.wait_for_function("!!window.ddCity")
    assert not count('dealer')
    tab('dealer')
    item(workshop, 0)
    tap(workshop)
    item(oil, 0)
    assert not receipt.count()
    assert state()['cash'] == before['cash'] + job['reward']

    # The lift unlocks two customer jobs. Show both at their parent and
    # again on their individual cards when visiting Jobs.
    tap('.bz-tabs [data-key=gear]')
    tap('[data-trade=gear][data-key=lift]')
    item('.bz-tabs [data-key=jobs]', 2)
    assert count('dealer') == 2
    tap('.bz-tabs [data-key=jobs]')
    for i in (1, 2):
        item(f'article:has([data-trade=job][data-key="{i}"])')
    assert not count('dealer')
    # A gift may be well outside the visible part rail. Check both routes.
    page.evaluate("""() => {
        const c = ddCity.ctx;
        c.S.owned.clutch.push(1);
        c.S.partReceipts['clutch:1'] = {gift: 120};
        c.S.sponsorGifts++;
        c.S.invite = 0;
        c.save();
    }""")
    tab('profile')
    item('[data-pulse=meet]')
    assert count('profile') == 1
    item('[data-pulse=messages]', 0)
    tab('garage')
    item('[data-sub=performance]')
    tap('[data-sub=performance]')
    item('[data-part=clutch]')
    item('[data-sheet=allParts]')
    tap('[data-sheet=allParts]')
    item('[data-pick=clutch]')
    tap('[data-pick=clutch]')
    item('[data-preview="clutch:1"]')
    assert not count('garage')
    assert not errors, errors
    print(engine, 'nested notification counts, selective reading, workshop payouts and reload passed')
    browser.close()
