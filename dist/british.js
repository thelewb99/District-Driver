import { shapeShell } from "./models.js";
import { rearScript } from "./sport.js";
import * as T from "./three.js";
const PI = Math.PI,
  sides = [-1, 1],
  clamp = (n, a, b) => Math.min(b, Math.max(a, n));
// Cubic Hermite loft through the measured station ordinates.
export function sample(points, t, k) {
  let i = 0;
  while (i < points.length && points[i][0] < t) i++;
  if (i === 0) return points[0][k];
  if (i === points.length) return points[i - 1][k];
  let a = points[i - 1],
    b = points[i],
    prev = points[Math.max(0, i - 2)],
    next = points[Math.min(points.length - 1, i + 1)];
  let dt = b[0] - a[0],
    u = (t - a[0]) / dt;
  return (
    a[k] +
    (b[k] - a[k]) * u * u * (3 - 2 * u) +
    dt *
      u *
      (1 - u) *
      (((1 - u) * (b[k] - prev[k])) / (b[0] - prev[0]) -
        (u * (next[k] - a[k])) / (next[0] - a[0]))
  );
}

// X100 Coupé, 1996–2000. Stations are measured in metres from the wheel
// datum. The bonnet, door tops, glass and boot share common section curves.
export function coachwork({
  L,
  W,
  height,
  R,
  axles,
  box,
  add,
  m,
  baking,
  drop = 0,
}) {
  const mix = (a, b, q) => a + (b - a) * q;
  const unit = (x) => clamp(x, 0, 1);
  const bell = (x) => Math.exp(-x * x);
  const blend = (x) => unit(x) ** 2 * (3 - 2 * unit(x));

  const section =
    (points, k = 1) =>
    (t) =>
      sample(points, t, k);
  const patches = new Map();
  // The original shared shell pass adjusts proportions at export and
  // runtime. Solve for its input so the X100's reference sections, plate
  // and lamp pockets stay in the same metric coordinate system.
  const fit = shapeShell("xk8", L, W, height, axles, R);
  let tx, ty, tz;
  const target = {
    setXYZ(i, x, y, z) {
      tx = x;
      ty = y;
      tz = z;
    },
  };
  function patch(key, n, l, fn) {
    if (!patches.has(key)) patches.set(key, { vert: [], uv: [], tri: [] });
    const { vert, uv, tri } = patches.get(key);
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= l; j++) {
        const [X, Y, Z] = fn(i / n, j / l);
        let x = X,
          y = Y,
          z = Z;
        for (let iter = 0; iter < 7; iter++) {
          const edge = unit((Math.abs(z) - L + 0.61) / 0.61);
          const curve = baking ? 0.049 : 0.152;
          fit(
            target,
            0,
            x * (1 - (baking ? 0.019 : 0.065) * edge ** 2),
            y + 0.05 * edge ** 2 * unit(1 - y / 0.43),
            z -
              Math.sign(z) *
                curve *
                edge ** 1.6 *
                ((y - (z > 0 ? 0.416 : 0.514)) / 0.48) ** 2,
          );
          x += X - tx;
          y += Y - ty;
          z += Z - tz;
        }
        const a = vert.length / 3,
          b = a + l + 1;
        vert.push(x, y, z);
        uv.push(
          (Math.abs(X) > 0.7 ? Z : X) * 1.6,
          (Math.abs(X) > 0.7 || Math.abs(Z) > 1.85 ? Y : Z) * 1.6,
        );
        if (i < n && j < l) tri.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }

  const nose = 1.83,
    tail = -1.91,
    cowl = 0.68,
    boot = -1.57;
  // z, belt height, shoulder breadth, top of the wing
  const profiles = [
    [tail, 0.88, 0.884, 0.752],
    [-1.65, 0.913, 0.896, 0.757],
    [-1.23, 0.934, 0.904, 0.763],
    [-0.91, 0.922, 0.887, 0.749],
    [-0.55, 0.887, 0.871, 0.739],
    [-0.17, 0.859, 0.865, 0.743],
    [0.36, 0.847, 0.868, 0.752],
    [cowl, 0.848, 0.875, 0.761],
    [0.99, 0.835, 0.886, 0.776],
    [1.34, 0.814, 0.898, 0.786],
    [1.59, 0.785, 0.892, 0.781],
    [nose, 0.742, 0.879, 0.763],
  ];
  const belt = section(profiles),
    flank = section(profiles, 2),
    edge = section(profiles, 3);
  const arch = R + 0.025,
    hub = R + Math.min(drop * 0.56, 0.047);
  const wheel = (z) => Math.min(...axles.map((a) => Math.abs(z - a)));
  const foot = (z) => 0.161 + 0.011 * bell((z + 1.28) / 0.81);
  const lower = (z) => {
    const d = wheel(z);
    return d < arch
      ? hub + Math.sqrt(arch ** 2 - d * d)
      : mix(hub, foot(z), unit((d - arch) / 0.028));
  };
  function sideX(z, y) {
    const h = Math.max(0, belt(z) - y),
      v = unit((y - foot(z)) / (belt(z) - foot(z)));
    const crown = (flank(z) - edge(z)) * Math.exp(-h / 0.057);
    const bulge = 0.015 * bell((h - 0.133) / 0.096) * unit(h / 0.05);
    const hollow =
      0.022 * bell((z + 0.045) / 0.779) * bell((v - 0.302) / 0.289);
    const sill = 0.011 * bell((v - 0.125) / 0.073) - 0.068 * (1 - v) ** 3;
    const swell = 0.004 * bell((wheel(z) - 0.35) / 0.087) * unit(h / 0.079);
    return flank(z) - crown + bulge - hollow + sill + swell;
  }
  const wall = (s, z, y, d = 0) => [s * (sideX(z, y) + d), y, z];
  const deck = (z, u, d = 0) => {
    const f = z > 0,
      x = Math.abs(u),
      c = 1 - x * x;
    const lift = f ? 0.041 : 0.03;
    const fillet = f
      ? 0.015 * bell((x - 0.79) / 0.17)
      : 0.008 * bell((x - 0.826) / 0.16);
    const power = f
      ? 0.017 * bell(x / 0.3) - 0.002 * bell((x - 0.375) / 0.155)
      : 0;
    const rake = f
      ? 0.117 * blend((nose - z) / 0.7)
      : -0.117 * blend((z - tail) / 0.33);
    const bulge = f ? blend((z - cowl) / 0.47) : blend((boot - z) / 0.28);
    return [
      edge(z) * u,
      belt(z) + c * lift + (fillet + power) * unit((1 - x) * 8) * bulge + d,
      z + rake * c,
    ];
  };
  // The two cutouts are sampled by angle so the vertical returns of
  // the wheelarches remain smooth right down to the folded metal lip.
  const run = [tail];
  for (const centre of [axles[1], axles[0]]) {
    const a = run.at(-1),
      b = centre - arch - 0.029;
    const n = Math.ceil((b - a) / 0.039);
    for (let i = 1; i <= n; i++) run.push(mix(a, b, i / n));
    for (let i = 0; i <= 40; i++)
      run.push(centre - arch * Math.cos((PI * i) / 40));
    run.push(centre + arch + 0.029);
  }
  const last = run.at(-1);
  for (let j = 1; j <= 8; j++) run.push(mix(last, nose, j / 8));
  for (const s of sides) {
    patch("body", run.length - 1, 24, (u, v) => {
      const z = run[Math.round(u * (run.length - 1))],
        h = belt(z);
      // Keep the shoulder samples at fixed heights over each arch. A
      // changing vertex fan here pulls a vertical kink into the reflections.
      const y0 = lower(z),
        seam = Math.min(h - 0.022, hub + arch + 0.012);
      const y =
        v < 0.5 ? mix(y0, seam, 2 * v) : mix(seam, h, 1 - (2 - 2 * v) ** 1.25);
      return wall(s, z, y);
    });
    for (const axle of axles) {
      function lip(u, v, d) {
        const a = PI * u,
          r = arch + 0.027 * v;
        return wall(s, axle + r * Math.cos(a), hub + r * Math.sin(a), d);
      }
      patch("fenders", 40, 4, (u, v) =>
        lip(u, v, 0.002 + 0.007 * (1 - v) + 0.004 * Math.sin(v * PI)),
      );
      patch("rubber", 40, 2, (u, v) => lip(u, 0, 0.008 - 0.157 * v));
    }
    patch("skirts", 48, 8, (u, v) => {
      const z = mix(axles[1] + arch + 0.028, axles[0] - arch - 0.028, u);
      return wall(s, z, foot(z) + 0.086 * v, 0.003 + 0.009 * Math.sin(PI * v));
    });
    // The door shut curls forward below the lock and meets the sill.
    const frontDoor = section([
      [0, 0.681],
      [0.25, 0.722],
      [0.59, 0.743],
      [0.8, 0.709],
      [1, 0.567],
    ]);
    const backDoor = section([
      [0, -0.464],
      [0.077, -0.558],
      [0.245, -0.651],
      [0.58, -0.711],
      [0.84, -0.705],
      [1, -0.646],
    ]);
    function seam(p, t) {
      const z = p(t);
      return mix(foot(z) + 0.089, belt(z), t);
    }
    for (const p of [frontDoor, backDoor])
      patch("black", 36, 1, (u, v) =>
        wall(s, p(u) + v * 0.005, seam(p, u), 0.0034),
      );
    patch("black", 32, 1, (u, v) => {
      const z = mix(frontDoor(0), backDoor(0), u);
      return wall(s, z, foot(z) + 0.087 + v * 0.005, 0.003);
    });
    for (const [key, hh, d] of [
      ["rubber", 0.012, 0.003],
      ["chrome", 0.007, 0.008],
    ])
      patch(key, 48, 3, (u, v) =>
        wall(
          s,
          mix(0.817, -0.911, u),
          0.527 + 0.013 * u + v * hh,
          d + 0.002 * Math.sin(v * PI),
        ),
      );
    function ellipse(key, z, y, w, h, off, inner = 0) {
      patch(key, 22, 3, (u, v) => {
        const a = 2 * PI * u,
          r = mix(inner, 1, v);
        return wall(
          s,
          z + w * r * Math.cos(a),
          y + h * r * Math.sin(a),
          off + 0.002 * (1 - r * r),
        );
      });
    }
    ellipse("rubber", 0.914, 0.53, 0.053, 0.022, 0.004);
    ellipse("amber", 0.914, 0.53, 0.047, 0.018, 0.008);
    ellipse("black", -0.506, 0.779, 0.099, 0.044, 0.004);
    ellipse("body", -0.506, 0.779, 0.094, 0.04, 0.007);
    ellipse("black", -0.506, 0.775, 0.061, 0.021, 0.011);
    ellipse("chrome", -0.506, 0.792, 0.065, 0.009, 0.014);
    if (s < 0) ellipse("rubber", -1.56, 0.838, 0.077, 0.069, 0.003, 0.957);
  }

  // A narrow centre blister flows up from the badge between the two wings.
  const hoodLine = (z) => 0.665 + 0.228 * unit((nose - z) / (nose - cowl));
  for (const s of sides) {
    for (const inner of [true, false])
      patch(inner ? "hood" : "body", 38, 18, (u, v) => {
        const z = mix(cowl, nose, u),
          h = hoodLine(z);
        return deck(z, s * (inner ? v * h : mix(h, 1, v)));
      });
    patch("black", 40, 1, (u, v) => {
      const z = mix(cowl, nose, u);
      return deck(z, s * (hoodLine(z) + 0.006 * v), 0.002);
    });
    patch("body", 22, 16, (u, v) => deck(mix(boot, tail, u), s * v));
    patch("rubber", 20, 1, (u, v) =>
      deck(mix(boot, tail, u), s * (0.804 + 0.043 * u + 0.006 * v), 0.003),
    );
  }
  patch("black", 25, 16, (u, v) => {
    const z = mix(boot, cowl, u);
    return [(2 * v - 1) * edge(z), belt(z) - 0.42, z];
  });

  // The side glass ends well forward of the rear screen. Its lower edge
  // follows the rising belt, then curls tightly into the rear quarter.
  const roofLine = [
    [boot, belt(boot), edge(boot)],
    [-1.36, 0.972, 0.696],
    [-1.133, 1.053, 0.653],
    [-0.906, 1.143, 0.623],
    [-0.705, 1.206, 0.606],
    [-0.493, 1.244, 0.598],
    [-0.214, 1.256, 0.59],
    [0.013, 1.236, 0.598],
    [0.14, 1.194, 0.61],
    [0.312, 1.088, 0.647],
    [0.551, 0.93, 0.716],
    [cowl, belt(cowl), edge(cowl)],
  ];
  const header = section(roofLine),
    gutter = section(roofLine, 2);
  const cap = (z, v, d = 0) => {
    const c = 1 - v * v;
    const bow =
      0.12 * bell((z - 0.58) / 0.57) - 0.136 * bell((z + 1.28) / 0.693);
    return [
      v * gutter(z),
      header(z) + (0.039 - 0.009 * blend((-z - 0.5) / 1.07)) * c + d,
      z + c * bow,
    ];
  };
  const topZ = 0.069,
    backZ = -0.696;
  for (const [a, b, key] of [
    [cowl, topZ, "glass"],
    [topZ, backZ, "roof"],
    [backZ, boot, "glass"],
  ]) {
    patch(key, 27, 24, (u, v) => cap(mix(a, b, u), 2 * v - 1));
    if (key !== "glass") continue;
    for (const s of sides) {
      const rim = (u) =>
        a === cowl
          ? 0.087 -
            0.019 * u +
            0.017 * bell(u / 0.16) +
            0.074 * bell((u - 1) / 0.093)
          : 0.128 +
            0.112 * u * u +
            0.056 * bell(u / 0.106) +
            0.077 * bell((u - 1) / 0.137);
      patch("body", 30, 4, (u, v) =>
        cap(mix(a, b, u), s * (1 - v * rim(u)), 0.005),
      );
      patch("rubber", 30, 1, (u, v) =>
        cap(mix(a, b, u), s * (1 - rim(u) - 0.011 * v), 0.003),
      );
    }
    for (const tip of [0, 0.976])
      patch("rubber", 2, 28, (u, v) =>
        cap(mix(a, b, tip + 0.024 * u), 0.903 * (2 * v - 1), 0.003),
      );
  }
  for (const s of sides) {
    const glass = (z, y, d = 0) => {
      const v = unit((y - belt(z)) / Math.max(0.0001, header(z) - belt(z)));
      return [
        s * (mix(edge(z), gutter(z), v) + 0.014 * Math.sin(v * PI) + d),
        y,
        z,
      ];
    };
    // Hand-set aperture stations. The last inch of the quarter-light has
    // a tight radius rather than a sharp triangular point.
    const glazing = [
      [-1.103, 0.991, 0.991],
      [-1.088, 0.967, 1.024],
      [-1.052, 0.953, 1.047],
      [-0.905, 0.926, 1.105],
      [-0.686, 0.903, 1.165],
      [-0.49, 0.889, 1.198],
      [-0.218, 0.872, 1.213],
      [-0.038, 0.869, 1.203],
      [0.079, 0.866, 1.163],
      [0.271, 0.864, 1.058],
      [0.428, 0.863, 0.943],
      [0.518, 0.864, 0.878],
      [0.533, 0.866, 0.866],
    ];
    const low = section(glazing),
      high = section(glazing, 2);
    const span = (u) =>
      mix(glazing[0][0], glazing.at(-1)[0], 0.5 - 0.5 * Math.cos(u * PI));
    function frame(u, v, d = 0) {
      const z = span(u);
      return glass(z, mix(low(z), high(z), v), d);
    }
    patch("glass", 68, 6, frame);
    for (const lower of [true, false]) {
      patch("body", 68, 3, (u, v) => {
        const z = span(u);
        return glass(
          z,
          lower ? mix(belt(z), low(z), v) : mix(high(z), header(z), v),
        );
      });
      for (const [key, hh, d] of [
        ["chrome", 0.009, 0.006],
        ["rubber", 0.016, 0.003],
      ])
        patch(key, 68, 1, (u, v) => {
          const z = span(u);
          const h = Math.min(hh, 0.5 * (high(z) - low(z))) * v;
          return glass(z, lower ? low(z) + h : high(z) - h, d);
        });
    }
    for (const [a, b] of [
      [span(1), cowl],
      [boot, span(0)],
    ])
      patch("body", 14, 8, (u, v) => {
        const z = mix(a, b, u);
        return glass(z, mix(belt(z), header(z), v));
      });
    patch("black", 5, 17, (u, v) => {
      const z = -0.647 - 0.065 * u + 0.055 * v;
      return glass(z, mix(low(z), high(z), v), 0.009);
    });
    patch("rubber", 26, 1, (u, v) =>
      cap(0.622 - 0.044 * u + 0.006 * v, s * 0.419 + u * 0.67 - 0.335, 0.011),
    );
  }
  // A dark parcel shelf closes off the view through to the wheel wells.
  patch("rubber", 12, 18, (u, v) => {
    const z = mix(-0.804, boot, u);
    return [(2 * v - 1) * 0.72, belt(z) - 0.051 - 0.015 * (2 * v - 1) ** 2, z];
  });
  patch("black", 12, 2, (u, v) => [-0.72 + 1.44 * u, 0.84 - 0.4 * v, -0.815]);
  patch("rubber", 14, 3, (u, v) => [
    -0.66 + 1.32 * u,
    0.825 - 0.088 * v,
    0.49 + 0.218 * v,
  ]);
  patch("red", 2, 12, (u, v) =>
    cap(-0.746 - 0.012 * u, 0.343 * (v - 0.5), 0.004),
  );

  // Wrap a front or rear pressing around its corner without separate end
  // caps. Each ordinate controls a complete arc from centre to wheel.
  const ellipse = (x, w, y, h) => Math.hypot(x / w, y / h);
  const grille = (x, y) => ellipse(x, 0.545, y - 0.356, 0.108);
  const fog = (x, y) => ellipse(Math.abs(x) - 0.811, 0.127, y - 0.353, 0.069);
  const plate = (x, y) =>
    Math.hypot(
      (x / (0.395 + 0.064 * (y - 0.609))) ** 5,
      ((y - 0.608) / 0.12) ** 5,
    );
  const head = [
    [0.371, 0.508, 0.508],
    [0.388, 0.497, 0.538],
    [0.49, 0.491, 0.571],
    [0.634, 0.495, 0.615],
    [0.721, 0.499, 0.634],
    [0.822, 0.506, 0.624],
    [0.888, 0.522, 0.611],
    [0.928, 0.54, 0.59],
    [0.939, 0.569, 0.569],
  ];
  const lamps = [
    [0.493, 0.598, 0.598],
    [0.51, 0.566, 0.631],
    [0.584, 0.552, 0.687],
    [0.724, 0.553, 0.781],
    [0.79, 0.555, 0.788],
    [0.903, 0.566, 0.777],
    [0.966, 0.59, 0.736],
    [0.992, 0.627, 0.697],
    [0.994, 0.661, 0.661],
  ];
  const frontZ = section([
    [0.15, 2.181],
    [0.208, 2.289],
    [0.288, 2.342],
    [0.372, 2.363],
    [0.438, 2.35],
    [0.511, 2.301],
    [0.576, 2.242],
    [0.633, 2.184],
    [0.688, 2.079],
    [0.72, 1.987],
    [belt(nose), nose],
  ]);
  const rearZ = section([
    [0.157, 2.153],
    [0.212, 2.309],
    [0.332, 2.367],
    [0.391, 2.378],
    [0.425, 2.345],
    [0.461, 2.292],
    [0.577, 2.31],
    [0.724, 2.307],
    [0.819, 2.284],
    [0.854, 2.21],
    [belt(tail), -tail],
  ]);
  const bow = (x) => Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 3.29));
  // Badge, hood swage and lamp cutlines sweep across the same surface.
  function face(end, x, y, d = 0, recess = false) {
    const z = end ? tail : nose,
      sign = end ? -1 : 1;
    const u = Math.abs(x),
      arc = bow(x);
    const dy = belt(z) - y;
    const x0 = sideX(z, y);
    const over = deck(z, x)[1] - belt(z);
    const waistX =
      x0 *
      (1 -
        (end ? 0.049 : 0.018) *
          blend(dy / 0.144) *
          unit((y - 0.365) / 0.362) *
          (1 - u * u));
    const shelf = blend((y - (end ? 0.753 : 0.547)) / (end ? 0.127 : 0.195));
    const relief = end
      ? -0.024 * bell((y - 0.438) / 0.018) +
        0.005 * bell((y - 0.399) / 0.024) -
        0.031 * bell((y - 0.784) / 0.036) * bell((x / 0.509) ** 3) -
        0.018 * bell((u - 0.666) / 0.119) * bell((y - 0.23) / 0.062)
      : -0.019 *
          blend((y - 0.31) / 0.204) *
          bell((u - 0.818) / 0.324) *
          blend(dy / 0.204) +
        0.006 *
          bell((u - 0.703) / 0.218) *
          bell((y - 0.651) / 0.071) *
          blend(dy / 0.076);

    const depth = (end ? rearZ : frontZ)(y) - Math.abs(z);
    let p = depth * arc;
    if (recess) {
      if (!end) {
        p -= 0.076 * (1 - blend((grille(x, y) - 0.87) / 0.246));
        p -= 0.058 * (1 - blend((fog(x, y) - 0.69) / 0.46));
      } else p -= 0.058 * (1 - blend((plate(x, y) - 0.32) / 1.03));
      const rows = end ? lamps : head;
      const lo = sample(rows, u, 1),
        hi = sample(rows, u, 2);
      p -=
        0.014 *
        blend((y - lo + 0.003) / 0.03) *
        blend((hi - y + 0.003) / 0.03) *
        blend((1 - u) / 0.064);
    }
    const heel = blend((0.389 - y) / 0.237);
    const taper = (end ? 0.059 : 0.049) * heel * arc;
    // The outermost rays turn into the quarter panel tangentially.
    const slope = (x0 - sideX(z - 0.024 * sign, y)) / 0.024;
    const turn = slope * arc * depth * bell(arc / 0.37);
    return [
      x * (waistX - taper + turn),
      y + over * shelf + heel * arc * (end ? 0.015 : 0.021),
      z + sign * (p + arc * relief + d),
    ];
  }
  for (const end of [false, true]) {
    const z = end ? tail : nose;
    const key = end ? "rear" : "front";
    const point = (x, y, d = 0) => face(end, x, y, d);
    const base = foot(z);
    // Concentrate sample density at wrapped lamp tips and rolled valances.
    patch(key, 106, end ? 47 : 53, (u, v) => {
      const x = Math.sin(PI * (u - 0.5)),
        y = mix(base, belt(z), v);
      return face(end, x, y, 0, true);
    });
    function oval(k, cx, cy, rx, ry, offset, inside = 0, bulge = 0, slope = 0) {
      patch(k, rx > 0.25 ? 62 : 22, inside ? 2 : 4, (u, v) => {
        const a = 2 * PI * u,
          r = mix(inside, 1, v),
          xx = r * rx * Math.cos(a);
        return point(
          cx + xx,
          cy + r * ry * Math.sin(a) + slope * xx,
          offset + bulge * (1 - r * r),
        );
      });
    }
    function slab(k, cx, cy, w, h, off, curve = 0.15) {
      patch(k, w > 0.215 ? 26 : 8, h > 0.025 ? 7 : 2, (u, v) => {
        const a = Math.sin((u - 0.5) * PI);
        return point(
          cx + a * w,
          cy + h * (2 * v - 1) * Math.max(0, 1 - a ** 8) ** curve,
          off,
        );
      });
    }
    function stroke(k, pts, r, d) {
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i];
        const a = x1 - x0,
          b = y1 - y0,
          len = Math.hypot(a * 0.86, b);
        if (!len) continue;
        patch(k, Math.max(2, Math.ceil(len / 0.019)), 1, (u, v) => {
          const w = ((v - 0.5) * r) / len;
          return point(
            x0 + a * u - (b * w) / 0.86,
            y0 + b * u + a * w * 0.86,
            d,
          );
        });
      }
    }
    if (!end) {
      // The lip folds inward to the radiator. Separate inserts let the
      // naturally aspirated car and supercharged kit share one shell.
      oval("black", 0, 0.356, 0.543, 0.108, -0.044, 0, -0.012);
      patch("body", 80, 8, (u, v) => {
        const a = 2 * PI * u,
          r = mix(0.924, 1.125, v);
        return point(
          0.545 * r * Math.cos(a),
          0.356 + 0.108 * r * Math.sin(a),
          -0.048 * (1 - v) ** 3 + 0.004 * Math.sin(v * PI) + 0.001,
        );
      });
      oval("rubber", 0, 0.356, 0.518, 0.102, -0.024, 0.972);
      for (let i = 0; i < 5; i++) {
        const t = (i - 2) * 0.033;
        slab(
          "rubber",
          0,
          0.356 + t,
          0.49 * Math.sqrt(1 - (t / 0.099) ** 2),
          0.0026,
          -0.04,
        );
      }
      if (baking || m.front !== 3) {
        const bar = baking ? "xk8_bar" : "chrome";
        slab(bar, 0, 0.358, 0.515, 0.0049, -0.009, 0.04);
        for (const s of sides) {
          slab(bar, s * 0.142, 0.398, 0.022, 0.046, -0.006);
          slab(bar, s * 0.142, 0.305, 0.011, 0.041, -0.019);
        }
      }
      if (baking || m.front === 3) {
        // Crossed stainless mesh, clipped analytically to an ellipse.
        for (const s of sides)
          for (let i = -18; i <= 18; i++) {
            const a = 4.15 * s,
              b = i * 0.224;
            const h = (-a * b) / (a * a + 1),
              q = Math.sqrt(1 - (b * b) / (a * a + 1)) / Math.sqrt(1 + a * a);
            patch(baking ? "xkr_mesh" : "alloy", 6, 1, (u, v) => {
              const x = h + q * (2 * u - 1);
              return point(
                x * 0.51,
                0.356 + 0.098 * (a * x + b) + (v - 0.5) * 0.003,
                -0.013 + 0.001 * s,
              );
            });
          }
      }
      for (const s of sides) {
        oval("rubber", s * 0.813, 0.353, 0.11, 0.062, -0.042);
        patch("front", 42, 7, (u, v) => {
          const a = 2 * PI * u,
            r = 0.765 + 0.46 * v;
          const x = 0.811 + r * 0.127 * Math.cos(a);
          return point(
            s * x,
            0.353 + 0.069 * r * Math.sin(a),
            -0.041 * (1 - v) ** 2 + 0.003 * Math.sin(v * PI),
          );
        });
        for (const [mat, r, d, ri] of [
          ["black", 1.1, -0.031, 0],
          ["chrome", 1, -0.022, 0.775],
          ["reflector", 0.819, -0.019, 0],
          ["projector", 0.53, -0.016, 0],
          ["lens", 0.938, -0.013, 0],
        ])
          oval(mat, s * 0.836, 0.353, 0.045 * r, 0.037 * r, d, ri, 0.007);
        oval("rubber", s * 0.971, 0.448, 0.026, 0.024, 0.004);
        oval("amber", s * 0.971, 0.448, 0.024, 0.019, 0.008);
        // Bonnet seam runs into the inner point of the headlight.
        patch("black", 20, 1, (u, v) =>
          point(
            s * 0.433 * u,
            0.55 + 0.011 * bell(u / 0.31) + v * 0.004,
            0.002,
          ),
        );
        patch("black", 24, 1, (u, v) =>
          point(
            s * (0.433 + 0.232 * u + 0.006 * v),
            mix(0.55, belt(nose), u),
            0.003,
          ),
        );
        patch("rubber", 19, 1, (u, v) =>
          point(s * (0.899 + 0.101 * u), 0.508 + 0.004 * v, 0.003),
        );
        const stop = axles[0] + arch + 0.024;
        patch("rubber", 10, 1, (u, v) =>
          wall(s, mix(nose, stop, u), 0.508 + 0.004 * v, 0.003),
        );
      }
      oval("chrome", 0, 0.531, 0.04, 0.029, 0.004);
      oval("badge", 0, 0.531, 0.034, 0.025, 0.008);
      oval("chrome", 0, 0.531, 0.024, 0.018, 0.01, 0.81);
      oval("disc", 0, 0.529, 0.012, 0.011, 0.011);
      for (const s of sides)
        stroke(
          "chrome",
          [
            [s * 0.015, 0.542],
            [s * 0.007, 0.538],
            [s * 0.006, 0.532],
            [0, 0.525],
          ],
          0.003,
          0.013,
        );
      patch("rubber", 50, 3, (u, v) =>
        point((u * 2 - 1) * 0.891, base + 0.019 * v, 0.001),
      );
    } else {
      // Flush chrome badges, arched boot handle and plate recess.
      rearScript(stroke, "JAGUAR", 0.653, 0.495, 0.044, 0.031, 0.005, 0.006);
      rearScript(stroke, "XK8", -0.651, 0.495, 0.045, 0.031, 0.006, 0.006);
      slab("black", 0, 0.704, 0.339, 0.016, -0.006);
      slab("rear", 0, 0.734, 0.349, 0.019, 0.005);
      patch("black", 66, 2, (u, v) =>
        point(Math.sin((u - 0.5) * PI), 0.431 + 0.012 * v, 0.007),
      );
      for (const s of sides) {
        stroke(
          "rubber",
          [
            [s * 0.847, 0.88],
            [s * 0.814, 0.819],
            [s * 0.665, 0.751],
            [s * 0.512, 0.601],
            [s * 0.418, 0.495],
            [s * 0.366, 0.473],
            [0, 0.473],
          ],
          0.004,
          0.003,
        );
        patch("rubber", 24, 1, (u, v) =>
          wall(
            s,
            mix(tail, axles[1] - arch - 0.03, u),
            0.436 - 0.059 * u + 0.005 * v,
            0.004,
          ),
        );
        oval("rubber", s * 0.983, 0.336, 0.015, 0.025, 0.005);
        oval("amber", s * 0.983, 0.336, 0.013, 0.02, 0.008);
      }
    }
    // Flat, legible registration plates on their mounting plinths.
    const regY = end ? 0.604 : 0.308,
      regZ = end ? -2.289 : 2.379;
    for (const [k, w, h, d] of [
      ["black", 0.266, 0.061, -0.007],
      [end ? "paper" : "porcelain", 0.257, 0.053, -0.003],
    ])
      patch(k, 16, 4, (u, v) => {
        const x = Math.sin((u - 0.5) * PI);
        return [
          w * x,
          regY + h * (v * 2 - 1) * (1 - x ** 14) ** 0.1,
          regZ + (end ? -d : d),
        ];
      });
    function print(k, pts, r, d) {
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i];
        const a = x1 - x0,
          b = y1 - y0,
          l = Math.hypot(a, b);
        if (!l) continue;
        patch(k, 1, 1, (u, v) => [
          x0 + a * u - ((v - 0.5) * r * b) / l,
          y0 + b * u + ((v - 0.5) * r * a) / l,
          regZ + (end ? -d : d),
        ]);
      }
    }
    rearScript(
      print,
      "DD XK8",
      0,
      regY,
      0.058,
      0.068,
      0.011,
      0,
      "black",
      end ? -1 : 1,
    );

    for (const s of sides) {
      const row = end ? lamps : head,
        lo = section(row),
        hi = section(row, 2);
      const shell = (key, start, finish, v0, v1, d, bulge = 0) => {
        patch(
          key,
          finish - start < 0.025 ? 2 : 32,
          v1 - v0 < 0.04 ? 1 : 6,
          (u, v) => {
            const x = mix(start, finish, 0.5 - 0.5 * Math.cos(PI * u));
            const f = mix(v0, v1, v);
            return point(
              s * x,
              mix(lo(x), hi(x), f),
              d + bulge * Math.sin(v * PI) * Math.sin(u * PI),
            );
          },
        );
      };
      if (!end) {
        shell("black", 0.371, 0.939, 0, 1, 0.002);
        shell("chrome", 0.389, 0.925, 0.058, 0.91, 0.005);
        shell("ceramic", 0.406, 0.914, 0.092, 0.898, 0.008);
        shell("reflector", 0.407, 0.596, 0.156, 0.817, 0.011);
        for (let i = 0; i < 16; i++) {
          const x = 0.429 + 0.0093 * i;
          shell("chrome", x, x + 0.004, 0.159, 0.741, 0.012);
        }
        // Main beam and projector have separate axes and polished bowls.
        for (const [x, y, r] of [
          [0.68, 0.567, 0.054],
          [0.844, 0.565, 0.044],
        ]) {
          for (const [key, f, off, inner, bulge] of [
            ["black", 1.04, 0.01, 0, 0],
            ["chrome", 1, 0.014, 0.823, 0.005],
            ["reflector", 0.833, 0.016, 0, -0.009],
            ["chrome", 0.618, 0.018, 0.54, 0.007],
            ["graphite", 0.509, 0.019, 0, 0.006],
            ["projector", 0.297, 0.023, 0, 0.006],
          ]) {
            oval(key, s * x, y, 1.24 * f * r, f * r, off, inner, bulge);
          }
        }
        oval("black", s * 0.699, 0.516, 0.049, 0.016, 0.018);
        oval("lamp", s * 0.699, 0.516, 0.044, 0.013, 0.02);
        shell("lens", 0.376, 0.934, 0.024, 0.976, 0.016, 0.014);
      } else {
        shell("rubber", 0.493, 0.994, 0, 1, 0.003);
        shell("tailRuby", 0.502, 0.993, 0.038, 0.969, 0.006);
        shell("red", 0.517, 0.991, 0.094, 0.923, 0.008);
        shell("reflector", 0.58, 0.986, 0.489, 0.913, 0.011);
        for (let i = 0; i < 15; i++) {
          const x = 0.598 + 0.024 * i;
          shell("lamp", x, x + 0.009, 0.523, 0.883, 0.012);
        }
        for (const x of [0.653, 0.803, 0.922]) {
          oval("tailRuby", s * x, 0.615, 0.063, 0.045, 0.011);
          oval("red", s * x, 0.615, 0.057, 0.04, 0.013, 0, 0.004);
        }
        for (let i = 0; i < 4; i++)
          shell(
            "red",
            0.543,
            0.99,
            0.192 + i * 0.068,
            0.213 + i * 0.068,
            0.016,
          );
        shell("lens", 0.504, 0.992, 0.023, 0.98, 0.019, 0.014);
      }
    }
  }
  box("black", 0, 0.183, 0, 1.38, 0.082, 4.21);
  for (const [key, { vert, tri, uv }] of patches) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vert, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(tri);
    add(g, key);
  }
}
