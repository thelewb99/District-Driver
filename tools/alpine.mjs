// Original A110 Première-inspired sports coupé, modelled in metres with +Z forward.
// Build from the game root with node tools/alpine.mjs. Wheels and moving exhaust
// components use the shared renderer. The body and cockpit are baked together.
import * as T from "../three.js";
import fs from "node:fs";
const pieces = [];
const { PI, sin, cos, sqrt, exp, abs, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const clamp = (x) => max(0, min(1, x));
function curve(points, t) {
  const i = points.findIndex((p) => p[0] >= t);
  if (i < 0) return points.at(-1)[1];
  if (!i) return points[0][1];
  const [a, b] = points[i - 1],
    [c, d] = points[i],
    [p, q] = points[i - 2] || points[i - 1],
    [r, s] = points[i + 1] || points[i];
  const w = (t - a) / (c - a),
    h = (c - a) * w * (1 - w);
  return (
    mix(b, d, w * w * (3 - 2 * w)) +
    h * (((d - q) / (c - p)) * (1 - w) - ((s - b) / (r - a)) * w)
  );
}
function patch(key, m, n, fn) {
  const p = [],
    idx = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= m; i++) {
      const xyz = fn(i / m, j / n);
      if (!xyz.every(Number.isFinite)) throw Error(xyz.join());
      xyz[0] *= 0.9911;
      p.push(...xyz);
      if (i && j) {
        const a = j * (m + 1) + i,
          b = a - m - 1;
        idx.push(b - 1, b, a, b - 1, a, a - 1);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  pieces.push([geo, key]);
}
function oval(k, p, r, steps = 14) {
  const g = new T.SphereGeometry(1, steps, 9);
  g.scale(...r);
  g.translate(...p);
  pieces.push([g, k]);
}
function box(k, p, r, rad = 0.01, tilt = 0) {
  const g = new T.RoundedBoxGeometry(...r, 1, rad);
  g.rotateX(tilt);
  g.translate(...p);
  pieces.push([g, k]);
}
function cord(k, r, count, fn) {
  let A;
  patch(k, r < 0.006 ? 4 : 6, Math.ceil(count * 0.81), (u, v) => {
    const b = new T.Vector3(...fn(v)),
      t = new T.Vector3(...fn(min(1, v + 0.00002)))
        .sub(new T.Vector3(...fn(max(0, v - 0.00002))))
        .normalize();
    A ||= abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
    A.addScaledVector(t, -A.dot(t)).normalize();
    return b
      .addScaledVector(A, r * cos(u * 2 * PI))
      .addScaledVector(new T.Vector3().crossVectors(t, A), r * sin(u * 2 * PI))
      .toArray();
  });
}
function ring(k, pos, a, b, map, steps = 20) {
  patch(k, steps, 2, (u, v) => {
    const ang = u * PI * 2;
    return map(pos[0] + a * v * cos(ang), pos[1] + b * v * sin(ang), 1 - v * v);
  });
}
const id = "alpine";
const axles = [1.189, -1.23];
const axlesFit = [...axles, 0.772, 0.32];
const sides = [-1, 1];
const bell = (x) => exp(-x * x);
const station = (table, z, n = 1) =>
  curve(
    table.map((row) => [row[0], row[n]]),
    z,
  );
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const rect = (x, n = 4) => max(0, 1 - abs(x) ** n) ** (1 / n);
const wave = (t, c, h) => bell((t - c) / h);
const lo = 0.134,
  radius = 0.349,
  noseZ = 1.748,
  backZ = -1.797;
const profile = [
  [backZ, 0.838, 0.782],
  [-1.672, 0.885, 0.833],
  [-1.46, 0.909, 0.878],
  [-1.23, 0.923, 0.894],
  [-1.053, 0.929, 0.879],
  [-0.836, 0.93, 0.836],
  [-0.604, 0.927, 0.799],
  [-0.2, 0.912, 0.789],
  [0.11, 0.891, 0.794],
  [0.44, 0.871, 0.802],
  [0.656, 0.86, 0.823],
  [0.891, 0.851, 0.856],
  [1.184, 0.843, 0.894],
  [1.381, 0.812, 0.89],
  [1.546, 0.757, 0.881],
  [1.66, 0.696, 0.843],
  [noseZ, 0.627, 0.785],
];
const belt = (z) => station(profile, z),
  flank = (z) => station(profile, z, 2);
const dx = (z) => min(...axles.map((a) => abs(z - a)));
function bottom(z) {
  let d = dx(z);
  return d <= radius
    ? 0.321 + sqrt(max(0, radius ** 2 - d * d))
    : lo + 0.187 * smooth(1 - (d - radius) / 0.031);
}
// Pinched rocker and broad, recessed door scallop. A double highlight
// follows the rear haunch into the low front wings.
function width(z, y) {
  const b = belt(z),
    h = b - y;
  const base = flank(z);
  const dip = smooth((z + 0.793) / 0.693) * smooth((1.155 - z) / 0.615);
  const scallop =
    smooth((z + 0.589 - 0.58 * (y - 0.604)) / 0.24) *
    smooth((1.048 - z) / 0.441);
  const rim = 0.025 * wave(h, 0.122, 0.068) * dip;
  const recess =
    0.083 *
    scallop *
    smooth((y - 0.264) / 0.083) *
    smooth((0.658 - 0.048 * z - y) / 0.093);
  const tuck =
    (0.034 + 0.035 * wave(z, -1.219, 0.56) + 0.026 * wave(z, 1.16, 0.423)) *
    exp(-max(h, 0) / 0.051);
  const lip = 0.018 * wave(y, 0.734 - 0.026 * z, 0.033) * dip;
  return (
    base -
    tuck +
    rim +
    lip -
    recess +
    0.013 * wave(z, -0.747, 0.141) * wave(y, 0.45, 0.34) -
    0.08 * max(0, (0.45 - y) / 0.325) ** 2.17 +
    0.029 * wave(y, 0.239, 0.038) * dip -
    0.011 * wave(y, 0.164, 0.036)
  );
}
const side = (s, z, y, d = 0) => [s * (width(z, y) + d), y, z];
const edge = (z) => width(z, belt(z));
const flankPt = (s, z, t) => side(s, z, mix(bottom(z), belt(z), t));
const bodySlot = (z) => (z > 1.566 ? "front" : z < -1.626 ? "rear" : "body");
for (const s of sides) {
  for (const [a, b] of [
    [backZ, -1.627],
    [-1.627, -1.584],
    [-1.584, -0.881],
    [-0.881, -0.82],
    [-0.82, 0.76],
    [0.76, 0.84],
    [0.84, 1.54],
    [1.54, 1.566],
    [1.566, noseZ],
  ]) {
    patch(bodySlot((a + b) / 2), max(11, Math.ceil(61 * (b - a))), 20, (u, v) =>
      flankPt(s, mix(a, b, u), v),
    );
  }
  for (const axle of axles) {
    const arch = (t, v) => {
      const a = PI * t,
        rad = radius + 0.031 * v;
      const z = axle + rad * cos(a);
      return side(
        s,
        z,
        0.321 + rad * sin(a),
        0.004 + 0.009 * (1 - v) + 0.004 * sin(v * PI),
      );
    };
    patch("fenders", 58, 4, arch);
    patch("black", 58, 1, (u, v) => {
      const p = arch(u, 0);
      p[0] -= 0.139 * s * v;
      return p;
    });
    for (const e of sides) {
      patch("fenders", 5, 4, (u, v) => {
        const z = axle + e * (radius + v * 0.029 + 0.022 * u);
        return side(s, z, 0.321 - u * 0.182, 0.004 + 0.009 * (1 - v));
      });
    }
  }
  // Side skirt and waist pressing.
  patch("skirts", 45, 7, (u, v) => {
    const z = mix(-0.861, 0.831, u),
      y = 0.126 + 0.092 * v + 0.056 * (1 - u) ** 7;
    return side(s, z, y, 0.011 + 0.029 * sin(v * PI));
  });
  cord("rubber", 0.005, 31, (t) =>
    side(s, mix(-0.84, 0.822, t), 0.144 + 0.046 * (1 - t) ** 7, 0.03),
  );
  const crease = (u, v) => {
    const z = mix(-0.549, 0.741, u);
    const y = 0.649 - 0.025 * z - 0.03 * (1 - u) ** 8 + 0.013 * v;
    return side(s, z, y, 0.003 + 0.005 * sin(PI * u) * sin(PI * v));
  };
  patch("body", 38, 3, crease);
  const seam = (v, back) =>
    back
      ? -0.644 + 0.161 * (1 - v) ** 3 - 0.012 * sin(v * PI)
      : 0.72 + 0.028 * sin(PI * v) - 0.004 * v;
  for (const rear of [true, false]) {
    cord("rubber", 0.0034, 44, (t) => {
      const z = seam(t, rear);
      return side(s, z, mix(0.246, belt(z), t), 0.0047);
    });
  }
  cord("rubber", 0.0033, 34, (t) =>
    side(s, mix(seam(0, true), seam(0, false), t), 0.246, 0.005),
  );
  for (const [k, r, h, depth] of [
    ["rubber", 0.079, 0.027, 0.005],
    ["body", 0.075, 0.018, 0.013],
    ["lamp", 0.044, 0.005, 0.018],
  ]) {
    patch(k, 19, 5, (u, v) => {
      const z = -0.493 + r * (u * 2 - 1),
        y = 0.785 + (v * 2 - 1) * h * rect(2 * u - 1);
      return side(s, z, y, depth + 0.004 * sin(v * PI));
    });
  }
  // Front wing repeater, flush fuel filler and the small tricolour.
  for (const [k, r, h, d] of [
    ["black", 0.039, 0.014, 0.005],
    ["lamp", 0.032, 0.009, 0.009],
  ]) {
    patch(k, 16, 4, (u, v) =>
      side(
        s,
        0.804 + r * (u * 2 - 1),
        0.608 + h * (2 * v - 1) * rect(2 * u - 1),
        d,
      ),
    );
  }
  if (s === -1) {
    for (const [k, rad, d] of [
      ["rubber", 0.074, 0.005],
      ["body", 0.068, 0.008],
    ]) {
      patch(k, 38, 5, (u, v) =>
        side(
          s,
          0.922 + rad * v * cos(2 * PI * u),
          0.751 + 0.95 * rad * v * sin(2 * PI * u),
          d,
        ),
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    patch(["anodised", "lamp", "red"][i], 3, 2, (u, v) =>
      side(s, -0.972 + 0.023 * (u + i), 0.876 + 0.041 * v, 0.006),
    );
  }
}
// Cant rails rise into the roof at the top of the tapered side glasses.
// The windscreen is cambered much more than the short backlight.
const cowl = 0.688,
  windTop = -0.018,
  roofEnd = -0.692,
  rearFoot = -1.648;
const cabin = [
  [rearFoot, belt(rearFoot), edge(rearFoot)],
  [-1.388, 0.946, 0.726],
  [-1.217, 1.004, 0.674],
  [-1.028, 1.087, 0.633],
  [-0.811, 1.163, 0.592],
  [roofEnd, 1.189, 0.586],
  [-0.435, 1.212, 0.582],
  [-0.287, 1.211, 0.588],
  [-0.144, 1.192, 0.598],
  [windTop, 1.157, 0.615],
  [0.125, 1.103, 0.634],
  [0.34, 0.997, 0.682],
  [0.554, 0.903, 0.745],
  [cowl, belt(cowl), edge(cowl)],
];
const rail = (z) => station(cabin, z),
  railX = (z) => station(cabin, z, 2);
function glass(z, x, d = 0) {
  const center = 1 - x * x;
  const bulge =
    0.0422 + 0.017 * wave(z, windTop, 0.161) - 0.014 * wave(z, rearFoot, 0.305);
  const arc =
    0.151 * wave(z, cowl, 0.43) +
    0.076 * wave(z, windTop, 0.271) -
    0.095 * wave(z, rearFoot, 0.287) -
    0.088 * wave(z, roofEnd, 0.28);
  return [railX(z) * x, rail(z) + center * bulge + d, z + center * arc];
}
function upper(s, z, v, d = 0) {
  let h = rail(z) - belt(z);
  return [
    s * (mix(edge(z), railX(z), v) + 0.018 * clamp(h / 0.16) * sin(PI * v) + d),
    belt(z) + v * h,
    z,
  ];
}
const winStart = 0.603,
  winEnd = -1.139;
function windowPt(s, t, v, frame = 0, d = 0) {
  let z = mix(winEnd, winStart, t);
  const height = max(0.015, rail(z) - belt(z));
  const a = min(0.427, 0.024 / height + 0.038 * (1 - t) ** 5),
    b = 1 - min(0.437, 0.032 / height);
  const cap =
    rect(max(0, 1 - t / 0.094), 2) * rect(max(0, 1 - (1 - t) / 0.114), 2);
  const top = a + (b - a) * cap;
  return upper(
    s,
    z,
    mix(
      frame === -1 ? 0 : frame === 1 ? top : a,
      frame === -1 ? a : frame === 1 ? 1 : top,
      v,
    ),
    d,
  );
}
for (const s of sides) {
  for (const [a, b] of [
    [rearFoot, winEnd],
    [winStart, cowl],
  ]) {
    patch("body", 18, 8, (u, v) => upper(s, mix(a, b, u), v));
  }
  for (const [k, frame] of [
    ["body", -1],
    ["glass", 0],
    ["body", 1],
  ]) {
    patch(k, 56, frame ? 4 : 8, (u, v) => windowPt(s, u, v, frame));
  }
  for (const v of [0, 1])
    cord("black", 0.009, 53, (t) => windowPt(s, t, v, 0, 0.004));
  patch("black", 6, 10, (u, v) =>
    windowPt(s, 0.285 - 0.021 * v + u * 0.047, v, 0, 0.006),
  );
  patch("black", 11, 7, (u, v) =>
    windowPt(s, 0.926 + 0.074 * u, v * (1 - u), 0, 0.009),
  );
  // A110 mirrors have a black stalk, lower return and a body-colour top shell.
  cord("mirror_arm", 0.023, 9, (t) => [
    s * (0.749 + 0.162 * t),
    0.883 + 0.071 * t,
    0.43 - 0.046 * t,
  ]);
  oval("mirror_arm", [s * 0.907, 0.955, 0.402], [0.115, 0.049, 0.073], 21);
  oval("mirror", [s * 0.909, 0.981, 0.407], [0.119, 0.058, 0.076], 22);
  oval("mirror_back", [s * 0.914, 0.97, 0.354], [0.103, 0.051, 0.024], 21);
  oval("mirror_glass", [s * 0.915, 0.974, 0.344], [0.096, 0.045, 0.017], 20);
}
for (const [k, z0, z1] of [
  ["glass", windTop, cowl],
  ["roof", roofEnd, windTop],
  ["glass", rearFoot, roofEnd],
]) {
  patch(k, 30, 25, (u, v) => glass(mix(z0, z1, u), 2 * v - 1));
  if (k === "roof") continue;
  const wind = z0 === windTop;
  for (const s of sides) {
    for (const [key, offset, d] of [
      ["black", 0.031, 0.004],
      ["body", 0, 0.009],
    ]) {
      patch(key, 24, 5, (u, v) => {
        const edge = wind ? 0.085 + 0.013 * (1 - u) : 0.18 + 0.185 * (1 - u);
        return glass(mix(z0, z1, u), s * (1 - v * (edge + offset)), d);
      });
    }
  }
  for (const start of [0, 1])
    patch("black", 3, 27, (u, v) =>
      glass(mix(z0, z1, start + (1 - 2 * start) * u * 0.029), v * 2 - 1, 0.005),
    );
}
box("black", [0, 0.178, 0], [1.456, 0.068, 3.471], 0.038);
patch("black", 19, 23, (u, v) =>
  glass(mix(roofEnd, windTop, u), v * 2 - 1, -0.005),
);
patch("black", 10, 8, (u, v) => [
  (2 * v - 1) * 0.641,
  0.888 + 0.285 * u,
  -0.985 + 0.261 * u,
]);
for (const s of sides) {
  cord("black", 0.008, 14, (t) =>
    glass(mix(rearFoot, roofEnd, 0.089), 0.671 * t * s, 0.01),
  );
  for (let i = 0; i < 3; i++)
    cord("rubber", 0.009, 15, (t) =>
      glass(mix(rearFoot, roofEnd, 0.046 + 0.023 * i), 0.664 * s * t, 0.012),
    );
}
box("black", [0, 0.78, 0.465], [1.47, 0.191, 0.385], 0.058);
box("black", [0, 0.639, -1.212], [1.397, 0.489, 0.78], 0.068);
box("rubber", [0, 0.527, -0.203], [0.194, 0.358, 1.21], 0.052);
box("black", [0, 0.914, 0.412], [0.257, 0.148, 0.041], 0.014, -0.18);
box("disc", [0, 0.907, 0.382], [0.222, 0.118, 0.008], 0.01, -0.18);
for (const s of sides) {
  box(
    "trimCloth",
    [s * 0.371, 0.745, -0.531],
    [0.422, 0.617, 0.136],
    0.055,
    -0.201,
  );
  box("trimCloth", [s * 0.371, 0.488, -0.251], [0.425, 0.174, 0.573], 0.062);
  box("black", [s * 0.37, 1.041, -0.617], [0.212, 0.169, 0.131], 0.05, -0.201);
  for (const e of sides)
    oval(
      "trimCloth",
      [s * 0.367 + e * 0.164, 0.685, -0.446],
      [0.054, 0.232, 0.086],
    );
  for (let n = 0; n < 6; n++)
    box(
      "rubber",
      [s * 0.368, 0.633 + n * 0.058, -0.43 - 0.009 * n],
      [0.255, 0.009, 0.012],
      0.002,
    );
  cord("rubber", 0.008, 24, (t) =>
    glass(cowl - 0.065 - 0.059 * t, s * (0.02 + 0.823 * t), 0.009),
  );
}
cord("black", 0.018, 46, (t) => [
  0.367 + 0.155 * cos(2 * PI * t),
  0.82 + 0.142 * sin(2 * PI * t),
  0.195 + 0.041 * sin(2 * PI * t),
]);
box("rubber", [0.367, 0.826, 0.19], [0.252, 0.046, 0.073], 0.02);
oval("black", [0.367, 0.82, 0.179], [0.071, 0.058, 0.038]);
// Loft the bonnet and rear deck through the wheel shoulders. The lips
// at each end wrap around the wings before meeting the side seams.
const tipHeight = (f, x) =>
  f ? 0.512 + 0.115 * x * x : 0.855 + 0.03 * bell(x / 0.65) - 0.017 * x ** 4;
const tipZ = (f, x) =>
  f
    ? 2.039 - 0.291 * (0.59 * x * x + 0.41 * x ** 6)
    : -2.054 + 0.257 * (0.497 * x * x + 0.503 * x ** 6);
function lid(f, t, x, d = 0) {
  const edgeZ = f ? noseZ : backZ,
    glassZ = f ? cowl : rearFoot;
  const z = mix(edgeZ, glassZ, t),
    a = abs(x),
    center = 1 - x * x;
  const g = glass(glassZ, x);
  const centerline = f
    ? curve(
        [
          [0, 0.512],
          [0.079, 0.554],
          [0.22, 0.621],
          [0.365, 0.697],
          [0.71, 0.815],
          [1, glass(cowl, 0)[1]],
        ],
        t,
      )
    : mix(tipHeight(false, 0), glass(rearFoot, 0)[1], t) + 0.016 * sin(t * PI);
  const mid = mix(centerline, belt(z), x * x);
  const hump = (f ? 0.055 : 0.025) * wave(a, 0.807, 0.188) * sin(PI * t);
  const ridge = (f ? 0.021 : 0.009) * bell(a / 0.063) * sin(PI * t) ** 0.66;
  const opening = t === 0 || t === 1 ? 0 : sin(PI * t);
  const correction = tipHeight(f, x) - mix(tipHeight(f, 0), belt(edgeZ), x * x);
  return [
    x * edge(z),
    mid + correction * (1 - t) + hump + ridge + d,
    mix(tipZ(f, x), g[2], t) + 0.011 * opening * center,
  ];
}
for (const f of [true, false]) {
  patch(f ? "hood" : "body", f ? 47 : 26, 52, (u, v) => lid(f, u, v * 2 - 1));
  for (const s of sides) {
    cord("rubber", 0.0031, 42, (t) =>
      lid(
        f,
        f ? 0.227 + 0.772 * t : t,
        s * (f ? 0.452 + 0.211 * t : 0.516 + 0.223 * t),
        0.004,
      ),
    );
  }
}
for (const s of sides) {
  cord("rubber", 0.003, 28, (t) =>
    lid(false, 0.483 + 0.271 * t ** 6, s * 0.651 * t, 0.005),
  );
}
for (const s of sides)
  cord("rubber", 0.003, 26, (t) =>
    lid(
      true,
      0.174 + 0.045 * t ** 5 + 0.008 * bell(t / 0.17),
      s * t * 0.454,
      0.004,
    ),
  );
function end(f, x, v, d = 0) {
  if (v > 1) {
    const out = lid(f, (v - 1) * 0.625, x, d * 0.707);
    out[2] += d * (f ? 1 : -1) * 0.62;
    return out;
  }
  const z = f ? noseZ : backZ;
  const h = mix(lo, tipHeight(f, x), v),
    mid = 1 - x * x;
  const front = curve(
    [
      [0, 0.021],
      [0.037, 0.027],
      [0.112, 0.016],
      [0.169, 0.004],
      [0.339, -0.006],
      [0.524, -0.014],
      [0.626, -0.029],
      [0.691, -0.034],
      [0.857, -0.007],
      [1, 0],
    ],
    v,
  );
  const back = curve(
    [
      [0, 0.009],
      [0.142, 0.012],
      [0.264, 0.021],
      [0.397, 0.013],
      [0.476, 0.004],
      [0.628, -0.019],
      [0.718, 0.004],
      [0.838, 0.019],
      [1, 0],
    ],
    v,
  );
  const inset = f
    ? -0.027 * wave(v, 0.637, 0.128) * wave(abs(x), 0.85, 0.071)
    : -0.078 *
      rect(abs(x) / 0.489, 6) *
      smooth((v - 0.45) / 0.074) *
      smooth((0.715 - v) / 0.074);
  return [
    x * width(z, h),
    h,
    tipZ(f, x) + (f ? 1 : -1) * (d + (f ? front : back) * mid + inset),
  ];
}
for (const f of [true, false])
  patch(f ? "front" : "rear", 72, 34, (u, v) => end(f, u * 2 - 1, v));
// Deep lower aperture and sloping outer brake ducts.
const frontAt = (x, h, d) =>
  end(true, x, (h - lo) / (tipHeight(true, x) - lo), d);
const rearAt = (x, h, d) =>
  end(false, x, (h - lo) / (tipHeight(false, x) - lo), d);
function grille(u, v, d = 0) {
  const x = (2 * u - 1) * (0.921 - 0.094 * v - 0.139 * v ** 3);
  return frontAt(x, 0.181 + 0.187 * v + 0.007 * x * x, 0.009 + d);
}
patch("black", 48, 14, grille);
for (let n = 1; n < 4; n++)
  cord("ceramic", 0.004, 38, (t) => grille(t, n * 0.24, 0.004));
for (let n = 0; n <= 8; n++) {
  let u = (n + 0.81) / 9.62;
  cord("rubber", 0.006, 6, (t) => grille(u, t, 0.006));
}
for (const s of sides) {
  patch("black", 9, 9, (u, v) =>
    frontAt(
      s * (0.989 - u * (0.017 + 0.108 * v + 0.031 * sin(v * PI))),
      0.237 + 0.246 * v - 0.05 * u,
      0.011,
    ),
  );
  for (let j = 1; j <= 2; j++)
    cord("ceramic", 0.004, 7, (t) =>
      frontAt(s * (0.987 - t * (0.041 + 0.038 * j)), 0.257 + 0.061 * j, 0.014),
    );
  cord("black", 0.005, 28, (t) => grille(t, 1));
  cord("rubber", 0.005, 18, (t) => grille((s + 1) / 2, t));
}
patch("black", 40, 5, (u, v) =>
  frontAt(
    2 * u - 1,
    0.132 + 0.021 * v + 0.019 * rect((2 * u - 1) / 0.591, 8),
    0.015,
  ),
);
patch("black", 40, 2, (u, v) => {
  const p = frontAt(
    2 * u - 1,
    0.132 + 0.019 * rect((2 * u - 1) / 0.591, 8),
    0.011,
  );
  p[2] -= 0.14 * v;
  return p;
});
// Rally lamps have slightly canted, raised bezels. Primary headlamps
// project from individual swept-back, tapered cut lines over each wing.
for (const s of sides) {
  const pod = (x, y, d = 0) => [
    s * (0.362 + x),
    0.495 + y,
    2.011 - 0.231 * x - 0.223 * y + d,
  ];
  const sweep = (x, y, d = 0) => {
    let a = 0.783 + 0.174 * x + 0.026 * y;
    const t = 0.162 - 0.029 * x + (0.122 + 0.037 * x) * y;
    const p = lid(true, t, s * a, d * 0.769);
    p[2] += d * 0.499;
    return p;
  };
  for (const main of [false, true]) {
    const surf = main ? sweep : pod;
    const shape = (x, y, d) =>
      surf(x * (main ? 1 : 0.095), y * (main ? 1 : 0.095), d);
    const rim = (k, w, rad, d) =>
      cord(k, w, 46, (t) =>
        shape(rad * cos(2 * PI * t), rad * sin(2 * PI * t), d),
      );
    patch("front", 44, 5, (u, v) => {
      const rad = 1 + (main ? 0.061 : 0.239) * v;
      const d = 0.008 - (main ? 0.014 : 0.096) * v * v;
      const p = shape(rad * cos(2 * PI * u), rad * sin(2 * PI * u), d);
      if (!main) p[1] -= 0.034 * v * v;
      return p;
    });
    ring("black", [0, 0], 1, 1, (x, y, a) => shape(x, y, 0.01 + 0.01 * a), 36);
    rim("rubber", 0.007, 1, 0.009);
    rim("chrome", 0.004, 0.955, 0.014);
    ring(
      "black",
      [0, 0],
      0.876,
      0.876,
      (x, y, a) => shape(x, y, 0.016 + 0.006 * a),
      30,
    );
    const center = main ? [0.103, -0.086] : [0, 0],
      rx = main ? 0.554 : 0.863,
      ry = main ? 0.665 : 0.862;
    const cup = (x, y, d) => {
      const p = shape(
        center[0] + rx * (x - (main ? 0.128 * y : 0)),
        center[1] + ry * (y - (main ? 0.241 * x : 0)),
        d,
      );
      return p;
    };
    for (const [k, r, z] of [
      ["reflector", 1, 0.024],
      ["black", 0.811, 0.029],
      ["black", 0.703, 0.033],
      ["reflector", 0.63, 0.035],
      ["ceramic", 0.543, 0.038],
      ["projector", 0.397, 0.04],
    ]) {
      ring(
        k,
        [0, 0],
        r,
        r,
        (x, y, a) => cup(x, y, z + (k === "projector" ? 0.015 : 0.003) * a),
        24,
      );
    }
    cord("projector", 0.006, 42, (t) =>
      cup(0.91 * cos(t * PI * 2), 0.91 * sin(t * PI * 2), 0.026),
    );
    if (main) {
      cord("lamp", 0.007, 36, (t) =>
        shape(
          0.89 * cos((0.76 + 1.141 * t) * PI),
          0.89 * sin((0.76 + 1.141 * t) * PI),
          0.023,
        ),
      );
      cord("reflector", 0.005, 17, (t) =>
        shape(-0.211 - 0.591 * t, -0.694 + 0.479 * t, 0.023),
      );
      for (let n = 0; n < 3; n++)
        oval(
          "projector",
          shape(-0.512 - 0.119 * n, -0.352 + 0.141 * n, 0.022),
          [0.009, 0.009, 0.009],
          9,
        );
      cord("chrome", 0.005, 16, (t) =>
        shape(
          0.77 * cos((0.129 + 0.597 * t) * PI),
          0.79 * sin((0.129 + 0.597 * t) * PI),
          0.025,
        ),
      );
    }
    ring(
      "lens",
      [0, 0],
      0.938,
      0.938,
      (x, y, a) => shape(x, y, 0.023 + 0.037 * a),
      30,
    );
  }
}
// Recessed display plates, raised aluminium lettering.
const strokes = {
  A: [
    [
      [0, 0],
      [0.5, 1],
      [1, 0],
    ],
    [
      [0.17, 0.34],
      [0.83, 0.34],
    ],
  ],
  L: [
    [
      [0, 1],
      [0, 0],
      [1, 0],
    ],
  ],
  P: [
    [
      [0, 0],
      [0, 1],
      [0.882, 1],
      [1, 0.8],
      [0.882, 0.55],
      [0, 0.55],
    ],
  ],
  I: [
    [
      [0.5, 1],
      [0.5, 0],
    ],
  ],
  N: [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  ],
  E: [
    [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ],
    [
      [0, 0.52],
      [0.87, 0.52],
    ],
  ],
  1: [
    [
      [0, 0.76],
      [0.47, 1],
      [0.47, 0],
    ],
  ],
  0: [
    [
      [0.176, 0],
      [0, 0.09],
      [0, 0.91],
      [0.176, 1],
      [0.81, 1],
      [1, 0.91],
      [1, 0.09],
      [0.81, 0],
      [0.176, 0],
    ],
  ],
  D: [
    [
      [0, 0],
      [0, 1],
      [0.75, 1],
      [1, 0.8],
      [1, 0.2],
      [0.75, 0],
      [0, 0],
    ],
  ],
};
for (const f of [true, false]) {
  const face = f ? frontAt : rearAt,
    sg = f ? 1 : -1;
  const plateY = f ? 0.354 : 0.566,
    plateZ = f ? 2.039 : -2.004;
  box("rubber", [0, plateY, plateZ], [0.541, 0.127, 0.032], 0.012);
  box(
    f ? "porcelain" : "bronze",
    [0, plateY, plateZ + sg * 0.016],
    [0.518, 0.109, 0.012],
    0.008,
  );
  box(
    "anodised",
    [sg * -0.232, plateY, plateZ + sg * 0.022],
    [0.043, 0.109, 0.003],
    0.002,
  );
  for (const word of ["ALPINE", "A110 DD"]) {
    const badge = word === "ALPINE";
    const point = (n, [u, v]) => {
      const x =
        sg *
        ((n - (word.length - 1) / 2) * (badge ? 0.07 : 0.062) +
          (u - 0.5) * (badge ? 0.041 : 0.035));
      return badge
        ? face(x / 0.773, (f ? 0.432 : 0.797) + v * 0.026, 0.011)
        : [x + 0.018 * sg, plateY + (v - 0.5) * 0.072, plateZ + sg * 0.024];
    };
    [...word].forEach((letter, n) => {
      for (const line of strokes[letter] || [])
        for (let j = 1; j < line.length; j++)
          cord(badge ? "chrome" : "black", badge ? 0.0034 : 0.0065, 1, (t) =>
            blend(point(n, line[j - 1]), point(n, line[j]), t),
          );
    });
  }
}
// Full-width diffuser sculpted between the rear arch extensions.
function diffuser(x, v, d = 0) {
  const y = 0.132 + 0.232 * rect(x, 4) * v;
  return rearAt(0.942 * x, y, d + 0.009);
}
patch("black", 52, 14, (u, v) => diffuser(u * 2 - 1, v));
cord("ceramic", 0.006, 56, (t) => diffuser(2 * t - 1, 0.981, 0.003));
cord("rubber", 0.006, 56, (t) => diffuser(2 * t - 1, 0.754, 0.009));
for (const s of sides) {
  for (const n of [0.291, 0.727])
    ring("rubber", [s * n, 0.417], 0.017, 0.012, (x, y) => rearAt(x, y, 0.004));
  for (const x of [0.274, 0.516, 0.768])
    patch("ceramic", 2, 4, (u, v) =>
      diffuser(s * x, 0.876 * v, 0.013 + 0.028 * u * (1 - v)),
    );
  const rim = (t, k) => {
    const y = cos(t),
      r = 0.111 + 0.014 * y + 0.019 * rect(y, 2);
    return rearAt(s * k * r, 0.243 + 0.059 * k * y, 0.018);
  };
  cord("chrome", 0.01, 22, (t) => rim(t * PI, 1));
  for (const j of [-1, 1])
    cord("chrome", 0.01, 4, (t) =>
      rearAt(s * (0.111 + j * 0.014) * t, 0.243 + 0.059 * j, 0.018),
    );
  patch("black", 10, 8, (u, v) => {
    let a = rim(v * PI, 1);
    a[0] *= u;
    return a;
  });
  patch("red", 9, 2, (u, v) =>
    diffuser(s * (0.586 + 0.199 * u), 0.841 + 0.075 * v, 0.022),
  );
  // Zig-zag light guides housed inside smoked lenses.
  const tail = (u, v, d = 0) => {
    const x = 0.488 + 0.512 * u - 0.106 * v * (1 - u);
    const y = 0.718 + 0.012 * u + (0.123 - 0.057 * u * u) * v - 0.029 * u ** 5;
    return rearAt(s * x, y, 0.007 + d);
  };
  patch("black", 24, 6, (u, v) => tail(u, v));
  patch("tailRuby", 24, 6, (u, v) =>
    tail(0.031 + 0.936 * u, 0.167 + 0.611 * v, 0.005),
  );
  cord("lamp", 0.004, 16, (t) => tail(0.677 + 0.277 * t, 0.284, 0.012));
  for (const j of [-1, 1])
    cord("red", 0.009, 28, (t) =>
      tail(
        0.021 + 0.941 * t,
        0.497 + j * (0.087 + 0.066 * cos(3 * PI * t)),
        0.017,
      ),
    );
  patch("lens", 24, 6, (u, v) => tail(u, v, 0.026));
  cord("rubber", 0.004, 24, (t) => rearAt(s * (0.351 * t), 0.657, 0.006));
  patch("rubber", 21, 4, (u, v) =>
    rearAt(s * (0.324 + 0.016 * v) * u, 0.659 + 0.011 * v, 0.008),
  );
  cord("rubber", 0.004, 18, (t) =>
    rearAt(s * (0.351 + 0.19 * t), 0.657 - 0.113 * t * t, 0.009),
  );
  cord("rubber", 0.003, 18, (t) => rearAt(s * 0.409 * t, 0.852, 0.006));
}
box("red", [0, 0.843, -2.066], [0.324, 0.014, 0.017], 0.006);
const stock = new Map();
for (const [g, k] of pieces) {
  const p = g.attributes.position,
    ix = g.index?.array || Array.from({ length: p.count }, (_, i) => i);
  const list = stock.get(k) || [];
  stock.set(k, list);
  const verts = Array.from({ length: p.count }, (_, i) => [
    ...Array.from(p.array.subarray(i * 3, i * 3 + 3), (v) =>
      Math.round((v * 32767) / 3),
    ),
    ...Array.from(g.attributes.normal.array.subarray(i * 3, i * 3 + 3), (v) =>
      Math.round(v * 127),
    ),
  ]);
  // The centres of radial patches collapse into a single vertex. Omit
  // zero-area faces here, after quantisation, just as mesh importers do.
  for (let i = 0; i < ix.length; i += 3) {
    const tri = [verts[ix[i]], verts[ix[i + 1]], verts[ix[i + 2]]];
    const [a, b, c] = tri.map((value) => new T.Vector3(...value));
    const n = b.sub(a).cross(c.sub(a));
    if (!n.lengthSq()) continue;
    n.normalize();
    for (const v of tri) {
      if (!v[3] && !v[4] && !v[5]) {
        v.splice(3, 3, ...n.toArray().map((x) => Math.round(x * 127)));
      }
    }
    list.push(tri);
  }
}
// Quantise positions and normals in the same glTF format as bake.mjs.
const doc = {
  asset: { version: "2.0", generator: "Drag District" },
  extensionsUsed: ["KHR_mesh_quantization"],
  extensionsRequired: ["KHR_mesh_quantization"],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, scale: [3, 3, 3] }],
  meshes: [{ primitives: [] }],
  materials: [],
  bufferViews: [],
  accessors: [],
  buffers: [],
};
let bytes = 0,
  bins = [];
function buffer(data, componentType, type, stride, opts = {}) {
  const bin = Buffer.from(data.buffer);
  const bufferView =
    doc.bufferViews.push({
      buffer: 0,
      byteOffset: bytes,
      byteLength: bin.length,
      ...(stride ? { byteStride: stride, target: 34962 } : { target: 34963 }),
    }) - 1;
  const pad = (4 - (bin.length % 4)) % 4;
  bins.push(bin, Buffer.alloc(pad));
  bytes += bin.length + pad;
  return (
    doc.accessors.push({
      bufferView,
      componentType,
      type,
      count: stride ? bin.length / stride : data.length,
      ...(stride ? { normalized: true } : {}),
      ...opts,
    }) - 1
  );
}
function mesh(name, tris) {
  if (!tris.length) return;
  const pos = [],
    norm = [],
    indices = [],
    seen = new Map(),
    min = [32767, 32767, 32767],
    max = [-32767, -32767, -32767];
  for (const tri of tris)
    for (const v of tri) {
      const key = v.join();
      if (!seen.has(key)) {
        if (!v.every(Number.isFinite)) throw Error(name);
        seen.set(key, seen.size);
        pos.push(...v.slice(0, 3), 0);
        norm.push(...v.slice(3), 0);
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], v[i]);
          max[i] = Math.max(max[i], v[i]);
        }
      }
      indices.push(seen.get(key));
    }
  if (seen.size >= 65535) throw Error(name);
  doc.meshes[0].primitives.push({
    material: doc.materials.push({ name, doubleSided: true }) - 1,
    attributes: {
      POSITION: buffer(new Int16Array(pos), 5122, "VEC3", 8, { min, max }),
      NORMAL: buffer(new Int8Array(norm), 5120, "VEC3", 4),
    },
    indices: buffer(new Uint16Array(indices), 5123, "SCALAR", 0),
  });
}
for (const [key, tris] of stock) mesh(key, tris);
doc.buffers.push({ byteLength: bytes });
const json = Buffer.from(JSON.stringify(doc)),
  j = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const words = (...a) => Buffer.from(new Uint32Array(a).buffer);
const out = Buffer.concat([
  words(0x46546c67, 2, 28 + j.length + bytes, j.length, 0x4e4f534a),
  j,
  words(bytes, 0x004e4942),
  ...bins,
]);
fs.writeFileSync("models/" + id + ".glb", out);
console.log(
  id,
  axlesFit,
  out.length,
  "bytes",
  [...stock.values()].reduce((a, t) => a + t.length, 0),
  "tris",
);
