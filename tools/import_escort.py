"""Convert Ezo's uploaded Escort XR3 to the Revline XR3i shell.

From the project root run:
    python tools/import_escort.py ../upload/1986_ford_escort_xr3.glb

The source has a Brazilian body, flags and plate. Keep those features while
using the target car's drivetrain. The game supplies the wheels and exhaust.
"""
import copy
import struct
import sys
from pathlib import Path

import numpy as np

from compact_source import Model, islands, tool


def world_meshes(model):
    """Resolve every node transform. The aerial, lamps and plates have local scales."""
    data = model.doc
    if data['asset']['extras']['source'].split('-')[-1] != '69eb711566834234b5dfbde3c6d4ee0a':
        raise ValueError('Expected the supplied 1986 Ford Escort XR3 by Ezo')
    parts = {}

    def visit(node, parent):
        obj = data['nodes'][node]
        assert not set(obj).intersection(('scale', 'rotation', 'translation'))
        world = parent @ np.asarray(obj.get('matrix', np.eye(4))).reshape(4, 4).T
        if 'mesh' in obj:
            i = obj['mesh']
            p, n, u, t, _ = model.extract(i)
            n = n @ np.linalg.inv(world[:3, :3])
            n /= np.maximum(1e-8, np.linalg.norm(n, axis=1, keepdims=True))
            parts[i] = p @ world[:3, :3].T + world[:3, 3], n, u, t
        for child in obj.get('children', []):
            visit(child, world)

    for node in data['scenes'][data['scene']]['nodes']:
        visit(node, np.eye(4))
    assert len(parts) == 44
    tires = [parts[i][0] for i in (32, 35)]
    f, r = [(p[:, 2].min() + p[:, 2].max()) / 2 for p in tires]
    scale = 2.4 / (f - r)
    centre = (parts[1][0][:, 2].max() + parts[3][0][:, 2].min()) / 2
    offset = np.array([0, tires[0][:, 1].min(), centre])
    for p, *_ in parts.values():
        p -= offset
        p *= scale
    return parts


def body_slots(p, t):
    # Use the artist's UV boundaries for the bonnet and panels. A single
    # broad plane cut would colour parts of the wings as bonnet paint.
    groups = islands(p, t)
    slots = np.full(len(t), 'body', dtype='U12')
    slots[np.isin(groups, [64, 166])] = 'hood'
    slots[np.isin(groups, [44, 146, 26, 126, 48, 150])] = 'fenders'
    slots[np.isin(groups, [61, 163])] = 'front'
    slots[np.isin(groups, [0, 103])] = 'rear'
    x, y, z = p[t].mean(1).T
    slots[(y > 1.30) & (np.abs(x) < .66)] = 'roof'
    slots[(np.abs(x) > .65) & (y < .28) & (z < .85) & (z > -.75)] = 'skirts'
    return slots


def stripe(p, n, u, t, pixels):
    """Trace the source's thin black double-sided pinstripe in UV space.

    Project just this trim back to the original triangles so the red base
    layer can be repainted. The 4096² paint atlas is no longer needed.
    """
    result = []
    uv = u * pixels.shape[0]
    uvs = uv[t]
    for lo, hi in ((0, 1200), (1600, 2800)):
        band = pixels[lo:hi, :, 0] < 128
        cols = np.where(band.any(0))[0]
        samples = np.r_[cols[::55], cols[-1]]
        top = band[:, samples].argmax(0) + lo
        bottom = hi - band[::-1, samples].argmax(0)
        for j, (a, b) in enumerate(zip(samples, samples[1:])):
            q, r = top[j:j+2], bottom[j:j+2]
            keep = ((uvs[:, :, 0].min(1) <= b) & (uvs[:, :, 0].max(1) >= a)
                    & (uvs[:, :, 1].min(1) <= max(r)) & (uvs[:, :, 1].max(1) >= min(q)))
            for face in t[keep]:
                # Clip in UV with the geometric data attached, preserving seams.
                poly = list(np.hstack((uv[face], p[face], n[face])))
                for edge in (lambda v: v[0] - a, lambda v: b - v[0],
                             lambda v: v[1] - q[0] - (v[0] - a) * (q[1] - q[0]) / (b - a),
                             lambda v: r[0] + (v[0] - a) * (r[1] - r[0]) / (b - a) - v[1]):
                    if not poly:
                        break
                    clipped = []
                    for prior, cur in zip(poly[-1:] + poly[:-1], poly):
                        s, d = edge(prior), edge(cur)
                        if (s < 0) != (d < 0):
                            clipped.append(prior + s / (s - d) * (cur - prior))
                        if d >= 0:
                            clipped.append(cur)
                    poly = clipped
                for i in range(2, len(poly)):
                    result.extend([poly[0], poly[i-1], poly[i]])
    data = np.array(result)
    xyz = data[:, 2:5]
    xyz[:, 0] += np.sign(xyz[:, 0]) * .0011
    return xyz, data[:, 5:], data[:, :2], np.arange(len(data)).reshape(-1, 3)


def convert(path):
    model = Model(path)
    parts = world_meshes(model)
    roles = {
        0: 'rubber', 1: 'rubber', 2: 'front', 3: 'rubber', 4: 'rear', 5: 'rubber',
        6: 'black', 7: 'chrome', 8: 'chrome', 9: 'glass', 10: 'indicator',
        11: 'bulb', 12: 'tail', 13: 'indicator', 14: 'reverse', 15: 'black',
        16: 'spoiler', 17: 'mirror', 18: 'mirrorglass', 19: 'black', 20: 'chrome',
        21: 'rubber', 22: 'rubber', 23: 'chrome', 24: 'rubber', 25: 'glass',
        26: 'rubber', 27: 'plate', 28: 'plate',
        # 29–30 exhaust, 31–36 wheels, 37 body split below.
        38: 'rubber', 39: 'black', 40: 'chrome', 41: 'black', 42: 'badge', 43: 'badge',
    }
    groups = {}
    for i, name in roles.items():
        groups.setdefault(name, []).append(parts[i])
    p, n, u, t = parts[37]
    groups['black'].append(stripe(p, n, u, t, model.images[0]))
    slots = body_slots(p, t)
    for name in np.unique(slots):
        verts, idx = np.unique(t[slots == name], return_inverse=True)
        groups.setdefault(name, []).append((p[verts], n[verts], u[verts], idx.reshape(-1, 3)))

    data = bytearray()
    doc = dict(asset=copy.deepcopy(model.doc['asset']), scene=0, scenes=[dict(nodes=[0])],
               nodes=[dict(mesh=0)], meshes=[dict(primitives=[])], images=[], textures=[],
               bufferViews=[], accessors=[], materials=[])
    doc['asset']['extras']['modifications'] = (
        'Uniform alignment to the 2.4 m axle spacing. Original trim and plate retained. '
        'Separated paint, lamps, glazing and exterior trim. Game wheels and tailpipe.')
    doc['asset']['generator'] = 'Revline Escort importer'

    def view(raw):
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw)))
        data.extend(raw)
        data.extend(bytes(-len(data) % 4))
        return len(doc['bufferViews']) - 1

    def attr(values, typ):
        values = np.asarray(values, dtype='<u2' if typ == 'SCALAR' else '<f4')
        item = dict(bufferView=view(values.tobytes()), type=typ, count=len(values),
                    componentType=5123 if typ == 'SCALAR' else 5126)
        if typ == 'VEC3':
            item.update(min=values.min(0).tolist(), max=values.max(0).tolist())
        doc['accessors'].append(item)
        return len(doc['accessors']) - 1

    textures = {}

    def texture(k):
        if k not in textures:
            image = model.doc['images'][k]
            textures[k] = len(doc['textures'])
            doc['images'].append(dict(mimeType=image['mimeType'],
                                      bufferView=view(model.getview(image['bufferView']))))
            doc['textures'].append(dict(source=textures[k]))
        return textures[k]

    # Retain normal textures on the original fluted lenses. Approximate
    # transmission with tinted surfaces for the mobile renderer.
    lenses = {
        'tail': ([.56, .006, .012, 1], 1),
        'indicator': ([.95, .19, .006, 1], 1),
        'bulb': ([.52, .58, .62, .81], 2),
        'reverse': ([.63, .65, .63, 1], 1),
    }
    for name, chunks in groups.items():
        p, n, u = [np.vstack([chunk[j] for chunk in chunks]) for j in range(3)]
        offsets = np.cumsum([0] + [len(chunk[0]) for chunk in chunks[:-1]])
        indices = np.concatenate([chunk[3].ravel() + off for chunk, off in zip(chunks, offsets)])
        assert len(p) < 65536 and indices.max() < len(p)
        attrs = dict(POSITION=attr(p, 'VEC3'), NORMAL=attr(n, 'VEC3'))
        slot = 'original' if name in ('plate', 'badge', 'indicator', 'reverse') else name
        index = len(doc['materials'])
        mat = dict(name=f'district_{slot}_{index}', doubleSided=True)
        if name in lenses:
            color, k = lenses[name]
            mat.update(pbrMetallicRoughness=dict(baseColorFactor=color, metallicFactor=.24,
                                                roughnessFactor=.25),
                       normalTexture=dict(index=texture(k), scale=1.4))
            if color[3] < 1:
                mat.update(alphaMode='BLEND')
        elif name in ('plate', 'badge'):
            mat['pbrMetallicRoughness'] = dict(
                baseColorTexture=dict(index=texture(3 if name == 'plate' else 6)),
                metallicFactor=.13, roughnessFactor=.38)
            if name == 'badge':
                mat.update(alphaMode='MASK', alphaCutoff=.38)
            else:
                mat.update(normalTexture=dict(index=texture(4)))
        if 'pbrMetallicRoughness' in mat:
            attrs['TEXCOORD_0'] = attr(u, 'VEC2')
        doc['materials'].append(mat)
        doc['meshes'][0]['primitives'].append(
            dict(attributes=attrs, indices=attr(indices, 'SCALAR'), material=index))
    doc['buffers'] = [dict(byteLength=len(data))]
    binary = struct.pack('<I4s', len(data), b'BIN\0') + data
    return tool['encode'](doc, binary)


if __name__ == '__main__':
    Path('models/escort-source.glb').write_bytes(convert(sys.argv[1]))
