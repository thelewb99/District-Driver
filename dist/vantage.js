import { sample, rearScript } from "./sport.js";
import * as T from "./three.js";

// Early VH V8 Vantage. Stations are fractions of overall length, transverse
// and vertical measurements are metres in the same frame as the wheel centres.
let lastShell;
export function vantage({ add, box, L, W, height, R, axles, m, drop = 0 }) {
  // Keep one unmounted shell for repeat visits and paint/wheel changes.
  // The caller mutates and disposes each mounted geometry independently.
  const signature = [
    L,
    W,
    height,
    R,
    ...axles,
    drop,
    m.hood,
    m.spoiler,
    m.front,
    m.rear,
    m.skirts,
    m.fenders,
  ].join("/");
  box("rubber", 0, 0.179, 0, W * 1.325, 0.071, L * 1.608);
  if (lastShell?.signature === signature) {
    for (const [key, geometry] of lastShell.meshes) add(geometry.clone(), key);
    return;
  }
  const meshes = new Map();
  const { sin, cos, PI, abs, exp, sqrt, max, min } = Math,
    sides = [-1, 1];
  const unit = (t) => min(1, max(0, t)),
    mix = (a, b, u) => a + (b - a) * u,
    bell = (x) => exp(-x * x);
  const along = (z) => (L - z) / (2 * L),
    z = (t) => L * (1 - 2 * t);
  const patches = new Map();
  function patch(k, n, h, map) {
    if (!patches.has(k)) patches.set(k, { p: [], i: [] });
    const { p, i } = patches.get(k);
    for (let j = 0; j <= n; j++)
      for (let l = 0; l <= h; l++) {
        const a = p.length / 3,
          b = a + h + 1;
        const [x, y, z] = map(j / n, l / h);
        const dir = Math.sign(z),
          az = abs(z),
          nose = dir > 0,
          r = abs(x) / W;
        const t = unit((az - L + 0.707) / 0.512),
          w = t * t * (3 - 2 * t);
        const low = unit((0.397 - y) / 0.273),
          lift = unit((y - 0.433) / 0.398);
        // Valances turn in beneath the car. Carry the same section through
        // the apertures so the lens and vent edges remain flush.
        const recess = nose
          ? 0.0838 +
            0.097 * lift ** 1.49 +
            0.051 * low ** 2 +
            0.033 * r ** 3 * low
          : 0.07685 +
            0.038 * lift * lift +
            0.114 * low ** 2 +
            0.034 * r ** 3 * low;
        p.push(
          x - 0.00234 * (x / W) ** 5 - Math.sign(x) * 0.032 * low * w * r ** 2,
          y +
            0.037 * w * low ** 2 * r ** 2 -
            (nose ? 0.009 : 0) * lift * w * bell((r - 0.69) / 0.27),
          z - dir * w * recess,
        );
        if (j < n && l < h) i.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const [front, rear] = axles.map(along);
  const floor = m.skirts ? 0.122 : 0.145,
    arch = R + 0.026,
    hub = R + min(0.045, 0.62 * drop);
  const foot = 0.329,
    header = 0.488,
    crown = 0.595,
    hatch = 0.891,
    quarter = 0.765;
  // A shallow dip ahead of the door, a narrow waist and broad rear shoulders.
  const stations = [
    [0, 0.652, 0.894],
    [0.046, 0.75, 0.937],
    [0.119, 0.825, 0.976],
    [front, 0.849, 0.987],
    [0.295, 0.83, 0.965],
    [0.421, 0.812, 0.923],
    [0.549, 0.834, 0.915],
    [0.661, 0.875, 0.944],
    [rear, 0.938, 0.989],
    [0.887, 0.936, 0.976],
    [0.959, 0.919, 0.929],
    [1, 0.936, 0.889],
  ];
  const belt = (t) => sample(stations, t, 1),
    span = (t) => W * sample(stations, t, 2);
  const sweep = (t, x = 1) =>
    z(t) +
    abs(x) ** 3.27 *
      (0.201 * unit((t - 0.833) / 0.167) ** 2 -
        0.248 * unit(1 - t / 0.184) ** 2);
  const edge = (t) => span(t) * 0.932;
  function side(t, y, s, d = 0) {
    const h = belt(t) - y,
      low = unit((y - floor) / (belt(t) - floor));
    const door = bell((t - 0.49) / 0.208),
      flare = m.fenders
        ? 0.064 *
          unit(1 - min(...axles.map((q) => abs(q - z(t))))) *
          unit(h / 0.137)
        : 0;
    const x =
      span(t) * (1 - 0.068 * exp(-max(0, h) / 0.057)) +
      unit(h / 0.068) *
        (0.009 * bell((h - 0.084) / 0.037) +
          flare -
          0.061 * (1 - low) ** 5 -
          door *
            (0.041 * bell((low - 0.368) / 0.247) +
              0.014 * bell((h - 0.194) / 0.111)) +
          0.009 * bell((low - 0.175) / 0.055));
    return [s * (x + d), y, sweep(t)];
  }
  function bonnet(t, x, d = 0) {
    const k = 1 - x * x,
      f = unit(t / 0.051) * unit((foot - t) / 0.045),
      a = abs(x);
    const bulge =
      (0.043 + (m.hood ? 0.02 : 0)) * bell(x / 0.372) +
      0.028 * bell((a - 0.815) / 0.172) -
      0.018 * bell((a - 0.54 - (0.146 * t) / foot) / 0.103);
    const rearLip = !m.spoiler ? 0.021 * unit((t - 0.912) / 0.081) ** 2 : 0;
    return [
      edge(t) * x,
      belt(t) + k * (0.031 + f * bulge + rearLip) + d,
      sweep(t, x),
    ];
  }
  const roof = [
    [foot, belt(foot), edge(foot)],
    [0.389, 0.974, 0.722],
    [header, height - 0.065, 0.644],
    [0.55, height - 0.0424, 0.628],
    [crown, height - 0.045, 0.632],
    [0.681, 1.146, 0.658],
    [0.795, 1.013, 0.745],
    [hatch, belt(hatch), edge(hatch)],
  ];
  const roofY = (t) => sample(roof, t, 1),
    roofX = (t) => sample(roof, t, 2);
  function roofPt(t, x, d = 0) {
    const a = 1 - x * x;
    const bow =
      (0.154 * bell((t - header) / 0.104) - 0.146 * bell((t - crown) / 0.134)) *
      unit((t - foot) / 0.086) *
      unit((hatch - t) / 0.111);
    return [
      roofX(t) * x,
      roofY(t) + a * (0.031 + 0.009 * bell((t - 0.56) / 0.086)) + d,
      sweep(t, x) + a * bow,
    ];
  }
  // Panelling is joined at the glass perimeter, leaving the cabin open.
  for (const [k, a, b, n] of [
    ["hood", 0, foot, 42],
    ["body", hatch, 1, 19],
  ])
    patch(k, n, 44, (u, v) => bonnet(mix(a, b, u), 2 * v - 1));
  for (const [k, a, b] of [
    ["body", foot, foot + 0.009],
    ["glass", foot + 0.009, header],
    ["roof", header, crown],
    ["glass", crown, hatch - 0.033],
    ["body", hatch - 0.033, hatch],
  ]) {
    const pane = k === "glass",
      width = pane ? (a > header ? 0.858 : 0.941) : 1;
    patch(k, pane ? 29 : 15, 36, (u, v) =>
      roofPt(mix(a, b, u), (2 * v - 1) * width),
    );
    if (pane) {
      for (const s of sides) {
        patch("body", 29, 5, (u, v) =>
          roofPt(mix(a, b, u), s * mix(width, 1, v)),
        );
        patch("rubber", 29, 2, (u, v) =>
          roofPt(mix(a, b, u), s * (width - 0.021 * v), 0.003),
        );
      }
      for (const t of [a, b])
        patch("rubber", 2, 32, (u, v) =>
          roofPt(
            t + (b === t ? -1 : 1) * 0.004 * u,
            (2 * v - 1) * width,
            0.003,
          ),
        );
    }
  }
  for (const s of sides) {
    const opening = (t) => {
      const q = min(...axles.map((p) => abs(z(t) - p)));
      return q < arch
        ? hub + sqrt(arch * arch - q * q)
        : mix(hub, floor, unit((q - arch) / 0.026));
    };
    for (const [k, a, b, n] of [
      ["front", 0, 0.103, 24],
      ["body", 0.103, 0.877, 171],
      ["rear", 0.877, 1, 26],
    ]) {
      patch(k, n, 16, (u, v) => {
        const t = mix(a, b, u);
        return side(t, mix(opening(t), belt(t), 1 - (1 - v) ** 1.42), s);
      });
    }
    for (const axle of axles) {
      const well = (u, r, d) =>
        side(
          along(axle + (arch + r) * cos(PI * u)),
          hub + (arch + r) * sin(PI * u),
          s,
          d,
        );
      patch("rubber", 48, 1, (u, v) => well(u, 0, 0.006 - 0.139 * v));
      if (!m.fenders)
        patch("fenders", 48, 5, (u, v) =>
          well(u, 0.025 * v, 0.002 + 0.01 * (1 - v) + 0.006 * sin(v * PI)),
        );
      for (const sign of sides)
        patch("rubber", 8, 1, (u, v) =>
          side(
            along(axle + sign * (arch + 0.026 * u)),
            mix(hub, floor, u),
            s,
            0.008 - 0.139 * v,
          ),
        );
    }
    const lo = along(axles[0] - arch - 0.033),
      hi = along(axles[1] + arch + 0.033);
    if (!m.skirts)
      patch("skirts", 38, 5, (u, v) =>
        side(mix(lo, hi, u), floor + 0.068 * v, s, 0.002 + 0.018 * sin(v * PI)),
      );
    patch("body", 33, 6, (u, v) =>
      side(
        mix(lo, hi - 0.015, u),
        floor + 0.073 + 0.124 * u ** 3 + 0.072 * v,
        s,
        0.002 + 0.017 * sin(u * PI) * sin(v * PI),
      ),
    );
    // Long frameless door, flush lever and side strake.
    const shut = (v, back) =>
      back
        ? 0.668 - 0.023 * (1 - v) ** 5 + 0.01 * sin(PI * v)
        : 0.349 + 0.021 * (1 - v) ** 4 - 0.008 * sin(PI * v);
    for (const back of [true, false])
      patch("rubber", 1, 32, (u, v) => {
        const t = shut(v, back) + 0.00135 * u;
        return side(t, mix(floor + 0.062, belt(t), v), s, 0.004);
      });
    patch("rubber", 32, 1, (u, v) =>
      side(
        mix(shut(0, false), shut(0, true), u),
        floor + 0.068 + 0.004 * v,
        s,
        0.008,
      ),
    );
    for (const [k, d, w, h] of [
      ["black", 0.005, 0.019, 0.014],
      ["alloy", 0.009, 0.018, 0.01],
    ])
      patch(k, 16, 3, (u, v) => {
        const t = 0.626 + (2 * u - 1) * w;
        return side(
          t,
          belt(t) - 0.074 + (2 * v - 1) * h * (1 - (2 * u - 1) ** 6) ** 0.25,
          s,
          d,
        );
      });
    for (const [k, d, h, b] of [
      ["rubber", 0.005, 0.047, 0.388],
      ["black", 0.008, 0.044, 0.387],
      ["alloy", 0.014, 0.009, 0.401],
    ])
      patch(k, 24, 5, (u, v) => {
        const t = mix(0.289, b, u);
        return side(
          t,
          0.705 -
            0.019 * u +
            (2 * v - 1) * h * (1 - u) ** 0.585 * unit(u * 13) ** 0.66,
          s,
          d,
        );
      });
    // Flush aluminium bonnet vents with six individual louvres.
    if (!m.hood) {
      const cut = (u, v, d) =>
        bonnet(
          0.13 + 0.113 * u,
          s *
            (0.493 +
              0.075 * u +
              (2 * v - 1) *
                (0.071 + 0.02 * u) *
                (1 - (2 * u - 1) ** 6) ** 0.25),
          d,
        );
      patch("black", 22, 9, (u, v) => cut(u, v, 0.004));
      for (let j = 0; j < 6; j++)
        patch("disc", 4, 6, (u, v) =>
          cut(
            0.065 + 0.147 * j + 0.052 * u,
            0.043 + 0.924 * v,
            0.005 + 0.0035 * u,
          ),
        );
    }
    patch("rubber", 38, 1, (u, v) =>
      bonnet(
        foot * u,
        s * (0.59 + 0.245 * (1 - (1 - u) ** 3) + 0.005 * v),
        0.004,
      ),
    );
    patch("rubber", 24, 1, (u, v) =>
      bonnet(mix(hatch, 1, u), s * (0.769 + 0.048 * u + 0.005 * v), 0.004),
    );
    const win = (t, q, d = 0) => {
      const h = roofY(t) - belt(t);
      return [
        s *
          (mix(edge(t), roofX(t), q) +
            d +
            0.022 * unit(h / 0.235) * sin(PI * q)),
        belt(t) + q * h,
        sweep(t),
      ];
    };
    const edgePt = (u, v, d = 0, frame = 0) => {
      const t = mix(foot + 0.021, quarter, u);
      const h = max(0.035, roofY(t) - belt(t)),
        bottom = min(0.45, 0.019 / h + 0.119 * u ** 4);
      const top = mix(
        bottom,
        1 - min(0.45, 0.027 / h),
        unit(min(23 * u, 6.45 * (1 - u))) ** 0.586,
      );
      return win(
        t,
        mix(
          frame < 0 ? 0 : frame > 0 ? top : bottom,
          frame < 0 ? bottom : frame > 0 ? 1 : top,
          v,
        ),
        d,
      );
    };
    patch("glass", 48, 8, (u, v) => edgePt(u, v));
    for (const q of sides) {
      patch("body", 48, 4, (u, v) => edgePt(u, v, 0, q));
      const a = q === 1 ? 1 : 0;
      patch("rubber", 48, 2, (u, v) => edgePt(u, a - q * v * 0.053, 0.004));
      patch("alloy", 48, 1, (u, v) => edgePt(u, a - q * v * 0.018, 0.009));
    }
    for (const [a, b] of [
      [foot, foot + 0.021],
      [quarter, hatch],
    ])
      patch("body", 22, 8, (u, v) => win(mix(a, b, u), v));
    patch("rubber", 3, 8, (u, v) =>
      edgePt(0.766 + 0.016 * u - 0.059 * v, v, 0.012),
    );
    patch("black", 20, 2, (u, v) =>
      roofPt(
        foot + 0.021 + 0.013 * u + 0.004 * v,
        s * (0.112 + 0.586 * u),
        0.004,
      ),
    );
  }
  // Front and rear fasciae. Nose lenses extend onto the swept wings.
  // The rear clusters are a single surface from boot lid to quarter panel.
  for (const end of [0, 1]) {
    const dir = end ? -1 : 1,
      panel = end ? "rear" : "front",
      h = belt(end) - floor;
    const lip = !m.spoiler && end ? 0.021 : 0;
    function face(x, y, d = 0) {
      const q = abs(x),
        s = Math.sign(x);
      if (y > 1) {
        const p = bonnet(
          end + dir * (y - 1) * 0.121,
          x,
          d * (0.522 + 0.478 * unit((y - 1) / 0.23)),
        );
        p[2] += dir * d;
        return p;
      }
      if (q > 1) {
        const t = end + dir * (q - 1) * 0.154,
          a = unit((q - 1) / 0.085) * PI * 0.5;
        const p = side(
          t,
          floor +
            y * h +
            0.64 * (belt(t) - belt(end)) +
            d * 0.522 * y ** 8 * cos(a),
          s,
          d * sin(a),
        );
        p[2] += dir * d * cos(a);
        return p;
      }
      const v = floor + h * y,
        k = 1 - x * x;
      const mid = end
        ? 0.055 * bell((y - 0.367) / 0.16) -
          0.021 * bell((y - 0.543) / 0.097) * bell(x / 0.458)
        : 0.054 * bell((y - 0.48) / 0.233) -
          0.05 * (1 - y) ** 6 +
          0.031 * bell((y - 0.063) / 0.092);
      const shape =
        (mid + (end ? m.rear || 0 : m.front || 0) * 0.022) * (1 - y ** 7);
      return [
        x * side(end, v, 1)[0] +
          s *
            0.022 *
            unit((q - 0.828) / 0.172) ** 2 *
            (1 - unit((q - 0.828) / 0.172)) *
            4 *
            (1 - y ** 4),
        v + k * (0.031 + lip) * y + d * 0.522 * y ** 8,
        sweep(end, x) + dir * (d + k * shape),
      ];
    }
    patch(panel, 76, 34, (u, v) => face(2 * u - 1, v));
    function inset(k, c, lo, hi, a, b, d, r = 0.21) {
      patch(k, abs(hi) > 0.3 ? 29 : 16, b - a > 0.15 ? 9 : 3, (u, v) => {
        const x = sin(PI * (u - 0.5)),
          h = 0.5 + (v - 0.5) * max(0, 1 - x ** 6) ** r;
        return face(c + x * mix(lo, hi, h), mix(a, b, h), d);
      });
    }
    function line(k, pts, w, d) {
      for (let j = 1; j < pts.length; j++) {
        const [x0, y0] = pts[j - 1],
          [x1, y1] = pts[j],
          dx = x1 - x0,
          dy = y1 - y0;
        const l = Math.hypot(dx * W, dy * h);
        if (!l) continue;
        patch(k, max(2, Math.ceil(27 * l)), 1, (u, v) =>
          face(
            mix(x0, x1, u) - (w * (v - 0.5) * dy * h * h) / (l * W),
            mix(y0, y1, u) + (w * (v - 0.5) * dx * W) / l,
            d,
          ),
        );
      }
    }
    for (const s of sides) {
      const t0 = along(axles[end] + dir * (arch + 0.034));
      patch("rubber", 18, 1, (u, v) =>
        side(
          mix(end, t0, u),
          (end ? 0.538 : 0.514) + dir * -0.022 * u + 0.004 * v,
          s,
          0.004,
        ),
      );
      patch(panel, 24, 5, (u, v) =>
        side(
          mix(end, t0, u),
          floor + 0.016 + 0.059 * v,
          s,
          0.002 + 0.009 * sin(PI * v),
        ),
      );
    }
    if (!end) {
      // Rolled surround, sunken centre, curved upper corners and seven blades.
      const grille = [
        [0, 0.401],
        [0.036, 0.455],
        [0.112, 0.501],
        [0.232, 0.507],
        [0.45, 0.478],
        [0.673, 0.45],
        [0.817, 0.456],
        [0.923, 0.477],
        [0.972, 0.464],
        [1, 0.401],
      ];
      function mouth(k, scale, d) {
        patch(k, 40, 27, (u, v) =>
          face(
            (2 * u - 1) * scale * sample(grille, v, 1),
            0.562 + (v - 0.5) * 0.481 * scale,
            d,
          ),
        );
      }
      mouth("rubber", 1.051, 0.005);
      mouth("alloy", 1.036, 0.01);
      mouth("black", 1, 0.016);
      for (let j = -5; j <= 5; j++)
        inset("ceramic", j * 0.074, 0.003, 0.003, 0.34, 0.78, 0.022);
      for (let i = 1; i <= 7; i++) {
        patch("chrome", 34, 3, (u, v) => {
          const y = (i + 0.218 * v - 0.09) / 8,
            x = (2 * u - 1) * sample(grille, y, 1);
          return face(
            x,
            0.322 + y * 0.481 - 0.006 * (1 - abs(x)),
            0.026 + 0.006 * sin(v * PI),
          );
        });
      }
      // Sculpted lower air dam, outboard lamps and splitter.
      inset("rubber", 0, 0.435, 0.393, 0.088, 0.241, 0.008, 0.32);
      inset("black", 0, 0.421, 0.382, 0.103, 0.228, 0.014, 0.31);
      for (const y of [0.142, 0.19])
        inset("ceramic", 0, 0.393, 0.395, y, y + 0.009, 0.022, 0.09);
      for (const s of sides) {
        inset("rubber", s * 0.667, 0.13, 0.135, 0.137, 0.222, 0.009, 0.39);
        line(
          "rubber",
          [
            [s * 0.933, 0.677],
            [s * 0.983, 0.714],
            [s, 0.728],
          ],
          0.007,
          0.005,
        );
        inset("alloy", s * 0.667, 0.119, 0.125, 0.151, 0.211, 0.016, 0.36);
        inset("lamp", s * 0.667, 0.104, 0.118, 0.162, 0.197, 0.022, 0.36);
        line(
          "front",
          [
            [s * 0.882, 0.531],
            [s * 0.918, 0.682],
            [s * 0.946, 0.878],
            [s * 0.947, 0.95],
          ],
          0.028,
          0.005,
        );
        line(
          "front",
          [
            [s * 0.536, 0.383],
            [s * 0.617, 0.329],
            [s * 0.88, 0.3],
            [s * 0.991, 0.334],
          ],
          0.029,
          0.011,
        );
        line(
          "rubber",
          [
            [0, 0.943],
            [s * 0.248, 0.935],
            [s * 0.481, 0.973],
            [s * 0.589, 1],
          ],
          0.009,
          0.005,
        );
      }
      patch("front", 44, 6, (u, v) =>
        face(
          (2 * u - 1) * 0.997,
          0.028 + 0.065 * v,
          0.006 + 0.018 * sin(PI * v),
        ),
      );
      patch("rubber", 44, 2, (u, v) =>
        face(
          (2 * u - 1) * 0.998,
          0.001 + 0.031 * v,
          0.013 + 0.011 * sin(v * PI),
        ),
      );
    } else {
      // Integrated kick-up and high-mounted stop light.
      if (!m.spoiler) {
        patch("spoiler", 36, 4, (u, v) =>
          face(
            (2 * u - 1) * 0.92,
            0.968 + 0.032 * v,
            0.002 + 0.004 * sin(v * PI),
          ),
        );
        inset("red", 0, 0.256, 0.268, 0.934, 0.954, 0.014);
      }
      inset("ceramic", 0, 0.361, 0.417, 0.363, 0.583, 0.008, 0.16);
      inset("rear", 0, 0.351, 0.412, 0.372, 0.571, 0.011, 0.14);
      inset("rubber", 0, 0.315, 0.318, 0.389, 0.555, 0.017, 0.114);
      inset("bronze", 0, 0.302, 0.302, 0.397, 0.545, 0.023, 0.078);
      line(
        "black",
        [
          [0.061, 0.516],
          [0.032, 0.427],
          [0.006, 0.516],
        ],
        0.015,
        0.033,
      );
      rearScript(line, "8", -0.037, 0.473, 0.076, 0.092, 0.018, 0.033, "black");
      for (const s of sides) {
        line(
          "rubber",
          [
            [s * 0.819, 1],
            [s * 0.824, 0.878],
            [s * 0.782, 0.702],
            [s * 0.713, 0.552],
            [s * 0.537, 0.356],
            [0, 0.355],
          ],
          0.006,
          0.006,
        );
        inset("red", s * 0.793, 0.086, 0.096, 0.286, 0.322, 0.015, 0.23);
      }
      inset("rubber", 0, 0.966, 0.877, -0.004, 0.193, 0.014, 0.13);
      for (const s of sides) {
        inset("black", s * 0.757, 0.128, 0.137, 0.045, 0.227, 0.017, 0.29);
        line(
          "graphite",
          [
            [0, 0.197],
            [s * 0.457, 0.197],
            [s * 0.653, 0.239],
            [s * 0.864, 0.225],
            [s * 0.927, 0.19],
          ],
          0.009,
          0.021,
        );
        for (const x of [0.155, 0.412])
          patch("graphite", 8, 3, (u, v) =>
            face(s * (x + 0.014 * v), u * 0.164, 0.016 + (1 - u) * 0.044),
          );
      }
    }
    const rows = end
      ? [
          [0.24, 0.687, 0.699],
          [0.327, 0.652, 0.744],
          [0.489, 0.604, 0.78],
          [0.651, 0.597, 0.836],
          [0.808, 0.641, 0.866],
          [0.959, 0.683, 0.852],
          [1, 0.699, 0.844],
          [1.221, 0.757, 0.822],
          [1.339, 0.799, 0.802],
        ]
      : [
          [0.493, 0.827, 0.831],
          [0.527, 0.763, 0.893],
          [0.596, 0.733, 0.983],
          [0.694, 0.754, 1.114],
          [0.786, 0.841, 1.19],
          [0.869, 0.946, 1.238],
          [0.914, 1.068, 1.219],
          [0.947, 1.167, 1.174],
        ];
    for (const s of sides) {
      const lens = (k, x0, x1, lo, hi, d, fall = 0) => {
        patch(k, 38, hi - lo > 0.4 ? 9 : 4, (u, v) => {
          const x = mix(x0, x1, u),
            a = sample(rows, x, 1),
            b = sample(rows, x, 2),
            y = mix(lo, hi, v);
          return face(
            s * x,
            mix(a, b, y),
            d + fall * sin(PI * v) * sin(PI * u),
          );
        });
      };
      if (end) {
        lens("black", 0.24, 1.339, 0, 1, 0.007);
        lens("red", 0.255, 1.334, 0.036, 0.972, 0.013, 0.009);
        lens("tailRuby", 0.302, 1.196, 0.241, 0.671, 0.025);
        lens("disc", 0.346, 1.151, 0.307, 0.546, 0.028);
        lens("lamp", 0.357, 1.122, 0.339, 0.508, 0.032, 0.002);
        for (const y of [0.077, 0.199, 0.79, 0.891])
          lens("red", 0.28, 1.188, y, y + 0.042, 0.024, 0.003);
        line(
          "rubber",
          [
            [s * 0.788, 0.665],
            [s * 0.82, 0.844],
            [s * 0.823, 0.88],
          ],
          0.007,
          0.039,
        );
      } else {
        lens("rubber", 0.493, 0.947, 0, 1, 0.005);
        lens("chrome", 0.499, 0.941, 0.032, 0.947, 0.008);
        lens("black", 0.509, 0.936, 0.073, 0.911, 0.011);
        for (const [cx, cy, w, h] of [
          [0.59, 0.834, 0.059, 0.074],
          [0.744, 0.928, 0.079, 0.105],
        ]) {
          for (const [k, a, b, d] of [
            ["black", 0, 1, 0.014],
            ["alloy", 0.799, 0.918, 0.018],
            ["graphite", 0.543, 0.818, 0.019],
            ["rubber", 0, 0.565, 0.021],
            ["chrome", 0.382, 0.508, 0.023],
            ["projector", 0, 0.38, 0.026],
          ]) {
            patch(k, 32, 3, (u, v) => {
              const rad = mix(a, b, v),
                dx = w * rad * cos(2 * PI * u);
              return face(
                s * (cx + dx),
                cy + h * rad * sin(2 * PI * u) + dx * 0.429,
                d + 0.003 * sin(PI * v),
              );
            });
          }
        }
        lens("alloy", 0.659, 0.922, 0.774, 0.941, 0.017, 0.003);
        lens("amber", 0.684, 0.913, 0.777, 0.917, 0.021, 0.003);
        for (let j = 0; j < 7; j++) {
          const x = 0.693 + j * 0.03;
          line(
            "chrome",
            [
              [s * x, mix(sample(rows, x, 1), sample(rows, x, 2), 0.789)],
              [
                s * (x + 0.006),
                mix(
                  sample(rows, x + 0.006, 1),
                  sample(rows, x + 0.006, 2),
                  0.91,
                ),
              ],
            ],
            0.004,
            0.025,
          );
        }
        lens("lens", 0.494, 0.942, 0.027, 0.966, 0.018, 0.011);
      }
    }
    // Thin wing-shaped brightwork over a dark green centre.
    const y = end ? 0.728 : 0.873,
      scale = end ? 0.85 : 0.93;
    for (const s of sides) {
      for (const [k, r, d] of [
        ["rubber", 1, 0.011],
        ["alloy", 0.925, 0.015],
      ]) {
        patch(k, 16, 5, (u, v) =>
          face(
            s * u * 0.116 * r * scale,
            y +
              (0.052 * v -
                0.033 +
                0.041 * u +
                0.014 * u * (1 - u) -
                0.047 * u * v) *
                r *
                scale,
            d,
          ),
        );
      }
      for (let j = 1; j < 4; j++)
        line(
          "ceramic",
          [
            [s * 0.026 * scale, y + (0.009 * j - 0.025) * scale],
            [s * 0.109 * scale, y + 0.001],
          ],
          0.0015,
          0.019,
        );
    }
    inset(
      "badge",
      0,
      0.028 * scale,
      0.029 * scale,
      y - 0.011 * scale,
      y + 0.017 * scale,
      0.02,
      0.073,
    );
  }
  for (const [k, { p, i }] of patches) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    const uv = [];
    for (let j = 0; j < p.length; j += 3) {
      const [x, y, z] = [p[j], p[j + 1], p[j + 2]];
      const side = abs(x) > 0.737 * W && y < 0.728 * height;
      uv.push((side ? z : x) * 1.6, (side || abs(z) > L * 0.91 ? y : z) * 1.6);
    }
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(i);
    meshes.set(k, g);
    add(g.clone(), k);
  }
  lastShell = { signature, meshes };
}
