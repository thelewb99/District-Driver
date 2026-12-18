"""Convert the original RCZ model to the Drag District shell.

Run python3 tools/convertrcz.py with the unmodified artist GLB in
../upload/peugeot_rcz_2009-2015.glb. Requires NumPy and prepare-shell.py.
"""
import runpy
import pathlib
import struct
import numpy as np
root = pathlib.Path(__file__).resolve().parents[1]
helper = runpy.run_path(str(root / 'prepare-shell.py'))
d, b = helper['load']((root.parent / 'upload/peugeot_rcz_2009-2015.glb').read_bytes())

def read(i):
    a = d['accessors'][i]
    view = d['bufferViews'][a['bufferView']]
    dtype = {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]
    k = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
    p = view.get('byteOffset', 0) + a.get('byteOffset', 0) + 8
    return np.frombuffer(b, dtype, count=k * a['count'], offset=p).reshape(-1, k)
meshes = []
for i, m in enumerate(d['meshes']):
    q = m['primitives'][0]
    v = read(q['attributes']['POSITION'])
    n = read(q['attributes']['NORMAL'])
    t = read(q['indices']).reshape(-1, 3)
    meshes.append((v, n, t))
# Original is a wheel-less shell. Circle fits to the wheel arch returns give
# centres at -1.258 and +1.2504 along the authored longitudinal axis.
setup = dict(front=[0.0058, 0.319, 1.258], rear=[0.0058, 0.34, -1.2504], up=[0, 1, 0])
fit = [1.2385, -1.3735, 0.82, 0.337]
matrix = helper['alignment'](setup, fit)
rotation = matrix[:3, :3] @ np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])
groups = {}

def add(key, v, n, t):
    if not len(t):
        return
    used, remap = np.unique(t, return_inverse=True)
    groups.setdefault(key, []).append((v[used], n[used], remap.ravel()))

def split(i, key):
    v, n, t = meshes[i]
    # Classify the disconnected material islands without changing their shape.
    names = np.full(len(t), key, dtype='<U32')
    x, y, z = v[t].mean(axis=1).T
    a = np.abs(x - 0.0058)
    if i == 17:
        # Four adjacent islands are the twin pipes and their liners.
        tips = slice(368, 1032)
        pts = v[t[tips]]
        assert np.all((pts[:, :, 0] > 0.256) & (pts[:, :, 0] < 0.475) & (pts[:, :, 2] > 0.24) & (pts[:, :, 2] < 0.34) & (pts[:, :, 1] > 1.68))
        names[tips] = 'omit'
    if i == 26:
        # Silver bezels surrounding the projector and main reflector.
        for cx, cy, cz, radius in [(0.54, -1.886, 0.637, 0.063), (0.674, -1.833, 0.667, 0.054)]:
            distance = np.hypot(a - cx, z - cz)
            names[(distance < radius) & (np.abs(y - cy) < 0.026)] = 'chrome'
        names[(z > 0.331) & (z < 0.406) & (np.abs(y + 2.12) < 0.062) & (a < 0.55) & (np.abs(n[t][:, :, 2].mean(1)) > 0.52)] = 'chrome'
    if i == 30:
        names[(a > 0.715) & (z > 0.55)] = 'amber'
        names[(a > 0.64) & (z > 0.55) & (a < 0.72)] = 'reflector'
        # Reflective walls flank the vertical strip in each fog lamp.
        names[z < 0.54] = 'black'
        names[(z < 0.54) & (np.abs(n[t][:, :, 1].mean(1)) > 0.73)] = 'lamp'
    if i == 31:
        names[(a < 0.586) & (z > 1.172)] = 'roof'
    if i == 32:
        names[(a > 0.838) & (z < 0.27) & (np.abs(y) < 0.9)] = 'skirts'
        names[(a > 0.79) & (np.abs(y) > 0.87)] = 'fenders'
    if i == 37:
        names[(z > 0.92) & (y > 1.47)] = 'black'
    for slot in np.unique(names):
        if slot != 'omit':
            add(slot, v, n, t[names == slot])
slots = ['black', 'body', 'rubber', 'mirror', 'mirror', 'mirror', 'mirror', 'mirror', 'mirror', 'mirror', 'mirror', 'black', 'body', 'rubber', 'glass', 'glass', 'glass', 'black', 'rear', 'red', 'cover', 'black', 'body', 'red', 'chrome', 'hood', 'black', 'front', 'cover', 'chrome', 'projector', 'black', 'body', 'chrome', 'red', 'amber', 'amber', 'rubber', 'rubber', 'glass', 'chrome', 'rubber', 'rubber']
for i, key in enumerate(slots):
    split(i, key)
# Lens details sit inside the two existing optics on each side.

def optic(name, sign, cx, cy, cz, r1, r2, bulge=0):
    u = np.linspace(0, np.pi * 2, 33)
    outer = np.column_stack([np.cos(u), np.sin(u)])
    pos = np.vstack([np.column_stack([0.0058 + sign * (cx + outer[:, 0] * r), np.full(len(u), cy + depth), cz + outer[:, 1] * r]) for r, depth in ((r1, 0), (r2, bulge))])
    norm = np.column_stack([pos[:, 0] - (0.0058 + sign * cx), np.full(len(pos), -0.063), pos[:, 2] - cz])
    t = np.array([[j, j + 1, j + 33] if k == 0 else [j + 33, j + 1, j + 34] for j in range(32) for k in range(2)])
    if sign < 0:
        t = t[:, ::-1]
    add(name, pos, norm, t)
for sign in [-1, 1]:
    optic('chrome', sign, 0.674, -1.846, 0.667, 0.039, 0.045, 0.009)
    optic('black', sign, 0.674, -1.848, 0.667, 0.031, 0.039, 0.002)
    optic('projector', sign, 0.674, -1.851, 0.667, 0.0001, 0.031, 0.003)
    optic('chrome', sign, 0.54, -1.904, 0.637, 0.028, 0.041, 0.006)
    optic('black', sign, 0.54, -1.907, 0.637, 0.016, 0.028, 0.003)
    optic('reflector', sign, 0.54, -1.91, 0.637, 0.0001, 0.016, 0.003)
# Black showroom plaques on the supplied bumper plinths.

def plate(direction, depth, height, w, h):

    def bar(slot, x0, z0, x1, z1, r, offset):
        length = np.hypot(x1 - x0, z1 - z0)
        dx = (z1 - z0) * r / length
        dz = (x0 - x1) * r / length
        points = np.array([[0.0058 + direction * (x + dx * j), depth - direction * offset, height + z + dz * j] for x, z, j in [(x0, z0, -1), (x0, z0, 1), (x1, z1, -1), (x1, z1, 1)]])
        add(slot, points, np.tile([0, -direction, 0], (4, 1)), np.array([[0, 1, 2], [2, 1, 3]]))
    bar('black', -w, 0, w, 0, h, 0)
    letters = [[(0, 0), (0, 1), (0.87, 1), (1, 0.87), (1, 0.59), (0.87, 0.48), (0, 0.48), (0.4, 0.48), (1, 0)], [(1, 1), (0.14, 1), (0, 0.84), (0, 0.16), (0.14, 0), (1, 0)], [(0, 1), (1, 1), (0, 0), (1, 0)]]
    for i, path in enumerate(letters):
        points = [((i - 1) * 0.096 + (x - 0.5) * 0.067 + (z - 0.5) * 0.013, (z - 0.5) * 0.06) for x, z in path]
        for a, b in zip(points, points[1:]):
            bar('lamp', *a, *b, 0.005, 0.002)
plate(1, -2.164, 0.244, 0.266, 0.056)
plate(-1, 1.968, 0.584, 0.25, 0.05)
# The source's specular-gloss materials only contain placeholder colours.
# Keep its geometry and split normals, collapsing draw calls by garage slot.
out = {'asset': d['asset'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'scale': [3, 3, 3]}], 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'meshes': [{'name': 'rcz', 'primitives': []}], 'materials': [], 'accessors': [], 'bufferViews': []}
out['asset']['extras']['district'] = {**d['asset']['extras'], 'id': 'rcz'}
out['asset']['extras']['modifications'] = 'Uniform wheel-arch alignment, merged draw calls, quantized geometry, trim and light materials for Drag District.'
buffer = bytearray()

def attribute(array, dtype, ctype, name, stride=0, bounds=False):
    array = np.asarray(array, dtype=dtype)
    view = {'buffer': 0, 'byteOffset': len(buffer), 'byteLength': array.nbytes, 'target': 34962 if stride else 34963}
    acc = {'bufferView': len(out['bufferViews']), 'componentType': ctype, 'count': len(array), 'type': name}
    if stride:
        view['byteStride'] = stride
        acc['normalized'] = True
    if bounds:
        acc['min'] = array.min(0)[:3].tolist()
        acc['max'] = array.max(0)[:3].tolist()
    out['bufferViews'].append(view)
    out['accessors'].append(acc)
    buffer.extend(array.tobytes())
    buffer.extend(bytes(-len(buffer) % 4))
    return len(out['accessors']) - 1
for k, parts in groups.items():
    pos = np.vstack([p[0] for p in parts]) @ rotation.T + matrix[:3, 3]
    normals = np.vstack([p[1] for p in parts]) @ rotation.T
    normals /= np.maximum(1e-10, np.linalg.norm(normals, axis=1, keepdims=True))
    indices = np.concatenate([p[2] + offset for p, offset in zip(parts, np.cumsum([0] + [len(p[0]) for p in parts]))])
    packed = np.column_stack([np.rint(pos * 32767 / 3), np.rint(normals * 127)]).astype(np.int16)
    unique, lookup = np.unique(packed, axis=0, return_inverse=True)
    indices = lookup.ravel()[indices]
    mat = len(out['materials'])
    if k == 'cover':
        out['materials'].append(dict(name=f'district_original_{mat}', doubleSided=False, alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorFactor=[0.17, 0.23, 0.32, 0.17], metallicFactor=0.19, roughnessFactor=0.095)))
    else:
        out['materials'].append(dict(name=f'district_{k}_{mat}', doubleSided=True))
    pad = np.zeros(len(unique))
    attrs = {'POSITION': attribute(np.column_stack([unique[:, :3], pad]), '<i2', 5122, 'VEC3', 8, True), 'NORMAL': attribute(np.column_stack([unique[:, 3:], pad]), 'i1', 5120, 'VEC3', 4)}
    assert len(unique) < 65536
    out['meshes'][0]['primitives'].append(dict(attributes=attrs, material=mat, indices=attribute(indices, '<u2', 5123, 'SCALAR')))
out['buffers'] = [dict(byteLength=len(buffer))]
raw = helper['encode'](out, struct.pack('<I4s', len(buffer), b'BIN\x00') + buffer)
(root / 'models/rcz-source.glb').write_bytes(raw)
