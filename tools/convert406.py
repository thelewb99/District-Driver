"""Prepare the unmodified Sketchfab 406 upload for Drag District with Python and NumPy.

python3 tools/convert406.py /path/to/peugeot_406_coupe_1995-2004.glb
"""
import argparse
from pathlib import Path
from collections import defaultdict
import runpy
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
util = runpy.run_path(str(ROOT / "prepare-shell.py"))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("--output", type=Path, default=ROOT / "models/406-source.glb")
args = parser.parse_args()
doc, binary = util["load"](args.source.read_bytes())
asset = doc["asset"]
if not asset["extras"]["source"].endswith("29dbad44a23f40e2bafa78335bb96c42"):
    parser.error("Expected the Peugeot 406 Coupé Sketchfab source")
if args.output.resolve() == args.source.resolve():
    parser.error("The output must be separate from the source")
asset["extras"]["modifications"] = (
    "Drag District: select one stock set of trim, remove alternate parts, "
    "align by axles, group by paint and lighting slots, quantise geometry, add plate and grille details and panel seams."
)

def array(index):
    a = doc["accessors"][index]
    v = doc["bufferViews"][a["bufferView"]]
    dtype = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
    size = a["count"] * {"VEC3":3,"SCALAR":1}[a["type"]]
    offset = v.get("byteOffset",0) + a.get("byteOffset",0) + 8
    return np.frombuffer(binary, dtype=dtype, count=size, offset=offset).reshape(-1,3)

# The source scene stacks several bumpers, seats, hoods, steering wheels,
# dashboard variants, loose light assemblies and damaged panels at once.
# Select matching stock components by node number in this specific upload.
PARTS = {
    "body": [3, 10, 15, 22, 51, 75],
    "hood": [380],
    "front": [450],
    "rear": [13],
    "mirror": [6, 18],
    "fenders": [176, 179],
    "glass": [61, 64, 66, 69, 372, 374],
    "black": [7, 11, 19, 36, 39, 49, 52, 55, 59, 63, 68, 76, 78, 120, 177, 180,
              182, 185, 186, 414, 434, 443, 444],
    "chrome": [4, 8, 16, 20, 38, 54, 378, 415],
    "lamp": [386, 419, 453],
    "reflector": [385, 418, 429],
    "amber": [387, 420],
    "lens": [382, 389, 452, 57],
    "red": [426, 428, 430, 427, 431],
    "rubber": [191, 216, 290, 304, 327, 357, 402, 411, 435, 436],
    "ceramic": [217, 291, 305, 328, 356, 384, 417],
}
groups = defaultdict(list)
seams = []
# No wheels on this shell. Align the centres of the two arch lips in the
# original Collada coordinate system, keeping one uniform scale throughout.
fit = util["alignment"](
    dict(front=[0,-1.322,.311], rear=[0,1.479,.311], up=[0,0,1]),
    [1.3225,-1.3775,.757,.314],
)
parents = {child: node for node in doc["nodes"] for child in node.get("children",[])}
for slot, nodes in PARTS.items():
    for k in nodes:
        node = doc["nodes"][k]
        prim = doc["meshes"][node["mesh"]]["primitives"][0]
        mat = fit @ np.array(parents[k].get("matrix",np.eye(4))).reshape(4,4).T
        pos = array(prim["attributes"]["POSITION"]) @ mat[:3,:3].T + mat[:3,3]
        norm = array(prim["attributes"]["NORMAL"]) @ np.linalg.inv(mat[:3,:3])
        norm /= np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-8)
        tri = array(prim["indices"])
        def add(key, faces):
            if len(faces):
                groups[key].append(np.column_stack([pos,norm])[faces])
        if k in (51,75,380):
            seams.append((k,pos,tri))
        if k == 10:
            x, y, z = pos[tri].mean(axis=1).T
            roof = (y>1.205) & (abs(x)<.682)
            sill = (y<.205) & (abs(z)<.976)
            add("body",tri[~(roof|sill)])
            add("roof",tri[roof])
            add("skirts",tri[sill])
        else:
            add(slot,tri)

# Inlaid UK-style number plates, grille ribs and separate lamp internals.
def quad(key, points):
    points = np.asarray(points)
    normal = np.cross(points[1]-points[0],points[2]-points[0])
    normal /= np.linalg.norm(normal)
    verts = np.column_stack([points,np.broadcast_to(normal,points.shape)])
    groups[key].append(verts[[[0,1,2],[2,3,0]]])

# Trace panel edges from the mesh itself. The source lacks textures for the
# panel gaps, so give each exposed perimeter a 5 mm dark reveal.
for index,points,faces in seams:
    verts, ids = np.unique(points.round(5),axis=0,return_inverse=True)
    triangles = ids.ravel()[faces]
    edges = np.concatenate([triangles[:, [i,(i+1)%3]] for i in range(3)])
    edges, count = np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
    for a,b in verts[edges[count==1]]:
        x,y,z = (a+b)/2
        if index in (51,75):
            if -.34 < z < .71 and .245 < y < .785:
                continue
            outward = np.array([np.sign(x), 0., 0.])
        else:
            if abs(x)<.69 and z<2.05:
                continue
            outward = np.array([np.sign(x)*.35,.93,.28])
        tangent = np.cross(outward,b-a)
        if np.linalg.norm(tangent)<.0001:
            continue
        across = .0026*tangent/np.linalg.norm(tangent)
        offset = .0017*outward
        quad("rubber",[a+offset+across,b+offset+across,b+offset-across,a+offset-across])

def plate(sign, y, depth):
    def face(key, xy, d):
        pts = [(sign*x,y+h,sign*(depth+d)) for x,h in xy]
        quad(key,pts)
        return pts
    def rectangle(key,w,h,d):
        return face(key,[(-w,-h),(w,-h),(w,h),(-w,h)],d)
    front = rectangle("black",.257,.056,0)
    back = rectangle("black",.256,.054,-.035)
    for a in range(4):
        quad("rubber",[front[a-1],front[a],back[a],back[a-1]])
    rectangle("porcelain" if sign>0 else "paper",.249,.050,.002)
    glyphs = {
        'D':[(0,0),(0,1),(.72,1),(1,.82),(1,.18),(.72,0),(0,0)],
        '4':[(.83,0),(.83,1),(0,.35),(1,.35)],
        '0':[(.18,0),(.0,.14),(0,.86),(.18,1),(.82,1),(1,.86),(1,.14),(.82,0),(.18,0)],
        '6':[(.94,.94),(.76,1),(.28,1),(0,.78),(0,.13),(.22,0),(.8,0),(1,.13),(1,.4),(.76,.54),(.22,.54),(0,.38)],
    }
    for i,c in enumerate("DD406"):
        strokes = np.array(glyphs[c])*[.039,.067]+[(i-2)*.056+(-.033 if i<2 else -.011),-.033]
        for p,q in zip(strokes,strokes[1:]):
            dx,dy = (q-p)/np.linalg.norm(q-p)*.005
            delta = np.array([dy,-dx])
            face("black",[p+delta,q+delta,q-delta,p-delta],.004)

plate(1,.458,2.258)
plate(-1,.556,2.228)
for i in range(4):
    y = .272+i*.028
    half = .419-.017*i
    quad("ceramic",[(-half,y,2.174),(half,y,2.174),(half,y+.006,2.174),(-half,y+.006,2.174)])

out = dict(asset=asset, extensionsUsed=["KHR_mesh_quantization"],
           extensionsRequired=["KHR_mesh_quantization"], scene=0, scenes=[dict(nodes=[0])],
           nodes=[dict(mesh=0,scale=[3,3,3])], meshes=[dict(name="406",primitives=[])],
           materials=[], bufferViews=[], accessors=[])
data = bytearray()
def append(a, component, **opts):
    view = dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes)
    acc = dict(bufferView=len(out["bufferViews"]), componentType=component,
               count=len(a), type="SCALAR" if a.ndim==1 else "VEC3", **opts)
    if a.ndim == 2:
        view.update(byteStride=a.strides[0],target=34962)
        acc.update(normalized=True)
    else:
        view.update(target=34963)
    data.extend(a.tobytes())
    data.extend(bytes(-len(data)%4))
    out["bufferViews"].append(view)
    out["accessors"].append(acc)
    return len(out["accessors"])-1

for i,(key,arrays) in enumerate(groups.items()):
    vertices = np.concatenate(arrays).reshape(-1,6)
    quant = np.rint(vertices*np.array([32767/3]*3+[127]*3)).astype("<i2")
    verts, idx = np.unique(quant,axis=0,return_inverse=True)
    idx = idx.ravel()
    pos = np.pad(verts[:,:3],((0,0),(0,1)))
    norm = np.pad(verts[:,3:].astype("i1"),((0,0),(0,1)))
    attr = dict(POSITION=append(pos,5122,min=verts[:,:3].min(0).tolist(),max=verts[:,:3].max(0).tolist()),
                NORMAL=append(norm,5120))
    ix = append(idx.astype("<u2"),5123) if len(verts)<65535 else append(idx.astype("<u4"),5125)
    out["materials"].append(dict(name=f"district_{key}_{i}",doubleSided=True))
    out["meshes"][0]["primitives"].append(dict(material=i,attributes=attr,indices=ix))
out["buffers"] = [dict(byteLength=len(data))]
args.output.write_bytes(util["encode"](out,struct.pack("<I4s",len(data),b"BIN\0")+data))
print(args.output,args.output.stat().st_size)
