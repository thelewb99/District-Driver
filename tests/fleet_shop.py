"""Buy each new car on an isolated career and compare its two branded exhausts."""
import json
import os
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


rows = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {fleetRows} from "./fleet.js"; console.log(JSON.stringify(fleetRows))',
]))
assert len(rows) == 12
with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--disable-webgl"])
    page = browser.new_page(viewport={"width": 375, "height": 667}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def tap(selector):
        page.locator(selector).first.tap()

    def save():
        return page.evaluate("JSON.parse(localStorage.dragDistrictV2)")

    page.goto(f"http://127.0.0.1:{srv.server_port}/")
    tap('[data-starter="350z"]')
    page.wait_for_selector('#carview canvas')
    origin = save()
    origin.update({"cash": 500000, "tier": 12})
    for car, country, name, _, _, price, *_ in rows:
        page.evaluate("s => localStorage.dragDistrictV2 = JSON.stringify(s)", origin)
        page.reload()
        tap('[data-tab=dealer]')
        tap(f'[data-dealercountry="{country}"]')
        vehicle = f'[data-vehicle="{car}"]'
        if not page.locator(vehicle).count():
            tap('[data-dealerpage="1"]')
        tap(vehicle)
        page.wait_for_selector('#carview canvas')
        initial = save()
        assert initial["carId"] == car and initial["cash"] in (500000-price, 495000-price)
        tap('[data-kit="0"]')
        tap('[data-buykit="0"]')
        tap('[data-sub=interior]')
        tap('[data-preview="seats:2"]')
        tap('[data-buy="seats:2"]')
        for field, colour in [("seat", "#ca2437"), ("trim", "#d7b98d")]:
            tap(f'[data-part="{field}"]')
            tap(f'[data-color="{colour}"]')
            tap('[data-action=paintbuy]')
            assert save()["paint"][field] == colour
        before = save()
        tap('[data-sub=performance]')
        links = set()
        for option in [5, 6]:
            tap(f'[data-preview="system:{option}"]')
            assert page.locator(".ex-source").inner_text().lower() == "preview"
            links.add(page.locator(".ex-strip a").get_attribute("href"))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            tap('[data-compare]')
            assert page.locator(".ex-source").inner_text().lower() == "fitted"
            tap('[data-compare]')
        assert len(links) == 2 and before["cash"] == save()["cash"]
        tap('[data-buy="system:6"]')
        page.reload()
        page.wait_for_selector('#carview canvas')
        after = save()
        assert after['carId'] == car and after['parts']['system'] == 6
        assert after["parts"]["seats"] == 2 and before["paint"] == after["paint"]
        assert after["parts"] == dict(before["parts"], system=6)
        tap('[data-sub=sell]')
        tap('[data-sell-part="seats:2"]')
        tap('[data-confirm-sale]')
        assert save()["cash"] == after["cash"] + 750 and save()["parts"]["seats"] == 0
        assert not errors, errors
        print(name, "passed", flush=True)
    browser.close()
    srv.shutdown()
