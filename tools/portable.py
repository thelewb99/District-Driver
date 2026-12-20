"""Run python tools/portable.py [output.html] at the repository root."""
import base64, re, json, sys
from pathlib import Path
output=Path(sys.argv[1] if len(sys.argv)>1 else 'Revline 34.html')
if output.suffix.lower() != '.html' or output.resolve() in [p.resolve() for p in Path('.').glob('*.html') if p.name!='Revline 34.html']:
    raise ValueError('Choose a separate HTML file for the portable build')
def encode(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')
def read(path):
    return Path(path).read_text(encoding='utf-8')
def sub(s,a,b):
    assert a in s,a
    return s.replace(a,b)
def compile_js(text):
    return re.sub(r'''(["'])\./([\w/.-]+\.js)(?:\?dd=\d+)?\1''', r'"revline/\2"',text)
assets={}
for pattern,mime in [('models/*.glb','model/gltf-binary'),('*.glb','model/gltf-binary'),
                     ('models/cards/*.webp','image/webp'),('audio/*.mp3','audio/mpeg'),('recordings.html','text/html;charset=utf-8')]:
    for file in Path('.').glob(pattern):
        if file.stem in ('406','laguna','crz','rcz') and file.suffix=='.glb':
            continue
        assets[file.as_posix()]=[mime,encode(file)]
modules={}
for path in [*Path('.').glob('*.js'),*Path('audio').glob('*.js')]:
    if path.name=='sw.js':continue
    s=compile_js(read(path))
    if path.name=='studio.js':
        s=sub(s,'loadAsync("./r33-district.glb")','loadAsync(revAsset("r33-district.glb"))')
        a=s.index('.loadAsync(', s.index('async function vehicleSource(id)'))+len('.loadAsync(')
        b=s.index('\n    )',a)
        assert '"-source.glb?v="' in s[a:b]
        s=s[:a]+'\n      revAsset("models/"+id+(replacement?"-source":"")+".glb"),'+s[b:]
    if path.name=='soundtrack.js':
        s=sub(s,'new URL("./audio/"+name+".mp3",import.meta.url)','revAsset("audio/"+name+".mp3")')
    if path.name=='roster.js':
        s=sub(s,'"./models/cards/" + id + ".webp?v=26"','revAsset("models/cards/"+id+".webp")')
    if path.name=='showroom.js':
        s=sub(s,'"./models/cards/" + encodeURIComponent(id) + ".webp?v=26"','revAsset("models/cards/"+id+".webp")')
    if path.name=='business.js':
        s=sub(s,'./models/cards/${esc(id)}.webp?v=26','${revAsset("models/cards/"+id+".webp")}')
    if path.name=='settings.js':
        s=sub(s,'./recordings.html',"""' + revAsset("recordings.html") + '""")
    modules['revline/'+path.as_posix()]=s
def style(m):
    css=read(m[1])
    css=re.sub(r'url\("(fonts/[^"]+)"\)',lambda f:'url("data:font/woff;base64,'+encode(Path(f[1]))+'")',css)
    return '<style>'+css+'</style>'
def literal(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
html=sub(read('index.html'),'<title>Revline · Street Racing</title>', '<title>Revline 34 · Street Racing</title>')
html=re.sub(r'<link rel="(apple-touch-icon|manifest)"[^>]*>', '', html)
html=sub(html,'href="icon.svg"','href="data:image/svg+xml;base64,'+encode(Path('icon.svg'))+'"')
html=re.sub(r'<link rel="stylesheet" href="\./(\w+.css)\?dd=340">',style,html)
html=sub(html,'location.assign("./?career=34")','location.assign("?career=34")')
# A file: page has no trusted origin for a multiplayer connection.
start=html.index('        function enterFriends(){')
end=html.index('        function enterMeet(){',start)
html=html[:start]+"""        function enterFriends(){
          window.open("https://district-driver.onrender.com/?friends=1","_blank","noopener");
        }
"""+html[end:]
loader="""<script>
(() => {
  const assets = ASSETS, modules = MODULES, urls = new Map();
  window.revAsset = key => {
    if (!urls.has(key)) {
      const [type,encoded] = assets[key];
      const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(encoded)
        : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      const content = key === "recordings.html"
        ? new TextDecoder().decode(bytes).replace(
            new RegExp("[.]/(audio/rev-[a-z0-9]+[.]mp3)", "g"), (_, name) => revAsset(name))
        : bytes;
      urls.set(key, URL.createObjectURL(new Blob([content],{type})));
      delete assets[key];
    }
    return urls.get(key);
  };
  const imports = {};
  for(const [name,code] of Object.entries(modules))
    imports[name] = URL.createObjectURL(new Blob([code], {type:"text/javascript"}));
  const map=document.createElement('script');
  map.type='importmap';
  map.textContent=JSON.stringify({imports});
  document.head.append(map);
})();
</script>""".replace('ASSETS',literal(assets)).replace('MODULES',literal(modules))
a=html.index('<script type="importmap">')
b=html.index('<script type="module">',a)
html=html[:a]+loader+'\n    '+compile_js(html[b:])
output.write_text(html, encoding='utf8')
print(len(modules),'modules',len(assets),'media assets and credits',output.stat().st_size)
