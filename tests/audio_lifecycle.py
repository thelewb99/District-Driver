"""Exercise foreground focus, menu unmute, page caching and completed police scenes."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.environ.get("ENGINE", "chromium")
    options = {"executable_path": os.getenv("CHROMIUM")} if engine == "chromium" else {}
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(9000)
    page.goto(f"http://127.0.0.1:{server.server_port}/engine.js")
    page.evaluate("""async () => {
      document.body.innerHTML='<main id="app"><button>Menu</button></main>';
      document.body.dataset.screen='garage';
      window.contexts=[];
      window.AudioContext=class extends AudioContext {
        constructor() { super(); contexts.push(this); this.suspends=0; }
        suspend() { this.suspends++; return super.suspend(); }
      };
      window.engine=await import('./engine.js');
      window.score=await import('./soundtrack.js');
      window.enabled=true;
      window.dispose=engine.installMenuAudio(()=>enabled);
      window.spec=engine.engineSpec({id:'r33'});
      window.createMeet=()=>engine.meetAudio(spec, {rivals:['mustang','350z'].map(id=>engine.engineSpec({id}))});
    }""")
    page.locator("button").tap()
    page.wait_for_function("contexts.length===2 && contexts.every(c=>c.state==='running')")
    page.evaluate("() => {enabled=false; score.updateMusic()}")
    page.wait_for_timeout(410)
    state = page.evaluate("contexts.map(c=>c.state)")
    print(engine, "disabled menu and workshop", state, flush=True)
    assert state == ["suspended", "closed"], state

    # Repeated input on a muted screen should not re-suspend the music graph.
    page.evaluate("() => {for(let i=0;i<20;i++) score.updateMusic()}")
    page.wait_for_timeout(300)
    assert page.evaluate("contexts[0].suspends") == 1
    page.evaluate("() => {enabled=true; score.updateMusic()}")
    page.wait_for_function("contexts[0].state==='running'")
    # pagehide can fire before document.hidden changes, followed by releases
    # and router mutations. None should create a new music context.
    page.evaluate("""() => {
      const release=score.takeFocus();
      window.dispatchEvent(new Event('pagehide'));
      release();
      document.body.dataset.screen='dealer';
    }""")
    page.wait_for_function("contexts[0].state==='closed'")
    assert page.evaluate("contexts.length") == 2
    page.evaluate("window.dispatchEvent(new Event('pageshow'))")
    page.wait_for_function("contexts.length===3 && contexts[2].state==='running'")

    # A failed allocation must release focus even when the silent audition
    # remains on screen. The next gesture can retry the same audition.
    page.evaluate("""() => {
      window.sound=createMeet();
      const ctor=window.AudioContext;
      try {
        window.AudioContext=class { constructor(){throw Error('busy device')} };
        sound.resume();
      } finally { window.AudioContext=ctor; }
    }""")
    page.wait_for_timeout(390)
    assert page.evaluate("contexts[2].state") == "running"
    page.evaluate("sound.resume()")
    page.wait_for_function("contexts[2].state==='suspended' && contexts[3]?.state==='running'")
    page.evaluate("sound.shutdown()")
    page.wait_for_function("contexts[3].state==='closed'")
    # A finished raid remains silent on unmute until returning to the menu.
    page.evaluate("() => {sound.pause();sound.resume()}")
    assert page.evaluate("contexts.length===4 && contexts[2].state==='suspended'")
    page.evaluate("sound.close()")
    page.wait_for_function("contexts[2].state==='running'")
    page.evaluate("""() => {
      engine.setVolume('effects',0);
      window.sound=createMeet();
      sound.resume();
    }""")
    page.wait_for_function("contexts[4]?.state==='running'")
    page.evaluate("sound.shutdown()")
    page.wait_for_function("contexts[4].state==='closed'", timeout=1500)
    page.evaluate("() => {sound.close();dispose()}")
    page.wait_for_function("contexts.every(c=>c.state==='closed')")
    assert not errors, errors
    print(engine, "page restoration, audio retry, siren and silent shutdown passed")
    browser.close()
    server.shutdown()
