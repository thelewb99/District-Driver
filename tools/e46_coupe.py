"""Build the pre-facelift E46 330Ci road trim from the Career 13 M3 adaptation.

Run from the repository root with NumPy installed. Keep the existing CC-BY
metadata. The baseline is available in git, for example
git cat-file blob efcd5adcc223f180380c7511f40af8d5473dbaf5 > /tmp/e46-base.glb
python tools/e46_coupe.py /tmp/e46-base.glb
"""

import argparse
from collections import defaultdict
from pathlib import Path
import json
import math
import struct
import numpy as np

R = 32767 / 3
PI = math.pi
parts = defaultdict(list)


def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def read(src):
    data = src.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20 : 20 + size])
    payload = data[28 + size :]
    assert "330Ci" not in g["asset"]["extras"].get("adaptation", "")

    def raw(ai, code):
        acc = g["accessors"][ai]
        v = g["bufferViews"][acc["bufferView"]]
        arr = np.frombuffer(
            payload, code, v["byteLength"] // np.dtype(code).itemsize, v["byteOffset"]
        )
        if acc["type"] == "SCALAR":
            return arr[: acc["count"]]
        return arr.reshape(acc["count"], -1)[:, :3]

    for o in g["meshes"][0]["primitives"]:
        tag = g["materials"][o["material"]]["name"]
        v = raw(o["attributes"]["POSITION"], "<i2") / R
        n = raw(o["attributes"]["NORMAL"], "i1") / 127.0
        f = raw(o["indices"], "<u2").reshape(-1, 3)
        dress(tag, v, n, f)
        parts[tag].append((v, n, f))
    return g["asset"]


def dress(tag, vertices, normals, faces):
    """Keep all doors, trim strips and glass registered to the original shell.
    Reconstruct the large panel normals, preserving local narrow trim.
    """
    x, y, z = vertices.T
    side = np.sign(x)
    a = np.abs(x + 0.004)
    # Set the skin behind the smaller road car intake. The new outer surface
    # curves in towards the leading corner without moving its arch lip.
    vertices[:, 2] -= (
        0.046
        * np.clip((z - 1.88) / 0.2, 0, 1)
        * np.clip((0.445 - y) / 0.055, 0, 1)
        * np.clip((0.785 - a) / 0.12, 0, 1)
    )
    if tag == "hood":
        # Seat the existing badge on a slight crown at the grille end.
        y += 0.021 * np.exp(-(((a / 0.139) ** 2) + ((z - 2.032) / 0.134) ** 2))
        # Reduce the M3 centre blister and keep the twin outer creases.
        y -= 0.011 * np.exp(-((a / 0.335) ** 4 + ((z - 1.43) / 0.285) ** 4))
    if tag in ("body", "skirts", "rear", "front", "fenders", "hood", "roof", "glass"):
        # Smooth across duplicated UV vertices using a crease-aware stencil.
        _, indices = np.unique(
            np.round(vertices * 10000).astype(int), axis=0, return_inverse=True
        )
        indices = indices.ravel()
        t = indices[faces]
        start = t.ravel()
        end = t[:, [1, 2, 0]].ravel()
        for _ in range(4):
            avg = np.zeros((indices.max() + 1, 3))
            np.add.at(avg, indices, normals)
            avg = unit(avg)
            smooth = np.sum(avg[start] * avg[end], axis=1) > 0.69
            val = avg * 2.8
            np.add.at(val, start[smooth], avg[end[smooth]])
            goal = unit(val[indices])
            near = (normals * goal).sum(axis=1) > 0.68
            normals[near] = unit(0.27 * normals[near] + 0.73 * goal[near])
    if tag in ("body", "fenders", "skirts"):
        wall = np.abs(normals[:, 0]) > 0.5
        section = wall & (a > 0.72) & (y > 0.17) & (y < 0.915) & (np.abs(z) < 1.073)
        # Rebuild low-poly door and sill highlights on a continuous section.
        slope = np.interp(
            y,
            [0.14, 0.2, 0.27, 0.42, 0.51, 0.71, 0.76, 0.84, 0.89, 0.915],
            [-0.51, -0.203, 0.11, -0.16, -0.074, 0.1, 0.13, 0.2, 0.45, 0.69],
        )
        axis = np.column_stack((side, slope, (z * -0.025)))
        normals[section] = unit(0.13 * normals[section] + 0.87 * axis[section])
    if tag == "hood":
        # The metal around the kidneys tips toward the front. The rest of
        # the bonnet tracks a shallow, almost unbroken rising surface.
        top = y > 0.67
        tip = np.clip((z - 1.951 + 0.23 * a * a) / 0.243, 0, 1)
        tip *= tip
        zSlope = 0.196 + tip * 1.68 - 0.037 * np.clip((1.45 - z) * 2, 0, 1)
        line = 0.457 - 0.197 * (z - 1.32)
        xSlope = 0.149 * a + 0.094 * np.exp(-(((a - line) / 0.034) ** 2))
        xSlope -= 0.061 * np.exp(-(((a - line - 0.05) / 0.042) ** 2))
        axis = unit(np.column_stack((side * xSlope, np.ones_like(x), zSlope)))
        normals[top] = unit(0.084 * normals[top] + 0.916 * axis[top])
    if tag in ("roof", "glass"):
        if tag == "roof":
            valid = (y > 1.245) & (normals[:, 1] > 0.45)
            axis = unit(
                np.column_stack((0.31 * x, np.ones_like(x), 0.235 * (z + 0.33)))
            )
        else:
            valid = (y > 0.903) & (a < 0.69) & (z > 0.168)
            axis = unit(
                np.column_stack((0.39 * x, np.ones_like(x), 0.75 - 0.3 * (y - 1.072)))
            )
        normals[valid] = unit(0.21 * normals[valid] + 0.79 * axis[valid])
    if tag in ("body", "rear"):
        flat = (z < -2.073) & (y > 0.661) & (y < 0.965)
        tilt = np.interp(
            y, [0.669, 0.79, 0.856, 0.908, 0.965], [0.285, 0.156, -0.09, -0.19, 0.038]
        )
        axis = unit(np.column_stack((0.344 * x, tilt, -np.ones_like(x))))
        normals[flat] = unit(0.15 * normals[flat] + 0.85 * axis[flat])
    if tag in ("body", "front", "fenders", "rear", "skirts"):
        # Soften shoulders down to their tangent with the door skin.
        skin = (a > 0.7) & (y > 0.303) & (y < 0.926) & (z < 1.926) & (z > -1.956)
        m = np.interp(
            y,
            [0.29, 0.39, 0.54, 0.61, 0.71, 0.815, 0.851, 0.885, 0.932],
            [-0.39, -0.18, -0.015, 0.071, 0.134, 0.227, 0.39, 0.91, 1.51],
        )
        wing = np.clip((z - 0.99) / 0.32, 0, 1)
        m += np.maximum(0, y - 0.663) * wing * 3.22
        m += (
            1.6
            * np.clip((y - 0.69) / 0.081, 0, 1)
            * np.clip((0.802 - a) / 0.081, 0, 1)
            * wing
        )
        turn = (
            0.013 * z
            + 0.34 * np.clip((z - 1.59) / 0.35, 0, 1)
            - 0.35 * np.clip((-z - 1.58) / 0.36, 0, 1)
        )
        axis = unit(np.column_stack((side, m, turn)))
        normals[skin] = unit(0.032 * normals[skin] + 0.968 * axis[skin])
    if tag in ("front", "rear", "fenders"):
        # Long uninterrupted painted bumper highlights.
        mask = (np.abs(z) > 1.65) & (y < 0.551)
        ax = np.interp(
            a,
            [0, 0.3, 0.51, 0.665, 0.738, 0.813, 0.891],
            [0, 0.11, 0.3, 0.54, 1.3, 3.4, 6.3],
        )
        slope = np.interp(
            y,
            [0.18, 0.26, 0.315, 0.46, 0.5, 0.56],
            [-0.87, -0.51, -0.365, 0.03, -0.08, 0.21],
        )
        axis = unit(np.column_stack((ax * side, slope, np.sign(z))))
        normals[mask] = unit(0.055 * normals[mask] + 0.945 * axis[mask])


def strip(key, n, m, fn):
    xyz = np.array([[fn(i / n, j / m) for j in range(m + 1)] for i in range(n + 1)])
    da, db = np.gradient(xyz, axis=(0, 1))
    normals = unit(np.cross(da, db))
    normals[np.linalg.norm(normals, axis=2) < 0.01] = (0, 0, 1)
    k = np.arange((n + 1) * (m + 1)).reshape(n + 1, m + 1)
    a, b, c, d = k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]
    faces = np.stack((a, b, c, a, c, d), axis=-1).reshape(-1, 3)
    parts[key].append((xyz.reshape(-1, 3), normals.reshape(-1, 3), faces))


def nose(x, y, d=0):
    """Early coupé apron profile, independent of the bonnet and lamp seals."""
    w = abs(x)
    z = 2.23 - 0.225 * w**2 - 0.42 * w**4 - 2.82 * max(w - 0.665, 0) ** 2
    return (x - 0.004, y, z + d)


def screen(key, a, b, y1, y2, offset, power=0.3, seg=36):
    def pt(u, v):
        x = u * 2 - 1
        y = (v - 0.5) * max(0, 1 - x**8) ** power + 0.5
        return nose(x * (a + (b - a) * y), y1 + (y2 - y1) * y, offset)

    strip(key, seg, 5, pt)


def bumper():
    apron = [
        (0, 0.174, -0.044),
        (0.10, 0.185, -0.012),
        (0.18, 0.199, -0.001),
        (0.245, 0.213, -0.012),
        (0.36, 0.228, -0.021),
        (0.435, 0.244, -0.011),
        (0.51, 0.263, -0.002),
        (0.80, 0.375, 0.003),
        (0.897, 0.385, 0.000),
        (1, 0.412, -0.016),
    ]
    for (_, y0, d0), (_, y1, d1) in zip(apron, apron[1:]):

        def point(u, v):
            x = 1.57 * (u - 0.5)
            y = y0 + (y1 - y0) * v
            return nose(x, y - 0.009 * (x / 0.785) ** 4, d0 + (d1 - d0) * v)

        strip("front", 64, 2, point)
    # Elongated lower cooling duct, slender blade and vertical partitions.
    screen("black", 0.674, 0.713, 0.204, 0.249, 0.004, 0.11)
    strip(
        "front",
        60,
        3,
        lambda u, v: nose(
            (u - 0.5) * 1.391, 0.191 + 0.015 * v, 0.006 + 0.006 * math.sin(v * PI)
        ),
    )
    for i in (-3, -2, -1, 0, 1, 2, 3):
        strip(
            "rubber",
            2,
            3,
            lambda u, v: nose(0.171 * i + 0.012 * u, 0.204 + 0.044 * v, 0.008),
        )
    # Rolled centre surround and cross-hatched diamond grille.
    screen("chrome", 0.376, 0.326, 0.249, 0.36, 0.006, 0.30)
    screen("black", 0.367, 0.317, 0.257, 0.353, 0.008, 0.30)
    for slope in (-1, 1):
        for i in range(-15, 16):

            def diamond(u, v):
                x = 0.023 * i + slope * 0.054 * (u - 0.5)
                y = 0.305 + 0.088 * (u - 0.5) + 0.0019 * (v - 0.5)
                if abs(x) > 0.326 - 0.032 * (u - 0.5):
                    return nose(x, y, -0.009)
                return nose(x, y, 0.009)

            strip("disc", 8, 1, diamond)
    for side in (-1, 1):
        # The two lateral apertures have horizontal vanes aligned to the fog light.
        def intake(u, v):
            x = 0.332 + 0.395 * u
            y = (
                0.313
                + (0.064 + 0.007 * u)
                * (v * 2 - 1)
                * max(0, 1 - (u * 2 - 1) ** 8) ** 0.26
            )
            return nose(side * x, y, 0.009)

        strip("black", 32, 7, intake)
        for y in (0.285, 0.329):
            for start, end in ((0.348, 0.528), (0.661, 0.703)):
                strip(
                    "disc",
                    14,
                    3,
                    lambda u, v: nose(
                        side * (start + (end - start) * u),
                        y + 0.007 * v + 0.009 * u,
                        0.013 + 0.004 * math.sin(PI * v),
                    ),
                )
        for k, inner, outer, d in (
            ("black", 0, 0.069, 0.016),
            ("chrome", 0.051, 0.055, 0.019),
            ("rubber", 0.003, 0.051, 0.020),
            ("reflector", 0.004, 0.038, 0.023),
            ("lamp", 0.004, 0.021, 0.026),
            ("lens", 0.001, 0.049, 0.031),
        ):

            def ring(u, v):
                r = inner + (outer - inner) * v
                return nose(
                    side * (0.594 + r * math.cos(u * 2 * PI)),
                    0.318 + r * math.sin(u * 2 * PI),
                    d + 0.008 * (1 - v * v),
                )

            strip(k, 32, 4, ring)

        # Narrow impact line, small washer cap and molded corner marker.
        def rub(u, v):
            x = 0.245 + 0.508 * u
            return nose(
                side * x,
                0.469 + 0.009 * v + 0.006 * math.sin(PI * u),
                0.010 + 0.009 * math.sin(PI * u),
            )

        strip("rubber", 42, 2, rub)
        for k, r, d in (("rubber", 0.036, 0.011), ("front", 0.031, 0.015)):
            strip(
                k,
                10,
                5,
                lambda u, v: nose(
                    side * (0.423 + r * (2 * u - 1)),
                    0.408 + 0.69 * r * (2 * v - 1) * (1 - (2 * u - 1) ** 8) ** 0.22,
                    d,
                ),
            )


def roadtrim():
    # Trim the apparent M3 quad cut-out to a single pair of outlets.
    # The longer lower return meets the wheel openings at stock width.
    for start, finish in ((-0.687, 0.236), (0.464, 0.674)):

        def valance(u, v):
            x = start + (finish - start) * u
            y = 0.246 + 0.097 * v + max(0, abs(x) - 0.59) * 0.209
            d = 2.145 + 0.071 * v - 0.13 * x * x - 8.12 * max(abs(x) - 0.568, 0) ** 2
            return (x - 0.004, y, -d)

        strip("rear", 45, 6, valance)

    # Rear rub strip runs parallel to the boot aperture. Triple returns and
    # a lower shadow line keep the tail from becoming a single slab of paint.
    def behind(x, y, d):
        depth = np.interp(
            abs(x),
            [0, 0.2, 0.4, 0.5, 0.62, 0.69, 0.742],
            [2.229, 2.23, 2.218, 2.209, 2.169, 2.149, 2.075],
        )
        return (x - 0.004, y, -depth - d)

    strip(
        "rubber",
        78,
        2,
        lambda u, v: behind((u - 0.5) * 1.452, 0.518 + 0.007 * v, 0.003),
    )
    strip(
        "rear",
        78,
        5,
        lambda u, v: behind(
            (u - 0.5) * 1.45, 0.483 + 0.036 * v, 0.005 * math.sin(PI * v)
        ),
    )
    strip(
        "rubber", 78, 2, lambda u, v: behind((u - 0.5) * 1.447, 0.48 + 0.004 * v, 0.002)
    )
    # Cast 330Ci designation on the right of the boot lid.
    letters = [
        [[(0, 1), (1, 1), (1, 0), (0, 0)], [(0.1, 0.5), (1, 0.5)]],
        [[(0, 1), (1, 1), (1, 0), (0, 0)], [(0.1, 0.5), (1, 0.5)]],
        [[(0, 0), (0, 1), (1, 1), (1, 0), (0, 0)]],
        [[(1, 1), (0, 1), (0, 0), (1, 0)]],
        [[(0.3, 0), (0.3, 0.65)], [(0.3, 0.865), (0.3, 1)]],
    ]
    for i, lines in enumerate(letters):
        for path in lines:
            for (x0, y0), (x1, y1) in zip(path, path[1:]):

                def badge(u, v):
                    a = (
                        0.282
                        + 0.031 * i
                        + 0.022 * (x0 + u * (x1 - x0) + 0.17 * v * (y1 - y0))
                    )
                    y = 0.87 + 0.031 * (y0 + u * (y1 - y0) + 0.123 * v * (x0 - x1))
                    return (-a - 0.004, y, -2.166 + 0.184 * a * a)

                strip("chrome", 3, 1, badge)
    for side in (-1, 1):
        # Rear reflectors follow the curvature of the bumper, just above the return.
        def low_reflector(u, v):
            x = 0.496 + 0.162 * u
            edge = 2.192 - 0.344 * (x - 0.506) - 2.74 * max(0, x - 0.614) ** 2
            return (
                side * x - 0.004,
                0.352 + 0.011 * (2 * v - 1) * math.sin(PI * u) ** 0.37,
                -edge,
            )

        strip("red", 24, 3, low_reflector)
        # Door shut lines and front lock. Keep the moving belt strip visible.
        for rear in (True, False):

            def vertical(u, v):
                y = 0.312 + 0.577 * v
                x = np.interp(
                    y,
                    [
                        0.312,
                        0.40,
                        0.47,
                        0.499,
                        0.526,
                        0.55,
                        0.627,
                        0.724,
                        0.813,
                        0.864,
                        0.889,
                    ],
                    [
                        0.812,
                        0.825,
                        0.842,
                        0.848,
                        0.849,
                        0.869,
                        0.856,
                        0.85,
                        0.838,
                        0.829,
                        0.805,
                    ],
                )
                z = (
                    -0.473 + 0.116 * (1 - v) ** 7 - 0.045 * math.sin(PI * v)
                    if rear
                    else 0.745 - 0.041 * (1 - v) ** 5 + 0.026 * math.sin(PI * v)
                )
                return (side * (x + 0.005) - 0.004, y, z + 0.006 * u)

            strip("rubber", 1, 52, vertical)
        strip(
            "rubber",
            34,
            1,
            lambda u, v: (side * 0.812 - 0.004, 0.312 + 0.004 * v, -0.36 + 1.068 * u),
        )
        # Small trapezoidal pull and lock barrel on the frameless doors.
        for k, half, h, d in (
            ("black", 0.096, 0.027, 0.004),
            ("body", 0.091, 0.019, 0.01),
        ):

            def handle(u, v):
                z = -0.388 + half * (2 * u - 1)
                y = 0.748 + h * (2 * v - 1) * max(0, 1 - (2 * u - 1) ** 6) ** 0.26
                return (side * (0.848 + d + 0.007 * math.sin(PI * v)) - 0.004, y, z)

            strip(k, 19, 5, handle)
        strip(
            "chrome",
            18,
            3,
            lambda u, v: (
                side * 0.869 - 0.004,
                0.748 + 0.009 * v * math.cos(2 * PI * u),
                -0.457 + 0.009 * v * math.sin(2 * PI * u),
            ),
        )

        def tail(x, y, d):
            edge = np.interp(
                x,
                [0.339, 0.405, 0.481, 0.537, 0.593, 0.623, 0.657, 0.684, 0.701],
                [2.156, 2.15, 2.142, 2.138, 2.126, 2.113, 2.085, 2.051, 2.026],
            )
            return (side * x - 0.004, y, -edge + 0.199 * (y - 0.758) - d)

        for k, offset, trim in (
            ("red", 0.001, 0.0),
            ("lamp", 0.005, 0.002),
            ("lens", 0.009, 0.002),
        ):

            def lamp(u, v):
                x = 0.466 + 0.239 * u
                h = (0.028 + 0.012 * math.sin(PI * u) - trim) * max(
                    0, 1 - (u * 2 - 1) ** 8
                ) ** 0.33
                y = (
                    0.814
                    + 0.003 * u
                    - 0.018 * u**5
                    + 0.024 * (1 - v) * (1 - u)
                    + h * (2 * v - 1)
                )
                return tail(x, y, offset - 0.055 * max(0, (x - 0.674) / 0.031) ** 2)

            strip(k, 33, 6, lamp)
        for j in range(9):
            strip(
                "chrome",
                3,
                4,
                lambda u, v: tail(
                    0.506 + 0.018 * j + 0.002 * u, 0.801 + 0.032 * v - 0.001 * j, 0.008
                ),
            )
        for k, w, h, d in (("red", 0.067, 0.049, 0.014), ("lamp", 0.049, 0.019, 0.018)):
            strip(
                k,
                19,
                5,
                lambda u, v: tail(
                    0.409 + w * (2 * u - 1),
                    (0.757 if k == "red" else 0.777)
                    + h * (2 * v - 1) * max(0, 1 - (2 * u - 1) ** 6) ** 0.25,
                    d,
                ),
            )
        for j in (-1, 0, 1):
            strip(
                "red",
                15,
                1,
                lambda u, v: tail(
                    0.36 + 0.093 * u, 0.778 + 0.011 * j + 0.0025 * v, 0.021
                ),
            )

        # Twin round inner reflectors with the swept chrome lower eyelid.
        def eye(x, y, d):
            return (side * x - 0.004, y, 2.189 - 0.43 * x * x - 0.159 * (y - 0.632) + d)

        for i, cx in enumerate((0.405, 0.566)):
            for k, ri, ro, delta in (
                ("rubber", 0.002, 0.062, 0.001),
                ("chrome", 0.054, 0.059, 0.004),
                ("disc", 0.001, 0.054, 0.005),
                ("reflector", 0.002, 0.044, 0.006),
                ("rubber", 0.002, 0.032, 0.008),
                ("projector", 0.001, 0.013, 0.009),
                ("lens", 0.001, 0.058, 0.014),
            ):

                def bowl(u, v):
                    r = ri + v * (ro - ri)
                    x = cx + r * math.cos(2 * PI * u)
                    y = 0.634 + 0.89 * r * math.sin(2 * PI * u)
                    return eye(x, y, delta + 0.009 * (1 - v * v))

                strip(k, 27, 4, bowl)

        def lid(u, v):
            x = 0.32 + 0.328 * u
            dip = math.cos((x - 0.405) * PI / 0.16)
            return eye(x, 0.566 - 0.011 * dip * dip + 0.008 * v, 0.011)

        strip("chrome", 36, 2, lid)
        # Tinted turn signal core, enclosed by the factory-style clear lens.
        for k, rad, d in (("reflector", 0.026, 0), ("amber", 0.016, 0.006)):

            def front(u, v):
                x = 0.709 + rad * math.cos(u * 2 * PI) * v
                y = 0.617 + rad * math.sin(u * 2 * PI) * v * 0.69
                return (
                    side * x - 0.004,
                    y,
                    2.168 - 0.44 * x * x - 0.317 * (y - 0.626) + d,
                )

            strip(k, 22, 4, front)


def save(asset, dest):
    asset["extras"]["adaptation"] = (
        "Drag District 330Ci road trim, updated apron, lights and panel shading"
    )
    doc = dict(
        asset=asset,
        scene=0,
        scenes=[{"nodes": [0]}],
        nodes=[{"mesh": 0, "scale": [3, 3, 3]}],
        meshes=[{"primitives": []}],
        materials=[],
        buffers=[],
        bufferViews=[],
        accessors=[],
        extensionsRequired=["KHR_mesh_quantization"],
        extensionsUsed=["KHR_mesh_quantization"],
    )
    body = bytearray()

    def push(a, code):
        scalar = code == 5123
        length = a.size if scalar else len(a)
        view = dict(buffer=0, byteOffset=len(body), target=34963 if scalar else 34962)
        accessor = dict(
            componentType=code,
            count=length,
            type="SCALAR" if scalar else "VEC3",
            bufferView=len(doc["bufferViews"]),
        )
        if not scalar:
            accessor.update(
                normalized=True, min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist()
            )
            a = np.pad(a, ((0, 0), (0, 1)))
            view.update(byteStride=a.strides[0])
        view.update(byteLength=a.nbytes)
        body.extend(a.tobytes())
        body.extend(b"\0" * (-len(body) % 4))
        doc["bufferViews"].append(view)
        doc["accessors"].append(accessor)
        return len(doc["accessors"]) - 1

    for tag, blocks in parts.items():
        count = 0
        xyz, norm, ix = [], [], []
        for v, n, t in blocks:
            used, remap = np.unique(t.ravel(), return_inverse=True)
            xyz.append(v[used])
            norm.append(n[used])
            ix.append(remap.ravel() + count)
            count += len(used)
        v = np.concatenate(xyz)
        n = np.concatenate(norm)
        assert count < 65536 and np.isfinite(v).all() and np.isfinite(n).all()
        att = dict(
            POSITION=push(np.rint(v * R).astype("<i2"), 5122),
            NORMAL=push(np.rint(n * 127).astype("i1"), 5120),
        )
        mesh = dict(
            material=len(doc["materials"]),
            attributes=att,
            indices=push(np.concatenate(ix).astype("<u2"), 5123),
        )
        doc["materials"].append(dict(name=tag, doubleSided=True))
        doc["meshes"][0]["primitives"].append(mesh)
    doc["buffers"].append(dict(byteLength=len(body)))
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    prefix = struct.pack(
        "<4sIII4s", b"glTF", 2, 28 + len(text) + len(body), len(text), b"JSON"
    )
    dest.write_bytes(prefix + text + struct.pack("<I4s", len(body), b"BIN\0") + body)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("original", type=Path)
    ap.add_argument("--out", type=Path, default=Path("models/e46.glb"))
    args = ap.parse_args()
    source = read(args.original)
    bumper()
    roadtrim()
    save(source, args.out)
