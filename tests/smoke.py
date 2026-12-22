"""Run from the repository root with Python Playwright and Chromium installed."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server, sync_playwright() as playwright:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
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

    page.wait_for_selector('[data-starter="350z"]')
    starters = page.locator("[data-choice]").evaluate_all("rows => rows.map(row => row.dataset.choice)")
    assert len(starters) == 6 and set(starters) == {
        "350z","mustang","camaro","challenger","e46","tt",
    }
    for model in starters:
        click(f'[data-choice="{model}"]')
        page.wait_for_selector(f'[data-card="{model}"] canvas[data-stock="{model}"]')
        assert page.locator("[data-card]").count() == 1
        assert page.locator(f'[data-starter="{model}"]').is_visible()
        assert page.locator(f'[data-demo="{model}"]').is_visible()
    click("[data-browse=dealer]")
    click("[data-dealercountry=Japan]")
    click("[data-demo=r33]")
    click("[data-sub=performance]")
    click("[data-part=brakes]")
    plain = image("#carview")
    click('[data-cycle="1"]')
    assert "Drilled rotors" in page.locator(".inspectbar").inner_text()
    assert image("#carview") != plain
    click('[data-cycle="-1"]')
    assert "Factory discs" in page.locator(".inspectbar").inner_text()
    click("[data-part=intake]")
    panel = image("#carview")
    click('[data-cycle="-1"]')
    assert "Competition carbon ram-air" in page.locator(".inspectbar").inner_text()
    assert image("#carview") != panel
    click("[data-part=carbonPanels]")
    factory = image("#carview")
    click('[data-cycle="1"]')
    assert "Dry-carbon bonnet" in page.locator(".inspectbar").inner_text()
    assert image("#carview") != factory
    click("[data-inspect]")
    assert page.locator(".views").is_visible()
    click("[data-sub=kits]")
    stock = image("#carview")
    click('[data-kit="4"]')
    assert image("#carview") != stock
    click('[data-buykit="4"]')
    click(".top [data-action=race]")
    page.wait_for_selector("#tap:enabled")
    assert page.locator("#track canvas").count() == 2
    click("[data-exit]")
    page.wait_for_selector("[data-starter]")
    assert career() is None

    click('[data-choice="350z"]')
    click('[data-starter="350z"]')
    assert career()["cash"] == 1800
    click("[data-sub=performance]")
    click("[data-part=wheels]")
    click('[data-preview="wheels:1"]')
    assert career()["parts"]["wheels"] == 0
    click('[data-buy="wheels:1"]')
    page.reload()
    page.wait_for_selector("#carview canvas")
    assert career()["builds"]["350z"]["parts"]["wheels"] == 1
    cash = career()["cash"]
    assert not page.locator(".raceNext, .garage [data-action=race]").count()
    click("[data-tab=opponents]")
    click('[data-rival="0"]')
    page.wait_for_selector("#tap:enabled")
    page.evaluate("""()=>{
        function shift(){
            const button=document.querySelector('#tap')
            if(!button)return
            const needle=document.querySelector('#needle'),green=document.querySelector('#greenZone')
            if(button.textContent==='LAUNCH' && document.querySelector('#track .launchLights[data-light=green]'))button.click()
            if(button.textContent==='SHIFT!' && parseFloat(needle.style.left)>parseFloat(green.style.left))
                button.click()
            requestAnimationFrame(shift)
        }
        shift()
    }""")
    page.wait_for_selector(".result", timeout=75000)
    assert career()["wins"] == 1 and career()["cash"] == cash + 425
    assert career()["invite"] == 0 and page.locator("[data-meet=join]").is_visible()
    assert 10 <= career()["best"] <= 22
    assert 10 <= career()["stripBests"]["350z"]["quarter"] <= career()["best"]
    page.reload()
    assert not page.locator(".raceNext, .garage [data-action=race]").count()
    click("[data-tab=opponents]")
    click('[data-rival="0"]')
    page.wait_for_selector(".night canvas")
    assert not errors, errors
    print("Passed. Winning time", career()["best"])
    browser.close()
    server.shutdown()
