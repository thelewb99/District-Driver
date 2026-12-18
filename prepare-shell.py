"""Inspect or prepare one self-contained, static GLB for the garage.

python3 prepare-shell.py source.glb
python3 prepare-shell.py source.glb --setup fit.json --out staging

Setup keys: id, author, source, license, front, rear, up, materials.
Front and rear are axle midpoints in GLTF world space. Up is a direction.
Map material indices to paint slots, 'original' (textured trim), or 'omit'
(wheels and exhaust replaced by the game). Optional 'parts' overrides by
mesh:primitive. This writes staging files only and does not change the game.
"""
import argparse
import json
import hashlib
import re
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parent
CARS = set("mustang camaro crz mini e46 clk 406 rcz laguna xk8".split())
SLOTS = set("""original omit body hood roof front rear fenders skirts spoiler
mirror glass lamp red chrome amber lens projector reflector black rubber""".split())


def load(data):
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError("Expected a GLB 2 file")
    doc = json.loads(data[20:20+length])
    binary = data[20+length:]
    n, tag = struct.unpack_from("<I4s", binary)
    if tag != b"BIN\0" or n != len(binary)-8:
        raise ValueError("Expected an embedded binary chunk")
    return doc, binary


def encode(doc, binary):
    raw = json.dumps(doc, separators=(",", ":")).encode()
    raw += b" " * (-len(raw) % 4)
    return struct.pack("<4sIII4s", b"glTF", 2, 20+len(raw)+len(binary), len(raw), b"JSON") + raw + binary


def vector(value):
    a = np.asarray(value, dtype=float)
    if a.shape != (3,) or not np.isfinite(a).all():
        raise ValueError("Expected three finite coordinates")
    return a


def unit(a):
    length = np.linalg.norm(a)
    if length < 1e-9:
        raise ValueError("Coincident wheel centres or invalid up direction")
    return a / length


def alignment(setup, axle):
    front, rear, up = [vector(setup[k]) for k in ("front", "rear", "up")]
    z = unit(front - rear)
    x = unit(np.cross(up, z))
    y = np.cross(z, x)
    # One scale for the complete vehicle. Never fit body width, length or
    # roof height independently. Bumper overhangs come from the source.
    scale = (axle[0] - axle[1]) / np.linalg.norm(front - rear)
    matrix = np.eye(4)
    matrix[:3, :3] = np.stack([x, y, z]) * scale
    matrix[:3, 3] = [0, axle[3], axle[0]] - matrix[:3, :3] @ front
    return matrix


def prepare(doc, setup, axle):
    if doc.get("skins") or doc.get("animations"):
        raise ValueError("Export a static copy first")
    if any("uri" in item for group in ("buffers", "images") for item in doc.get(group, [])):
        raise ValueError("Embed all buffers and textures")
    if set(doc.get("extensionsRequired", [])) - {"KHR_mesh_quantization", "KHR_materials_unlit"}:
        raise ValueError("Convert unsupported extensions before importing")
    for key in ("source", "author", "license"):
        if not setup[key].strip():
            raise ValueError("Missing credit: " + key)
    matrix = alignment(setup, axle)
    scene = doc["scenes"][doc.get("scene", 0)]
    nodes = doc["nodes"]
    nodes.append(dict(name="District alignment", matrix=matrix.T.flatten().tolist(), children=scene["nodes"]))
    scene["nodes"] = [len(nodes)-1]
    slots = set()
    materials = doc.get("materials", [])
    mapped = {}
    for i, mesh in enumerate(doc["meshes"]):
        for j, prim in enumerate(mesh["primitives"]):
            m = prim.get("material", -1)
            key = f"{i}:{j}"
            slot = setup.get("parts", {}).get(key, setup["materials"].get(str(m)))
            if slot not in SLOTS:
                raise ValueError(f"Assign material {m} or part {key}")
            if slot != "omit" and prim.get("mode", 4) != 4:
                raise ValueError(f"Triangulate part {key}")
            slots.add(slot)
            if (m, slot) not in mapped:
                original = materials[m] if m >= 0 else {}
                mapped[m, slot] = len(materials)
                # Keep all source UVs, textures, normals, colours and metadata.
                materials.append({**original, "name": f"district_{slot}_{len(materials)}"})
            prim["material"] = mapped[m, slot]
    doc["materials"] = materials
    if "body" not in slots:
        raise ValueError("Assign paintable body panels first")
    doc["asset"].setdefault("extras", {})["district"] = {
        k: setup[k] for k in ("source", "author", "license", "id")
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file", type=Path)
    p.add_argument("--setup", type=Path)
    p.add_argument("--out", type=Path)
    args = p.parse_args()
    doc, binary = load(args.file.read_bytes())
    if not args.setup:
        print(json.dumps(doc["asset"], indent=2))
        for i, material in enumerate(doc.get("materials", [])):
            print(i, material.get("name"), "textured" if material.get("pbrMetallicRoughness", {}).get("baseColorTexture") else "")
        for i, mesh in enumerate(doc["meshes"]):
            for j, part in enumerate(mesh["primitives"]):
                print(f"{i}:{j}", mesh.get("name"), "material", part.get("material", -1))
        return
    if not args.out:
        p.error("Set --out to a staging directory")
    setup = json.loads(args.setup.read_text())
    car = setup["id"]
    if car not in CARS:
        p.error("Unrecognised replacement car")
    text = (ROOT / "models.js").read_text()
    axle = json.loads(re.search(r"^  " + car + r": (\[[0-9., -]+\]),", text, re.M)[1])
    prepare(doc, setup, axle)
    raw = encode(doc, binary)
    args.out.mkdir(parents=True, exist_ok=True)
    output = args.out / (car + "-source.glb")
    with output.open("xb") as f:
        f.write(raw)
    entry = {key: setup[key] for key in ("source", "author", "license")}
    entry["version"] = hashlib.sha256(raw).hexdigest()[:12]
    print(json.dumps({car: entry}, indent=2))


if __name__ == "__main__":
    main()
