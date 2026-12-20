"""Prepare Ddiaz Design's uploaded 2008 Aston Martin V8 Vantage N400.

From the game root run python tools/import_vantage.py ../upload
"""
import copy
import struct
import sys
from pathlib import Path

import numpy as np

from compact_source import Model, islands, tool

FILE = "2008_aston_martin_v8_vantage_n400.glb"
# Body-local coordinates are metres with the nose pointing +Z. The Sketchfab
# wrapper rotates to Z-up and back again and applies an extra 0.01 scale.
# Centre the measured bumper extremities, retaining tyre ground at Y=0.
CENTRE_Z = (2.1711 - 2.2092) / 2
# Wheel castings, discs, calipers, sidewalls and treads are fitted in game.
WHEELS = set(range(23, 35)) | set(range(42, 50))
SLOTS = {
    0: "black", 1: "glass", 3: "lens", 4: "body", 6: "hood", 9: "rear",
    11: "black", 12: "glass", 14: "body", 16: "tail", 21: "front",
    35: "mirror", 36: "mirror_arm", 37: "mirror_glass",
    38: "mirror", 39: "mirror_arm", 40: "mirror_glass",
    41: "bulb", 61: "lens", 67: "reflector",
}


def panels(i, pos, triangles):
    """Split the authored geometry at panel seams and lamp housings."""
    slots = np.full(len(triangles), SLOTS.get(i, "original"), dtype="<U16")
    if i == 4:
        patch = islands(pos, triangles)
        x, y, z = pos[triangles].mean(axis=1).T
        slots[patch == 2] = "roof"
        slots[np.isin(patch, [7, 8, 9, 10, 11, 15, 18, 19])] = "front"
        sides = np.isin(patch, [1, 14, 32])
        slots[sides & (y < .295) & (abs(z) < .945)] = "skirts"
        slots[sides & (abs(x) > .724) & (abs(z) > .907)
              & (abs(z) < 1.747) & (y < .84)] = "fenders"
    elif i == 17:
        # Leave the bumper bezels and silencer. Replace only the twin pipes
        # and the two dark end caps behind them with the live exhaust system.
        slots[np.isin(islands(pos, triangles), [183, 186, 189, 190])] = "omit"
    elif i == 41:
        slots[pos[triangles[:, 0], 2] < 0] = "tail"
    return slots


def convert(path):
    obj = Model(path)
    src = obj.doc
    asset = copy.deepcopy(src["asset"])
    if (not asset["extras"]["source"].endswith("1a4f1d69b2a94c6783b40721a250d36b")
            or len(src["meshes"]) != 69):
        raise ValueError("Expected the uploaded Vantage N400 by Ddiaz Design")
    asset["extras"]["modifications"] = (
        "Centred in metres. Separated paint, mirrors and lamps for Revline. "
        "Removed wheel assemblies and exhaust tips for live game parts. "
        "Retained body, engine, cockpit, badges and original UV atlases.")
    groups = {}
    for i, mesh in enumerate(src["meshes"]):
        if i in WHEELS:
            continue
        p, n, uv, tris, _ = obj.extract(i)
        source = mesh["primitives"][0]["material"]
        roles = panels(i, p, tris)
        for role in np.unique(roles):
            if role == "omit":
                continue
            used, index = np.unique(tris[roles == role], return_inverse=True)
            parts = groups.setdefault((str(role), source), [])
            parts.append((p[used] - [0, 0, CENTRE_Z], n[used], uv[used], index.ravel()))

    raw = bytearray()
    primitives = []
    out = dict(asset=asset, scenes=[dict(nodes=[0])], scene=0, nodes=[dict(mesh=0)],
               meshes=[dict(primitives=primitives)], materials=[], images=[],
               textures=[], accessors=[], bufferViews=[])

    def view(data):
        start = len(raw)
        raw.extend(data)
        raw.extend(bytes(-len(raw) % 4))
        out["bufferViews"].append(dict(buffer=0, byteOffset=start, byteLength=len(data)))
        return len(out["bufferViews"]) - 1

    def attr(data, kind):
        index = kind == "SCALAR"
        a = np.asarray(data, dtype="<u2" if index else "<f4")
        info = dict(bufferView=view(a.tobytes()), type=kind, count=len(a),
                    componentType=5123 if index else 5126)
        if kind == "VEC3":
            info.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        out["accessors"].append(info)
        return len(out["accessors"]) - 1

    saved = {}

    def texture(ref):
        k = src["textures"][ref["index"]]["source"]
        if k not in saved:
            image = src["images"][k]
            saved[k] = len(out["textures"])
            out["images"].append(dict(mimeType=image["mimeType"],
                                      bufferView=view(obj.getview(image["bufferView"]))))
            out["textures"].append(dict(source=saved[k]))
        return {**ref, "index": saved[k]}

    for (role, source), chunks in groups.items():
        p, n, uv = [np.vstack([chunk[j] for chunk in chunks]) for j in range(3)]
        assert len(p) < 65536
        offsets = np.cumsum([0] + [len(chunk[0]) for chunk in chunks[:-1]])
        indices = np.concatenate([chunk[3] + off for chunk, off in zip(chunks, offsets)])
        attrs = dict(POSITION=attr(p, "VEC3"), NORMAL=attr(n, "VEC3"))
        number = len(out["materials"])
        mat = dict(name=f"district_{role}_{number}", doubleSided=True)
        original = src["materials"][source]
        pbr = copy.deepcopy(original["pbrMetallicRoughness"])
        for key in ("baseColorTexture", "metallicRoughnessTexture"):
            if key in pbr:
                pbr[key] = texture(pbr[key])
        mat["pbrMetallicRoughness"] = pbr
        if source == 2:
            mat.update(alphaMode="MASK", alphaCutoff=.4)
        elif original.get("alphaMode") == "BLEND":
            mat["alphaMode"] = "BLEND"
        # Keep the original normal maps on the badges, optics and dash.
        # Leather grain and carpet microdetail are hidden by tinted glass.
        if source in (2, 6, 16, 19, 24, 27):
            mat["normalTexture"] = texture(original["normalTexture"])
        if source == 6:
            mat["emissiveFactor"] = original["emissiveFactor"]
            mat["emissiveTexture"] = texture(original["emissiveTexture"])
        if "baseColorTexture" in pbr or "normalTexture" in mat:
            attrs["TEXCOORD_0"] = attr(uv, "VEC2")
        out["materials"].append(mat)
        primitives.append(dict(attributes=attrs, indices=attr(indices, "SCALAR"), material=number))

    out["buffers"] = [dict(byteLength=len(raw))]
    return tool["encode"](out, struct.pack("<I4s", len(raw), b"BIN\0") + raw)


if __name__ == "__main__":
    Path("models/vantage-source.glb").write_bytes(convert(Path(sys.argv[1]) / FILE))
