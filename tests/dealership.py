"""Run from the repository root with Python Playwright and Chromium installed."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server, sync_playwright() as playwright:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--disable-webgl"],
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(20000)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.goto(f"http://127.0.0.1:{server.server_port}/")

    def click(selector):
        page.locator(selector).first.click()

    def image(selector):
        return page.locator(selector+" canvas").first.screenshot()

    def career():
        return page.evaluate("JSON.parse(localStorage.getItem('dragDistrictV2'))")

    click('[data-browse=dealer]')
    ids=[]
    for n in range(5):
        page.wait_for_selector('[data-card] canvas')
        ids.extend(page.locator('[data-card]').evaluate_all('els=>els.map(el=>el.dataset.card)'))
        if n!=4:click('[data-dealerpage="1"]')
    print(ids, flush=True)
    assert len(ids)==len(set(ids))==23
    assert not {"c2","crz","406","laguna","mgb","rcz","clk","xk8","celica","mini","escort"}.intersection(ids)
    assert {"r33","alpine","m3","corvette","vantage","f12","812","v12vantage"}.issubset(ids)
    click('[data-dealercountry=UK]')
    assert "N400" in page.locator('[data-card=vantage]').get_attribute("aria-label")
    with page.expect_response(lambda r: "/models/vantage-source.glb" in r.url) as source:
        click('[data-demo=vantage]')
    assert source.value.ok
    page.wait_for_selector('#carview canvas')
    click('[data-light]')
    page.wait_for_selector('.afterhours canvas')
    click('[data-exit]')
    page.wait_for_selector('[data-starter]')
    assert career() is None
    page.evaluate("""localStorage.setItem('dragDistrictV2',JSON.stringify({cash:2100,wins:4,catalogVersion:3,parts:{wheels:1}}))""")
    page.reload()
    page.wait_for_selector('#carview canvas')
    click('[data-tab=profile]')
    page.wait_for_selector('.ph-hub')
    click('[data-pulse=profile]')
    page.wait_for_selector('.scoregrid')
    click('[data-tab=dealer]')
    click('[data-dealercountry=Japan]')
    click('[data-demo=r33]')
    page.wait_for_selector('#carview canvas')
    click('[data-kit="4"]')
    click('[data-buykit="4"]')
    click('[data-exit]')
    page.wait_for_selector('#carview canvas')
    assert career()['cash']==2100 and career()['wins']==4 and career()['parts']['wheels']==1
    assert not errors,errors
    print("Passed software rendering, dealership, legacy career and test isolation")
    browser.close()
