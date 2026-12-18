import runpy,os,threading,json
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
# Route an aligned copy from memory. No game files or credits are modified.
tool=runpy.run_path('tests/import_shell.py')
data=tool['encode'](tool['doc'],tool['binary'])

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 errors=[]
 page=br.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 page.on("pageerror", lambda e:errors.append(str(e)))
 page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
 garage=f'http://127.0.0.1:{server.server_port}/dist/meet/?car=350z&review=10'
 def getframes():
  frames=[]
  for view in ['front','side','rear','top']:
   page.locator('#carview canvas').wait_for()
   page.locator('[data-view='+view+']').click()
   page.wait_for_timeout(520)
   frames.append(page.locator('#carview canvas').evaluate('c=>c.toDataURL()'))
  return frames
 page.goto(garage)
 old=getframes()
 entry={k:tool['credit'][k] for k in ['author','source','license']}
 entry['version']='test'
 s=Path('dist/meet/models.js').read_text()+"\nreplacements['350z'] = "+json.dumps(entry)+";"
 page.route('**/models.js',lambda r:r.fulfill(body=s,content_type='text/javascript'))
 page.route('**/models/350z-source.glb*',lambda r:r.fulfill(body=data,content_type='model/gltf-binary'))
 with page.expect_response(lambda r: r.url.endswith('350z-source.glb?v=test')):
  page.reload()
 new=getframes()
 print('Original vs staged camera pixels', [a==b for a,b in zip(old,new)])
 print(errors)
 assert old==new and not errors
 page.locator('[data-kit="1"]').click()
 assert old[3]!=page.locator('#carview canvas').evaluate('c=>c.toDataURL()')
 print('Kit preview changed and all four stock renders match')
 br.close()
