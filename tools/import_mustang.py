"""Prepare Pooya_dh's uploaded Ford Mustang 1965 for Revline.

Run from the repository root with python tools/import_mustang.py ../upload.
The wheelbase defines one uniform scale for the original complete body.
"""
from __future__ import annotations

import copy
import io
from pathlib import Path
import struct
import sys

import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation
from vtkmodules.util.numpy_support import numpy_to_vtk, numpy_to_vtkIdTypeArray, vtk_to_numpy
from vtkmodules.vtkCommonCore import vtkPoints
from vtkmodules.vtkCommonDataModel import vtkCellArray, vtkPolyData
from vtkmodules.vtkFiltersCore import vtkDecimatePro

from compact_source import Model, tool

# Measurements of the centres and contact patch of the source's four
# BFGoodrich tyres in glTF world space, before removing the wheel assemblies.
FRONT, REAR = .60138938, -.54122312
SCALE = 2.743 / (FRONT - REAR)
ORIGIN = np.array([0, .00948908, -.00475317])
# Separate the source tyres, rotors, rims and tailpipes from the body so
# that the game can fit its own. Drop the unseen suspension, heater core
# and under-carpet planes, which make up a large part of the original file.
EXCLUDE = {15, 99, 113, 122, 123, 124, 125, 126, 127, 128}
# The author split front/rear lighting, five dash gauges, pony emblems,
# leather and grille into separate UV atlases. Several reuse the same pixels.
TEXTURES = {7: 0, 12: 1, 15: 2, 17: 3, 22: 4, 26: 4, 29: 4, 30: 4,
            34: 8, 35: 9, 36: 9, 37: 9, 38: 9, 39: 9, 46: 16}
MATERIALS = {
    0: "alloy", 1: "black", 2: "rubber", 3: "body", 4: "stripebody",
    5: "reflector", 6: "black", 7: "original", 8: "glass", 9: "black",
    10: "chrome", 12: "tail", 13: "red", 14: "black", 15: "original",
    16: "black", 17: "original", 18: "lamp", 19: "graphite", 20: "alloy",
    21: "amber", 22: "bulb", 23: "rubber", 24: "original", 25: "rubber",
    26: "bulb", 27: "lamp", 28: "graphite", 29: "bulb", 30: "bulb",
    31: "lamp", 32: "graphite", 33: "alloy", 34: "original", 35: "original",
    36: "original", 37: "original", 38: "original", 39: "original",
    40: "rubber", 46: "original", 47: "graphite",
}


def world_meshes(doc, index, parent):
    """Walk all instances with the full Sketchfab root transform."""
    node = doc["nodes"][index]
    if "matrix" in node:
        local = np.array(node["matrix"]).reshape(4, 4).T
    else:
        local = np.eye(4)
        local[:3, :3] = Rotation.from_quat(node.get("rotation", [0, 0, 0, 1])).as_matrix() @ np.diag(node.get("scale", [1] * 3))
        local[:3, 3] = node.get("translation", [0] * 3)
    matrix = parent @ local
    if "mesh" in node:
        yield node["mesh"], matrix
    for child in node.get("children", []):
        yield from world_meshes(doc, child, matrix)


def assign(i, mat, centres):
    """Split panels by the artist's mesh groups and their local seams."""
    x, y, z = centres.T
    out = np.full(len(x), MATERIALS[mat], dtype="<U16")
    if i in (9, 10):
        out[:] = "hood" if i == 9 else "stripehood"
    elif i in (29, 30, 42):
        out[:] = "stripefront" if i == 30 else "front"
    elif i in (66, 67):
        out[:] = "rear" if i == 66 else "striperear"
    elif i in (60, 61):
        prefix = "" if i == 60 else "stripe"
        out[y > .51] = prefix + "roof"
        out[z > .82] = prefix + "front"
        out[(abs(x) > .29) & (y < .14) & (abs(z) < .38)] = "skirts"
        out[(abs(x) > .32) & (z > .41) & (z < .78)] = "fenders"
    elif i in (2, 64):
        out[abs(x) > .31] = "fenders"
    elif i in (25, 26):
        out[:] = "mirror" if i == 25 else "mirrorglass"
    elif i in (41, 83):
        out[:] = "lens"
    elif i == 76:
        out[:] = "tail"
    return out


# Only reduce the upholstery and steering wheel. Keep every triangle on
# the badges, grille, glass and painted exterior from the supplied model.
INTERIOR = {56: .72, 90: .52, 91: .52}


def simplify_interior(pos, normal, faces, reduction):
    mesh = vtkPolyData()
    points = vtkPoints()
    points.SetData(numpy_to_vtk(np.ascontiguousarray(pos), deep=True))
    mesh.SetPoints(points)
    mesh.GetPointData().SetNormals(numpy_to_vtk(np.ascontiguousarray(normal), deep=True))
    cells = vtkCellArray()
    cells.SetData(3, numpy_to_vtkIdTypeArray(faces.astype(np.int64).ravel(), deep=True))
    mesh.SetPolys(cells)
    dec = vtkDecimatePro()
    dec.SetInputData(mesh)
    dec.SetTargetReduction(reduction)
    dec.PreserveTopologyOn()
    dec.SplittingOff()
    dec.Update()
    out = dec.GetOutput()
    p = vtk_to_numpy(out.GetPoints().GetData())
    n = vtk_to_numpy(out.GetPointData().GetNormals())
    f = vtk_to_numpy(out.GetPolys().GetConnectivityArray()).reshape(-1, 3)
    return p, n, f


def chunks(obj):
    doc = obj.doc
    groups = {}
    for root in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        for i, matrix in world_meshes(doc, root, np.eye(4)):
            if i in EXCLUDE:
                continue
            prim, = doc["meshes"][i]["primitives"]
            attrs = prim["attributes"]
            mat = prim["material"]
            pos = obj.accessor(attrs["POSITION"]) @ matrix[:3, :3].T + matrix[:3, 3]
            normal = obj.accessor(attrs["NORMAL"]) @ np.linalg.inv(matrix[:3, :3])
            normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
            uv = obj.accessor(attrs["TEXCOORD_0"])
            faces = obj.accessor(prim["indices"]).reshape(-1, 3)
            if i in INTERIOR:
                pos, normal, faces = simplify_interior(pos, normal, faces, INTERIOR[i])
                # The three interior pieces use untextured finishes.
                uv = np.zeros((len(pos), 2))
            roles = assign(i, mat, pos[faces].mean(axis=1))
            pos = (pos - ORIGIN) * SCALE
            for role in np.unique(roles):
                used, idx = np.unique(faces[roles == role], return_inverse=True)
                source = mat if role in {"original", "bulb", "tail"} else None
                key = (str(role), TEXTURES.get(source))
                groups.setdefault(key, []).append((pos[used], normal[used], uv[used], idx.ravel()))
    return groups


def convert(path):
    obj = Model(path)
    assert obj.doc["asset"]["extras"]["source"].endswith("5f4e3965f79540a9888b5d05acea5943")
    raw = bytearray()
    doc = dict(asset=copy.deepcopy(obj.doc["asset"]), scene=0,
               scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, scale=[3.] * 3)],
               meshes=[dict(primitives=[])], images=[], textures=[], bufferViews=[],
               accessors=[], materials=[], extensionsUsed=["KHR_mesh_quantization"],
               extensionsRequired=["KHR_mesh_quantization"])
    doc["asset"]["extras"]["modifications"] = (
        "Uniform axle alignment, removal of running gear and hidden details, interior simplification, "
        "paint and lamp slots, compressed textures and quantized geometry.")
    def view(buf, stride=None):
        rec = dict(buffer=0, byteOffset=len(raw), byteLength=len(buf))
        if stride:
            rec.update(byteStride=stride, target=34962)
        raw.extend(buf)
        raw.extend(bytes(-len(raw) % 4))
        doc["bufferViews"].append(rec)
        return len(doc["bufferViews"]) - 1

    def attr(data, component, kind, stride=None):
        rec = dict(bufferView=view(data.tobytes(), stride), type=kind, count=len(data),
                   componentType=component)
        if stride:
            rec.update(normalized=True, min=data[:, :3].min(0).tolist(), max=data[:, :3].max(0).tolist())
        doc["accessors"].append(rec)
        return len(doc["accessors"]) - 1

    textures = {}
    for (role, tex), pieces in chunks(obj).items():
        pos, normal, uv = [np.vstack([c[j] for c in pieces]) for j in range(3)]
        offsets = np.cumsum([0] + [len(c[0]) for c in pieces])
        indices = np.concatenate([c[3] + z for c, z in zip(pieces, offsets)])
        # Store positions to 0.092 mm precision, with signed normalized
        # 8-bit normals. Pad each vector to a four-byte boundary for WebGL.
        p = np.pad(np.rint(pos * (32767 / 3)).astype("<i2"), ((0, 0), (0, 1)))
        n = np.pad(np.rint(normal * 127).astype("i1"), ((0, 0), (0, 1)))
        if tex is None:
            _, unique, back = np.unique(np.hstack([p, n]), axis=0, return_index=True, return_inverse=True)
            p, n, indices = p[unique], n[unique], back.ravel()[indices]
        assert len(p) < 65536
        attributes = dict(POSITION=attr(p, 5122, "VEC3", 8), NORMAL=attr(n, 5120, "VEC3", 4))
        m = len(doc["materials"])
        material = dict(name=f"district_{role}_{m}", doubleSided=True)
        if tex is not None:
            if tex not in textures:
                img = Image.fromarray(obj.images[tex]).convert("RGB")
                img.thumbnail((512, 512), Image.Resampling.LANCZOS)
                out = io.BytesIO()
                img.save(out, "JPEG", quality=90, optimize=True)
                textures[tex] = len(doc["images"])
                doc["images"].append(dict(bufferView=view(out.getvalue()), mimeType="image/jpeg"))
                doc["textures"].append(dict(source=textures[tex]))
            if uv.min() >= 0 and uv.max() <= 1:
                attributes["TEXCOORD_0"] = attr(np.rint(uv * 65535).astype("<u2"), 5123, "VEC2", 4)
            else:
                attributes["TEXCOORD_0"] = attr(uv.astype("<f4"), 5126, "VEC2")
            material["pbrMetallicRoughness"] = dict(
                baseColorTexture=dict(index=textures[tex]), metallicFactor=.4 if tex == 16 else .1,
                roughnessFactor=.15 if role in ("bulb", "tail") else .39)
        elif role == "original":
            material["pbrMetallicRoughness"] = copy.deepcopy(obj.doc["materials"][24]["pbrMetallicRoughness"])
        doc["materials"].append(material)
        doc["meshes"][0]["primitives"].append(dict(
            attributes=attributes, indices=attr(indices.astype("<u2"), 5123, "SCALAR"), material=m))
    doc["buffers"] = [dict(byteLength=len(raw))]
    return tool["encode"](doc, struct.pack("<I4s", len(raw), b"BIN\0") + raw)


if __name__ == "__main__":
    output = Path("models/mustang-source.glb")
    result = convert(Path(sys.argv[1]) / "ford_mustang_1965.glb")
    output.write_bytes(result)
    print(output, len(result))
