"""Convert Mona x Supercars' supplied F56 LCI2 GLB into a Revline shell.

Run python tools/import_mini.py ../upload/mini_cooper_s_facelift.glb
from the game directory. Keep the source mesh, trim, UVs and cabin.
"""
import copy
import hashlib
import io
from pathlib import Path
import struct
import sys

import numpy as np
from PIL import Image

from compact_source import Model, islands, tool

# The source has separate meshes for the front and rear wheel assemblies.
# These and the pair of exhaust mouths are replaced by mechanical game parts.
WHEELS = {*range(51, 61), 119, 120, 173, 174, 175, 176}
EXHAUST = {107, 156}
# Transparent authoring helpers have no visible surface.
HIDDEN = {99, 113}
SLOT = {
    0: "black", 1: "lens", 2: "chrome", 3: "roof", 4: "original",
    5: "original", 6: "rubber", 7: "bulb", 8: "black", 9: "body",
    10: "chrome", 11: "black", 12: "original", 18: "original",
    19: "original", 20: "original", 21: "original", 22: "original",
    23: "original", 24: "original", 26: "black", 27: "original",
    28: "original", 30: "original", 31: "tail", 32: "glass"
}
# Indices refer to the particular LCI2 upload named above. Chrome and
# reflective details stay distinct from paint, including the original badges.
PANELS = {
    5: "mirror", 6: "mirror_arm", 16: "mirror_glass",
    9: "mini_sill", 17: "mini_arch", 30: "mini_arch",
    14: "fenders", 39: "fenders", 41: "rear",
    45: "front", 61: "front", 163: "front",
    157: "hood", 158: "hood", 109: "roof", 115: "factory_roof",
    126: "stripehood", 127: "stripehood",
    12: "reflector", 27: "graphite", 91: "reflector",
}


def geometry(src):
    # Carry the hierarchy through the source root and each mesh's transform.
    groups = {}
    def visit(i, world):
        node = src.doc["nodes"][i]
        assert not any(k in node for k in ("rotation", "translation", "scale"))
        transform = world @ np.asarray(node.get("matrix", np.eye(4))).reshape(4, 4).T
        for child in node.get("children", []):
            visit(child, transform)
        if "mesh" not in node:
            return
        index = node["mesh"]
        part, = src.doc["meshes"][index]["primitives"]
        attrs = part["attributes"]
        pos = src.accessor(attrs["POSITION"]) @ transform[:3, :3].T + transform[:3, 3]
        norm = src.accessor(attrs["NORMAL"]) @ np.linalg.inv(transform[:3, :3])
        norm /= np.maximum(np.linalg.norm(norm, axis=1)[:, None], 1e-10)
        uv = src.accessor(attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else None
        tris = src.accessor(part["indices"]).reshape(-1, 3)
        if np.linalg.det(transform[:3, :3]) < 0:
            tris = tris[:, ::-1]
        groups[index] = (pos, norm, uv, tris, part["material"])
    for node in src.doc["scenes"][src.doc.get("scene", 0)]["nodes"]:
        visit(node, np.eye(4))
    return groups


def convert(path):
    src = Model(path)
    assert len(src.doc["meshes"]) == 177 and src.doc["nodes"][2]["name"] == "MiniCooper_F56_LCI_02_"
    parts = geometry(src)
    # The original faces down -X with +Y vertical. Align using the centres
    # of its own tyres and ONE wheelbase-based scale, including overhangs.
    left = parts[57][0]
    back = parts[51][0]
    xf, xr = ((a[:, 0].max() + a[:, 0].min()) * .5 for a in (left, back))
    scale = 2.495 / (xr - xf)
    bbox = np.vstack([g[0] for i, g in parts.items() if i != 63])  # roof without radio aerial
    cx = (bbox[:, 0].min() + bbox[:, 0].max()) * .5
    tyre = left[left[:, 2] > 0]
    track = (tyre[:, 2].min() + tyre[:, 2].max()) * scale * .5
    radius = np.ptp(tyre[:, 1]) * scale * .5
    fit = [(cx - xf) * scale, (cx - xr) * scale, track, radius]
    print("fit", np.round(fit, 5).tolist())
    print("body", np.round(np.ptp(bbox, axis=0) * scale, 4).tolist(), "width with arches", np.ptp(parts[17][0][:, 2]) * scale)
    rotation = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])
    fragments = {}
    for i, (pos, norm, uv, tris, material) in sorted(parts.items()):
        if i in WHEELS | EXHAUST | HIDDEN:
            continue
        p = (pos - [cx, tyre[:, 1].min(), 0]) @ rotation.T * scale
        n = norm @ rotation.T
        role = PANELS.get(i, SLOT[material])
        if i == 26:
            # In each headlight the narrow channel around the projector is
            # one island. Illuminate that ring and keep its backing dark.
            groups = islands(pos, tris)
            ring = np.bincount(groups)[groups] == 56
            assert ring.sum() == 112
            for mask, key in ((ring, ("bulb", 7)), (~ring, ("black", None))):
                subset, ids = np.unique(tris[mask].ravel(), return_inverse=True)
                fragments.setdefault(key, []).append((p[subset], n[subset], None, ids))
            continue
        # Imported materials retain texture/lighting. Other parts share the
        # runtime paint, chrome and glass palettes for user customisation.
        key = (role, material if role in ("original", "tail", "bulb") else None)
        fragments.setdefault(key, []).append((p, n, uv, tris))
    raw = bytearray()
    out = dict(asset=copy.deepcopy(src.doc["asset"]), scene=0, scenes=[dict(nodes=[0])],
               nodes=[dict(name="F56 LCI2", mesh=0, scale=[2, 2, 2])],
               meshes=[dict(primitives=[])], materials=[], images=[], textures=[],
               bufferViews=[], accessors=[], extensionsUsed=["KHR_mesh_quantization"],
               extensionsRequired=["KHR_mesh_quantization"])
    out["asset"]["extras"]["modifications"] = (
        "Revline. Aligned by tyre centres. Replaced wheels and exhaust mouths. "
        "Grouped paint, glazing, arch trim and lamps. Packed normals, positions and interior textures."
    )
    def view(data, **kwargs):
        at = len(raw)
        raw.extend(data)
        raw.extend(bytes(-len(raw) % 4))
        out["bufferViews"].append(dict(buffer=0, byteOffset=at, byteLength=len(data), **kwargs))
        return len(out["bufferViews"]) - 1

    def attr(data, kind):
        if kind == "VEC3":
            # The GLB loader expands these normals and positions before the
            # game applies any body kit. A 4th padding short aligns each row.
            packed = np.rint(np.clip(data, -1, 1) * 32767).astype("<i2")
            padded = np.pad(packed, ((0, 0), (0, 1)))
            a = dict(componentType=5122, normalized=True,
                     bufferView=view(padded.tobytes(), target=34962, byteStride=8),
                     min=packed.min(0).tolist(), max=packed.max(0).tolist())
        elif kind == "VEC2":
            a = dict(componentType=5126, bufferView=view(data.astype("<f4").tobytes(), target=34962))
        else:
            assert data.max() < 65535
            a = dict(componentType=5123, bufferView=view(data.astype("<u2").tobytes(), target=34963))
        out["accessors"].append(dict(type=kind, count=len(data), **a))
        return len(out["accessors"]) - 1

    for (role, source_mat), batch in fragments.items():
        p = np.vstack([row[0] for row in batch])
        assert np.abs(p).max() < 2
        n = np.vstack([row[1] for row in batch])
        offsets = np.cumsum([0] + [len(row[0]) for row in batch[:-1]])
        ix = np.concatenate([row[3].ravel() + offset for row, offset in zip(batch, offsets)])
        attrs = dict(POSITION=attr(p / 2, "VEC3"), NORMAL=attr(n, "VEC3"))
        m = len(out["materials"])
        mat = dict(name=f"district_{role}_{m}", doubleSided=True)
        if source_mat is not None:
            original = src.doc["materials"][source_mat]
            surface = copy.deepcopy(original["pbrMetallicRoughness"])
            if "baseColorTexture" in surface:
                uv = np.vstack([row[2] for row in batch])
                attrs["TEXCOORD_0"] = attr(uv, "VEC2")
                ii = src.doc["textures"][surface["baseColorTexture"]["index"]]["source"]
                image = Image.fromarray(src.images[ii]).convert("RGB")
                size = 1024 if ii in (1, 2) else 512
                image.thumbnail((size, size), Image.Resampling.LANCZOS)
                b = io.BytesIO()
                image.save(b, format="JPEG", quality=91 if ii == 1 else 85, optimize=True)
                surface["baseColorTexture"]["index"] = len(out["textures"])
                out["textures"].append(dict(source=len(out["images"])))
                out["images"].append(dict(mimeType="image/jpeg", bufferView=view(b.getvalue())))
            if source_mat == 5:
                surface.update(baseColorFactor=[.52, .003, .008, .52], metallicFactor=.1, roughnessFactor=.19)
                mat.update(alphaMode="BLEND", doubleSided=False)
            elif source_mat == 4:
                surface.update(baseColorFactor=[.85, .85, .85, .68], metallicFactor=.33, roughnessFactor=.18)
                mat.update(alphaMode="BLEND", doubleSided=False)
            elif source_mat == 7:
                surface.update(baseColorFactor=[.72, .83, 1, 1], metallicFactor=.58, roughnessFactor=.15)
            elif source_mat == 31:
                surface.update(baseColorFactor=[.96, .026, .004, 1], metallicFactor=.23, roughnessFactor=.18)
            elif source_mat == 28:
                surface.update(baseColorFactor=[.008, .012, .02, 1], metallicFactor=.4, roughnessFactor=.1)
            mat["pbrMetallicRoughness"] = surface
        out["materials"].append(mat)
        out["meshes"][0]["primitives"].append(dict(attributes=attrs, indices=attr(ix, "SCALAR"), material=m))
    out["buffers"] = [dict(byteLength=len(raw))]
    return tool["encode"](out, struct.pack("<I4s", len(raw), b"BIN\0") + raw)


if __name__ == "__main__":
    data = convert(Path(sys.argv[1]))
    dest = Path("models/mini-source.glb")
    dest.write_bytes(data)
    print(dest, len(data), hashlib.sha256(data).hexdigest()[:12])
