"""Verify every added part visibly changes the close-up and stays on imported cars."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    args = ["--disable-webgl"] if os.getenv("SOFTWARE") else [
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
    page = browser.new_page(viewport={"width": 390,"height": 844},
                            is_mobile=True, has_touch=True, reduced_motion="reduce")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text) if e.type == "error" else None)
    src = Path("index.html").read_text()
    pos = src.rindex("render();")
    inject = """window.checkParts = async (id, all) => {
      activateCatalog(id);
      const host=document.createElement('div');
      host.style='width:312px;height:187px';
      document.body.replaceChildren(host);
      const options=newParts(id), build=newBuild(id);
      if(options.length!==18) throw Error('Expected all workshop categories');
      async function capture(focus,role='garage'){
        const ok=await mount([{...config(host,role,id,build),focus}]);
        if(!ok) throw Error('Failed loading '+id+' '+focus);
        const c=host.querySelector('canvas');
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        if(!pixels.some(x=>x)) throw Error('Empty preview '+focus);
        return pixels;
      }
      function compare(a,b,key){
        if(!a.some((value,i)=>Math.abs(value-b[i])>5)) throw Error(id+' unchanged '+key);
      }
      const before=await capture(null);
      for(const [key,title,group,labels,costs,effects] of options){
        if(build.parts[key]!==0 || labels.length!==costs.length ||
           costs.length!==effects.length || !costs.slice(1).every(x=>x>0) ||
           !build.owned[key].includes(0)) throw Error('Catalogue '+key);
        if(!all) continue;
        const first=await capture(key);
        build.parts[key]=labels.length-1;
        compare(first,await capture(key),key);
        build.parts[key]=0;
      }
      const modified={profile:2,fitment:2,camber:2,tint:2,underglow:1,headlights:2,livery:3,decal:2};
      Object.assign(build.parts, modified);
      compare(before,await capture(null),'complete car');
      for(const role of ['player','meet']){
        const tuned=await capture(null,role);
        Object.assign(build.parts,newBuild(id).parts);
        compare(tuned,await capture(null,role),role);
        Object.assign(build.parts,modified);
      }
      return options.length;
    };"""
    page.route("**/index.html",lambda r:r.fulfill(
        body=src[:pos]+inject+src[pos+9:], content_type="text/html"))
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    closeups = ["escort", "xk8", "mini", "mustang", "camaro", "rcz"]
    for car in closeups + ["crz","c2","laguna","406","350z","mgb","r33"]:
        assert page.evaluate("a=>checkParts(...a)", [car, car in closeups]) == 18
        print(car, "passed", flush=True)
    assert not errors, errors
    browser.close()
    server.shutdown()
