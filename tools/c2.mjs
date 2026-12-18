// Original compact three-door model. Run node tools/c2.mjs from the game folder.
// Coordinates in metres, +Z forward, ground plane y = 0. Wheel centres are
// (+/-0.717, 0.293, 1.010/-1.305). Wheels and exhausts come from the game.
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
      p.push(...fn(i / m, j / n));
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
const waist = 0.876;
const axles = [1.01, -1.305],
  radius = 0.33;
function sideWidth(y, z) {
  const x = curve(
    [
      [0.115, 0.738],
      [0.165, 0.768],
      [0.21, 0.789],
      [0.355, 0.8],
      [0.426, 0.806],
      [0.525, 0.81],
      [0.745, 0.804],
      [0.808, 0.793],
      [waist, 0.77],
    ],
    y,
  );
  const d = Math.min(...axles.map((c) => Math.hypot(z - c, max(y - 0.293, 0))));
  const flare = 0.035 * exp(-(((d - 0.358) / 0.089) ** 2));
  return (
    x +
    flare -
    0.005 * exp(-(((y - 0.687) / 0.03) ** 2)) -
    0.014 * clamp((-z - 1.48) / 0.4) ** 2
  );
}
// Upper nose goes from projecting chin to a stepped bumper, lamp shelf and a short bonnet.
function nose(y) {
  return curve(
    [
      [0.115, 1.797],
      [0.148, 1.811],
      [0.195, 1.794],
      [0.28, 1.786],
      [0.38, 1.808],
      [0.405, 1.821],
      [0.475, 1.828],
      [0.501, 1.806],
      [0.527, 1.759],
      [0.558, 1.749],
      [0.647, 1.722],
      [0.685, 1.695],
      [0.713, 1.637],
      [0.786, 1.412],
      [0.844, 1.104],
      [waist, 0.885],
    ],
    y,
  );
}
function back(y) {
  return curve(
    [
      [0.115, -1.752],
      [0.156, -1.755],
      [0.216, -1.788],
      [0.368, -1.806],
      [0.445, -1.827],
      [0.5, -1.811],
      [0.526, -1.767],
      [0.55, -1.76],
      [0.7, -1.775],
      [0.812, -1.764],
      [waist, -1.743],
    ],
    y,
  );
}
function edge(f, y) {
  return f ? nose(y) - 0.206 : back(y) + 0.114;
}
function end(f, x, y, depth = 0) {
  const a = sideWidth(y, edge(f, y)),
    u = x / a;
  const crown = f
    ? 0.044 *
      clamp((y - 0.656) / 0.127) *
      clamp((0.88 - y) / 0.032) *
      (1 - u * u) ** 2
    : 0;
  return [
    x,
    y + crown,
    (f ? nose(y) : back(y)) +
      (f ? 1 : -1) *
        (depth -
          (f ? 0.206 : 0.114) *
            (0.28 * u * u + 0.47 * u ** 6 + 0.25 * u ** 18)),
  ];
}
for (const f of [true, false]) {
  const steps = f
    ? [
        0.115, 0.147, 0.19, 0.373, 0.405, 0.488, 0.51, 0.531, 0.64, 0.67, 0.688,
        0.718, 0.78, 0.842, 0.876,
      ]
    : [0.115, 0.172, 0.36, 0.423, 0.49, 0.528, 0.564, 0.71, 0.8, 0.876];
  for (let i = 1; i < steps.length; i++)
    patch(
      f && steps[i] > 0.67 ? "hood" : f ? "front" : "rear",
      36,
      4,
      (u, v) => {
        const y = mix(steps[i - 1], steps[i], v);
        return end(f, (2 * u - 1) * sideWidth(y, edge(f, y)), y);
      },
    );
}
for (const s of [-1, 1]) {
  const side = (z, y, d = 0) => [s * (sideWidth(y, z) + d), y, z];
  // True semicircular openings with folded metal lips and recessed inner liners.
  const sideBands = [
    [-1.65, -1.635],
    [-0.975, 0.68],
    [1.34, 1.68],
  ];
  for (const [a, b] of sideBands)
    patch("body", a === -0.975 ? 43 : 12, 25, (u, v) => {
      const y = mix(0.115, 0.637, v),
        z = mix(a < -1.64 ? edge(false, y) : a, b > 1.4 ? edge(true, y) : b, u);
      return side(z, y);
    });
  patch("body", 66, 18, (u, v) => {
    const y = mix(0.637, waist, v);
    return side(mix(edge(false, y), edge(true, y), u), y);
  });
  for (const c of axles) {
    patch("fenders", 40, 12, (u, v) => {
      const z = c + radius * cos(PI * u),
        y = mix(0.293 + radius * sin(PI * u), 0.637, v);
      return side(z, y);
    });
    const lip = (u, r) => {
      const t = clamp((u - 0.125) / 0.75);
      const y = 0.293 + r * sin(t * PI) - 0.178 * max(0, 1 - min(u, 1 - u) * 8);
      const z = max(edge(false, y), c + r * cos(t * PI));
      return side(z, y, 0.006);
    };
    patch("fenders", 56, 5, (u, v) => {
      const p = lip(u, radius + v * 0.046);
      p[0] += s * (0.005 * sin(v * PI) - 0.006 * v ** 5);
      return p;
    });
    patch("black", 62, 2, (u, v) => {
      const p = lip(u, radius);
      p[0] -= s * 0.274 * v;
      return p;
    });
    patch("black", 48, 1, (u, v) => {
      const p = lip(u, radius);
      return [s * 0.58, mix(0.117, p[1], v), p[2]];
    });
  }
  box("skirts", [s * 0.787, 0.153, -0.146], [0.067, 0.088, 1.665], 0.018);
}
box("black", [0, 0.135, 0], [1.375, 0.035, 3.29], 0.015);
// Body-colour roll-under panels around both ends of the floor pan.
for (const f of [false, true]) {
  patch(f ? "front" : "rear", 42, 5, (u, v) => {
    const p = end(f, (2 * u - 1) * sideWidth(0.115, edge(f, 0.115)), 0.115);
    return [
      p[0] * (1 - 0.093 * v),
      p[1] - 0.009 * sin(v * PI),
      f ? p[2] - 0.169 * v : min(-1.638, p[2] + 0.109 * v),
    ];
  });
}

// Glasshouse: the rear quarter light falls lower than the door window.
const top = (t) => mix(waist, 1.371, t);
const extremity = (f, t) =>
  mix(edge(f, waist), f ? -0.118 : -1.455, t) +
  (f ? 0.084 : -0.054) * sin(t * PI);
function cabinX(t, z) {
  return (
    mix(sideWidth(waist, z), 0.613, t) + 0.028 * sin(t * PI) - 0.013 * t ** 10
  );
}
function pane(f, t, u) {
  const z = extremity(f, t),
    w = cabinX(t, z);
  return [
    w * u,
    top(t) + (f ? 0.023 : 0.017) * t * (1 - u * u),
    z +
      (f ? 0.206 - 0.112 * t : -0.114 + 0.047 * t) *
        (1 - 0.28 * u * u - 0.47 * u ** 6 - 0.25 * u ** 18),
  ];
}
for (const f of [true, false]) {
  const hi = 0.948,
    lo = f ? 0.052 : 0.077;
  patch("glass", 36, 16, (u, v) =>
    pane(f, mix(lo, hi, v), 0.899 * (2 * u - 1)),
  );
  for (const [a, b] of [
    [0, lo],
    [hi, 1],
  ])
    patch("black", 36, 3, (u, v) => pane(f, mix(a, b, v), 0.899 * (2 * u - 1)));
  for (const s of [-1, 1]) {
    patch("black", 4, 15, (u, v) => pane(f, v, s * mix(0.899, 0.925, u)));
    patch("body", 5, 15, (u, v) => pane(f, v, s * mix(0.925, 1, u)));
    cord("black", 0.005, 14, (v) => pane(f, v, s * 0.926));
  }
}
for (const s of [-1, 1]) {
  const surface = (z, t, offset = 0) => [
    s * (cabinX(t, z) + offset),
    top(t),
    z,
  ];
  // Pillar and frame widths vary with height.
  const pillar = (t) => -0.672 - 0.032 * t;
  const A = (t) => extremity(true, t) - 0.079 - 0.042 * t ** 8;
  const C = (t) => extremity(false, t) + 0.122 + 0.047 * t ** 9;
  const sections = [
    ["body", (t) => extremity(false, t), (t) => C(t) - 0.018],
    ["black", (t) => C(t) - 0.018, C],
    ["glass", C, (t) => pillar(t) - 0.061],
    ["black", (t) => pillar(t) - 0.061, (t) => pillar(t) + 0.059],
    ["glass", (t) => pillar(t) + 0.059, A],
    ["black", A, (t) => A(t) + 0.021],
    ["body", (t) => A(t) + 0.021, (t) => extremity(true, t)],
  ];
  for (const [mat, a, b] of sections) {
    const isWindow = mat === "glass",
      door = a !== C;
    const bot = (u) =>
      !isWindow
        ? 0
        : door
          ? 0.061 + 0.187 * (1 - u) ** 1.4
          : 0.025 + 0.044 * (1 - u) ** 2;
    const high = (u) =>
      !isWindow
        ? mat === "black"
          ? 0.939
          : 1
        : 0.938 -
          0.063 * (door ? u ** 8 : (1 - u) ** 8) -
          0.026 * (door ? (1 - u) ** 8 : u ** 8);
    function p(u, v, d = 0) {
      return surface(mix(a(v), b(v), u), v, d);
    }
    patch(mat, isWindow ? 28 : 6, 16, (u, v) => p(u, mix(bot(u), high(u), v)));
    if (mat === "black")
      patch("body", 6, 3, (u, v) => p(u, mix(high(u), 1, v)));
    if (isWindow) {
      patch("body", 28, 4, (u, v) => p(u, v * max(0, bot(u) - 0.023)));
      patch("black", 28, 2, (u, v) => p(u, bot(u) - 0.023 * v));
      patch("black", 28, 2, (u, v) => p(u, high(u) + 0.025 * v));
      patch("body", 28, 3, (u, v) => p(u, mix(high(u) + 0.025, 1, v)));
      cord("rubber", 0.008, 28, (u) => p(u, bot(u) - 0.014, 0.002));
    }
  }
  // Door reveals, rub strip, keyhole, repeater and half-shell mirrors
  const side = (z, y, d = 0) => [s * (sideWidth(y, z) + d), y, z];
  const frontSeam = (y) =>
    0.564 -
    0.024 * sin(((y - 0.163) * PI) / 0.713) +
    0.044 * ((y - 0.163) / 0.713) ** 5;
  const rearSeam = (y) =>
    -0.652 -
    0.019 * sin(((y - 0.163) * PI) / 0.713) -
    0.028 * ((y - 0.163) / 0.713) ** 4;
  for (const seam of [frontSeam, rearSeam])
    cord("rubber", 0.0038, 34, (u) => {
      const y = mix(0.193, 0.876, u);
      return side(seam(y), y, 0.001);
    });
  cord("rubber", 0.0035, 32, (u) =>
    side(mix(frontSeam(0.193), rearSeam(0.193), u), 0.193, 0.001),
  );
  cord("rubber", 0.003, 10, (u) => surface(-0.68 - 0.024 * u, u, 0.003));
  for (const [a, b] of [
    [-0.964, -0.679],
    [-0.664, 0.515],
  ]) {
    patch("rubber", 26, 7, (u, v) => {
      const z = mix(a, b, u),
        y = 0.345 + (0.032 * (0.515 - z)) / 1.48 + 0.065 * v;
      return side(
        z,
        y,
        0.002 + 0.016 * sin(PI * v) ** 0.3 * sin(PI * u) ** 0.25,
      );
    });
  }
  oval("rubber", side(-0.504, 0.802, 0.003), [0.011, 0.03, 0.088]);
  oval("body", side(-0.504, 0.805, 0.015), [0.018, 0.021, 0.076]);
  oval("chrome", side(-0.556, 0.805, 0.032), [0.005, 0.009, 0.009]);
  oval("reflector", side(0.692, 0.691, 0.004), [0.013, 0.021, 0.057]);
  oval("lamp", side(0.693, 0.692, 0.015), [0.008, 0.015, 0.044]);
  if (s === -1)
    cord("rubber", 0.003, 34, (u) =>
      side(
        -1.118 + 0.071 * cos(u * 2 * PI),
        0.743 + 0.071 * sin(u * 2 * PI),
        0.002,
      ),
    );
  patch("black", 8, 6, (u, v) =>
    surface(A(0.272 * v) - 0.102 * (1 - v) * u, 0.272 * v, 0.009),
  );
  cord("mirror_arm", 0.027, 10, (u) => [
    s * (0.723 + 0.128 * u),
    0.952 + 0.048 * u,
    0.454 - 0.07 * u,
  ]);
  oval("mirror_back", [s * 0.867, 1.009, 0.391], [0.116, 0.079, 0.075]);
  oval("mirror", [s * 0.867, 1.021, 0.418], [0.114, 0.072, 0.064]);
  oval("mirror_glass", [s * 0.867, 1.011, 0.337], [0.097, 0.058, 0.018]);
  // Seats and head restraints
  for (const z of [-0.365, -1.123]) {
    box(
      "trimCloth",
      [s * 0.34, 0.694, z],
      [0.461, 0.524, 0.137],
      0.058,
      -0.193,
    );
    for (const x of [-0.07, 0.07])
      box("disc", [s * 0.34 + x, 0.958, z - 0.05], [0.018, 0.117, 0.018]);
    box(
      "trimCloth",
      [s * 0.34, 1.057, z - 0.056],
      [0.243, 0.188, 0.122],
      0.042,
    );
  }
  // Wiper blade on each half of the windscreen
  cord("black", 0.009, 18, (u) => {
    const p = pane(true, 0.103 + 0.048 * u, s * (0.029 + 0.747 * u));
    p[2] += 0.009;
    return p;
  });
}
box("black", [0, 0.792, 0.575], [1.471, 0.192, 0.396], 0.08);
cord("rubber", 0.019, 34, (t) => [
  0.346 + 0.165 * cos(2 * PI * t),
  0.878 + 0.155 * sin(2 * PI * t),
  0.313 + 0.068 * sin(2 * PI * t),
]);
function roof(u, v) {
  const p = blend(pane(false, 1, u), pane(true, 1, u), v);
  p[1] += sin(PI * v) * 0.068 * (1 - 0.29 * u * u - 0.71 * u ** 8);
  return p;
}
patch("roof", 32, 26, (u, v) => roof(2 * u - 1, v));
for (const s of [-1, 1]) {
  cord("rubber", 0.005, 28, (v) => roof(0.924 * s, v));
}
box("factory_spoiler", [0, 1.392, -1.526], [1.214, 0.041, 0.202], 0.018, 0.081);
box("factory_red", [0, 1.379, -1.629], [0.34, 0.022, 0.018]);
cord("black", 0.005, 6, (t) => [0, 1.428 + 0.174 * t, -1.247 - 0.129 * t]);
oval("black", [0, 1.426, -1.247], [0.031, 0.024, 0.066]);
// Front & rear lights are patches on the sheet metal, with stepped housings,
// mirrored reflectors, bulbs and separate clear lenses.
const F = (x, y, d) => end(true, x, y, d),
  B = (x, y, d) => end(false, x, y, d);
for (const s of [-1, 1]) {
  const light = (u, v, d = 0) => {
    const y = 0.536 + 0.275 * v;
    const a = curve(
      [
        [0, 0.426],
        [0.07, 0.404],
        [0.25, 0.42],
        [0.62, 0.495],
        [0.86, 0.565],
        [1, 0.702],
      ],
      v,
    );
    const b = curve(
      [
        [0, 0.671],
        [0.075, 0.718],
        [0.46, 0.762],
        [0.876, 0.747],
        [1, 0.718],
      ],
      v,
    );
    return F(s * mix(a, b, u), y, d);
  };
  patch("black", 19, 20, (u, v) => light(u, v, 0.007));
  patch("reflector", 18, 20, (u, v) =>
    light(0.026 + 0.948 * u, 0.027 + 0.935 * v, 0.012),
  );
  const pod = (x, y, rx, ry, amber = false) => {
    for (const [key, size, d] of [
      ["disc", 1, 0.018],
      ["chrome", 0.929, 0.023],
      ["black", 0.783, 0.028],
      ["reflector", 0.704, 0.031],
      [amber ? "amber" : "projector", 0.54, 0.035],
      [amber ? "amber" : "lamp", 0.32, 0.04],
    ]) {
      ring(key, [x, y], rx * size, ry * size, (x, y, t) =>
        F(s * x, y, d + 0.004 * t),
      );
    }
  };
  pod(0.54, 0.632, 0.09, 0.079);
  pod(0.665, 0.654, 0.058, 0.061);
  pod(0.685, 0.57, 0.031, 0.021, true);
  // Fluted reflector over the main beam
  for (let i = 0; i < 9; i++)
    cord("chrome", 0.0026, 6, (t) =>
      F(s * (0.585 + 0.014 * i + 0.037 * t), 0.718 + 0.061 * t, 0.023),
    );
  patch("lens", 19, 20, (u, v) =>
    light(u, v, 0.017 + 0.049 * sqrt(max(0, sin(u * PI) * sin(v * PI)))),
  );
  cord("rubber", 0.0032, 24, (v) =>
    F(s * (0.708 - 0.142 * v), mix(0.806, 0.874, v), 0.007),
  );
  // Fog light bezel, bumper corner protection
  patch("rubber", 16, 10, (u, v) =>
    F(
      s * (0.599 + (0.092 - 0.014 * (2 * v - 1) ** 8) * (2 * u - 1)),
      0.204 + 0.148 * v,
      0.006 + 0.005 * sin(PI * v),
    ),
  );
  for (const [k, r, d] of [
    ["black", 0.064, 0.012],
    ["chrome", 0.055, 0.02],
    ["reflector", 0.046, 0.024],
    ["projector", 0.035, 0.029],
  ]) {
    ring(k, [0.599, 0.277], r, r, (x, y, t) => F(s * x, y, d + 0.009 * t));
  }
  patch("rubber", 16, 6, (u, v) =>
    F(
      s *
        mix(
          0.276 + 0.008 * (2 * v - 1) ** 6,
          0.768 - 0.024 * (2 * v - 1) ** 4,
          u,
        ),
      0.412 - 0.017 * u + 0.072 * v,
      0.006 + 0.011 * sin(v * PI),
    ),
  );
  // Upright rear corners wrap around the hatch glass.
  const tail = (u, v, d) => {
    const y = 0.544 + 0.758 * v,
      t = (y - waist) / 0.495;
    if (t <= 0)
      return B(
        s *
          mix(
            0.564 + 0.039 * (1 - v) ** 5,
            sideWidth(y, edge(false, y)) * 0.994,
            u,
          ),
        y,
        d,
      );
    return pane(false, t, s * mix(0.731, 0.999, u)).map((a, i) =>
      i === 2 ? a - d : a,
    );
  };
  patch("black", 14, 29, (u, v) => tail(u, v, 0.005));
  patch("red", 14, 29, (u, v) =>
    tail(0.035 + 0.937 * u, 0.016 + 0.967 * v, 0.012 + 0.009 * sin(u * PI)),
  );
  for (const [a, b, k] of [
    [0.07, 0.166, "lamp"],
    [0.26, 0.355, "reflector"],
    [0.366, 0.475, "red"],
    [0.491, 0.552, "amber"],
  ]) {
    patch(k, 14, 4, (u, v) => tail(0.128 + u * 0.704, mix(a, b, v), 0.024));
  }
  for (let i = 0; i < 20; i++)
    cord("red", 0.0024, 9, (u) =>
      tail(0.095 + u * 0.794, 0.57 + 0.0176 * i, 0.024),
    );
  patch("lens", 14, 29, (u, v) => tail(u, v, 0.032));
  cord("rubber", 0.003, 26, (v) =>
    B(s * (0.555 - 0.038 * (1 - v) ** 8), 0.537 + 0.339 * v, 0.003),
  );
  patch("rubber", 20, 8, (u, v) =>
    B(
      s *
        mix(
          0.022 + 0.02 * (2 * v - 1) ** 8,
          0.757 - 0.027 * (2 * v - 1) ** 8,
          u,
        ),
      0.386 + 0.081 * v,
      0.003 + 0.011 * sin(v * PI),
    ),
  );
  patch("red", 12, 4, (u, v) =>
    B(s * (0.537 + 0.132 * u), 0.248 + 0.032 * v, 0.009),
  );
  cord("rubber", 0.0035, 14, (u) =>
    F(
      s * mix(0.7, sideWidth(0.5, edge(true, 0.5)), u),
      0.527 - 0.027 * u,
      0.004,
    ),
  );
  cord("rubber", 0.003, 12, (u) => {
    const z = mix(edge(true, 0.5), 1.301, u),
      y = 0.5 + 0.019 * u;
    return [s * (sideWidth(y, z) + 0.003), y, z];
  });
  cord("rubber", 0.003, 16, (u) =>
    F(s * (0.749 - 0.056 * u), 0.702 + 0.108 * u, 0.004),
  );
  cord("rubber", 0.0034, 24, (u) =>
    B(s * mix(0.02, 0.52, u), 0.818 - 0.013 * u, 0.006),
  );
  oval("black", [s * 0.139, 0.696, -1.788], [0.031, 0.009, 0.014]);
}
// Lower grille with horizontal slats, uprights and a raised lip.
patch("black", 34, 13, (u, v) =>
  F(
    (u * 2 - 1) * (0.474 - 0.038 * v - 0.029 * (v * 2 - 1) ** 8),
    0.171 + 0.209 * v,
    0.005,
  ),
);
for (let i = 0; i < 6; i++)
  cord("tread", 0.006, 18, (u) =>
    F((2 * u - 1) * (0.456 - 0.007 * i), 0.192 + 0.034 * i, 0.012),
  );
for (let i = -6; i <= 6; i++)
  cord("rubber", 0.004, 7, (u) => F(i * 0.07, 0.181 + 0.187 * u, 0.009));
cord("rubber", 0.009, 34, (u) => F((u * 2 - 1) * 0.785, 0.123, 0.005));
patch("black", 30, 11, (u, v) =>
  F((2 * u - 1) * (0.387 + 0.02 * v), 0.536 + 0.126 * v, 0.005),
);
for (let i = 0; i < 4; i++)
  cord("tread", 0.007, 16, (u) =>
    F((u * 2 - 1) * (0.383 + 0.005 * i), 0.554 + 0.031 * i, 0.012),
  );
for (let i = 0; i < 2; i++)
  for (const s of [-1, 1]) {
    patch("chrome", 12, 3, (u, v) =>
      F(
        s * 0.392 * u,
        0.603 + 0.047 * i + 0.018 * v - 0.056 * min(1, u * 4),
        0.023,
      ),
    );
    patch("chrome", 8, 3, (u, v) =>
      B(s * 0.097 * u, 0.763 + 0.044 * i + 0.015 * v - 0.042 * u, 0.018),
    );
  }
cord("rubber", 0.0036, 39, (u) => F(0.842 * (u - 0.5), 0.674, 0.004));
cord("rubber", 0.0038, 34, (u) => B(1.064 * (u - 0.5), 0.537, 0.005));
cord("black", 0.009, 20, (t) => {
  const p = pane(false, 0.107 + 0.141 * t, -0.63 * t);
  p[2] -= 0.021;
  return p;
});
oval("black", [0, 0.93, -1.75], [0.045, 0.036, 0.04]);
for (const f of [true, false]) {
  const s = f ? 1 : -1,
    y = f ? 0.44 : 0.638,
    z = f ? 1.832 : -1.776;
  box("black", [0, y, z], [0.531, 0.115, 0.019], 0.006);
  box(
    f ? "reflector" : "bronze",
    [0, y, z + 0.01 * s],
    [0.511, 0.102, 0.005],
    0.002,
  );
  box("anodised", [-s * 0.239, y, z + 0.015 * s], [0.028, 0.098, 0.004], 0.002);
  for (const i of [-1, 1])
    oval("black", [i * 0.201, y, z + 0.015 * s], [0.005, 0.005, 0.002]);
  // DD 02 plate set in raised seven-segment lettering.
  ["abcdef", "abcdef", "abcdef", "abged"].forEach((digit, i) => {
    const x = (i - 1.5) * 0.069 + (i < 2 ? -0.012 : 0.012);
    for (const seg of digit) {
      const h = "agd".includes(seg);
      const dx = h ? 0 : "bc".includes(seg) ? 0.019 : -0.019,
        dy = h
          ? seg === "a"
            ? 0.032
            : seg === "g"
              ? 0
              : -0.032
          : "bf".includes(seg)
            ? 0.016
            : -0.016;
      const offset = i < 2 && h ? -0.004 : 0;
      box(
        "black",
        [s * (x + dx + offset), y + dy, z + 0.016 * s],
        [h ? 0.039 : 0.009, h ? 0.009 : 0.032, 0.003],
        0.001,
      );
      if (i < 2 && h)
        box(
          "black",
          [s * (x - 0.024), y + dy, z + 0.016 * s],
          [0.011, 0.009, 0.003],
          0.001,
        );
    }
  });
}
const id = "c2",
  axlesFit = [...axles, 0.717, 0.293];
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
  for (let i = 0; i < ix.length; i += 3)
    list.push([verts[ix[i]], verts[ix[i + 1]], verts[ix[i + 2]]]);
}
// Same quantised glTF format as bake.mjs, with the stock spoiler already labelled.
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
