"""Convert the uploaded 2014 Z/28 with its original UV atlases.
Run from the game root: python tools/import_camaro.py <directory containing GLB>
"""
import copy
import struct
import sys
from pathlib import Path

import numpy as np

from compact_source import Model, islands, src_alpha, tool

# Mesh indices 0..199 contain the four detailed wheel assemblies. Mesh 200
# is the quad exhaust. The game supplies both sets of parts dynamically.
SLOTS = {
    201: 'original', 202: 'original', 203: 'original', 204: 'glass',
    205: 'bulb', 206: 'rubber', 207: 'mirror_glass', 208: 'rubber',
    209: 'black', 210: 'original', 211: 'bulb', 212: 'black',
    213: 'original', 214: 'rubber', 215: 'body', 216: 'black'
}

# Connected patches within the car paint mesh, identified on the original
# file. Use entire patches to avoid arbitrary material seams on curved parts.
PAINT = {
    'front': (22, 23, 26), 'rear': (31,), 'hood': (50, 51),
    'fenders': (34, 35, 36, 37, 43, 44), 'skirts': (160, 161),
    'roof': (150,), 'mirror': (145, 146, 147, 148, 149)
}


def convert(path):
    obj = Model(path)
    if (obj.doc['asset']['extras']['title'] != '2014 Chevrolet Camaro Z/28'
            or len(obj.doc['meshes']) != 217):
        raise ValueError('Expected the 2014 Camaro Z/28 by Ddiaz Design')
    # Body nodes all use the same stock rake. The source is already in
    # metres; translate the front and rear extremities about z = 0.
    rotation = np.array(obj.doc['nodes'][436]['matrix']).reshape(4, 4).T[:3, :3]
    groups = {}
    for i, role in SLOTS.items():
        p, n, u, t, k = obj.extract(i)
        p = p @ rotation.T + [0, 0, 0.0535547284]
        n = n @ rotation.T
        slots = np.full(len(t), role, dtype='<U12')
        if i == 204:
            slots[np.abs(p[t[:, 0], 2]) > 1.9] = 'lens'
        elif i == 208:
            # Keep the mirror surround and arm removable with its paint shell.
            patches = islands(p, t)
            slots[np.isin(patches, (19, 22))] = 'mirror_back'
            slots[np.isin(patches, (17, 18, 20, 21, 23, 24, 25))] = 'mirror_arm'
        elif i == 211:
            # Separate reflectors from the emitters. Lighting the entire
            # white atlas would make the headlight housings glow too.
            patches = islands(p, t)
            slots[:] = 'housing'
            slots[np.isin(patches, (764, 766, 798, 800))] = 'bulb'
            slots[np.isin(patches, (739, 746, 770, 775, 780, 804))] = 'projector'
            slots[np.isin(patches, (747, 782, 809, 810))] = 'amber'
            slots[p[t[:, 0], 2] < 0] = 'ruby'
            slots[np.isin(patches, (450, 735))] = 'reverse'
            slots[np.isin(patches, (322, 323, 543, 600, 805, 807, 811))] = 'tail'
        elif i == 212:
            slots[np.isin(islands(p, t), (1, 2, 3))] = 'spoiler'
        elif i == 215:
            patches = islands(p, t)
            for section, ids in PAINT.items():
                slots[np.isin(patches, ids)] = section
        for section in np.unique(slots):
            used, idx = np.unique(t[slots == section], return_inverse=True)
            # Keep the tinted layers on the original front and rear optics.
            tint = i if i in (202, 203) else None
            if section in ('housing', 'ruby', 'reverse'):
                tint, section = section, 'original'
            texture = k if section in ('original', 'bulb', 'tail') else None
            groups.setdefault((section, texture, tint), []).append((p[used], n[used], u[used], idx.ravel()))
    raw=bytearray()
    out=dict(asset=copy.deepcopy(obj.doc['asset']),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],
             meshes=[dict(primitives=[])],images=[],textures=[],bufferViews=[],accessors=[],materials=[])
    out['asset']['extras']['modifications']='Aligned to game axles with a single scale. Separated paint, lamp and trim regions. Replaced wheels and exhaust. Retained original cabin, lighting, engine and badge atlases.'
    def view(data):
        at=len(raw)
        raw.extend(data)
        raw.extend(bytes(-len(raw)%4))
        out['bufferViews'].append(dict(buffer=0,byteOffset=at,byteLength=len(data)))
        return len(out['bufferViews'])-1
    def attr(a,typ):
        dat=np.asarray(a,dtype='<u2' if typ=='SCALAR' else '<f4')
        rec=dict(bufferView=view(dat.tobytes()),type=typ,count=len(dat),componentType=5123 if typ=='SCALAR' else 5126)
        if typ=='VEC3':
            rec.update(min=dat.min(0).tolist(),max=dat.max(0).tolist())
        out['accessors'].append(rec)
        return len(out['accessors'])-1
    tex={}
    for (role,k,tint),chunks in groups.items():
        p,n,u=[np.vstack([a[j] for a in chunks]) for j in range(3)]
        indices=np.concatenate([a[3]+offset for a,offset in zip(chunks,np.cumsum([0]+[len(c[0]) for c in chunks]))])
        assert len(p)<65536
        attributes=dict(POSITION=attr(p,'VEC3'),NORMAL=attr(n,'VEC3'))
        m=len(out['materials'])
        mat=dict(name=f'district_{role}_{m}',doubleSided=True)
        if tint in (202, 203):
            mat.update(alphaMode="BLEND", doubleSided=False,
                       pbrMetallicRoughness=copy.deepcopy(obj.doc["materials"][tint-195]["pbrMetallicRoughness"]))
            mat['pbrMetallicRoughness']['baseColorFactor'][3] = .46
        elif k is not None:
            if k not in tex:
                tex[k]=len(out['images'])
                src=obj.doc['images'][k]
                out['images'].append(dict(mimeType=src['mimeType'],bufferView=view(obj.getview(src['bufferView']))))
                out['textures'].append(dict(source=tex[k]))
            attributes['TEXCOORD_0']=attr(u,'VEC2')
            mat['pbrMetallicRoughness']=dict(baseColorTexture=dict(index=tex[k]),metallicFactor=.11,roughnessFactor=.42 if role=='original' else .2)
            if k == 9:
                factors = {'housing': [.022, .027, .032, 1],
                           'ruby': [.24, .003, .006, 1], 'reverse': [.42, .45, .48, 1],
                           'tail': [.84, .012, .018, 1], 'bulb': [.26, .27, .28, 1]}
                mat['pbrMetallicRoughness'].update(baseColorFactor=factors[tint or role],
                                                   metallicFactor=.42, roughnessFactor=.26)
            if src_alpha(obj,k):
                mat.update(alphaMode='MASK',alphaCutoff=.4)
        out['materials'].append(mat)
        out['meshes'][0]['primitives'].append(dict(attributes=attributes,indices=attr(indices,'SCALAR'),material=m))
    out['buffers']=[dict(byteLength=len(raw))]
    return tool['encode'](out,struct.pack('<I4s',len(raw),b'BIN\0')+raw)

if __name__ == '__main__':
    source = Path(sys.argv[1]) / '2014_chevrolet_camaro_z28.glb'
    Path('models/camaro-source.glb').write_bytes(convert(source))
