"""Register versioned private GLBs with their embedded author and licence."""
import json, hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
dest=root/'models.js'
text=dest.read_text()
a=text.index('export const replacements = ')+len('export const replacements = ')
b=text.index(';',a)
catalogue={}
for path in sorted((root/'models').glob('*-source.glb')):
    data=path.read_bytes()
    id=path.stem.split('-')[0]
    info=json.loads(data[20:20+int.from_bytes(data[12:16],'little')])['asset']['extras']
    catalogue[id]=dict(author=info['author'].split(' (')[0],source=info['source'],license=info['license'].split(' (')[0],version=hashlib.sha256(data).hexdigest()[:12])
dest.write_text(text[:a]+json.dumps(catalogue,indent=2)+text[b:])
