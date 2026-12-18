"""Use existing licensed meshes as controls without replacing any game files."""
import json
import runpy
import subprocess
import sys
import tempfile
from pathlib import Path
import numpy as np

tool = runpy.run_path('prepare-shell.py')
load, prepare, encode = (tool[k] for k in ('load', 'prepare', 'encode'))
raw = Path('models/350z.glb').read_bytes()
doc, binary = load(raw)
credit = doc['asset']['extras'].copy()
setup = dict(credit, id='350z', front=[0,.332,1.327], rear=[0,.332,-1.309],
             up=[0,1,0], materials={str(i): m['name'] for i,m in enumerate(doc['materials'])})
prepare(doc,setup,[1.327,-1.309,.767,.332])
check, payload = load(encode(doc,binary))
assert binary == payload
np.testing.assert_allclose(check['nodes'][-1]['matrix'],np.eye(4).flatten(),atol=1e-12)
assert all(check['asset']['extras'][k] == v for k,v in credit.items())
assert check['meshes'][0]['primitives'][0]['attributes'] == {'POSITION':0,'NORMAL':1}
# A centimetre-based export with +X forward, +Z up and an off-centre origin.
fit = [1.305,-1.268,.797,.323]
axes = dict(front=[300,50,27], rear=[42.7,50,27], up=[0,0,1])
m = tool['alignment'](axes,fit)
np.testing.assert_allclose(m[:3,:3].T @ m[:3,:3],np.eye(3)*.01**2,atol=1e-12)
assert np.linalg.det(m[:3,:3]) > 0
for key, z in zip(('front','rear'),fit):
    np.testing.assert_allclose(m @ [*axes[key],1],[0,.323,z,1],atol=1e-12)
# Test the command and material assignments against the pre-existing E46.
with tempfile.TemporaryDirectory() as td:
    source = Path('models/e46.glb')
    e46, before = load(source.read_bytes())
    config = dict(e46['asset']['extras'], id='e46', front=[0,.325,1.459],
                  rear=[0,.325,-1.266],up=[0,1,0],
                  materials={str(i): m['name'] if m['name'] in tool['SLOTS'] else 'original'
                             for i,m in enumerate(e46['materials'])})
    path = Path(td)/'fit.json'
    path.write_text(json.dumps(config))
    command = [sys.executable,'prepare-shell.py',str(source),'--setup',str(path),'--out',td]
    entry = json.loads(subprocess.check_output(command))
    assert entry['e46']['author'] == config['author']
    converted, after = load((Path(td)/'e46-source.glb').read_bytes())
    assert before == after
    assert subprocess.run(command,stderr=subprocess.DEVNULL).returncode != 0
print('Passed 350Z, rotated axle fit, E46 staging, binary preservation and overwrite protection')
