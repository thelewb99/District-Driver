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
        pos.push(x, y, z);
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
    mustang: [0.766, 0.877, 0.835, 0.849, 0.93, 0.962],
    camaro: [0.617, 0.769, 0.838, 0.826, 0.941, 0.92],
    crz: [0.696, 0.846, 0.921, 0.975, 1.092, 1.084],
    clk: [0.748, 0.853, 0.912, 0.924, 1.026, 0.985],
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
    mustang: [
      0.313, 0.463, 0.597, 0.717, 0.806, 0.602, 0.69, 0.081, 0.053, 0.183,
      0.106,
    ],
    camaro: [
      0.256, 0.46, 0.594, 0.868, 0.884, 0.65, 0.727, 0.073, 0.059, 0.274, 0.193,
    ],
    crz: [
      0.227, 0.411, 0.534, 0.776, 0.948, 0.632, 0.704, 0.089, 0.048, 0.269,
      0.126,
    ],
    clk: [
      0.297, 0.459, 0.612, 0.774, 0.831, 0.611, 0.737, 0.102, 0.082, 0.196,
      0.166,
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
  const ford = id === "mustang",
    chevy = id === "camaro",
    benz = id === "clk",
    honda = id === "crz";
  const sharp = ford || honda;
  const crease = honda;
  const waistZ = id === "mustang" ? 0.564 : 0.492;
  const profile = [
    [0, nose, chevy ? 0.861 : benz ? 0.915 : honda ? 0.772 : 0.91],
    [0.062, lerp(nose, haunch, chevy ? 0.45 : 0.614), chevy ? 0.958 : 0.962],
    [fa, haunch, 1],
    [Math.max(foot, fa + 0.07), scuttle, 0.977],
    [waistZ, waist, honda ? 0.938 : 0.955],
    [0.654, lerp(waist, shoulder, ford ? 0.64 : 0.51), crease ? 0.972 : 0.971],
    [ra, shoulder, 1],
    [0.945, lerp(shoulder, deck, 0.76) + 0.023, 0.968],
    [1, deck, chevy ? 0.835 : 0.89],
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
    x ** 4 *
      (rearCurve * Math.max(0, (t - 0.857) / 0.143) ** 1.85 -
        frontCurve * Math.max(0, 1 - t / 0.173) ** 1.7);
  const edge = (t) => width(t) * 0.937;
  const sill = m.skirts ? 0.116 : 0.146;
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
    const top = flank * 0.063 * Math.exp(-Math.max(h, 0) / 0.057);
    const shoulderLine = (sharp ? 0.014 : 0.009) * bell((h - 0.095) / 0.043);
    const edgeRoll = unit((0.111 - t) / 0.111) + unit((t - 0.889) / 0.111);
    const creaseMask = bell((y - 0.48) / 0.039) * edgeRoll;
    const middle =
      cut *
      (crease ? 0.036 : 0.018) *
      bell((v - 0.37 + 0.17 * (t - 0.49)) / 0.28);
    const bottom = 0.066 * (1 - v) ** 6 - 0.007 * bell((v - 0.12) / 0.058);
    const character = sharp ? 0.005 * bell((h - 0.177) / 0.031) : 0;
    const style = ford
      ? 0.019 * bell((h - 0.067) / 0.049) -
        0.024 * cut * bell((h - 0.236) / 0.178)
      : chevy
        ? 0.02 * bell((h - 0.107) / 0.115) - 0.024 * bell((v - 0.275) / 0.225)
        : honda
          ? 0.022 * bell((h - 0.119 + 0.035 * t) / 0.043) -
            0.043 * cut * bell((v - 0.367 - 0.117 * t) / 0.24)
          : 0.02 * bell((h - 0.133) / 0.069) -
            0.012 * bell((v - 0.186) / 0.128);
    return (
      flank +
      style * unit(h / 0.072) +
      f -
      top -
      middle -
      bottom +
      shoulderLine -
      character +
      0.013 * creaseMask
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
    const creaseWidth = chevy ? 0.548 : ford ? 0.43 : 0.58;
    const ridge =
      bell((abs - creaseWidth) / 0.079) -
      0.73 * bell((abs - creaseWidth + 0.104) / 0.074);
    const hump = chevy ? 0.019 : ford ? 0.033 : honda ? 0.014 : 0.026;
    const rise = (1 - x * x) * (0.037 + (front && m.hood ? 0.033 * bonnet : 0));
    const curves = front
      ? bonnet *
        ((ford ? 0.024 : 0.013) * ridge +
          hump * bell(x / 0.42) +
          (benz ? 0.034 : chevy ? 0.022 : 0.018) * bell((abs - 0.81) / 0.142))
      : rear
        ? 0.017 *
          bell((abs - 0.8) / 0.087) *
          unit((t - rearFoot) / 0.032) *
          unit((1 - t) / 0.023)
        : 0;
    return [x * edge(t), belt(t) + rise + curves, sweep(t, x)];
  }
  const roofMat = chevy ? "black" : "roof";
  const sideTrim = benz ? "chrome" : "black";
  const peak = lerp(header, roofEnd, 0.5);
  const cabin = [
    [foot, belt(foot), edge(foot)],
    [
      lerp(foot, header, 0.23),
      lerp(belt(foot), height - dip, 0.268),
      edge(foot) * 0.938,
    ],
    [header, height - dip, W * breadth],
    [
      peak,
      height - (benz ? 0.054 : 0.037),
      W * (breadth - (chevy ? 0.004 : 0.021)),
    ],
    [roofEnd, height - backDip, W * breadth],
    [
      lerp(roofEnd, rearFoot, 0.68),
      lerp(height - backDip, belt(rearFoot), chevy ? 0.628 : 0.628),
      W * lerp(breadth, 0.91, 0.615),
    ],
    [rearFoot, belt(rearFoot), edge(rearFoot)],
  ];
  const cabinY = section(cabin, 1),
    cabinX = section(cabin, 2);
  const archTrim = chevy ? "black" : "body";
  const cabinPoint = (t, x, d = 0) => {
    const k = 1 - x * x;
    const h = cabinY(t);
    const fall = unit((t - foot) / 0.117) * unit((rearFoot - t) / 0.126);
    const curve =
      (chevy ? 0.182 : 0.096) * bell((t - header) / 0.136) -
      (chevy ? 0.164 : 0.103) * bell((t - roofEnd) / 0.151);
    return [cabinX(t) * x, h + k * 0.037 + d, sweep(t, x) + k * fall * curve];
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
          r = arch + v * 0.03;
        const t = station(axle + r * Math.cos(phi)),
          y = axleHeight + r * Math.sin(phi);
        return sideAt(
          t,
          y,
          s,
          0.002 + 0.007 * Math.sin(v * PI) + 0.009 * (1 - v),
        );
      };
      if (!m.fenders) surface("fenders", 44, 4, opening);
      surface("rubber", 44, 1, (u, v) => {
        const p = opening(u, 0);
        p[0] -= s * v * 0.13;
        return p;
      });
    }
    // Rocker, sill, shut lines and handle follow each individual body.
    const lo = station(axles[0] - arch - 0.044),
      hi = station(axles[1] + arch + 0.044);
    if (ford || honda || chevy) {
      // The Mustang door is pressed into a C, the Honda sill rises to the rear.
      for (const upper of ford ? [0, 1] : [0]) {
        surface("body", 38, 7, (u, v) => {
          const t = lerp(lo, hi, u);
          const y = ford
            ? upper
              ? belt(t) - 0.162 - 0.012 * u
              : sill + 0.121 + 0.208 * u ** 3
            : honda
              ? sill + 0.114 + 0.28 * u ** 2
              : sill + 0.087 + 0.061 * u;
          return sideAt(
            t,
            y + (0.067 * v - 0.031),
            s,
            0.002 + (0.017 + 0.012 * u) * Math.sin(v * PI) * Math.sin(u * PI),
          );
        });
      }
    }
    if (!m.skirts)
      surface("skirts", 28, 6, (u, v) => {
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
    if (s === (benz ? 1 : -1)) {
      const t0 = Math.min(0.876, ra + 0.069);
      const mid = Math.max(bottom(t0) + 0.087, belt(t0) - 0.116);
      surface("rubber", 28, 2, (u, v) => {
        const phi = 2 * PI * u;
        const r = 0.066 + 0.004 * v;
        const t =
          t0 +
          (r *
            (benz
              ? Math.sign(Math.cos(phi)) * Math.abs(Math.cos(phi)) ** 0.47
              : Math.cos(phi))) /
            (2 * L);
        return sideAt(
          t,
          mid +
            r *
              (benz
                ? Math.sign(Math.sin(phi)) * Math.abs(Math.sin(phi)) ** 0.47
                : Math.sin(phi)),
          s,
          0.005,
        );
      });
    }
    const handle = door - 0.039;
    for (const [k, w, h, d] of [
      ["rubber", 0.084, 0.016, 0.005],
      [sideTrim === "chrome" ? "chrome" : "body", 0.069, 0.011, 0.012],
    ]) {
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
    if (chevy) {
      surface("black", 23, 5, (u, v) =>
        sideAt(
          door - 0.06 + 0.038 * u,
          belt(door - 0.06 + 0.038 * u) - 0.121 + 0.047 * v,
          s,
          0.017,
        ),
      );
      surface("rubber", 19, 4, (u, v) =>
        sideAt(
          door - 0.058 + 0.033 * u,
          belt(door - 0.058 + 0.033 * u) - 0.092 + 0.018 * v,
          s,
          0.022,
        ),
      );
      for (const k of ["rubber", "body"])
        surface(k, 55, 4, (u, v) => {
          const t = lerp(lo, hi, u);
          return sideAt(
            t,
            0.505 + 0.047 * u + 0.019 * v,
            s,
            k === "body" ? 0.012 + 0.009 * Math.sin(v * PI) : 0.009,
          );
        });
      surface("amber", 16, 4, (u, v) =>
        sideAt(
          lo + 0.019 + 0.017 * u,
          0.611 + 0.02 * (2 * v - 1) * Math.sqrt(1 - (2 * u - 1) ** 2),
          s,
          0.012,
        ),
      );
      // The Z28's sculpted sill and kick-up ahead of the rear wheel.
      surface("skirts", 42, 9, (u, v) => {
        const t = lerp(lo, hi, u);
        return sideAt(
          t,
          sill + 0.06 + (0.057 + 0.126 * u ** 5) * v,
          s,
          0.004 + 0.03 * Math.sin(v * PI) * Math.sin(u * PI),
        );
      });
      surface("rubber", 35, 1, (u, v) => {
        const t = lerp(lo + 0.011, hi - 0.019, u);
        return sideAt(t, sill + 0.119 + 0.125 * u ** 5 + 0.005 * v, s, 0.006);
      });
    }
    if (ford) {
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
    if (benz) {
      const mid = lerp(waist, sill, 0.541);
      surface("body", 40, 4, (u, v) =>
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
    if (!chevy && !benz) {
      const scoop = ford;
      const t0 = scoop ? door + 0.022 : lo + 0.006;
      const len = (scoop ? 0.238 : 0.074) / (2 * L);
      const a = scoop ? 0.231 : 0.134;
      const vent = (u, v, d = 0) => {
        const t = t0 + len * u;
        const r = Math.max(0, 1 - (2 * u - 1) ** 6) ** 0.27;
        const b = scoop ? 0.096 * (1 - 0.77 * u) : 0.016;
        return sideAt(t, belt(t) - a + (2 * v - 1) * b * r, s, d);
      };
      surface(scoop ? "black" : "lamp", 20, 6, (u, v) => vent(u, v, 0.008));
      if (scoop)
        surface("body", 20, 2, (u, v) => vent(u, 0.47 + v * 0.138, 0.014));
    }
    // Glazing sits in a recessed, model-specific aperture with a rubber seal.
    const openCabin = chevy || benz;
    const edgePt = (u, v, d = 0, frame = 0) => {
      const t = lerp(foot + 0.019, last, u);
      const h = Math.max(0.026, cabinY(t) - belt(t));
      const closeRate = honda ? 8 : chevy ? 16 : 17;
      const cap = unit(
        Math.min((t - foot - 0.019) * 52, (last - t) * closeRate),
      );
      const pad = Math.min(0.46, (chevy ? 0.016 : 0.022) / h);
      const bottom = Math.min(0.61, pad + (honda ? 0.59 : 0.07) * u ** 4);
      const top = Math.max(
        bottom,
        1 - pad - (id === "mustang" ? 0.107 : 0) * u ** 6,
      );
      const upper = bottom + (top - bottom) * cap ** 0.61;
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
    if (benz) {
      // Frameless pillarless glass with a thin vertical seal.
      surface("rubber", 2, 11, (u, v) =>
        edgePt(0.65 + 0.011 * u - 0.054 * v, v, 0.014),
      );
    } else {
      const post = (door - foot - 0.019) / (last - foot - 0.019);
      surface("black", 3, 12, (u, v) =>
        edgePt(
          post +
            (chevy ? 0.071 : 0.042) * u -
            (ford || chevy ? 0.084 : 0.027) * v,
          v,
          0.014,
        ),
      );
    }
    if (ford) {
      surface("black", 24, 6, (u, v) => {
        const t = lerp(last - 0.018, rearFoot - 0.013, u);
        return sideCabin(t, 0.006 + v * 0.984, s, 0.008);
      });
      if (ford)
        surface("body", 29, 8, (u, v) => {
          const t = lerp(last - 0.019, rearFoot, u);
          return sideCabin(t, 0.023 + v * 0.97, s, 0.011);
        });
    }
    if (id === "crz") {
      // Separate the small rising quarter light from the door glass.
      surface("black", 16, 12, (u, v) =>
        edgePt(0.732 + 0.077 * u - 0.059 * v, v, 0.016),
      );
      surface("rubber", 16, 4, (u, v) =>
        edgePt(0.767 + 0.073 * u, 0.101 + 0.109 * v, 0.018),
      );
    }
    // Bonnet and boot panel lines, placed above their surface to avoid flicker.
    for (const [a, b, x] of [
      [0.01, foot, chevy ? 0.876 : 0.762],
      [rearFoot, 0.996, 0.721],
    ]) {
      surface("black", 44, 1, (u, v) => {
        const t = lerp(a, b, u),
          p = top(t, s * (x + 0.008 * v - 0.114 * (1 - u) ** 4));
        p[1] += 0.003;
        return p;
      });
    }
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
    if (roof) continue;
    for (const s of sides) {
      surface(archTrim, 24, 3, (u, v) => {
        const t = lerp(a, b, u);
        const band = a === roofEnd ? (chevy ? 0.045 : 0.106 + 0.16 * u) : 0.092;
        return cabinPoint(t, s * (1 - v * band), 0.005);
      });
    }
    if (!roof)
      for (const y of [0, 0.984])
        surface("black", 2, 30, (u, v) =>
          cabinPoint(lerp(a, b, y + 0.016 * u), 1.81 * (v - 0.5), 0.003),
        );
  }
  // Integrated low hatch wing on the Z28, raised deckfoil on the GT.
  if (!m.spoiler && (ford || chevy)) {
    const span = ford ? 0.756 : 0.817;
    const root = ford ? 0.929 : 0.932;
    const wing = (x, t, d) => {
      const y = deck + (ford ? 0.135 : 0.076);
      return [
        x * W * span,
        y +
          d +
          (ford ? 0.009 : 0.041) * (1 - x * x) +
          0.023 * t +
          0.018 * Math.sin(t * PI),
        z(root) - t * (ford ? 0.167 : 0.204) + 0.108 * x * x,
      ];
    };
    for (const d of [0, -0.028])
      surface("spoiler", 32, 6, (u, v) => wing(2 * u - 1, v, d));
    for (const t of [0, 1])
      surface("spoiler", 32, 2, (u, v) => wing(2 * u - 1, t, -0.028 * v));
    for (const s of sides) {
      surface("spoiler", 7, 3, (u, v) => wing(s, u, -0.028 * v));
      surface("spoiler", 20, 6, (u, v) => {
        const x =
          s *
          (ford
            ? 0.706 + 0.051 * Math.cos(2 * PI * u)
            : 0.909 + 0.094 * Math.cos(2 * PI * u));
        const t = 0.449 + 0.407 * Math.sin(2 * PI * u);
        const p = wing(x, t, -0.019);
        p[1] = lerp(p[1], deck - 0.04, v);
        p[2] += v * (ford ? 0.033 : 0.109);
        return p;
      });
    }
    if (chevy)
      surface("red", 18, 2, (u, v) =>
        wing(0.536 * (u - 0.5), 1.015, -0.023 * v),
      );
  }
  if (id === "camaro")
    for (const s of sides)
      surface("glass", 20, 15, (u, v) =>
        cabinPoint(
          lerp(header + 0.006, roofEnd - 0.016, u),
          s * (0.062 + 0.881 * v),
          0.004,
        ),
      );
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
    mustang: [
      [
        [0.38, 0.68, 0.92],
        [0.54, 0.656, 0.933],
        [0.92, 0.693, 0.971],
        [0.99, 0.81, 0.94],
      ],
      [
        [0.31, 0.61, 0.83],
        [0.91, 0.57, 0.88],
      ],
      [0.298, 0.381, 0.618, 0.935],
    ],
    camaro: [
      [
        [0.405, 0.682, 0.701],
        [0.489, 0.642, 0.912],
        [0.664, 0.671, 1.01],
        [0.821, 0.717, 1.086],
        [0.936, 0.831, 1.063],
        [0.997, 0.927, 0.959],
      ],
      [
        [0.245, 0.612, 0.801],
        [0.414, 0.571, 0.875],
        [0.815, 0.565, 0.874],
        [0.992, 0.596, 0.839],
      ],
      [0.505, 0.562, 0.128, 0.545],
    ],
    crz: [
      [
        [0.365, 0.734, 0.746],
        [0.61, 0.74, 0.99],
        [0.85, 0.875, 1.364],
        [0.961, 1.29, 1.589],
      ],
      [
        [0.48, 0.71, 0.77],
        [0.84, 0.65, 0.93],
        [0.98, 0.52, 0.98],
      ],
      [0.586, 0.437, 0.111, 0.761],
    ],
    clk: [
      null,
      [
        [0.409, 0.555, 0.594],
        [0.479, 0.547, 0.677],
        [0.692, 0.526, 0.776],
        [0.923, 0.544, 0.862],
        [0.999, 0.597, 0.843],
      ],
      [0.337, 0.411, 0.536, 0.863],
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
      const bow = end ? 0.022 : benz ? 0.039 : 0.048;
      const recess = (end ? 0.019 : 0.032) * bell((v - 0.51) / 0.118);
      const sculpt = end
        ? (honda ? 0.051 : 0.025) * bell((v - 0.304) / 0.12)
        : chevy
          ? 0.041 * bell((v - 0.576) / 0.195) -
            0.031 * bell((v - 0.265) / 0.162)
          : ford
            ? 0.043 * bell((v - 0.498) / 0.108) +
              0.029 * bell((v - 0.114) / 0.093)
            : honda
              ? 0.029 * bell((v - 0.135) / 0.113) -
                0.038 * bell((v - 0.617) / 0.16)
              : 0.029 * bell((v - 0.435) / 0.112);
      const wave =
        (bow + n * 0.035) * (1 - v ** 4) + recess + sculpt * unit((1 - v) * 8);
      return [
        x * sideX(end, y),
        y + f * 0.037 * v + d * 0.453 * v ** 7,
        sweep(end, x) + dir * (d + wave * f),
      ];
    }
    surface(bodyKey, 68, 31, (u, v) => point(2 * u - 1, v));
    // The pressed bumper channel and moulded valance turn into the sill.
    const grooveY = end ? (honda ? 0.48 : 0.526) : 0.483;
    for (const s of sides) {
      const wheel = end ? axles[1] - arch - 0.036 : axles[0] + arch + 0.036;
      surface("rubber", 22, 2, (u, v) => {
        const t = lerp(end, station(wheel), u);
        return sideAt(
          t,
          grooveY + 0.007 * v + (end ? 0.018 : -0.018) * u,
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

        return point(cx + x * lerp(lo, hi, f), lerp(y0, y1, f), d);
      });
    }
    // Conformal rings and projectors, with recessed reflectors. Radius is a
    // fraction of bumper width or height, never the length of the vehicle.
    function ring(k, x, y, w, r, d, inner = 0, crown = 0, incline = 0) {
      surface(k, w > 0.12 ? 24 : 16, crown ? 3 : 1, (u, v) => {
        const a = PI * 2 * u;
        const rho = lerp(inner, 1, v);
        const dx = w * rho * Math.cos(a);
        return point(
          x + dx,
          y + r * rho * Math.sin(a) + incline * dx,
          d + crown * (1 - rho * rho),
        );
      });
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
      // Each nose has its own lower valance, cutouts, ducts and cooling vanes.
      function grille(bottom, top, base, cap, count, finish, depth, radius) {
        insert("black", 0, bottom, top, base, cap, depth, radius);
        for (let i = 1; i <= count; i++) {
          const v = i / (count + 1);
          const y = lerp(base, cap, v);
          const w =
            lerp(bottom, top, v) *
            Math.pow(1 - Math.pow(2 * v - 1, 6), 1 / 6) *
            0.972;
          insert(finish, 0, w, w, y - 0.007, y + 0.007, depth + 0.008);
        }
      }
      if (ford) {
        insert("rubber", 0, 0.323, 0.401, 0.604, 0.948, 0.012, 0.071);
        grille(lo, hi, b, t, 6, "ceramic", 0.017, 0.056);
        grille(0.571, 0.636, 0.141, 0.359, 2, "rubber", 0.012, 0.124);
        for (let i = -5; i <= 5; i++)
          insert("ceramic", i * 0.052, 0.004, 0.004, 0.639, 0.919, 0.026);
        if (!m.hood) {
          // New Edge scoop with a broad, flat inlet and a tapered back.
          surface("hood", 32, 19, (u, v) => {
            const x = 2 * v - 1;
            const pos = top(0.129 + u * 0.15, x * (0.26 + 0.023 * u));
            pos[1] += 0.004 + 0.057 * (1 - u ** 2) * (1 - x ** 10);
            return pos;
          });
          surface("rubber", 24, 4, (u, v) => {
            const x = 2 * u - 1;
            const pos = top(0.128, x * 0.26);
            pos[1] += 0.005 + 0.058 * v * (1 - x ** 10);
            return pos;
          });
        }
        for (const s of sides) {
          insert("rubber", s * 0.805, 0.148, 0.144, 0.151, 0.373, 0.011, 0.227);
          insert("black", s * 0.805, 0.136, 0.135, 0.161, 0.363, 0.019, 0.241);
          roundLamp(s * 0.805, 0.264, 0.077, 0.096, 0, 0.024);
          for (const y of [0.118, 0.404])
            stroke(
              "body",
              [
                [s * 0.57, y],
                [s * 0.787, y + 0.018],
                [s * 0.945, y + 0.068],
              ],
              0.029,
              0.02,
            );
        }
      } else if (chevy) {
        insert(
          "rubber",
          0,
          lo + 0.026,
          hi + 0.026,
          b - 0.033,
          t + 0.039,
          0.007,
          0.425,
        );
        grille(lo, hi, b, t, 2, "rubber", 0.017, 0.327);
        insert("rubber", 0, 0.209, 0.206, 0.127, 0.51, 0.024, 0.078);
        for (const sign of sides) {
          insert(
            "black",
            0.814 * sign,
            0.172,
            0.131,
            0.094,
            0.299,
            0.01,
            0.422,
          );
          insert("body", 0.712 * sign, 0.109, 0.102, 0.117, 0.232, 0.02, 0.32);
          ring("disc", 0.896 * sign, 0.212, 0.048, 0.063, 0.023);
          insert(
            "rubber",
            0.803 * sign,
            0.183,
            0.172,
            0.357,
            0.506,
            0.009,
            0.26,
          );
          insert(
            "amber",
            0.812 * sign,
            0.164,
            0.158,
            0.384,
            0.493,
            0.017,
            0.21,
          );
        }
      } else if (honda) {
        // CR-Z hexagonal aperture and blade, set back between deep cheek ducts.
        for (const [k, margin, offset] of [
          ["rubber", 0.026, 0.011],
          ["black", 0, 0.018],
        ]) {
          surface(k, 36, 22, (u, v) => {
            const w =
              (v < 0.25
                ? lerp(0.537, 0.622, 4 * v)
                : lerp(0.622, 0.396, (v - 0.25) / 0.75)) + margin;
            return point(
              (2 * u - 1) * w,
              lerp(b - margin, t + margin, v),
              offset,
            );
          });
        }
        for (let i = 0; i < 9; i++) {
          const y = 0.142 + i * 0.066,
            w = Math.min(0.563, 0.572 - 0.336 * (y - 0.265));
          insert("ceramic", 0, w, w - 0.003, y, y + 0.009, 0.026, 0.07);
        }
        insert("rubber", 0, 0.552, 0.549, 0.302, 0.387, 0.03, 0.049);
        insert("chrome", 0, 0.552, 0.549, 0.296, 0.308, 0.037, 0.052);
        for (const s of sides) {
          insert("black", 0.813 * s, 0.132, 0.112, 0.107, 0.349, 0.016, 0.169);
          roundLamp(0.815 * s, 0.219, 0.067, 0.076, 0, 0.018);
          stroke(
            "rubber",
            [
              [s * 0.618, 0.177],
              [s * 0.664, 0.352],
              [s * 0.844, 0.414],
              [s * 0.929, 0.407],
            ],
            0.031,
            0.027,
          );
          stroke(
            "lamp",
            [
              [s * 0.667, 0.354],
              [s * 0.858, 0.406],
              [s * 0.926, 0.402],
            ],
            0.013,
            0.038,
          );
          stroke(
            "body",
            [
              [s * 0.648, 0.089],
              [s * 0.861, 0.077],
              [s * 0.993, 0.138],
            ],
            0.045,
            0.029,
          );
        }
      } else {
        // C209 single-bar waist moulding and chrome three-bar radiator.
        insert(
          "chrome",
          0,
          lo + 0.024,
          hi + 0.018,
          b - 0.026,
          t + 0.012,
          0.01,
          0.239,
        );
        grille(lo, hi, b, t, 3, "black", 0.018, 0.231);
        for (let i = 1; i <= 3; i++) {
          const y = lerp(b, t, i / 4),
            w = lerp(lo, hi, i / 4) * 0.976;
          insert("chrome", 0, w, w, y - 0.012, y + 0.012, 0.037);
        }
        grille(0.539, 0.627, 0.083, 0.297, 1, "rubber", 0.018, 0.427);
        insert("rubber", 0, 0.304, 0.306, 0.279, 0.473, 0.025, 0.06);
        ring("chrome", 0, 0.951, 0.035, 0.021, 0.009);
        for (const s of sides) {
          insert("black", 0.729 * s, 0.098, 0.092, 0.125, 0.275, 0.013, 0.303);
          ring("chrome", 0.729 * s, 0.201, 0.073, 0.064, 0.022);
          ring("lamp", 0.729 * s, 0.201, 0.058, 0.055, 0.029, 0, 0.008);
          insert("body", 0.704 * s, 0.289, 0.286, 0.365, 0.452, 0.016, 0.066);
          insert("chrome", 0.704 * s, 0.281, 0.28, 0.426, 0.442, 0.024, 0.061);
        }
      }
      if (benz || chevy) {
        const pw = benz ? 0.276 : 0.181,
          py = benz ? 0.372 : 0.314;
        insert(
          "rubber",
          0,
          pw + 0.013,
          pw + 0.013,
          py - 0.094,
          py + 0.094,
          0.033,
          0.062,
        );
        insert("lamp", 0, pw, pw, py - 0.081, py + 0.081, 0.037, 0.06);
        rearScript(
          stroke,
          chevy ? "Z28" : "CLK 320",
          0,
          py,
          chevy ? 0.081 : 0.072,
          0.094,
          0.019,
          0.046,
          "black",
          1,
        );
      }
      surface(m.front ? "splitter" : "rubber", 44, 4, (u, v) =>
        point(
          (u * 2 - 1) * 0.979,
          0.021 + 0.042 * v,
          0.016 + 0.016 * Math.sin(v * PI),
        ),
      );
    } else {
      const ridge = honda ? 0.327 : 0.407;
      surface("rear", 36, 5, (u, v) => {
        const x = 0.979 * (2 * u - 1);
        return point(
          x,
          ridge + 0.057 * v + 0.031 * x * x,
          0.003 + 0.012 * Math.sin(PI * v) * Math.min(1, Math.abs(3 * x)),
        );
      });
      if (id === "crz") {
        insert("black", 0, 0.672, 0.776, 0.755, 0.982);
        insert("glass", 0, 0.641, 0.745, 0.783, 0.956, 0.013);
        insert("rubber", 0, 0.764, 0.806, 0.938, 0.992, 0.024);
      }
      if (chevy) {
        insert("rubber", 0, 0.611, 0.658, 0.546, 0.883, 0.007);
        insert("body", 0, 0.438, 0.486, 0.563, 0.868, 0.009);
        rearScript(
          stroke,
          "CAMARO",
          0,
          0.723,
          0.065,
          0.044,
          0.012,
          0.014,
          "rubber",
        );
        rearScript(
          stroke,
          "Z28",
          0.516,
          0.502,
          0.052,
          0.048,
          0.013,
          0.021,
          "red",
        );
      }
      if (benz) {
        insert("chrome", 0, 0.386, 0.394, 0.722, 0.741, 0.018);
        rearScript(stroke, "CLK 320", 0.56, 0.834, 0.04, 0.033, 0.009, 0.014);
        for (const s of sides) {
          insert("chrome", s * 0.726, 0.238, 0.235, 0.405, 0.423, 0.021);
          stroke(
            "rubber",
            [
              [s * 0.852, 0.97],
              [s * 0.85, 0.829],
              [s * 0.434, 0.557],
              [s * 0.393, 0.481],
              [0, 0.481],
            ],
            0.006,
            0.008,
          );
        }
      }
      // Registration panel, bezel and stamped DRAG DISTRICT initials.
      const plateY =
        {
          clk: 0.598,
          crz: 0.44,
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
      insert(
        benz || chevy ? "paper" : "bronze",
        0,
        dx,
        dx,
        plateY - dy,
        plateY + dy,
        0.015,
        0.041,
      );
      if (chevy || benz) {
        rearScript(
          stroke,
          chevy ? "Z28" : "CLK 320",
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
      const diff = honda ? 0.212 : ford ? 0.088 : 0.13;
      insert("rubber", 0, 0.912, 0.79, 0, diff, 0.012);
      for (const s of sides) {
        insert(
          "red",
          s * 0.785,
          0.086,
          0.079,
          diff + 0.091,
          diff + 0.122,
          0.015,
        );
      }
    }
    // Wrap the outer lens around the corner. A shared section at x=1
    // joins the light on the bumper to its return on the rear quarter.
    if (end) {
      const len = {
        mustang: 0.042,
        camaro: 0.041,
        crz: 0.079,
        clk: 0.067,
      }[id];
      const [outer, low, high] = tailShape.at(-1);
      const v0 = lerp(low, high, 0.154),
        v1 = lerp(low, high, 0.846);
      for (const s of sides) {
        for (const [key, extra, d] of [
          ["rubber", 0.014, 0.004],
          ["red", 0, 0.009],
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
            const mid = belt(t) - offset * (1 - (chevy ? 0.076 : 0.37) * u);
            const p = sideAt(t, mid + (y - centre) * loft, s, d * unit(12 * u));
            p[2] -= d * unit(1 - 12 * u);
            return p;
          });
        }
      }
    } else if (!honda && !benz && !chevy) {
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
        // C209 lamps share a narrow bridge. The outer projector is set
        // below the indicator, inside a lens swept up onto the wing.
        for (const [x, y, w, r] of [
          [0.758, 0.766, 0.16, 0.198],
          [0.522, 0.711, 0.123, 0.151],
        ]) {
          const outer = x > 0.7;
          const oval = (k, cx, cy, rx, ry, d, inner = 0, bulge = 0.003) => {
            surface(k, 40, 6, (u, v) => {
              const a = u * 2 * PI,
                f = lerp(inner, 1, v),
                dx = rx * f * Math.cos(a),
                dy = ry * f * Math.sin(a);
              return point(
                sign * (cx + dx + (outer ? 0.15 : 0.114) * dy),
                cy + dy + 0.113 * dx,
                d + bulge * (1 - f * f),
              );
            });
          };
          oval("rubber", x, y, w * 1.05, r * 1.056, 0.006);
          oval("chrome", x, y, w, r, 0.009);
          oval("ceramic", x, y, w * 0.92, r * 0.93, 0.014, 0.0, 0.01);
          const cx = x - (outer ? 0.024 : 0),
            cy = y - (outer ? 0.043 : 0);
          for (const [k, f, d, inside] of [
            ["chrome", 1, 0.024, 0],
            ["black", 0.842, 0.028, 0],
            ["reflector", 0.754, 0.031, 0],
            ["chrome", 0.707, 0.035, 0.884],
            ["black", 0.556, 0.038, 0],
            ["projector", 0.432, 0.041, 0],
          ])
            oval(k, cx, cy, f * 0.075, f * 0.099, d, inside);
          if (outer) {
            oval("chrome", x + 0.057, y + 0.092, 0.051, 0.061, 0.025);
            oval("amber", x + 0.057, y + 0.092, 0.034, 0.039, 0.033);
          }
          oval("lens", x, y, w * 0.99, r * 0.98, 0.032, 0, 0.021);
        }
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
      if (!end && id === "camaro") {
        // Reflector cups sit in the local aperture, keeping their shape over the hood crease.
        lens("black", 0, 1, 0, 1, 0.007);
        lens("chrome", 0.018, 0.982, 0.04, 0.956, 0.011, 0.003);
        lens("lamp", 0.032, 0.963, 0.08, 0.924, 0.014, 0.006);
        lens("disc", 0.049, 0.958, 0.113, 0.91, 0.021, 0.003);
        for (const [centre, radius] of [
          [0.263, 0.157],
          [0.634, 0.195],
        ]) {
          for (const [k, r, d] of [
            ["chrome", 1, 0.024],
            ["reflector", 0.876, 0.028],
            ["ceramic", 0.689, 0.034],
            ["disc", 0.526, 0.036],
            ["projector", 0.477, 0.04],
          ]) {
            surface(k, 24, 5, (u, v) => {
              const a = 2 * PI * u;
              return map(
                centre +
                  radius *
                    v *
                    r *
                    Math.sign(Math.cos(a)) *
                    Math.abs(Math.cos(a)) ** 0.696,
                0.5 +
                  0.337 *
                    v *
                    r *
                    Math.sign(Math.sin(a)) *
                    Math.abs(Math.sin(a)) ** 0.696,
                d + 0.005 * (1 - v * v),
              );
            });
          }
          for (let n = -3; n <= 3; n++) {
            const c = centre + n * radius * 0.194;
            lens("chrome", c - 0.003, c + 0.003, 0.258, 0.459, 0.043);
          }
        }
        lens("lamp", 0.844, 0.948, 0.205, 0.819, 0.028);
        lens("lens", 0.019, 0.971, 0.037, 0.974, 0.038, 0.016);
        continue;
      }
      lens("black", 0, 1, 0, 1, 0.012);
      if (end) {
        const tri = id === "mustang",
          split = id === "camaro";
        if (split) {
          lens("red", 0.013, 0.991, 0.026, 0.976, 0.018, 0.007);
          for (let n = 0; n < 3; n++) {
            const c = 0.177 + 0.319 * n;
            lens("rubber", c - 0.154, c + 0.154, 0.091, 0.935, 0.028, 0.003);
            lens("red", c - 0.139, c + 0.139, 0.127, 0.896, 0.032, 0.008);
            lens(
              n === 1 ? "lamp" : n === 2 ? "amber" : "red",
              c - 0.103,
              c + 0.103,
              0.193,
              0.396,
              0.043,
              0.003,
            );
            if (n === 2)
              lens("amber", c - 0.111, c + 0.111, 0.401, 0.832, 0.042, 0.002);
            for (let j = 0; j < 4; j++)
              lens(
                n === 2 ? "amber" : "red",
                c - 0.113,
                c + 0.113,
                0.49 + 0.079 * j,
                0.508 + 0.079 * j,
                0.044,
              );
          }
        } else if (benz) {
          // Clear reverse and indicator bands follow the staggered lamp face.
          lens("red", 0.01, 0.992, 0.043, 0.971, 0.018, 0.005);
          for (const y of [0.264, 0.565]) {
            lens("disc", 0.058, 0.97, y - 0.034, y + 0.134, 0.025);
            lens("lamp", 0.077, 0.954, y, y + 0.105, 0.027, 0.004);
          }
          for (const y of [0.139, 0.45, 0.777, 0.851])
            lens("red", 0.05, 0.97, y, y + 0.037, 0.027, 0.004);
        } else if (tri) {
          const count = tri ? 3 : 4;
          for (let i = 0; i < count; i++) {
            const a = i / count + 0.016,
              b = (i + 1) / count - 0.016;
            lens(
              i === 2 && split ? "amber" : "red",
              a,
              b,
              0.058,
              0.935,
              0.019,
              0.017,
            );
            lens("red", a + 0.015, b - 0.015, 0.342, 0.808, 0.035, 0.009);
            if ((tri && i === 0) || (split && i === 1))
              lens("lamp", a + 0.02, b - 0.02, 0.13, 0.342, 0.037);
          }
        } else {
          lens("red", 0.025, 0.978, 0.061, 0.946, 0.019, 0.004);
          const strip = 0.453;
          lens("rubber", 0.079, 0.914, strip - 0.16, strip + 0.11, 0.024);
          lens(
            "lamp",
            0.083,
            id === "clk" ? 0.926 : 0.756,
            strip - 0.129,
            strip + 0.037,
            0.028,
          );
        }
      } else {
        lens(chevy ? "disc" : "rubber", 0.016, 0.984, 0.067, 0.933, 0.017);
        lens("chrome", 0.062, 0.888, 0.132, 0.206, 0.023);
        lens("amber", 0.826, 0.943, 0.313, 0.767, 0.025);
        const size = ford ? 0.054 : 0.067;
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
        if (honda) lens("lamp", 0.107, 0.793, 0.14, 0.213, 0.035);
      }
    }
    // A small die-cast emblem on each grille and boot.
    const badgeY = end
      ? benz
        ? 0.825
        : id === "crz"
          ? 0.683
          : 0.746
      : {
          clk: 0.706,
          camaro: 0.699,
          crz: 0.87,
          mustang: 0.753,
        }[id];
    const em = end ? 0.65 : 1;
    const badge = (k, points, r = 0.012, d = 0.047) =>
      stroke(
        k,
        points.map(([x, y]) => [x * em * dir, badgeY + y * em]),
        r * em,
        d,
      );
    if (id === "clk") {
      const w = (end ? 0.091 : 0.101) * em,
        r = w / yScale;
      ring("black", 0, badgeY, w, r, 0.044);
      ring("chrome", 0, badgeY, w, r, 0.047, 0.873);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3;
        badge(
          "chrome",
          [
            [0, 0],
            [Math.sin(a) * 0.096, (Math.cos(a) * 0.096) / yScale],
          ],
          0.026,
        );
      }
    } else if (id === "crz") {
      ring("black", 0, badgeY, 0.081 * em, 0.062 * em, 0.03);
      ring("chrome", 0, badgeY, 0.083 * em, 0.068 * em, 0.039, 0.851);
      badge(
        "chrome",
        [
          [-0.036, 0.046],
          [-0.025, -0.039],
        ],
        0.014,
      );
      badge(
        "chrome",
        [
          [0.036, 0.046],
          [0.025, -0.039],
        ],
        0.014,
      );
      badge(
        "chrome",
        [
          [-0.032, 0],
          [0.032, 0],
        ],
        0.016,
      );
    } else if (id === "camaro" && !end) {
      for (const [x, k] of [
        [-0.017, "red"],
        [0, "chrome"],
        [0.017, "anodised"],
      ])
        badge(
          k,
          [
            [x - 0.004, -0.039],
            [x + 0.004, 0.037],
          ],
          0.017,
          0.024,
        );
    } else if (id === "mustang" && !end) {
      badge(
        "chrome",
        [
          [-0.096, 0.017],
          [-0.072, 0.052],
          [-0.042, 0.026],
          [0.041, 0.031],
          [0.092, 0.008],
        ],
        0.027,
      );
      badge(
        "chrome",
        [
          [-0.041, 0.012],
          [-0.089, -0.038],
        ],
        0.017,
      );
      badge(
        "chrome",
        [
          [0.032, 0.032],
          [0.074, -0.053],
        ],
        0.017,
      );
    } else if (!chevy) {
      ring("chrome", 0, badgeY, 0.074 * em, 0.044 * em, 0.036);
      ring("anodised", 0, badgeY, 0.063 * em, 0.036 * em, 0.043);
    }
  }
  box("rubber", 0, 0.178, 0, W * 1.473, 0.081, L * 1.792);
  flush();
}

// Stamped tailgate lettering. Each glyph is a polyline on a 3 by 5 grid.
// Keeping this in surface space lets it follow the curvature of the hatch.
export function rearScript(
  stroke,
  text,
  x,
  y,
  pitch,
  height,
  weight,
  depth,
  key = "chrome",
  facing = -1,
) {
  const strokes = {
    A: "C1E 68",
    C: "2139DE",
    D: "015BDC0",
    G: "2139DE87",
    J: "025BD9",
    K: "0C 26E",
    L: "0CE",
    M: "C072E",
    O: "139DB51",
    R: "C01576 7E",
    U: "039DB52",
    X: "0E 2C",
    Z: "02CE",
    0: "139DB51",
    2: "3157CE",
    3: "0257BEC",
    8: "75137BD97",
  };
  for (let i = 0; i < text.length; i++) {
    if (text[i] === " ") continue;
    for (const path of strokes[text[i]].split(" ")) {
      const points = Array.from(path, (code) => {
        const n = parseInt(code, 16);
        return [
          x +
            facing *
              (i - (text.length - 1) / 2 + ((n % 3) - 1) * 0.308) *
              pitch,
          y + (0.5 - Math.floor(n / 3) / 4) * height,
        ];
      });
      stroke(key, points, weight, depth);
    }
  }
}
