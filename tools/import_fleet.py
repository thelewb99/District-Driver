"""Convert the supplied Revline car meshes into mobile GLBs.
Run from the game root with python tools/import_fleet.py ../upload [id ...].
Requires numpy, scipy, pillow and meshoptimizer==0.2.30a0.
"""
import copy
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image
from compact_source import Model, islands, tool

FILES = {
    "rs4": "2020_audi_rs4_avant.glb",
    "trx": "2021_ram_1500_trx.glb",
    "rs3": "2023_audi_rs3_sedan_performance.glb",
    "m3touring": "2023_bmw_m3_touring.glb",
    "gt3rs": "2023_porsche_911_gt3_rs_2.7_carrera_tribute_992.glb",
    "temerario": "2025_lamborghini_temerario.glb",
    "lc500": "2025_lexus_lc_500.glb",
    "golfr": "2025_volkswagen_golf_r.glb",
    "trackhawk": "jeep_grand_cherokee_trackhawk.glb",
    "v12vantage": "2010_aston_martin_v12_vantage.glb",
    "f12": "2013_ferrari_f12_berlinetta.glb",
    "812": "2018_ferrari_812_superfast.glb",
}


class Source(Model):
    """Some uploads end inside trailing ancillary textures.
    Check geometry bounds strictly. Only read complete image streams.
    """
    def __init__(self, car, folder=Path("../upload")):
        data = (Path(folder) / FILES[car]).read_bytes()
        magic, version, _, size, chunk = struct.unpack_from("<4sIII4s", data)
        if (magic, version, chunk) != (b"glTF", 2, b"JSON"):
            raise ValueError(f"{car}: expected an uncompressed GLB 2 asset")
        self.doc = json.loads(data[20:20+size])
        self.bin = memoryview(data)[20+size:]
        self.car = car
        self.meshes = []
        for root in self.doc["scenes"][self.doc.get("scene", 0)]["nodes"]:
            self.walk(root, np.eye(4))

    def walk(self, index, parent):
        node = self.doc["nodes"][index]
        if "matrix" in node:
            transform = np.array(node["matrix"]).reshape(4, 4).T
        else:
            transform = np.eye(4)
            transform[:3, 3] = node.get("translation", [0, 0, 0])
            transform[:3, :3] = Rotation.from_quat(node.get("rotation", [0, 0, 0, 1])).as_matrix() * node.get("scale", [1, 1, 1])
        world = parent @ transform
        if "mesh" in node:
            for prim in self.doc["meshes"][node["mesh"]]["primitives"]:
                attrs = prim["attributes"]
                mat = prim["material"]
                pos = self.accessor(attrs["POSITION"]) @ world[:3, :3].T + world[:3, 3]
                norm = self.accessor(attrs["NORMAL"]) @ np.linalg.inv(world[:3, :3])
                norm /= np.maximum(1e-12, np.linalg.norm(norm, axis=1, keepdims=True))
                uv = self.accessor(attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else np.zeros((len(pos), 2))
                tris = self.accessor(prim["indices"]).reshape(-1, 3)
                if np.linalg.det(world[:3, :3]) < 0:
                    tris = tris[:, ::-1]
                self.meshes.append((mat, pos, norm, uv, tris))
        for child in node.get("children", []):
            self.walk(child, world)

# Complete wheel materials and one representative tyre material per vehicle.
WHEELS = {
    "v12vantage": (10, 11, 12, 13), "f12": (10, 11), "812": (19,),
    "rs4": (1, 0, 2, 3, 13), "trx": (24, 25), "rs3": (3, 0, 1, 2),
    "m3touring": (18, 19, 20), "gt3rs": (21, 22), "temerario": (24, 23),
    "lc500": (24, 27, 33, 36), "golfr": (11, 0), "trackhawk": (40, 4, 11, 24, 25),
}

# Units to metres. Final two numbers are source road height and centre of
# the measured bumper extremities, in metres after scaling the model.
TRANSFORM = {
    "v12vantage": (100, -.0023, 0), "f12": (100, -.0254, .0068), "812": (100, -.016, -.02045),
    "rs4": (100, -.2436, -.0119), "trx": (100, .0016, -.0143),
    "rs3": (100, -.0162, .0012), "m3touring": (100, -.0003, .0004),
    "gt3rs": (100, -.0062, -.04535), "temerario": (1, -.0014, .0011),
    "lc500": (95.6, 0, -.0002), "golfr": (100, -.0128, .052),
    "trackhawk": (.32, -.8744, -.04145),
}


# Reverse window shells duplicate the cabin glazing when drawn two-sided.
INNER_WINDOWS = {
    "trx": (19,), "rs3": (19,), "m3touring": (15,), "gt3rs": (18,),
    "temerario": (2,), "golfr": range(78, 85), "f12": (11,),
}


def aligned(src):
    scale, road, centre = TRANSFORM[src.car]
    for i, (mat, p, n, uv, t) in enumerate(src.meshes):
        if mat in WHEELS[src.car]:
            continue
        # The Golf's brakes and rims share an atlas with the body.
        if src.car == "golfr" and (11 <= i <= 17 or 65 <= i <= 69):
            continue
        if i in INNER_WINDOWS.get(src.car, ()):
            continue
        p = p * scale - [0, road, centre]
        if src.car == "trackhawk" and mat in (41, 42):
            # Both panes occupy one mesh on the Jeep.
            outward = (p[t].mean(1) - [0, .8, 0]) * n[t].mean(1)
            t = t[outward.sum(1) > 0]
        yield mat, p, n, uv, t

# Separate model-specific paint and upholstery from non-recolourable trim.
PAINT = {
    "rs4": 4, "trx": 21, "rs3": 8, "m3touring": 16, "gt3rs": 19, "temerario": 21,
    "lc500": 0, "golfr": 10, "trackhawk": 0, "v12vantage": 0, "f12": 12, "812": 13,
}
CABIN = {
    "v12vantage": (9,), "f12": (14,), "812": (11, 8, 12, 18),
    "rs4": (10, 11), "trx": (22, 14), "rs3": (22, 23, 12), "m3touring": (21,),
    "gt3rs": (20,), "temerario": (6, 2), "lc500": (34, 35, 4, 8, 15, 32),
    "golfr": (4, 5, 6, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 39, 43),
    "trackhawk": (21, 22, 15, 16, 17, 18, 19, 20, 23),
}


def merged(src):
    by_mat = {}
    for mat, p, n, uv, t in aligned(src):
        by_mat.setdefault(mat, []).append((p, n, uv, t))
    for mat, groups in by_mat.items():
        offset = np.cumsum([0] + [len(g[0]) for g in groups[:-1]])
        t = np.concatenate([g[3] + off for g, off in zip(groups, offset)])
        p, n, uv = [np.concatenate([g[k] for g in groups]) for k in range(3)]
        yield mat, p, n, uv, t

# Measurements of the actual uploads. All cars face +Z, and X is across
# the axle. Width excludes wing mirrors. Radii are for Revline's live wheels.
# length, width, height, front and rear Z, wheel X and radius
FIT = {
    "rs4": (4.7806, 1.8565, 1.4989, 1.4651, -1.3534, .772, .343),
    "trx": (5.9379, 2.2346, 2.0724, 1.9663, -1.7207, .951, .450),
    "rs3": (4.5406, 1.8510, 1.3968, 1.3588, -1.2772, .774, .321),
    "m3touring": (4.7953, 1.9028, 1.4652, 1.5346, -1.3244, .797, .337),
    "gt3rs": (4.5692, 1.8989, 1.3652, 1.2418, -1.2113, .805, .346),
    "temerario": (4.7050, 1.9962, 1.2019, 1.1829, -1.4699, .851, .341),
    "lc500": (4.7689, 1.9148, 1.3039, 1.4194, -1.3526, .791, .352),
    "golfr": (4.2948, 1.7867, 1.4887, 1.2634, -1.3676, .754, .326),
    "trackhawk": (4.8294, 1.9375, 1.7758, 1.5174, -1.3733, .804, .380),
    "v12vantage": (4.3708, 1.8665, 1.2579, 1.3149, -1.2830, .775, .334),
    "f12": (4.6299, 1.9582, 1.2522, 1.3562, -1.3668, .814, .347),
    "812": (4.6588, 1.9835, 1.2672, 1.3785, -1.3426, .833, .350),
}

# Pair of front seat envelopes. z limits, y limits, x centre on the
# driver side, steering centre z. The latter excludes steering components.
SEAT = {
    "rs4": (-.35, .27, .37, 1.28, .385, .38),
    "trx": (0, .99, .78, 1.79, .48, .90),
    "rs3": (-.44, .45, .25, 1.28, .35, .40),
    "m3touring": (-.50, .42, .29, 1.32, .375, .36),
    "gt3rs": (-.555, .355, .21, 1.2, .34, .27),
    "temerario": (-.53, .34, .17, 1.09, .365, .29),
    "lc500": (-.68, .14, .18, 1.21, .38, .17),
    "golfr": (-.55, .33, .24, 1.3, .35, .32),
    "trackhawk": (-.48, .46, .44, 1.55, .385, .43),
    "v12vantage": (-.83, -.01, .22, 1.17, .37, -.02),
    "f12": (-.97, -.05, .18, 1.13, .40, -.11),
    "812": (-.94, -.01, .22, 1.19, .4, -.07),
}

# Carbon backs, headrests and seat rails share atlases with unrelated
# parts. Extract only components within the front seat envelopes.
SEAT_EXTRA = {
    "rs4": (8,), "trx": (4, 13), "rs3": (4, 6), "m3touring": (1, 2, 9),
    "gt3rs": (2, 7, 12, 13), "temerario": (18,), "lc500": (2, 3, 5, 6, 9, 12, 31),
    "golfr": (7,), "trackhawk": (1,), "v12vantage": (3,),
}

# Window materials, separate clear lens materials, lamp housings.
GLAZING = {
    "rs4": ((5,), (), (6,)), "trx": ((18,), (), (15,)),
    "rs3": ((7,), (16,), (9,)), "m3touring": ((14,), (), (12,)),
    "gt3rs": ((17,), (), (15,)), "temerario": ((0,), (), (4,)),
    "lc500": ((14,), (16,), (23, 25, 29, 30)),
    "golfr": ((8, 9), (13,), (16, 17, 18)),
    "trackhawk": ((41, 42), (36,), (9, 10, 33)),
    "v12vantage": ((1,), (), (5,)), "f12": ((8,), (), (6,)),
    "812": ((14,), (), (16,)),
}
# Duplicate emissive shells, a transparent dummy and reverse window
# surfaces. Windows receive a two-sided glass material in Revline.
SKIP = {("temerario", 5), ("golfr", 3), ("812", 15)}
FRACTION = {
    "rs4": .78, "trx": .23, "rs3": .25, "m3touring": .24,
    "gt3rs": .23, "temerario": .13, "lc500": .047, "golfr": .105,
    "trackhawk": .20, "v12vantage": .72, "f12": .46, "812": .43,
}


def components(p, t, weld=False):
    """Return component indices and per-component boxes across UV seams."""
    if weld:
        pts, idx = np.unique(p.round(5), axis=0, return_inverse=True)
        g = islands(pts, idx.ravel()[t])
    else:
        g = islands(p, t)
    q = p[t]
    lo = np.full((g.max()+1, 3), np.inf)
    hi = -lo
    np.minimum.at(lo, g, q.min(axis=1))
    np.maximum.at(hi, g, q.max(axis=1))
    return g, lo, hi


def roles(car, mat, p, u, t):
    """Use panel seams, wheel arches and measured cabin components to
    separate selectable surfaces. Leave factory aero and pipes in place.
    """
    length, width, height, front, back, _, radius = FIT[car]
    windows, lenses, lamps = GLAZING[car]
    slots = np.full(len(t), "original", dtype="<U12")
    if mat == PAINT[car]:
        slots[:] = "body"
        g, lo, hi = components(p, t)
        x, y, z = ((lo + hi) * .5).T
        x = abs(x)
        hood = (lo[:, 2] > .12*length) & (lo[:, 1] > .36*height) & (x < .27*width)
        roof = (lo[:, 1] > .85*height) & (abs(z) < .33*length)
        mirror = (x > .46*width) & (y > .58*height) & (abs(z) < .28*length)
        skirts = (x > .32*width) & (hi[:, 1] < .46*height) & (abs(z) < .19*length)
        arch = (x > .29*width) & (abs(z-np.where(z>0, front, back)) < 1.4*radius)
        slots[arch[g]] = "fenders"
        slots[(z > .35*length)[g]] = "front"
        slots[(z < -.35*length)[g]] = "rear"
        slots[skirts[g]] = "skirts"
        slots[roof[g]] = "roof"
        slots[hood[g]] = "hood"
        slots[mirror[g]] = "mirror"
        if car == "gt3rs":
            # Carrera Tribute mirror caps, badges and wing lettering
            # occupy their own UV islands in the paint atlas.
            tex = u[t].mean(1)
            slots[(tex[:, 1] > .08) | (tex[:, 0] < .95)] = "original"
    elif mat in CABIN[car] or mat in SEAT_EXTRA.get(car, ()):
        g, lo, hi = components(p, t, weld=True)
        x, y, z = ((lo + hi) * .5).T
        x = abs(x)
        start, end, bottom, top, centre, steering = SEAT[car]
        seat = ((abs(x-centre) < .28) & (lo[:, 2] >= start) & (hi[:, 2] <= end)
                & (lo[:, 1] >= bottom) & (hi[:, 1] <= top)
                & (np.maximum(abs(hi[:, 0]), abs(lo[:, 0])) < centre+.31)
                & ((z < steering-.19) | (y < bottom+.37)))
        if mat not in CABIN[car]:
            slots[seat[g]] = "seat"
            return slots
        slots[:] = "interior"
        # Select cabin accents on instrument surround, door cards and console.
        trim = (((x > width*.32) & (y > height*.42) & (y < height*.77))
                | ((z > steering+.08) & (y > height*.45) & (y < height*.75))
                | ((x < .13) & (abs(z-steering) < .44) & (y < height*.53)
                   & (y > height*.37)))
        slots[trim[g]] = "trim"
        slots[seat[g]] = "seat"
    elif mat in windows:
        slots[:] = "glass"
        if not lenses:
            g, lo, hi = components(p, t)
            x, y, z = ((lo + hi) * .5).T
            lamp = (z > .30*length) | ((abs(z) > .32*length) & (y < .64*height))
            slots[lamp[g]] = "lens"
    elif mat in lenses:
        slots[:] = "lens"
    elif mat in lamps:
        z = p[t].mean(1)[:, 2]
        slots[z > .21*length] = "bulb"
        slots[z < -.21*length] = "tail"
    return slots


def reduce_mesh(src, mat, p, n, u, t):
    """Simplify with UVs and normals, retaining original attribute values.
    The Python 0.2.30a0 bindings omit argtypes for this function. Declare
    them explicitly so buffer offsets and sizes stay 64-bit on LP64.
    """
    import meshoptimizer as mesh
    from ctypes import c_void_p as ptr, c_size_t as size, c_float, c_uint
    mesh.simplifier.lib.meshopt_simplifyWithAttributes.argtypes = [
        ptr, ptr, size, ptr, size, size, ptr, size, ptr, size, ptr, size,
        c_float, c_uint, ptr]
    car = src.car
    ratio = FRACTION[car]
    if mat == PAINT[car]:
        ratio = max(ratio, min(.91, 16300/len(t)))
    elif "engine" in src.doc["materials"][mat]["name"].lower() or (car, mat)==("trackhawk",30):
        ratio = .064
    elif any(mat in ids for ids in GLAZING[car][:2]):
        ratio = max(.42, ratio)
    elif mat in GLAZING[car][2] and len(t) < 2000:
        ratio = max(.6, ratio)
    elif "badge" in src.doc["materials"][mat]["name"].lower():
        ratio = max(.64, ratio)
    target = max(80, int(len(t) * ratio))
    if target >= len(t):
        return t
    dest = np.empty(t.size, dtype=np.uint32)
    attrs = np.ascontiguousarray(np.column_stack((n, u)), dtype=np.float32)
    count = mesh.simplify_with_attributes(
        dest, t.ravel(), p, attrs, [.01, .01, .01, .006, .006],
        target_index_count=target*3, target_error=c_float(.055), options=8)
    return dest[:count].reshape(-1, 3)


def convert(src):
    car = src.car
    asset = copy.deepcopy(src.doc["asset"])
    asset["extras"]["modifications"] = (
        "Aligned and scaled in metres, removed OEM wheel assemblies for "
        "live wheels, simplified with meshoptimizer, resized original texture "
        "atlases, separated paint, glazing, lamps, seats and cabin trim.")
    raw = bytearray()
    primitives = []
    out = dict(asset=asset, scenes=[dict(nodes=[0])], scene=0,
               nodes=[dict(mesh=0, name=car)], meshes=[dict(primitives=primitives)],
               materials=[], images=[], textures=[], accessors=[], bufferViews=[])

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
        out["bufferViews"][info["bufferView"]]["target"] = 34963 if index else 34962
        if kind == "VEC3":
            info.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        out["accessors"].append(info)
        return len(out["accessors"]) - 1

    cache = {}

    def texture(ref):
        i = src.doc["textures"][ref["index"]]["source"]
        if i not in cache:
            info = src.doc["images"][i]
            v = info["bufferView"]
            data = src.getview(v)
            if len(data) < src.doc["bufferViews"][v]["byteLength"]:
                cache[i] = None
                asset["extras"]["modifications"] += " Incomplete trailing texture replaced with neutral material."
                return None
            mime = info["mimeType"]
            im = Image.open(io.BytesIO(data))
            size = 1024 if car == "lc500" and i == 4 else 512
            if max(im.size) > size or len(data) > 75000:
                if im.mode == "P":
                    im = im.convert("RGBA")
                im.thumbnail((size, size), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                if "A" in im.getbands() and im.getchannel("A").getextrema()[0] < 255:
                    im.save(buf, "PNG", optimize=True)
                    mime = "image/png"
                else:
                    im.convert("RGB").save(buf, "JPEG", quality=90, optimize=True)
                    mime = "image/jpeg"
                data = buf.getvalue()
            cache[i] = len(out["textures"])
            out["images"].append(dict(mimeType=mime, bufferView=view(data)))
            out["textures"].append(dict(source=cache[i]))
        return cache[i]

    required = {"body", "hood", "glass", "bulb", "tail", "lens", "seat", "trim", "interior"}
    total = 0
    for mat, p, n, u, t in merged(src):
        if (car, mat) in SKIP:
            continue
        # Remap connected surfaces through retained source vertex indices.
        # Cutting up a mesh before simplification can leave cracks at seams.
        tags = np.full(len(p), "original", dtype="<U12")
        tags[t] = roles(car, mat, p, u, t)[:, None]
        t = reduce_mesh(src, mat, p, n, u, t)
        slots = tags[t[:, 0]]
        total += len(t)
        for slot in np.unique(slots):
            used, index = np.unique(t[slots == slot], return_inverse=True)
            if len(used) >= 65536:
                raise ValueError(f"{car}: {slot} exceeds 16-bit indices")
            attrs = dict(POSITION=attr(p[used], "VEC3"), NORMAL=attr(n[used], "VEC3"))
            required.discard(slot)
            number = len(out["materials"])
            material = dict(name=f"district_{slot}_{number}", doubleSided=True)
            source = src.doc["materials"][mat]
            pbr = copy.deepcopy(source.get("pbrMetallicRoughness", {}))
            pbr.pop("metallicRoughnessTexture", None)
            tex = pbr.pop("baseColorTexture", None)
            if tex and slot in ("original", "bulb", "tail", "interior", "seat", "trim"):
                i = texture(tex)
                if i is not None:
                    pbr["baseColorTexture"] = dict(index=i)
                    attrs["TEXCOORD_0"] = attr(u[used], "VEC2")
                else:
                    pbr["baseColorFactor"] = [.035, .036, .04, 1]
            pbr["metallicFactor"] = min(.66, pbr.get("metallicFactor", .25))
            pbr["roughnessFactor"] = max(.18, min(.77, pbr.get("roughnessFactor", .45)))
            if slot == "tail" and car == "812":
                # This upload has clear housings and a monochrome light atlas.
                pbr["baseColorFactor"] = [.78, .008, .018, 1]
            if source.get("alphaMode") in ("BLEND", "MASK"):
                if tex and slot not in ("glass", "lens"):
                    material.update(alphaMode="MASK", alphaCutoff=.30)
                else:
                    material.update(alphaMode="BLEND")
            material["pbrMetallicRoughness"] = pbr
            out["materials"].append(material)
            primitives.append(dict(attributes=attrs, indices=attr(index.ravel(), "SCALAR"), material=number))
    if required:
        raise ValueError(f"{car}: missing material roles {sorted(required)}")
    out["buffers"] = [dict(byteLength=len(raw))]
    glb = tool["encode"](out, struct.pack("<I4s", len(raw), b"BIN\0")+raw)
    print(car, total, "triangles", len(glb), "bytes", len(primitives), "parts",
          sum(out["bufferViews"][s["bufferView"]]["byteLength"] for s in out["images"]), "image bytes", flush=True)
    if len(glb) > 5_000_000:
        raise ValueError(f"{car}: exceeds mobile download budget")
    return glb


if __name__ == "__main__":
    for car in sys.argv[2:] or FILES:
        Path(f"models/{car}-source.glb").write_bytes(convert(Source(car, sys.argv[1])))
