import { rearScript } from "./sport.js";
import * as T from "./three.js";
const PI = Math.PI,
  sides = [-1, 1],
  clamp = (n, a, b) => Math.min(b, Math.max(a, n));
// Hermite lofts through the body profiles. t runs from nose to tail.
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
export function coachwork({
  drop = 0,
  id,
  m,
  L,
  W,
  height,
  R,
  axles,
  box,
  add,
  colors = {},
  fin = {},
}) {
  // Batch all static patches by finish. This keeps the door seams, grille
  // slats and individual lamp elements down to one draw call per material.
  const groups = new Map();
  function surface(key, nu, nv, point) {
    if (!groups.has(key)) groups.set(key, { pos: [], idx: [], uv: [] });
    const { pos, idx, uv } = groups.get(key);
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const a = pos.length / 3,
          b = a + nv + 1;
        const [x, y, z] = point(i / nu, j / nv);
        // Roll the lower valance and bring the sill ends up smoothly.
        // The whole lens and boot aperture share this deformation.
        const end = Math.sign(z);
        const along = clamp((Math.abs(z) - 1.793) / 0.58, 0, 1);
        const low = clamp((0.396 - y) / 0.226, 0, 1);
        const corner = clamp((Math.abs(x) - 0.578) / 0.258, 0, 1);
        const returnZ =
          (end > 0 ? 0.156 : 0.065) *
          along *
          low ** 2.5 *
          (end > 0 ? 1 - 0.574 * Math.max(0, 1 - (x / 0.483) ** 4) : 1);
        const roll = (end > 0 ? 0.047 : 0.027) * along * corner * low;
        const depth = (end > 0 ? 0.022 : 0.004) * along ** 2;
        const inset = (end > 0 ? 0.048 : 0.024) * corner * along * low;
        pos.push(
          x * 1.0058 - Math.sign(x) * inset,
          y + (0.026 * along + 0.009 * corner) * low,
          z - end * (depth + returnZ + roll),
        );
        const side = Math.abs(x) > W * 0.731 && y < height * 0.757;
        uv.push(
          (side ? z : x) * 1.6,
          (side || Math.abs(z) > L * 0.91 ? y : z) * 1.6,
        );
        if (i < nu && j < nv) idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  function flush() {
    for (const [k, { pos, idx, uv }] of groups) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      // The shared bumper pass recalculates the normals after final shaping.
      add(g, k);
    }
  }

  // Coordinates are in metres. Each profile is lofted along its own wheelbase.
  // Nose, front haunch, scuttle, waist, rear haunch, boot lip.
  const [nose, haunch, scuttle, waist, shoulder, deck] = {
    mini: [0.751, 0.866, 0.918, 0.949, 0.995, 0.995],
    xk8: [0.591, 0.818, 0.873, 0.857, 0.917, 0.814],
    vantage: [0.628, 0.84, 0.827, 0.812, 0.957, 0.919],
  }[id];
  // Screen base, front header, rear header, rear quarter, screen tail,
  // door shut, header breadth, header drops, front and rear bumper sweep.
  const [
    foot,
    header,
    roofEnd,
    last,
    rearFoot,
    door,
    breadth,
    dip,
    backDip,
    frontCurve,
    rearCurve,
  ] = {
    mini: [
      0.266, 0.404, 0.605, 0.734, 0.868, 0.641, 0.816, 0.055, 0.048, 0.19,
      0.144,
    ],
    xk8: [
      0.336, 0.477, 0.602, 0.751, 0.854, 0.628, 0.709, 0.084, 0.064, 0.215,
      0.235,
    ],
    vantage: [
      0.338, 0.484, 0.604, 0.747, 0.885, 0.667, 0.682, 0.081, 0.072, 0.268,
      0.198,
    ],
  }[id];
  const is = (...keys) => keys.includes(id);
  const lerp = (a, b, t) => a + (b - a) * t;
  const unit = (t) => clamp(t, 0, 1);
  const square = (x) => x * x;
  const bell = (x) => Math.exp(-square(x));
  const z = (t) => L * (1 - 2 * t);
  const station = (p) => (L - p) / (2 * L);
  const [fa, ra] = axles.map(station);
  const mini = id === "mini",
    sharp = is("mustang", "crz", "laguna", "406");
  const crease = is("vantage", "rcz", "alpine");
  const waistZ = id === "mustang" ? 0.564 : 0.492;
  const profile = [
    [
      0,
      nose,
      id === "xk8" ? 0.868 : is("vantage", "alpine", "xk8") ? 0.762 : 0.824,
    ],
    [
      0.05,
      lerp(nose, haunch, id === "xk8" ? 0.375 : 0.47),
      id === "xk8" ? 0.954 : 0.918,
    ],
    [fa, haunch, 1],
    [Math.max(foot, fa + 0.07), scuttle, 0.977],
    [waistZ, waist, mini ? 0.97 : crease ? 0.92 : 0.955],
    [
      0.654,
      lerp(
        waist,
        shoulder,
        id === "mustang"
          ? 0.64
          : id === "rcz"
            ? 0.592
            : id === "vantage"
              ? 0.369
              : 0.51,
      ),
      crease ? 0.972 : 0.971,
    ],
    [ra, shoulder, 1],
    [
      0.931,
      lerp(shoulder, deck, 0.76) + (id === "vantage" ? -0.011 : 0.023),
      0.968,
    ],
    [1, deck, is("xk8", "camaro", "alpine", "vantage") ? 0.835 : 0.89],
  ];
  // Successive vertices along a cross-section share the same station.
  function section(points, axis, factor = 1) {
    let last, value;
    return (t) => {
      if (t !== last) {
        last = t;
        value = factor * sample(points, t, axis);
      }
      return value;
    };
  }
  const belt = section(profile, 1);
  const width = section(profile, 2, W);
  const sweep = (t, x) =>
    z(t) +
    Math.abs(x) ** (id === "xk8" ? 2.62 : 4) *
      (rearCurve * Math.max(0, (t - 0.84) / 0.16) ** 1.75 -
        frontCurve * Math.max(0, 1 - t / 0.184) ** 1.68);
  const edge = (t) => width(t) * (mini ? 0.966 : 0.937);
  const sill = m.skirts ? 0.116 : mini ? 0.164 : 0.146;
  const arch = R + 0.028;
  const axleHeight = R + Math.min(0.052, 0.71 * drop);
  const axleDistance = (t) =>
    Math.min(Math.abs(z(t) - axles[0]), Math.abs(z(t) - axles[1]));
  // Stationary character lines are independent of the changing wheel-arch cutout.
  function sideX(t, y) {
    const y1 = belt(t),
      flank = width(t);
    const h = y1 - y,
      v = unit((y - sill) / (y1 - sill));
    const cut = bell((t - 0.493) / 0.171);
    const delta = axleDistance(t);
    const f = m.fenders ? 0.07 * unit(1 - delta) * unit(h / 0.17) : 0;
    const top =
      flank * (mini ? 0.034 : 0.063) * Math.exp(-Math.max(h, 0) / 0.057);
    const shoulderLine = (sharp ? 0.014 : 0.009) * bell((h - 0.095) / 0.059);
    const edgeRoll = unit((0.111 - t) / 0.111) + unit((t - 0.889) / 0.111);
    const creaseMask = bell((y - 0.48) / 0.039) * edgeRoll;
    const middle =
      cut *
      (crease ? 0.036 : 0.018) *
      bell((v - 0.37 + 0.17 * (t - 0.49)) / 0.28);
    const bottom =
      id === "xk8"
        ? (0.089 + 0.047 * edgeRoll) * (1 - v) ** 3.3
        : 0.066 * (1 - v) ** 6 - 0.007 * bell((v - 0.12) / 0.058);
    const character = sharp ? 0.005 * bell((h - 0.177) / 0.031) : 0;
    const relief =
      id === "xk8"
        ? 0.031 * bell((t - 0.228) / 0.134) * bell((h - 0.118) / 0.152) +
          0.043 * bell((t - 0.803) / 0.136) * bell((h - 0.141) / 0.154) -
          0.004 * cut * bell((v - 0.289) / 0.31)
        : mini
          ? 0.019 * bell((h - 0.106) / 0.085) - 0.016 * bell((v - 0.35) / 0.3)
          : -0.041 * bell((t - 0.456) / 0.164) * bell((v - 0.21) / 0.22);
    return (
      flank +
      relief * unit(h / 0.065) +
      f -
      top -
      middle -
      bottom +
      shoulderLine -
      character +
      (id === "xk8" ? 0.002 : 0.013) * creaseMask
    );
  }
  function sideAt(t, y, s, d = 0) {
    return [s * (sideX(t, y) + d), y, sweep(t, 1)];
  }
  const bottom = (t) => {
    const dx = axleDistance(t);
    if (dx <= arch) return axleHeight + Math.sqrt(arch * arch - dx * dx);
    return sill + (axleHeight - sill) * unit(1 - (dx - arch) / 0.029);
  };
  function side(t, v, s) {
    const y0 = bottom(t),
      y1 = belt(t);
    const crease = Math.max(y0 + 0.023, y1 - 0.171);
    const y =
      v < 0.6 ? lerp(y0, crease, v / 0.6) : lerp(crease, y1, (v - 0.6) / 0.4);
    return sideAt(t, y, s);
  }
  function top(t, x) {
    const abs = Math.abs(x);
    const front = t < foot,
      rear = t > rearFoot;
    const bonnet = unit(t / 0.04) * unit((foot - t) / 0.027);
    const creaseWidth =
      id === "xk8" ? 0.222 : is("camaro", "xk8", "mustang") ? 0.43 : 0.65;
    const ridge =
      bell((abs - creaseWidth) / 0.079) -
      0.73 * bell((abs - creaseWidth + 0.104) / 0.074);
    const hump = is("camaro", "mustang", "xk8")
      ? id === "xk8"
        ? 0.02
        : 0.035
      : id === "alpine"
        ? 0.025
        : 0.009;
    const rise = (1 - x * x) * (0.037 + (front && m.hood ? 0.033 * bonnet : 0));
    const curves = front
      ? bonnet *
        ((id === "xk8" ? 0.002 : mini ? 0.009 : 0.012) * ridge +
          (mini
            ? 0
            : (id === "xk8" ? 0.016 : 0.039) * bell((abs - 0.804) / 0.192)) +
          hump * bell(x / (id === "xk8" ? 0.241 : 0.42)))
      : rear
        ? 0.017 *
          bell((abs - 0.8) / 0.087) *
          unit((t - rearFoot) / 0.032) *
          unit((1 - t) / 0.023)
        : 0;
    return [x * edge(t), belt(t) + rise + curves, sweep(t, x)];
  }
  const blackRoof =
    (mini || id === "rcz") && !colors.roof && !fin.roof && !m.roof;
  const roofMat = blackRoof ? "black" : "roof";
  const sideTrim = is("clk", "406", "laguna", "mini", "xk8", "vantage")
    ? "chrome"
    : "black";
  const peak = lerp(header, roofEnd, 0.5);
  const cabin = [
    [foot, belt(foot), edge(foot)],
    [
      lerp(foot, header, 0.23),
      lerp(belt(foot), height - dip, id === "xk8" ? 0.235 : 0.268),
      edge(foot) * 0.938,
    ],
    [header, height - dip, W * breadth],
    [peak, height - (mini ? 0.037 : 0.051), W * (breadth - 0.019)],
    [roofEnd, height - backDip, W * breadth],
    [
      lerp(roofEnd, rearFoot, 0.68),
      lerp(
        height - backDip,
        belt(rearFoot),
        mini ? 0.583 : id === "xk8" ? 0.546 : 0.608,
      ),
      W * lerp(breadth, 0.91, 0.615),
    ],
    [rearFoot, belt(rearFoot), edge(rearFoot)],
  ];
  const cabinY = section(cabin, 1),
    cabinX = section(cabin, 2);
  const archTrim = id === "rcz" ? "disc" : mini ? roofMat : "body";
  const cabinPoint = (t, x, d = 0) => {
    const k = 1 - x * x;
    const h = cabinY(t);
    const fall = unit((t - foot) / 0.117) * unit((rearFoot - t) / 0.126);
    const bubble =
      id === "rcz"
        ? fall *
          (0.025 * bell((Math.abs(x) - 0.52) / 0.285) - 0.032 * bell(x / 0.25))
        : 0;
    const curve =
      0.078 * bell((t - header) / 0.136) - 0.077 * bell((t - roofEnd) / 0.151);
    return [
      cabinX(t) * x,
      h + k * 0.037 + bubble + d,
      sweep(t, x) + k * fall * curve,
    ];
  };
  const sideCabin = (t, v, s, d = 0) => {
    const h = cabinY(t);
    const hMax = unit((h - belt(t)) / 0.21);
    return [
      s * (lerp(edge(t), cabinX(t), v) + 0.015 * hMax * Math.sin(v * PI) + d),
      lerp(belt(t), h, v),
      sweep(t, 1),
    ];
  };
  for (const s of sides) {
    // A non-uniform wheel opening keeps the arch lip tangent to the sill.
    const front = station(axles[0] + arch),
      back = station(axles[1] - arch);
    const foreEnd = Math.max(0.013, front - 0.009),
      aftStart = Math.min(0.982, back + 0.009);
    for (const [a, b, k, n] of [
      [0, foreEnd, "front", 20],
      [foreEnd, aftStart, "body", 148],
      [aftStart, 1, "rear", 20],
    ])
      surface(k, n, 15, (u, v) => side(lerp(a, b, u), v, s));
    for (const axle of axles) {
      const opening = (u, v) => {
        const phi = PI * u,
          r = arch + v * (mini ? 0.057 : 0.03);
        const t = station(axle + r * Math.cos(phi)),
          y = axleHeight + r * Math.sin(phi);
        return sideAt(
          t,
          y,
          s,
          0.002 + (mini ? 0.013 : 0.007) * Math.sin(v * PI) + 0.009 * (1 - v),
        );
      };
      if (!m.fenders) surface(mini ? "rubber" : "fenders", 44, 4, opening);
      surface("rubber", 44, 1, (u, v) => {
        const p = opening(u, 0);
        p[0] -= s * v * 0.13;
        return p;
      });
    }
    // Rocker, sill, shut lines and handle follow each individual body.
    const lo = station(axles[0] - arch - 0.044),
      hi = station(axles[1] + arch + 0.044);
    if (id === "vantage" && !m.hood) {
      // Twin longitudinal vents with short horizontal louvres.
      for (const [k, outer, off] of [
        ["black", 0.091, 0.005],
        ["ceramic", 0.071, 0.008],
      ]) {
        surface(k, 18, 4, (u, v) => {
          const t = 0.137 + 0.137 * u;
          const x =
            0.538 +
            0.062 * u +
            outer * (2 * v - 1) * (1 - (2 * u - 1) ** 8) ** 0.31;
          const p = top(t, s * x);
          p[1] += off;
          return p;
        });
      }
      for (let i = 1; i < 8; i++)
        surface("disc", 3, 8, (u, v) => {
          const f = (i + 0.17 * u) / 8;
          const p = top(
            0.137 + 0.137 * f,
            s * (0.538 + 0.062 * f + 0.067 * (2 * v - 1)),
          );
          p[1] += 0.013 + 0.003 * u;
          return p;
        });
    }
    if (!m.skirts)
      surface(mini ? "rubber" : "skirts", 28, 6, (u, v) => {
        const t = lerp(lo - 0.009, hi + 0.009, u),
          y = sill + 0.079 * v;
        return sideAt(t, y, s, 0.002 + 0.021 * Math.sin(PI * v));
      });
    const start = Math.max(foot + 0.013, lo + 0.017);
    const shut = (v, back) =>
      back
        ? door - 0.022 * (1 - v) ** 5 + 0.009 * Math.sin(v * PI)
        : start + 0.013 * (1 - v) ** 5 - 0.005 * Math.sin(v * PI);
    for (const back of [false, true])
      surface("black", 2, 25, (u, v) => {
        const t = shut(v, back) + u * 0.0016;
        return sideAt(
          t,
          lerp(Math.max(sill + 0.085, bottom(t)), belt(t), v),
          s,
          0.0039,
        );
      });
    surface("black", 34, 1, (u, v) =>
      sideAt(
        lerp(shut(0, false), shut(0, true), u),
        sill + 0.086 + 0.005 * v,
        s,
        0.003,
      ),
    );
    // Recessed filler cap on the appropriate quarter panel.
    if (s === (is("406", "clk", "rcz", "laguna", "mini") ? 1 : -1)) {
      const t0 = id === "xk8" ? 0.861 : Math.min(0.876, ra + 0.069);
      const mid =
        id === "xk8"
          ? belt(t0) - 0.082
          : Math.max(bottom(t0) + 0.087, belt(t0) - 0.116);
      surface(mini ? "chrome" : "rubber", 28, 2, (u, v) => {
        const phi = 2 * PI * u;
        const r = mini ? 0.063 + v * 0.014 : 0.059 + 0.003 * v;
        const t = t0 + (r * Math.cos(phi)) / (2 * L);
        return sideAt(t, mid + r * Math.sin(phi), s, 0.005);
      });
    }
    const handle = door - 0.039;
    for (const [k, w, h, d] of [
      ["rubber", 0.084, 0.016, 0.005],
      [sideTrim === "chrome" ? "chrome" : "body", 0.069, 0.011, 0.012],
    ]) {
      if (id === "xk8") continue;
      surface(k, 18, 4, (u, v) => {
        const t = handle + ((2 * u - 1) * w) / (2 * L);
        return sideAt(
          t,
          belt(t) - 0.091 + h * (2 * v - 1) * Math.sqrt(1 - (2 * u - 1) ** 4),
          s,
          d,
        );
      });
    }
    if (is("alpine", "vantage", "camaro", "mustang")) {
      const span = hi - lo;
      const pin = (u, v) => {
        const t = lo + (0.016 + 0.94 * u) * span;
        const y = lerp(sill + 0.115, belt(t) - 0.23, 0.157 + 0.55 * u ** 3);
        const h = (0.022 + 0.044 * (1 - u)) * Math.sin(u * PI);
        return sideAt(
          t,
          y + v * h,
          s,
          0.001 + 0.011 * Math.sin(v * PI) * Math.sin(u * PI),
        );
      };
      surface("body", 26, 5, pin);
    }
    if (id === "xk8") {
      // X100 rubbing strip runs almost level, from the repeater to the haunch.
      for (const [k, h, d] of [
        ["black", 0.014, 0.005],
        ["chrome", 0.009, 0.009],
      ])
        surface(k, 42, 3, (u, v) => {
          const t = lerp(lo + 0.026, hi - 0.019, u);
          const y = 0.576 + 0.009 * u + (v - 0.5) * h;
          return sideAt(t, y, s, d + Math.sin(PI * v) * 0.002);
        });
      // Shallow flush oval handles and black recess beneath the pull.
      for (const [k, w, h, d] of [
        ["black", 0.089, 0.041, 0.007],
        ["chrome", 0.082, 0.034, 0.012],
        ["body", 0.078, 0.029, 0.017],
      ])
        surface(k, 19, 4, (u, v) => {
          const t = handle + ((2 * u - 1) * w) / (2 * L);
          const y =
            belt(t) - 0.094 + h * (2 * v - 1) * (1 - (2 * u - 1) ** 4) ** 0.38;
          return sideAt(
            t,
            y + (k === "black" ? -0.018 : 0),
            s,
            d + 0.005 * Math.sin(PI * v),
          );
        });
    }
    if (is("406", "clk")) {
      const mid = lerp(waist, sill, 0.478);
      surface(id === "406" ? "rubber" : "body", 40, 4, (u, v) =>
        sideAt(
          lerp(lo, hi, u),
          mid + v * 0.034,
          s,
          0.004 + 0.013 * Math.sin(v * PI),
        ),
      );
      if (id === "clk")
        surface("chrome", 40, 1, (u, v) =>
          sideAt(lerp(lo, hi, u), mid + 0.029 + v * 0.006, s, 0.012),
        );
    }
    if (
      is("vantage", "mustang", "mini", "alpine", "crz", "clk", "406", "xk8")
    ) {
      const scoop = id === "mustang",
        aston = id === "vantage",
        broad = scoop || aston || id === "alpine";
      const t0 = scoop ? door + 0.022 : lo + 0.006;
      const len =
        (scoop ? 0.238 : aston ? 0.376 : mini ? 0.182 : broad ? 0.159 : 0.074) /
        (2 * L);
      const a = scoop ? 0.231 : aston ? 0.149 : id === "xk8" ? 0.291 : 0.134;
      const vent = (u, v, d = 0) => {
        const t = t0 + len * u;
        const r = Math.max(0, 1 - (2 * u - 1) ** 6) ** 0.27;
        const b = scoop
          ? 0.096 * (1 - 0.77 * u)
          : aston
            ? 0.047 * (1 - 0.46 * u)
            : mini
              ? 0.043
              : broad
                ? 0.044
                : 0.016;
        return sideAt(t, belt(t) - a + (2 * v - 1) * b * r, s, d);
      };
      surface(
        broad || mini ? "black" : id === "xk8" ? "amber" : "lamp",
        20,
        6,
        (u, v) => vent(u, v, 0.008),
      );
      if (broad || mini)
        surface(aston || mini ? "chrome" : "body", 20, 2, (u, v) =>
          vent(u, 0.47 + v * 0.138, 0.014),
        );
    }
    // Glazing sits in a recessed, model-specific aperture with a rubber seal.
    const openCabin = id === "xk8";
    const edgePt = (u, v, d = 0, frame = 0) => {
      const t = lerp(foot + 0.019, last, u);
      const h = Math.max(0.026, cabinY(t) - belt(t));
      const closeRate = mini
        ? 29
        : id === "rcz"
          ? 19
          : is("crz", "laguna")
            ? 8
            : id === "vantage"
              ? 16
              : 14;
      const cap = unit(
        Math.min((t - foot - 0.019) * 52, (last - t) * closeRate),
      );
      const pad = Math.min(0.46, (mini ? 0.031 : 0.027) / h);
      const bottom = Math.min(
        0.61,
        pad +
          (id === "crz"
            ? 0.47
            : mini
              ? 0
              : id === "laguna"
                ? 0.347
                : id === "rcz"
                  ? 0.115
                  : 0.07) *
            u ** 4,
      );
      const top = Math.max(
        bottom,
        1 - pad - (id === "mustang" ? 0.107 : 0) * u ** 6,
      );
      const upper =
        bottom +
        (top - bottom) *
          (openCabin ? (1 - (1 - cap) ** 2) ** 0.5 : cap ** 0.61);
      const h0 = frame < 0 ? 0 : frame > 0 ? upper : bottom;
      const h1 = frame < 0 ? bottom : frame > 0 ? 1 : upper;
      return sideCabin(t, lerp(h0, h1, v), s, d);
    };
    if (openCabin) {
      // Share the same edge vertices between glazing and window surrounds.
      for (const frame of [-1, 1])
        surface("body", 52, 4, (u, v) => edgePt(u, v, 0, frame));
      for (const [a, b] of [
        [foot, foot + 0.019],
        [last, rearFoot],
      ])
        surface("body", 12, 7, (u, v) => sideCabin(lerp(a, b, u), v, s));
      for (const y of [0, 0.947])
        surface("rubber", 52, 2, (u, v) => edgePt(u, y + 0.053 * v, 0.003));
    } else {
      surface("body", 42, 6, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), v, s),
      );
      surface("black", 52, 7, (u, v) => edgePt(u, v, 0.005));
    }
    surface("glass", 52, 7, (u, v) => edgePt(u, v, openCabin ? 0 : 0.009));
    for (const y of [0, 0.965])
      surface(sideTrim, 52, 1, (u, v) => edgePt(u, y + 0.035 * v, 0.012));
    if (!is("clk", "rcz", "vantage")) {
      const post = (door - foot - 0.019) / (last - foot - 0.019);
      surface("black", 3, 12, (u, v) =>
        edgePt(post + 0.043 * u - 0.011 * v, v, 0.014),
      );
    }
    if (mini) {
      // Wraparound black pillars and a projecting contrast helmet.
      surface("black", 38, 6, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), v, s, 0.003),
      );
      surface("chrome", 42, 2, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), 0.014 + 0.029 * v, s, 0.011),
      );
      surface(roofMat, 32, 7, (u, v) => {
        const t = lerp(foot + 0.08, rearFoot - 0.073, u);
        const p = sideCabin(t, 0.82 + 0.18 * v, s, 0.016);
        p[0] += s * 0.027 * Math.sin(v * PI);
        return p;
      });
    }
    surface("rubber", 55, 2, (u, v) => {
      const t = lerp(id === "xk8" ? 0.011 : 0.026, foot - 0.011, u);
      const p = top(
        t,
        s *
          (id === "xk8"
            ? 0.578 + 0.247 * u
            : mini
              ? 0.936 - 0.207 * u
              : 0.912 - 0.262 * u + 0.018 * Math.sin(PI * u)) +
          s * v * 0.006,
      );
      p[1] += 0.004;
      return p;
    });
    surface("rubber", 24, 2, (u, v) => {
      const t = lerp(rearFoot + 0.01, 0.984, u);
      const p = top(t, s * (0.76 - 0.12 * u + 0.006 * v));
      p[1] += 0.004;
      return p;
    });
  }
  for (const [a, b, k] of [
    [0, foot, "hood"],
    [foot, rearFoot, "black"],
    [rearFoot, 1, "body"],
  ])
    surface(k, k === "hood" ? 39 : 24, k === "black" ? 12 : 30, (u, v) => {
      const p = top(lerp(a, b, u), v * 2 - 1);
      if (k === "black" && is("camaro", "clk", "xk8"))
        p[1] -=
          0.416 * unit(7 * u) * unit(6 * (1 - u)) * (1 - (2 * v - 1) ** 8);
      return p;
    });
  for (const [a, b, k] of [
    [foot, header, "glass"],
    [header, roofEnd, roofMat],
    [roofEnd, rearFoot, "glass"],
  ]) {
    const roof = a === header;
    surface(k, 24, 24, (u, v) => cabinPoint(lerp(a, b, u), 2 * v - 1));
    if (roof && id !== "rcz" && !mini) continue;
    for (const s of sides) {
      surface(archTrim, 24, 3, (u, v) => {
        const t = lerp(a, b, u);
        const band =
          id === "rcz"
            ? 0.132
            : a === roofEnd && !mini
              ? 0.124 + 0.092 * u
              : 0.092;
        return cabinPoint(t, s * (1 - v * band), 0.005);
      });
    }
    if (!roof)
      for (const y of [0, 0.984])
        surface("black", 2, 30, (u, v) =>
          cabinPoint(lerp(a, b, y + 0.016 * u), 1.81 * (v - 0.5), 0.003),
        );
  }
  if (mini) {
    // The R58 roof projects above the rear screen at the trailing edge.
    surface(roofMat, 32, 9, (u, v) => {
      const x = 2 * u - 1;
      const cap = 0.013 + 0.012 * (1 - x * x);
      const p = cabinPoint(roofEnd - 0.017 + v * cap, x, 0.005);
      p[1] += 0.023 * Math.sin(PI * v);
      p[2] -= 0.153 * v;
      return p;
    });
    surface("rubber", 32, 4, (u, v) => {
      const x = 2 * u - 1;
      const p = cabinPoint(
        roofEnd - 0.004 + 0.012 * (1 - x * x),
        x,
        0.004 - 0.017 * v,
      );
      p[2] -= 0.153 - 0.159 * v;
      return p;
    });
  }
  if (mini && !m.spoiler) {
    // Retractable wing flush with the boot lid, including its perimeter seal.
    for (const [key, margin, lift] of [
      ["rubber", 0.007, 0.004],
      ["body", 0, 0.008],
    ]) {
      surface(key, 42, 6, (u, v) => {
        const x = (2 * u - 1) * (0.763 + margin);
        const p = top(
          0.925 + (0.058 + margin) * v - margin * 0.5 - 0.008 * x * x,
          x,
        );
        p[1] += lift + 0.011 * v * v;
        return p;
      });
    }
  }
  if (id === "vantage" && !m.spoiler) {
    const high = id === "vantage";
    const k = high ? "body" : "rubber";
    surface(k, 36, 6, (u, v) => {
      const x = (u * 2 - 1) * (high ? 0.862 : 0.749);
      const p = top((high ? 0.936 : 0.942) + v * (high ? 0.061 : 0.036), x);
      p[1] +=
        0.003 + (high ? 0.036 : 0.007) * Math.sin(PI * v) * Math.sin(PI * u);
      return p;
    });
    if (!high)
      surface("body", 46, 5, (u, v) => {
        const p = top(0.946 + 0.028 * v, (u * 2 - 1) * 0.725);
        p[1] += 0.011;
        return p;
      });
  }
  for (const s of sides)
    surface("rubber", 22, 2, (u, v) =>
      cabinPoint(
        foot + 0.017 + 0.014 * u + 0.004 * v,
        s * 0.393 + u * 0.69 - 0.345,
        0.004,
      ),
    );
  surface("red", 3, 12, (u, v) =>
    cabinPoint(
      lerp(
        roofEnd,
        rearFoot,
        id === "crz" ? 0.883 + 0.026 * u : 0.053 + 0.022 * u,
      ),
      0.38 * (v - 0.5),
      0.004,
    ),
  );
  // Lamp outlines are cross sections from the centre to the outer edge.
  // Horizontal position, lower edge, upper edge. Values above one wrap onto the bonnet.
  const [head, tailShape, intake] = {
    mini: [
      null,
      [
        [0.72, 0.48, 0.8],
        [0.84, 0.43, 0.87],
        [0.98, 0.53, 0.83],
      ],
      [0.417, 0.551, 0.461, 0.866],
    ],
    xk8: [
      [
        [0.429, 0.812, 0.834],
        [0.468, 0.757, 0.902],
        [0.594, 0.742, 1.018],
        [0.754, 0.733, 1.042],
        [0.888, 0.765, 0.996],
        [0.969, 0.868, 0.886],
      ],
      [
        [0.422, 0.577, 0.591],
        [0.481, 0.519, 0.716],
        [0.635, 0.526, 0.853],
        [0.828, 0.542, 0.882],
        [0.976, 0.616, 0.797],
        [1, 0.645, 0.766],
      ],
      [0.527, 0.554, 0.168, 0.645],
    ],
    vantage: [
      [
        [0.475, 0.861, 0.897],
        [0.59, 0.743, 1.033],
        [0.819, 0.792, 1.254],
        [0.954, 1.211, 1.362],
      ],
      [
        [0.24, 0.71, 0.76],
        [0.62, 0.63, 0.84],
        [0.96, 0.72, 0.94],
      ],
      [0.578, 0.627, 0.343, 0.856],
    ],
  }[id];
  for (const end of [0, 1]) {
    const dir = end ? -1 : 1;
    const n = (end ? m.rear : m.front) || 0;
    const bodyKey = end ? "rear" : "front";
    const h = (end ? deck : nose) - sill + 0.037;
    const yScale = h / (W * 0.83);
    // Continuous surface coordinates keep every aperture attached as the kit
    // changes and let the lenses wrap over a rounded bonnet.
    function point(x, v, d = 0) {
      if (v > 1) {
        const t = end + dir * (v - 1) * 0.176;
        const p = top(t, x);
        p[1] += d * (0.453 + 0.547 * unit((v - 1) / 0.16));
        p[2] += dir * d;
        return p;
      }
      const y = lerp(sill, end ? deck : nose, v);
      const f = 1 - x * x;
      const bow = end ? 0.022 : is("clk", "vantage") ? 0.039 : 0.048;
      const recess =
        (end ? 0.019 : id === "xk8" ? 0.014 : 0.032) * bell((v - 0.51) / 0.118);
      const wave = (bow + n * 0.035) * (1 - v ** 4) + recess;
      return [
        x * sideX(end, y),
        y + f * 0.037 * v + d * 0.453 * v ** 7,
        sweep(end, x) +
          dir *
            (d +
              wave * f +
              (id === "xk8"
                ? (end
                    ? 0.053 * bell((v - 0.293) / 0.139) -
                      0.072 *
                        bell((v - 0.61) / 0.173) *
                        Math.max(
                          0,
                          1 - (x / (0.386 + 0.131 * (v - 0.475))) ** 8,
                        ) **
                          1.24
                    : 0.011 * bell((v - 0.54) / 0.222) -
                      0.087 * (1 - v) ** 6 -
                      0.019 * v ** 8) * f
                : 0) -
              (id === "xk8" && !end
                ? 0.049 *
                  bell((Math.abs(x) - 0.78) / 0.114) *
                  bell((v - 0.455) / 0.122)
                : 0)),
      ];
    }
    surface(bodyKey, 68, 31, (u, v) => point(2 * u - 1, v));
    // The pressed bumper channel and moulded valance turn into the sill.
    const grooveY =
      id === "xk8"
        ? end
          ? 0.437
          : 0.477
        : id === "406"
          ? lerp(waist, sill, 0.478)
          : end
            ? id === "crz"
              ? 0.48
              : 0.526
            : 0.483;
    for (const s of sides) {
      const wheel = end ? axles[1] - arch - 0.036 : axles[0] + arch + 0.036;
      surface("rubber", 22, 2, (u, v) => {
        const t = lerp(end, station(wheel), u);
        return sideAt(
          t,
          grooveY +
            (id === "406" ? 0.034 : 0.007) * v +
            (id === "406" ? 0 : end ? 0.018 : -0.018) * u,
          s,
          0.005,
        );
      });
      surface(bodyKey, 16, 4, (u, v) => {
        const t = lerp(end, station(wheel), u);
        const y = lerp(sill + 0.018, sill + 0.111, v);
        return sideAt(t, y, s, 0.003 + 0.016 * Math.sin(v * PI));
      });
    }
    function insert(k, cx, lo, hi, y0, y1, d = 0.009, round = 0.18) {
      surface(k, lo > 0.4 ? 26 : 12, y1 - y0 > 0.125 ? 7 : 2, (u, v) => {
        const x = Math.sin((u - 0.5) * PI);
        const r = Math.pow(Math.max(0, 1 - x ** 6), round);
        const f = 0.5 + (v - 0.5) * r;
        const astonGrille = id === "vantage" && !end && lo > 0.42 && y1 > 0.52;
        const waist = astonGrille ? 0.067 * bell((f - 0.714) / 0.194) : 0;
        return point(cx + x * (lerp(lo, hi, f) - waist), lerp(y0, y1, f), d);
      });
    }
    // Conformal rings and projectors, with recessed reflectors. Radius is a
    // fraction of bumper width or height, never the length of the vehicle.
    function ring(k, x, y, w, r, d, inner = 0, crown = 0, incline = 0) {
      surface(
        k,
        w > 0.5 ? 57 : w > 0.12 ? 36 : 20,
        w > 0.12 ? 12 : 5,
        (u, v) => {
          const a = PI * 2 * u;
          const rho = lerp(inner, 1, v);
          const dx = w * rho * Math.cos(a);
          return point(
            x + dx,
            y + r * rho * Math.sin(a) + incline * dx,
            d + crown * (1 - rho * rho),
          );
        },
      );
    }
    function stroke(k, pts, r, d) {
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i];
        const len = Math.hypot((x1 - x0) / yScale, y1 - y0);
        if (len === 0) continue;
        surface(k, Math.max(2, Math.ceil(16 * len)), 1, (u, v) => {
          const off = ((v - 0.5) * r) / len;
          return point(
            lerp(x0, x1, u) - off * (y1 - y0) * yScale,
            lerp(y0, y1, u) + (off * (x1 - x0)) / yScale,
            d,
          );
        });
      }
    }
    function roundLamp(x, y, w, r, tilt = 0, depth = 0.012) {
      for (const [k, mul, d, inner, crown] of [
        ["rubber", 1.06, 0, 0, 0],
        ["chrome", 1, 0.005, 0.78, 0.002],
        ["black", 0.88, 0.011, 0, 0.008],
        ["disc", 0.771, 0.014, 0, 0.014],
        ["disc", 0.733, 0.02, 0.879, 0.013],
        ["ceramic", 0.543, 0.028, 0, 0.008],
        ["chrome", 0.438, 0.035, 0.78, 0.007],
        ["lamp", 0.346, 0.039, 0, 0.008],
      ])
        ring(k, x, y, w * mul, r * mul, d + depth, inner, crown, tilt);
    }
    if (!end) {
      const [lo, hi, b, t] = intake;
      const bright = is("xk8", "mini", "clk", "vantage", "laguna");
      const shade = bright ? "chrome" : "rubber";
      const round = id === "xk8" ? 0.56 : id === "vantage" ? 0.244 : 0.138;
      if (id !== "xk8") {
        insert(
          shade,
          0,
          lo + 0.017,
          hi + 0.017,
          b - 0.023,
          t + 0.02,
          0.007,
          round,
        );
        insert("black", 0, lo, hi, b, t, 0.014, round);
        const bars =
          { clk: 3, vantage: 7, mini: 3, camaro: 2, xk8: 6 }[id] || 5;
        for (let i = 1; i <= bars; i++) {
          const v = i / (bars + 1),
            w =
              lerp(lo, hi, v) * (id === "xk8" ? 0.884 : 0.953) -
              (id === "vantage" ? 0.069 * bell((v - 0.714) / 0.194) : 0);
          const y = lerp(b, t, v);
          insert(
            is("clk", "vantage") ? "chrome" : id === "xk8" ? "disc" : "ceramic",
            0,
            w,
            w,
            y,
            y + (id === "clk" ? 0.024 : 0.011),
            0.024,
          );
        }
        if (id === "vantage") {
          const lower = 0.51;
          insert("black", 0, lower, lower - 0.051, 0.088, 0.273);
          for (const y of [0.135, 0.198])
            insert(
              "rubber",
              0,
              lower * 0.884,
              lower * 0.884,
              y,
              y + 0.015,
              0.016,
            );
        }
        if (id === "406") insert("black", 0, 0.29, 0.31, 0.732, 0.816);
        if (mini) {
          insert("rubber", 0, 0.65, 0.539, 0.043, 0.348, 0.024);
          insert("black", 0, 0.571, 0.501, 0.108, 0.316, 0.033);
          insert("chrome", 0, 0.542, 0.541, 0.292, 0.307, 0.04);
          for (const sign of sides) {
            insert(
              "black",
              sign * 0.808,
              0.133,
              0.123,
              0.104,
              0.476,
              0.014,
              0.39,
            );
            insert(
              "ceramic",
              sign * 0.806,
              0.098,
              0.092,
              0.155,
              0.456,
              0.016,
              0.41,
            );
            ring("chrome", sign * 0.817, 0.313, 0.1, 0.115, 0.02, 0.78);
            insert("black", sign * 0.807, 0.062, 0.065, 0.146, 0.208, 0.024);
          }
          for (let i = -5; i <= 5; i++)
            insert("ceramic", i * 0.082, 0.006, 0.006, 0.493, 0.838, 0.02);
        }
      }
      if (id === "xk8") {
        // Early naturally aspirated XK8. The opening is a low oval with
        // one horizontal bar, a pair of uprights, and an underslung plate.
        ring("body", 0, 0.44, 0.606, 0.228, 0.005, 0.879, 0.012);
        ring("rubber", 0, 0.44, 0.55, 0.194, 0.011);
        ring("black", 0, 0.44, 0.537, 0.183, 0.013);
        ring("disc", 0, 0.44, 0.55, 0.193, 0.019, 0.968, 0.005);
        insert("disc", 0, 0.522, 0.522, 0.431, 0.458, 0.021);
        insert("chrome", 0, 0.522, 0.522, 0.447, 0.454, 0.025);
        for (const s of sides) {
          insert("disc", 0.136 * s, 0.023, 0.025, 0.268, 0.618, 0.025);
          insert("chrome", 0.136 * s, 0.019, 0.022, 0.492, 0.602, 0.03);
          ring("body", s * 0.792, 0.451, 0.155, 0.159, 0.004, 0.78, 0.015);
          ring("rubber", s * 0.848, 0.451, 0.063, 0.09, 0.023);
          ring("disc", s * 0.848, 0.451, 0.054, 0.079, 0.027);
          ring("lamp", s * 0.848, 0.451, 0.045, 0.066, 0.031);
          surface("amber", 21, 6, (u, v) =>
            sideAt(
              0.012 + 0.044 * u,
              0.445 + (2 * v - 1) * 0.022 * Math.sqrt(1 - (2 * u - 1) ** 2),
              s,
              0.008,
            ),
          );
          surface("rubber", 41, 1, (u, v) =>
            point(
              s * (0.497 * u),
              0.954 + 0.011 * v - 0.047 * u + 0.048 * bell(u / 0.23),
              0.005,
            ),
          );
        }
        insert("black", 0, 0.335, 0.323, 0.209, 0.47, 0.031, 0.027);
        insert("porcelain", 0, 0.319, 0.307, 0.224, 0.455, 0.036, 0.027);
        rearScript(
          stroke,
          "DD XK8",
          0,
          0.341,
          0.076,
          0.145,
          0.021,
          0.042,
          "black",
          1,
        );
      }
      if (mini && !m.hood) {
        insert("body", 0, 0.238, 0.202, 1.123, 1.332, 0.01);
        insert("black", 0, 0.189, 0.166, 1.175, 1.254, 0.024);
      }
      for (const s of sides) {
        const x = s * 0.817;
        if (mini) {
          const lampY = is("xk8", "mini") ? 0.313 : 0.221;
          ring("rubber", x, lampY, 0.075, 0.087, 0.021);
          ring("chrome", x, lampY, 0.061, 0.068, 0.025);
          ring("lamp", x, lampY, 0.048, 0.054, 0.03, 0, 0.009);
        }
        if (id === "vantage") {
          insert("black", s * 0.761, 0.139, 0.121, 0.152, 0.259, 0.014);
          insert("lamp", s * 0.761, 0.099, 0.095, 0.2, 0.226, 0.019);
        }
      }
      surface(m.front ? "splitter" : "rubber", 44, 4, (u, v) =>
        point(
          (u * 2 - 1) * 0.979,
          0.021 + 0.042 * v,
          0.016 + 0.016 * Math.sin(v * PI),
        ),
      );
    } else {
      const ridge =
        id === "crz" ? 0.327 : is("laguna", "rcz", "mini") ? 0.521 : 0.407;
      surface("rear", 36, 5, (u, v) => {
        const x = 0.979 * (2 * u - 1);
        return point(
          x,
          ridge + 0.057 * v + 0.031 * x * x,
          0.003 + 0.012 * Math.sin(PI * v) * Math.min(1, Math.abs(3 * x)),
        );
      });
      // Registration panel, bezel and stamped DRAG DISTRICT initials.
      const plateY =
        {
          clk: 0.598,
          laguna: 0.347,
          mini: 0.426,
          crz: 0.44,
          406: 0.568,
          alpine: 0.414,
          xk8: 0.544,
          vantage: 0.531,
        }[id] || 0.398;
      const dx = 0.262 / (W * 0.83),
        dy = 0.053 / h;
      insert(
        "rubber",
        0,
        dx + 0.029,
        dx + 0.04,
        plateY - dy - 0.027,
        plateY + dy + 0.023,
        0.009,
        0.042,
      );
      insert("bronze", 0, dx, dx, plateY - dy, plateY + dy, 0.015, 0.041);
      if (id === "xk8") {
        rearScript(
          stroke,
          "XK8",
          0,
          plateY,
          0.076,
          dy * 1.19,
          0.016,
          0.024,
          "black",
        );
        for (const s of sides)
          ring("disc", s * (dx - 0.025), plateY, 0.008, 0.008, 0.023);
      } else
        for (const x of [-0.132, -0.054, 0.054, 0.132]) {
          const q = dy * 0.641;
          const l = x + 0.024,
            r = x - 0.024;
          const y = plateY;
          stroke(
            "black",
            [
              [l, y - q],
              [l, y + q],
              [x - 0.009, y + q],
              [r, y + q * 0.6],
              [r, y - q * 0.6],
              [x - 0.009, y - q],
              [l, y - q],
            ],
            0.017,
            0.021,
          );
        }
      const diff =
        id === "alpine" ? 0.276 : mini ? 0.194 : id === "xk8" ? 0.065 : 0.13;
      insert("rubber", 0, 0.912, 0.79, 0, diff, 0.012);
      for (const s of sides) {
        if (id !== "xk8")
          insert(
            "red",
            s * 0.785,
            0.086,
            0.079,
            diff + 0.091,
            diff + 0.122,
            0.015,
          );
        if (id === "xk8") {
          insert("rubber", s * 0.485, 0.489, 0.489, 0.411, 0.422, 0.019);
          surface("amber", 20, 5, (u, v) =>
            sideAt(
              0.91 + 0.058 * u,
              0.334 + (2 * v - 1) * 0.024 * Math.sin(PI * u) ** 0.62,
              s,
              0.01,
            ),
          );
        }
        if (mini)
          insert("chrome", s * 0.606, 0.362, 0.362, 0.393, 0.424, 0.014);
      }
    }
    // Wrap the outer lens around the corner. A shared section at x=1
    // joins the light on the bumper to its return on the rear quarter.
    if (end) {
      const len = {
        mustang: 0.042,
        camaro: 0.068,
        crz: 0.079,
        clk: 0.086,
        rcz: 0.096,
        406: 0.068,
        laguna: 0.108,
        mini: 0.039,
        xk8: 0.013,
        alpine: 0.081,
        vantage: 0.093,
      }[id];
      const [outer, low, high] = tailShape.at(-1);
      const v0 = lerp(low, high, 0.154),
        v1 = lerp(low, high, 0.846);
      for (const s of sides) {
        for (const [key, extra, d] of [
          ["rubber", 0.014, 0.004],
          ["red", 0, 0.009],
          ...(id === "xk8" ? [["lamp", -0.022, 0.012]] : []),
        ]) {
          surface(key, 9, 5, (u, v) => {
            const x = lerp(outer - 0.049, 1, u);
            return point(s * x, lerp(v0 - extra, v1 + extra, v), d);
          });
          surface(key, 15, 4, (u, v) => {
            const t = 1 - len * u;
            const loft = unit(1 - u ** 1.61);
            const y = lerp(sill, deck, lerp(v0 - extra, v1 + extra, v));
            const centre = lerp(sill, deck, (low + high) * 0.5);
            const offset = deck - centre;
            const mid =
              belt(t) - offset * (1 - (id === "xk8" ? 0.14 : 0.37) * u);
            const p = sideAt(t, mid + (y - centre) * loft, s, d * unit(12 * u));
            p[2] -= d * unit(1 - 12 * u);
            return p;
          });
        }
      }
    } else if (is("mustang", "camaro", "406", "clk")) {
      for (const s of sides) {
        const start = id === "mustang" ? 0.043 : 0.066;
        surface(is("mustang", "camaro") ? "amber" : "lamp", 16, 3, (u, v) => {
          const t = start + 0.037 * u;
          return sideAt(
            t,
            belt(t) -
              0.171 +
              0.014 * (v * 2 - 1) * Math.sqrt(1 - (2 * u - 1) ** 6),
            s,
            0.005,
          );
        });
      }
    }
    // Distinct lamp apertures, bulbs, reflectors and light guides.
    for (const sign of sides) {
      const rows = end ? tailShape : head;
      if (!rows) {
        const bulbs = [[0.761, 0.858, 0.193, 0.235, 0.131]];
        for (const [x, y, w, r, tilt] of bulbs)
          roundLamp(sign * x, y, w, r, tilt * sign);
        continue;
      }
      const x0 = rows[0][0],
        x1 = rows.at(-1)[0];
      function map(f, v, d) {
        const x = lerp(x0, x1, f);
        const lo = sample(rows, x, 1),
          hi = sample(rows, x, 2);
        return point(sign * x, lerp(lo, hi, v), d);
      }
      function lens(k, a, b, low, high, d, crown = 0) {
        surface(
          k,
          b - a < 0.451 ? 11 : 24,
          high - low > 0.25 ? 8 : 3,
          (u, v) => {
            const blend = Math.max(0, 1 - (2 * u - 1) ** 8) ** 0.18;
            return map(
              lerp(a, b, u),
              0.5 + (lerp(low, high, v) - 0.5) * blend,
              d + crown * Math.sin(u * PI) * Math.sin(v * PI),
            );
          },
        );
      }
      if (end && id === "xk8") {
        lens("rubber", 0, 1, 0, 1, 0.013);
        lens("red", 0.02, 0.985, 0.056, 0.949, 0.019, 0.007);
        // Split clear reversing light, three vertical reflector bowls.
        lens("black", 0.122, 0.933, 0.548, 0.915, 0.031);
        lens("lamp", 0.143, 0.891, 0.576, 0.871, 0.035, 0.004);
        for (let i = 0; i < 7; i++)
          lens(
            "ceramic",
            0.253 + 0.078 * i,
            0.263 + 0.078 * i,
            0.598,
            0.846,
            0.042,
          );
        for (const cx of [0.217, 0.476, 0.739])
          for (const [key, r, d] of [
            ["black", 1, 0.031],
            ["red", 0.985, 0.035],
            ["red", 0.66, 0.04],
          ])
            surface(key, 24, 5, (u, v) =>
              map(
                cx + r * v * 0.127 * Math.cos(2 * PI * u),
                0.317 + r * v * 0.181 * Math.sin(2 * PI * u),
                d + 0.004 * (1 - v * v),
              ),
            );
        for (const row of [0.187, 0.311, 0.44]) {
          lens("red", 0.123, 0.937, row, row + 0.029, 0.044);
        }
        lens("lens", 0.021, 0.974, 0.049, 0.953, 0.048, 0.009);
        continue;
      }
      if (!end && id === "xk8") {
        // Reflector cups sit in the local aperture, keeping their shape over the hood crease.
        lens("black", 0, 1, 0, 1, 0.007);
        lens("chrome", 0.018, 0.982, 0.04, 0.956, 0.011, 0.003);
        lens("lamp", 0.032, 0.963, 0.08, 0.924, 0.014, 0.006);
        lens("reflector", 0.049, 0.958, 0.113, 0.91, 0.021, 0.003);
        for (const [centre, radius] of [
          [0.281, 0.123],
          [0.605, 0.182],
        ]) {
          for (const [k, r, d] of [
            ["chrome", 1, 0.024],
            ["reflector", 0.858, 0.028],
            ["disc", 0.672, 0.034],
            ["chrome", 0.526, 0.036],
            ["projector", 0.252, 0.04],
          ]) {
            surface(k, 24, 5, (u, v) => {
              const a = 2 * PI * u;
              return map(
                centre + radius * v * r * Math.cos(a),
                0.5 + 0.337 * v * r * Math.sin(a),
                d + 0.005 * (1 - v * v),
              );
            });
          }
          for (let n = -3; n <= 3; n++) {
            const c = centre + n * radius * 0.194;
            lens("chrome", c - 0.003, c + 0.003, 0.258, 0.459, 0.043);
          }
        }
        lens("lamp", 0.791, 0.919, 0.17, 0.814, 0.028);
        for (let i = 0; i < 7; i++) {
          const x = 0.802 + i * 0.018;
          lens("chrome", x, x + 0.006, 0.235, 0.777, 0.036);
        }
        lens("lens", 0.02, 0.978, 0.035, 0.956, 0.046, 0.012);
        continue;
      }
      lens("black", 0, 1, 0, 1, 0.012);
      if (end) {
        {
          lens("red", 0.025, 0.978, 0.061, 0.946, 0.019, 0.004);
          const strip = id === "laguna" ? 0.72 : 0.453;
          lens("rubber", 0.079, 0.914, strip - 0.16, strip + 0.11, 0.024);
          lens(
            is("alpine", "laguna", "vantage") ? "red" : "lamp",
            0.083,
            id === "clk" ? 0.926 : 0.756,
            strip - 0.129,
            strip + 0.037,
            0.028,
          );
          if (id === "clk") lens("lamp", 0.075, 0.911, 0.623, 0.739, 0.03);
          if (id === "xk8") {
            lens("amber", 0.739, 0.944, 0.35, 0.693, 0.028);
            lens("red", 0.04, 0.94, 0.691, 0.791, 0.031);
            lens("red", 0.057, 0.931, 0.167, 0.222, 0.031);
          }
          if (mini) {
            lens("chrome", 0.084, 0.92, 0.149, 0.841, 0.027);
            lens("red", 0.132, 0.873, 0.185, 0.791, 0.033);
            lens("lamp", 0.212, 0.81, 0.374, 0.56, 0.039);
          }
        }
      } else {
        lens(
          is("406", "camaro") ? "disc" : "rubber",
          0.016,
          0.984,
          0.067,
          0.933,
          0.017,
        );
        lens("chrome", 0.062, 0.888, 0.132, 0.206, 0.023);
        lens("amber", 0.826, 0.943, 0.313, 0.767, 0.025);
        const size = is("406", "mustang") ? 0.054 : 0.067;
        for (const f of [0.319, 0.629]) {
          const x = lerp(x0, x1, f);
          const lo = sample(rows, x, 1),
            hi = sample(rows, x, 2);
          const y = Math.min(0.916, lerp(lo, hi, 0.511));
          const w = Math.min(size, (hi - lo) * 0.423 * yScale);
          const r = Math.min(
            (hi - lo) * 0.341,
            (0.995 - y) * 0.932,
            size / yScale,
          );
          const incline =
            (sample(rows, x + 0.02, 1) - sample(rows, x - 0.02, 1)) / 0.04;
          const tilt = clamp(incline, -0.21, 0.316) * sign;
          ring("chrome", sign * x, y, w, r, 0.026, 0, 0.006, tilt);
          ring(
            "black",
            sign * x,
            y,
            w * 0.846,
            r * 0.842,
            0.032,
            0,
            0.005,
            tilt,
          );
          ring(
            "lamp",
            sign * x,
            y,
            w * 0.633,
            r * 0.623,
            0.039,
            0,
            0.009,
            tilt,
          );
        }
        if (is("crz", "vantage", "laguna", "rcz"))
          lens("lamp", 0.107, 0.793, 0.14, 0.213, 0.035);
      }
    }
    // A small die-cast emblem on each grille and boot.
    const badgeY = end
      ? mini
        ? 0.701
        : id === "clk"
          ? 0.825
          : id === "crz"
            ? 0.683
            : 0.746
      : {
          clk: 0.741,
          laguna: 0.767,
          camaro: 0.793,
          mini: 0.953,
          crz: 0.87,
          rcz: 0.825,
          xk8: 0.881,
          mustang: 0.753,
          406: 0.818,
          alpine: 0.894,
          vantage: 0.959,
        }[id];
    const em = end ? 0.65 : 1;
    const badge = (k, points, r = 0.012, d = 0.047) =>
      stroke(
        k,
        points.map(([x, y]) => [x * em * dir, badgeY + y * em]),
        r * em,
        d,
      );
    if (id === "xk8" && end) {
      rearScript(stroke, "JAGUAR", 0.673, 0.468, 0.045, 0.035, 0.008, 0.019);
      rearScript(stroke, "XK8", -0.651, 0.468, 0.047, 0.038, 0.011, 0.014);
      insert("rubber", 0, 0.366, 0.389, 0.651, 0.696, 0.028);
      insert("body", 0, 0.365, 0.391, 0.69, 0.763, 0.043);
      stroke(
        "rubber",
        [
          [-0.57, 0.898],
          [0, 0.868],
          [0.57, 0.898],
        ],
        0.008,
        0.007,
      );
      for (const s of sides)
        stroke(
          "rubber",
          [
            [s * 0.761, 0.999],
            [s * 0.759, 0.878],
            [s * 0.46, 0.768],
            [s * 0.398, 0.706],
            [s * 0.374, 0.434],
            [0, 0.434],
          ],
          0.007,
          0.007,
        );
    } else if (id === "xk8") {
      ring("chrome", 0, 0.854, 0.044, 0.066, 0.015);
      ring("black", 0, 0.854, 0.039, 0.055, 0.018);
      ring("disc", 0, 0.854, 0.022, 0.033, 0.023);
    } else if (mini || id === "vantage") {
      for (const s of sides)
        for (let k = 0; k < 3; k++)
          badge(
            "chrome",
            [
              [0.023 * s, 0.028 - k * 0.022],
              [s * (0.138 - 0.025 * k), 0.034 - k * 0.022],
            ],
            0.018,
          );
      ring("chrome", 0, badgeY, 0.057 * em, (0.057 * em) / yScale, 0.048);
      ring("black", 0, badgeY, 0.048 * em, (0.048 * em) / yScale, 0.056);
      badge(
        "lamp",
        [
          [-0.032, 0],
          [0.032, 0],
        ],
        0.011,
        0.059,
      );
    } else {
      ring(
        id === "xk8" ? "red" : "anodised",
        0,
        badgeY,
        0.063 * em,
        0.036 * em,
        0.043,
      );
    }
  }
  box("rubber", 0, 0.178, 0, W * 1.473, 0.081, L * 1.792);
  flush();
}
