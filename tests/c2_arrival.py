"""Inspect the player's actual C2 car, camera cut, parking and interruption paths."""
import math
import os
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    options = {}
    if engine == "chromium":
        flags = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] if os.getenv("WEBGL") else ["--disable-webgl"]
        options = {"executable_path": os.getenv("CHROMIUM"), "args": flags}
    browser = getattr(pw, engine).launch(**options)
    page = browser.new_page(viewport={"width":390, "height":844}, is_mobile=True, has_touch=True)
    page.add_init_script("localStorage.setItem('revline.tutorial.v1', 'done')")
    page.set_default_timeout(35000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
    home = f"http://127.0.0.1:{server.server_port}/"

    # Step only the C2 frame loop. The actual model loading, transforms,
    # renderer, vehicle controls, noise simulation and save path run normally.
    page.add_init_script("""(()=>{
      const data=new URLSearchParams(location.search);
      const id=data.get('model');
      localStorage.dragDistrictV2=JSON.stringify({
         carId:id,cash:1800,invite:0,builds:{[id]:{paint:{body:'#39a56c'}}}
      });
      localStorage.dragDistrictDevice1=JSON.stringify({sound:false});
      window.poses=[];
      window.queueC2=(callback,time)=>{
        window.nextC2=dt=>callback(time+dt);
        return -1;
      };
      window.stepC2=(frames=1,dt=250)=>{
        for(let i=0;i<frames;i++){
          const frame=window.nextC2;
          window.nextC2=null;
          frame(dt);
        }
        return poses.at(-1);
      };
    })()""")

    def control(route):
        response = route.fetch()
        code = response.text()
        assert "requestAnimationFrame(frame)" in code
        code = code.replace("requestAnimationFrame(frame)", "window.queueC2(frame,last)")
        code = code.replace("cancelAnimationFrame(raf)", "window.nextC2=null")
        route.fulfill(response=response, body=code)

    def inspect(route):
        response = route.fetch()
        start, meet = response.text().split("export async function meetStage(",1)
        marker="renderer.render(scene, cam);"
        assert marker in meet
        meet = meet.replace(marker, marker+"""
          window.poses.push({
            t, id:builds[0].id, paint:builds[0].colors.body, rear,
            z:rig.position.z, x:rig.position.x, yaw:rig.rotation.y,
            wheel:driver.rotors[0].rotation.x, cam:cam.position.toArray(),
            front:new T.Vector3(0,0,1).applyQuaternion(rig.quaternion)
                .dot(cam.position.clone().sub(rig.position).normalize()),
            inFrame:new T.Vector3(0,.6,0).add(rig.position).project(cam).toArray(),
          });
        """, 1)
        route.fulfill(response=response, body=start+"export async function meetStage("+meet)

    page.route("**/meet.js?dd=*",control)
    page.route("**/studio.js?dd=*",inspect)

    def enter(model="350z", mode="normal"):
        page.emulate_media(reduced_motion="reduce" if mode=="reduce" else "no-preference")
        page.goto(f"{home}?model={model}&mode={mode}")
        page.locator("[data-meet=join]").first.tap()
        page.wait_for_selector("#rev:enabled")
        assert not errors,errors
        pose=page.evaluate("poses[0]")
        assert pose["id"]==model and pose["paint"]=="#39a56c",pose
        return pose

    def wide(pose):
        assert all(math.isclose(a,b,abs_tol=.001) for a,b in zip(pose["cam"],[0,1.39,9.65])),pose

    def parked(pose):
        assert abs(pose["x"])<.001 and abs(pose["z"])<.001,pose
        assert abs(pose["yaw"]-(math.pi-.145))<.001,pose

    def capture(name):
        if os.getenv("C2_SHOTS"):
            page.screenshot(path=str(Path(os.environ["C2_SHOTS"])/("c2-"+name+".png")))

    first=enter()
    capture("entrance")
    assert "Front view" in page.locator(".meetView canvas").get_attribute("aria-label")
    assert first["t"]==0 and first["z"]>5 and first["front"]>.7,first
    approach=page.evaluate("stepC2(7)")
    assert 0 < approach["z"] < first["z"] and approach["front"]>.7,approach
    assert approach["wheel"]!=first["wheel"],approach
    cut=page.evaluate("stepC2()")
    assert cut["t"]==2 and 0<cut["z"]<approach["z"] and cut["front"]<-.7,cut
    wide(cut)
    capture("parking")
    assert "centre bay" in page.locator(".meetView canvas").get_attribute("aria-label")
    halfway=page.evaluate("stepC2(3)")
    assert 0 < halfway["z"] < cut["z"],halfway
    near=page.evaluate("stepC2(3)")
    assert 0 < near["z"] < halfway["z"],near
    final=page.evaluate("stepC2(1,100)")
    assert math.isclose(final["t"],3.6,abs_tol=.001),final
    wide(final)
    parked(final)
    capture("parked")
    assert "Three cars" in page.locator(".meetView canvas").get_attribute("aria-label")
    assert final["wheel"]!=first["wheel"]
    assert page.evaluate("stepC2(2)")["wheel"]==final["wheel"]
    assert page.evaluate("poses.every(p => p.inFrame.every(n=>Math.abs(n)<=1))")
    assert not page.locator("#points, #noiseMeter, #sponsorChance, #flame, #flameKitToggle").count()
    page.locator("#leave").tap()
    page.wait_for_selector("#carview canvas")
    print(engine, "front approach, rotating wheels, two-second cut and wide parking passed",flush=True)

    # The same saved build must survive returning to C2 and each early exit.
    reduced=enter("mustang","reduce")
    wide(reduced)
    parked(reduced)
    enter("mustang")
    page.locator("#tailcam").tap()
    tail=page.evaluate("stepC2()")
    assert tail["rear"],tail
    parked(tail)
    page.locator("#tailcam").tap()
    wide(page.evaluate("stepC2()"))
    enter()
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    skip=page.evaluate("stepC2(2)")
    page.keyboard.up("Space")
    wide(skip)
    parked(skip)
    assert page.evaluate("parseInt(document.querySelector('#rpm').textContent.replace(/[^0-9]/g,''))>1500")
    enter(mode="raid")
    # Longer than the response threshold at idle must be safe, even
    # with both adjacent engines revving. A long pull then triggers once.
    page.evaluate("stepC2(58)")
    assert not page.locator(".busted").count()
    page.locator("#rev").focus()
    page.keyboard.down("Space")
    page.evaluate("stepC2(46)")
    assert not page.locator(".busted").count()
    page.evaluate("stepC2(9)")
    page.keyboard.up("Space")
    assert page.locator(".busted").is_visible()
    parked(page.evaluate("poses.at(-1)"))
    assert page.evaluate("JSON.parse(localStorage.dragDistrictV2).cash")==1550
    enter()
    page.locator("#leave").tap()
    page.wait_for_selector("#carview canvas")
    assert page.evaluate("!window.nextC2")
    assert page.evaluate("JSON.parse(localStorage.dragDistrictV2).cash")==1800
    assert not errors,errors
    print(engine,"reduced motion, exhaust camera, rev, police raid and immediate exit passed")
    browser.close()
    server.shutdown()
