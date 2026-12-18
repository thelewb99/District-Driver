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
        const [x, y, z] = finishPanel(...point(i / nu, j / nv));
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
    camaro: [0.554, 0.778, 0.812, 0.823, 0.954, 0.931],
    clk: [0.772, 0.878, 0.91, 0.925, 1.017, 1.016],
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
    camaro: [
      0.277, 0.512, 0.646, 0.869, 0.89, 0.63, 0.703, 0.058, 0.064, 0.366, 0.253,
    ],
    clk: [
      0.297, 0.45, 0.609, 0.756, 0.831, 0.609, 0.702, 0.094, 0.076, 0.239,
      0.229,
    ],
  }[id];
  const lerp = (a, b, t) => a + (b - a) * t;
  const unit = (t) => clamp(t, 0, 1);
  const square = (x) => x * x;
  const bell = (x) => Math.exp(-square(x));
  const z = (t) => L * (1 - 2 * t);
  const station = (p) => (L - p) / (2 * L);
  const [fa, ra] = axles.map(station);
  const chevy = id === "camaro",
    benz = id === "clk";
  const waistZ = 0.492;
  // Fourth-generation F-body. Stations follow the hood rise, shallow cowl,
  // dropped door belt and the full shoulders aft of the door shut. Keep
  // wheel openings registered to the original suspension hard points.
  const profile = chevy
    ? [
        [0, nose, 0.869],
        [0.032, 0.634, 0.921],
        [0.081, 0.695, 0.966],
        [0.145, 0.742, 0.986],
        [fa, haunch, 1],
        [foot, scuttle, 0.992],
        [0.348, 0.805, 0.965],
        [waistZ, waist, 0.958],
        [door, 0.883, 0.974],
        [0.7, 0.923, 0.993],
        [ra, shoulder, 1],
        [0.858, 0.951, 0.995],
        [0.928, 0.94, 0.972],
        [1, deck, 0.916],
      ]
    : [
        [0, nose, 0.891],
        [0.062, lerp(nose, haunch, 0.683), 0.962],
        [fa, haunch, 1],
        [Math.max(foot, fa + 0.07), scuttle, 0.977],
        [waistZ, waist, 0.955],
        [0.654, lerp(waist, shoulder, 0.51), 0.971],
        [ra, shoulder, 1],
        [0.945, lerp(shoulder, deck, 0.76) + 0.006, 0.968],
        [1, deck, 0.882],
      ];
  // A common press profile applies continuously to the wings, light pockets
  // and trim. The crest sits over the bumper rather than over the front edge.
  function finishPanel(x, y, p) {
    const f = unit((p - L + 0.79) / 0.58);
    const a = unit((-p - L + 0.68) / 0.48);
    const u = Math.abs(x / W);
    const cheek = bell((u - 0.65) / 0.259);
    const face = f * f * (3 - 2 * f);
    const tail = a * a * (3 - 2 * a);
    if (face) {
      const lift = unit((y - (chevy ? 0.38 : 0.444)) / (chevy ? 0.354 : 0.421));
      const mould = chevy
        ? 0.064 * bell((y - 0.396) / 0.074) - 0.025 * bell((y - 0.284) / 0.066)
        : 0.036 * bell((y - 0.393) / 0.046) - 0.022 * bell((y - 0.272) / 0.056);
      p +=
        face *
        (mould -
          (chevy ? 0.201 : 0.102) * lift ** 1.34 -
          0.038 * cheek * lift -
          (chevy ? 0.096 : 0.042) * unit((0.266 - y) / 0.12));
      // Shape the scallops independently of the badge plinth.
      y +=
        face *
        lift *
        ((chevy ? -0.007 : -0.006) * bell((u - 0.37) / 0.22) +
          (chevy ? 0.002 : 0.012) * bell((u - 0.738) / 0.228));
    }
    if (tail) {
      const roll = unit((y - 0.515) / 0.524);
      p +=
        tail *
        ((chevy ? 0.09 : 0.054) * roll ** 1.34 +
          (chevy ? 0.079 + 0.065 * u ** 3 : 0.046) * unit((0.345 - y) / 0.196) -
          (chevy ? 0.026 : 0.023) * bell((y - 0.471) / 0.058));
      y +=
        tail *
        roll *
        ((chevy ? 0.013 : 0.026) * bell(u / 0.45) - 0.023 * u * u);
    }
    // The raw stations precede shared dimension fitting in models.js.
    if (benz) x += 0.003 * (x / W) ** 5;
    if (chevy) {
      // Low chin, high tucked rear valance and rebated lamp surrounds.
      // Move all paint and trim together to keep the press lines registered.
      x += 0.0015 * (x / W) ** 5;
      p += 0.024 * face - 0.008 * tail;
      const aft = unit((-p - 1.59) / 0.55);
      const cut = unit((0.485 - y) / 0.34) ** 1.35;
      y += cut * aft * (0.055 + 0.036 * u);
      y += unit((0.34 - y) / 0.182) * 0.022 * bell((p + 1.77) / 0.279);
      p -= 0.027 * face * unit((y - 0.398) / 0.147) * bell((u - 0.49) / 0.28);
    } else p -= face * 0.019;
    return [x, y, p];
  }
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
    Math.abs(x) ** (chevy ? 2.92 : 3.61) *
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
    const top =
      flank * 0.063 * Math.exp(-Math.max(h, 0) / (chevy ? 0.091 : 0.057));
    const shoulderLine = chevy
      ? 0.004 * bell((h - 0.13) / 0.068)
      : 0.009 * bell((h - 0.095) / 0.043);
    const edgeRoll = unit((0.111 - t) / 0.111) + unit((t - 0.889) / 0.111);
    const creaseMask = bell((y - 0.48) / 0.039) * edgeRoll;
    const middle = cut * 0.018 * bell((v - 0.37 + 0.17 * (t - 0.49)) / 0.28);
    const bottom =
      (chevy ? 0.11 : 0.066) * (1 - v) ** (chevy ? 3.1 : 6) -
      0.007 * bell((v - 0.12) / 0.058);
    const style = chevy
      ? 0.026 * bell((h - 0.144) / 0.124) -
        0.009 * bell((v - 0.295) / 0.225) +
        cut *
          (0.017 * bell((h - 0.183) / 0.115) -
            0.004 * bell((v - 0.419) / 0.135))
      : 0.02 * bell((h - 0.133) / 0.085) -
        0.012 * bell((v - 0.186) / 0.128) +
        cut *
          (0.008 * bell((h - 0.085) / 0.038) -
            0.014 * bell((h - 0.193) / 0.106));
    return (
      flank +
      style * unit(h / 0.072) +
      f -
      top -
      middle -
      bottom +
      shoulderLine -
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
    const bonnet = chevy
      ? Math.sin(PI * 0.5 * unit(t / 0.072)) *
        Math.sin(PI * 0.5 * unit((foot - t) / 0.09))
      : unit(t / 0.04) * unit((foot - t) / 0.027);
    const creaseWidth = chevy
      ? 0.336 + 0.175 * unit(t / foot)
      : 0.499 + 0.201 * unit(t / foot);
    const ridge =
      bell((abs - creaseWidth) / 0.079) -
      0.73 * bell((abs - creaseWidth + 0.104) / 0.074);
    const hump = chevy ? 0.012 : 0.014;
    const rise =
      (1 - x * x) *
      (0.037 +
        (front && m.hood ? 0.033 * bonnet : 0) -
        (front ? (benz ? 0.024 : 0.018) * Math.exp(-t / 0.013) : 0));
    const curves = front
      ? bonnet *
        ((chevy ? 0.008 : 0.01) * ridge +
          hump * bell(x / 0.42) +
          (benz ? 0.021 : 0.012) * bell((abs - 0.81) / 0.173))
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
  // The top of the very long and shallow windscreen meets the T-bar
  // behind the wheelbase centre. The fastback glass curves around its ends.
  const cabin = chevy
    ? [
        [foot, belt(foot), edge(foot)],
        [0.333, 0.915, W * 0.854],
        [0.398, 1.046, W * 0.789],
        [0.463, 1.174, W * 0.728],
        [header, height - dip, W * breadth],
        [peak, height - 0.035, W * 0.695],
        [roofEnd, height - backDip, W * 0.714],
        [0.72, 1.163, W * 0.788],
        [0.82, 1.037, W * 0.887],
        [rearFoot, belt(rearFoot), edge(rearFoot)],
      ]
    : [
        [foot, belt(foot), edge(foot)],
        [
          lerp(foot, header, 0.23),
          lerp(belt(foot), height - dip, 0.268),
          edge(foot) * 0.938,
        ],
        [header, height - dip, W * breadth],
        [peak, height - 0.049, W * (breadth - 0.021)],
        [roofEnd, height - backDip, W * breadth],
        [
          lerp(roofEnd, rearFoot, 0.68),
          lerp(height - backDip, belt(rearFoot), 0.578),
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
      (chevy ? 0.139 : 0.096) * bell((t - header) / 0.136) -
      (chevy ? 0.093 : 0.103) * bell((t - roofEnd) / 0.151);
    return [cabinX(t) * x, h + k * 0.037 + d, sweep(t, x) + k * fall * curve];
  };
  const sideCabin = (t, v, s, d = 0) => {
    const h = cabinY(t);
    const hMax = unit((h - belt(t)) / 0.21);
    return [
      s *
        (lerp(edge(t), cabinX(t), v) +
          (chevy ? 0.041 : 0.021) * hMax * Math.sin(v * PI) +
          d),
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
      if (!m.fenders) {
        surface("fenders", 48, 6, opening);
        for (const sign of [-1, 1]) {
          surface("fenders", 8, 5, (u, v) => {
            const y = lerp(axleHeight, sill + 0.013, u);
            const r = arch + 0.03 * v + 0.029 * u;
            const t = station(axle + r * sign);
            return sideAt(
              t,
              y,
              s,
              0.002 + (0.007 * Math.sin(v * PI) + 0.009 * (1 - v)) * (1 - u),
            );
          });
          surface("rubber", 8, 1, (u, v) => {
            const y = lerp(axleHeight, sill + 0.013, u);
            const t = station(axle + sign * (arch + 0.029 * u));
            return sideAt(t, y, s, 0.009 * (1 - u) - v * 0.107);
          });
        }
      }
      surface("rubber", 44, 1, (u, v) => {
        const p = opening(u, 0);
        p[0] -= s * v * 0.13;
        return p;
      });
    }
    // Rocker, sill, shut lines and handle follow each individual body.
    const lo = station(axles[0] - arch - 0.044),
      hi = station(axles[1] + arch + 0.044);
    // Taper the pressed character ridge into the wheel arches. Use
    // the same station at the gap between the door and the quarter panel.
    const sillPress = (t, y) => {
      if (!chevy) return 0;
      const u = unit((t - lo) / (hi - lo));
      const v = unit((y - sill - 0.072 - 0.081 * u) / 0.067);
      return (0.017 + 0.012 * u) * Math.sin(v * PI) * Math.sin(u * PI);
    };
    if (chevy) {
      surface("body", 46, 8, (u, v) => {
        const t = lerp(lo, hi, u);
        const y = sill + 0.072 + 0.081 * u + 0.067 * v;
        return sideAt(t, y, s, 0.002 + sillPress(t, y));
      });
    }
    if (!m.skirts)
      surface("skirts", 28, 6, (u, v) => {
        const t = lerp(lo - 0.009, hi + 0.009, u),
          y = sill + 0.074 * v;
        return sideAt(t, y, s, 0.002 + 0.021 * Math.sin(PI * v));
      });
    const start = Math.max(foot + 0.013, lo + (chevy ? 0.03 : 0.017));
    const shut = (v, back) =>
      back
        ? door -
          (chevy ? 0.019 : 0.022) * (1 - v) ** 5 +
          (chevy ? 0.008 : 0.009) * Math.sin(v * PI)
        : start + 0.013 * (1 - v) ** 5 - 0.005 * Math.sin(v * PI);
    for (const back of [false, true])
      surface("black", 2, chevy ? 55 : 25, (u, v) => {
        const t = shut(v, back) + u * (chevy ? 0.0011 : 0.0016);
        const y = lerp(Math.max(sill + 0.078, bottom(t)), belt(t), v);
        return sideAt(t, y, s, 0.0039 + sillPress(t, y));
      });
    surface("black", 34, 1, (u, v) =>
      sideAt(
        lerp(shut(0, false), shut(0, true), u),
        sill + 0.079 + 0.003 * v,
        s,
        0.003,
      ),
    );
    // Recessed filler cap on the appropriate quarter panel.
    if (s === 1) {
      const t0 = chevy ? ra + 0.093 : Math.min(0.876, ra + 0.069);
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
    if (benz) {
      surface("body", 18, 4, (u, v) => {
        const t = handle + ((2 * u - 1) * 0.092) / (2 * L);
        return sideAt(
          t,
          belt(t) -
            0.091 +
            0.025 * (2 * v - 1) * Math.sqrt(1 - (2 * u - 1) ** 4),
          s,
          0.004,
        );
      });
      surface("alloy", 18, 5, (u, v) => {
        const t = handle + ((2 * u - 1) * 0.079) / (2 * L);
        return sideAt(
          t,
          belt(t) -
            0.091 +
            0.012 * (2 * v - 1) * Math.sqrt(1 - (2 * u - 1) ** 4),
          s,
          0.013 + 0.006 * Math.sin(PI * v),
        );
      });
    }
    if (chevy) {
      // Bevelled, body-coloured pull over a dark finger recess.
      surface("rubber", 23, 5, (u, v) =>
        sideAt(
          door - 0.06 + 0.038 * u,
          belt(door - 0.06 + 0.038 * u) - 0.121 + 0.047 * v,
          s,
          0.017,
        ),
      );
      surface("body", 19, 4, (u, v) =>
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
            0.475 + 0.042 * u + 0.024 * v,
            s,
            k === "body" ? 0.012 + 0.009 * Math.sin(v * PI) : 0.009,
          );
        });
      // Chrome-edged Z28 badge behind the wheel, in the pressed fender.
      for (const [k, d, w] of [
        ["rubber", 0.013, 0.009],
        ["alloy", 0.016, 0.005],
      ]) {
        rearScript(
          (key, pts, weight, depth) => {
            for (let j = 1; j < pts.length; j++) {
              const [x0, y0] = pts[j - 1],
                [x1, y1] = pts[j];
              const len = Math.hypot(x1 - x0, y1 - y0);
              if (!len) continue;
              surface(key, 3, 1, (u, v) => {
                const shift = ((v - 0.5) * weight) / len;
                const x = lerp(x0, x1, u) - shift * (y1 - y0),
                  y = lerp(y0, y1, u) + shift * (x1 - x0);
                return sideAt(
                  lo + 0.006 - (s * (x + 0.18 * (y - 0.602))) / (2 * L),
                  y,
                  s,
                  depth,
                );
              });
            }
          },
          "Z28",
          0,
          0.602,
          0.037,
          0.036,
          w,
          d,
          k,
          1,
        );
      }
      surface("rubber", 36, 2, (u, v) =>
        sideAt(lerp(lo, hi, u), sill + 0.034 + 0.004 * v, s, 0.026),
      );
      // The Z28's sculpted sill and kick-up ahead of the rear wheel.
      surface("skirts", 42, 9, (u, v) => {
        const t = lerp(lo, hi, u);
        return sideAt(
          t,
          sill + 0.04 + (0.042 + 0.043 * u ** 5) * v,
          s,
          0.003 + 0.025 * Math.sin(v * PI) * Math.sin(u * PI),
        );
      });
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
      surface("chrome", 40, 1, (u, v) =>
        sideAt(lerp(lo, hi, u), mid + 0.029 + v * 0.006, s, 0.012),
      );
    }
    // Glazing sits in a recessed, model-specific aperture with a rubber seal.
    const edgePt = (u, v, d = 0, frame = 0) => {
      const t = lerp(foot + 0.019, last, u);
      const h = Math.max(0.026, cabinY(t) - belt(t));
      const closeRate = chevy ? 16 : 13;
      const cap = unit(
        Math.min((t - foot - 0.019) * 52, (last - t) * closeRate),
      );
      const pad = Math.min(0.46, (chevy ? 0.012 : 0.022) / h);
      const bottom = Math.min(0.61, pad + 0.07 * u ** 4);
      const top = Math.max(bottom, 1 - pad);
      const upper = bottom + (top - bottom) * cap ** 0.61;
      const h0 = frame < 0 ? 0 : frame > 0 ? upper : bottom;
      const h1 = frame < 0 ? bottom : frame > 0 ? 1 : upper;
      return sideCabin(t, lerp(h0, h1, v), s, d);
    };
    // Share the same edge vertices between glazing and window surrounds.
    for (const frame of [-1, 1])
      surface(chevy && frame > 0 ? "black" : "body", 52, 4, (u, v) =>
        edgePt(u, v, 0, frame),
      );
    for (const [a, b] of [
      [foot, foot + 0.019],
      [last, rearFoot],
    ])
      surface(chevy ? "black" : "body", 12, 7, (u, v) =>
        sideCabin(lerp(a, b, u), v, s),
      );
    for (const y of [0, 0.947])
      surface("rubber", 52, 2, (u, v) => edgePt(u, y + 0.053 * v, 0.003));
    surface("glass", 52, 7, (u, v) => edgePt(u, v, 0));
    for (const y of [0, 0.965])
      surface(sideTrim, 52, 1, (u, v) => edgePt(u, y + 0.035 * v, 0.012));
    if (benz) {
      // Frameless pillarless glass with a thin vertical seal.
      surface("rubber", 2, 11, (u, v) =>
        edgePt(0.661 + 0.012 * u - 0.044 * v, v, 0.014),
      );
    } else {
      // A single broad, raked hoop between the removable roof panels
      // and hatch. The rear window has its own uninterrupted curving pane.
      const post = (v) => door - 0.03 * v;
      surface("black", 12, 8, (u, v) =>
        sideCabin(post(v) + 0.076 * u, v, s, 0.012),
      );
      surface("rubber", 2, 9, (u, v) =>
        sideCabin(post(v) - 0.003 + 0.003 * u, v, s, 0.011),
      );
    }
    if (benz) {
      // Chromed rain rail follows the complete side window opening.
      for (const y of [0, 1])
        surface("alloy", 54, 1, (u, v) => {
          const p = edgePt(u, y, 0.015);
          p[1] += (v - 0.5) * 0.006;
          return p;
        });
    }
    // Bonnet and boot panel lines, placed above their surface to avoid flicker.
    for (const [a, b, x] of [
      [0, foot, chevy ? 0.841 : 0.762],
      [rearFoot, 1, benz ? 0.854 : 0.822],
    ]) {
      surface("black", 44, 1, (u, v) => {
        const t = lerp(a, b, u),
          q =
            a === 0
              ? x - (chevy ? 0.238 : 0.172) * (1 - u) ** 2
              : x - 0.065 * (1 - u),
          p = top(t, s * (q + 0.0057 * v));
        p[1] += 0.0051;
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
      if (k === "black")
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
        const band =
          a === roofEnd
            ? chevy
              ? 0.024
              : 0.106 + 0.16 * u
            : chevy
              ? 0.049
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
  // Integrated Z28 hatch wing. The pylons share the body colour, and
  // the upper foil remains independently paintable.
  if (!m.spoiler && chevy) {
    const span = 0.897;
    const root = 0.916;
    const wing = (x, t, d) => {
      const y = deck + 0.058;
      return [
        x * W * span,
        y +
          d +
          0.024 * (1 - x * x) -
          0.031 * x ** 8 +
          0.051 * t +
          0.015 * Math.sin(t * PI),
        z(root) - t * 0.413 + 0.135 * x * x,
      ];
    };
    for (const d of [0, -0.037])
      surface("spoiler", 32, 6, (u, v) => wing(2 * u - 1, v, d));
    for (const t of [0, 1])
      surface("spoiler", 32, 2, (u, v) => wing(2 * u - 1, t, -0.037 * v));
    for (const s of sides) {
      surface("spoiler", 7, 3, (u, v) => wing(s, u, -0.037 * v));
      surface("body", 32, 6, (u, v) => {
        const x = s * (0.819 + 0.176 * Math.cos(2 * PI * u));
        const t = 0.48 + 0.478 * Math.sin(2 * PI * u);
        const p = wing(x, t, -0.019);
        p[1] = lerp(p[1], deck - 0.002, v);
        p[2] += v * 0.042;
        return p;
      });
    }
    surface("red", 18, 2, (u, v) => wing(0.428 * (u - 0.5), 1.015, -0.023 * v));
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
  // Lamp outlines are cross sections from the centre to the outer edge.
  // Horizontal position, lower edge, upper edge. Values above one wrap onto the bonnet.
  const [head, tailShape, intake] = {
    camaro: [
      [
        [0.32, 0.796, 0.808],
        [0.342, 0.731, 0.922],
        [0.404, 0.705, 1.005],
        [0.52, 0.711, 1.064],
        [0.682, 0.741, 1.164],
        [0.849, 0.784, 1.214],
        [0.946, 0.848, 1.179],
        [0.977, 0.934, 1.119],
        [0.985, 1.019, 1.044],
      ],
      [
        [0.262, 0.729, 0.745],
        [0.279, 0.651, 0.793],
        [0.357, 0.618, 0.839],
        [0.577, 0.606, 0.864],
        [0.876, 0.604, 0.839],
        [1, 0.612, 0.816],
        [1.159, 0.635, 0.804],
        [1.266, 0.657, 0.792],
        [1.332, 0.756, 0.771],
      ],
      [0.532, 0.615, 0.131, 0.576],
    ],
    clk: [
      [
        [0.39, 0.731, 0.738],
        [0.412, 0.629, 0.817],
        [0.48, 0.565, 0.88],
        [0.548, 0.562, 0.89],
        [0.604, 0.6, 0.873],
        [0.64, 0.59, 0.941],
        [0.716, 0.554, 1.024],
        [0.802, 0.576, 1.1],
        [0.879, 0.647, 1.074],
        [0.928, 0.736, 1.043],
        [0.956, 0.81, 0.982],
        [0.963, 0.878, 0.887],
      ],
      [
        [0.393, 0.567, 0.582],
        [0.44, 0.527, 0.635],
        [0.561, 0.499, 0.731],
        [0.767, 0.511, 0.816],
        [0.937, 0.529, 0.839],
        [1, 0.546, 0.821],
        [1.158, 0.589, 0.81],
        [1.33, 0.707, 0.79],
        [1.396, 0.773, 0.78],
      ],
      [0.345, 0.424, 0.525, 0.918],
    ],
  }[id];
  for (const end of [0, 1]) {
    const dir = end ? -1 : 1;
    const n = (end ? m.rear : m.front) || 0;
    const bodyKey = end ? "rear" : "front";
    const h = (end ? deck : nose) - sill + 0.037;
    const yScale = h / (W * 0.83);
    // Ease inward at the mouth, two parking lamp slots and individual
    // fog light pockets. Slats and optics sit inside the rolled edge.
    function cavity(x, v) {
      const rim = (v) => {
        const q = unit(v);
        return q * q * (3 - 2 * q);
      };
      const duct = (x, y, w, h, roll) =>
        rim((1 - (x / w) ** 4 - (y / h) ** 4) / roll);
      const q = Math.abs(x);
      const dz =
        0.058 * duct(q, v - 0.357, 0.589 + 0.183 * (v - 0.357), 0.248, 0.444) +
        0.029 * duct(q - 0.824, v - 0.432, 0.173, 0.101, 0.815) +
        0.054 * duct(q - 0.799, v - 0.196, 0.17, 0.107, 0.72);
      return dz;
    }
    // Continuous surface coordinates keep every aperture attached as the kit
    // changes and let the lenses wrap over a rounded bonnet.
    function point(x, v, d = 0) {
      if (v > 1) {
        const t = end + dir * (v - 1) * (benz ? 0.106 : 0.123);
        const p = top(t, x);
        p[1] += d * (0.453 + 0.547 * unit((v - 1) / 0.16));
        p[2] += dir * d;
        return p;
      }
      const y = lerp(sill, end ? deck : nose, v);
      const f = 1 - x * x;
      const bow = end ? 0.022 : benz ? 0.039 : 0.048;
      const recess = (end ? 0.012 : 0.012) * bell((v - 0.51) / 0.148);
      const sculpt = end
        ? 0.025 * bell((v - 0.304) / 0.12)
        : chevy
          ? 0.012 * bell((v - 0.576) / 0.195) -
            0.031 * bell((v - 0.265) / 0.162)
          : 0.016 * bell((v - 0.435) / 0.112);
      const wave =
        (bow + n * 0.035) * (1 - v ** 4) + recess + sculpt * unit((1 - v) * 8);
      return [
        x *
          (sideX(end, y) +
            (chevy && !end
              ? 0.027 *
                bell((v - 0.97) / 0.152) *
                unit((1 - Math.abs(x)) / 0.09) *
                unit((1 - v) / 0.083)
              : 0)),
        y +
          f * (0.037 * v - (end ? 0 : (benz ? 0.024 : 0.018) * v ** 8)) +
          d * 0.453 * v ** 7,
        sweep(end, x) +
          dir * (d + wave * f) -
          (!end && chevy ? cavity(x, v) : 0) +
          (end && chevy
            ? 0.031 *
              unit((1 - (x / 0.301) ** 6 - ((v - 0.349) / 0.161) ** 6) * 1.39)
            : 0),
      ];
    }
    surface(
      bodyKey,
      chevy && !end ? 128 : 80,
      chevy && !end ? 51 : 39,
      (u, v) => point(2 * u - 1, v),
    );
    // The pressed bumper channel and moulded valance turn into the sill.
    const grooveY = end ? (chevy ? 0.592 : 0.545) : chevy ? 0.417 : 0.462;
    for (const s of sides) {
      const wheel = end ? axles[1] - arch - 0.036 : axles[0] + arch + 0.036;
      surface("rubber", 22, 2, (u, v) => {
        const t = lerp(end, station(wheel), u);
        return sideAt(
          t,
          grooveY + 0.0038 * v + (end ? 0.018 : -0.018) * u,
          s,
          0.005,
        );
      });
      if (chevy && end) {
        for (const [k, w, h, d] of [
          ["rubber", 0.0154, 0.024, 0.005],
          ["red", 0.0142, 0.019, 0.009],
        ]) {
          surface(k, 20, 4, (u, v) => {
            const t = 0.941 + (2 * u - 1) * w;
            return sideAt(
              t,
              0.438 + (v * 2 - 1) * h * Math.sqrt(1 - (2 * u - 1) ** 6),
              s,
              d,
            );
          });
        }
      }
      if (benz) {
        // Continuation of the bright belt on each bumper corner.
        const y0 = end ? 0.488 : 0.38;
        const contact = (u, v, d) =>
          sideAt(
            lerp(end, station(wheel), u),
            y0 + 0.044 * v - 0.009 * u,
            s,
            d,
          );
        surface(bodyKey, 24, 5, (u, v) =>
          contact(u, v, 0.003 + 0.009 * Math.sin(v * PI)),
        );
        surface("alloy", 24, 1, (u, v) =>
          contact(u, 0.604 + 0.136 * v, 0.0133),
        );
      }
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
      // Hood edge follows the inside eyebrow of each lamp.
      {
        for (const s of sides) {
          const line = benz
            ? [
                [0.594, 1],
                [0.592, 0.889],
                [0.502, 0.897],
                [0.427, 0.866],
                [0.37, 0.894],
                [0.295, 0.933],
                [0.158, 0.938],
                [0, 0.939],
              ]
            : [
                [0.603, 1.112],
                [0.422, 1.024],
                [0.343, 0.934],
                [0.312, 0.816],
                [0.294, 0.801],
                [0.213, 0.853],
                [0.091, 0.886],
                [0, 0.893],
              ];
          stroke(
            "rubber",
            line.map(([x, v]) => [s * x, v]),
            0.0058,
            0.003,
          );
        }
      }
      if (chevy) {
        // Flush factory plate delete, embossed grille script and thin
        // horizontal bars. Keep the vertical ribs behind the lettering.
        insert("black", 0, lo, hi, b, t, 0.008, 0.321);
        for (let j = -8; j <= 8; j++) {
          const x = j * 0.061;
          const v = (x / 0.54) ** 6;
          insert(
            "ceramic",
            x,
            0.002,
            0.002,
            b + 0.029 + 0.079 * v,
            t - 0.039,
            0.015,
          );
        }
        for (const y of [0.224, 0.322, 0.421, 0.514]) {
          const w = 0.514 + (y - 0.357) * 0.162;
          insert("graphite", 0, w, w, y - 0.006, y + 0.006, 0.016);
        }
        insert("rubber", 0, 0.199, 0.208, 0.243, 0.492, 0.024);
        rearScript(
          stroke,
          "CAMARO",
          0,
          0.373,
          0.058,
          0.066,
          0.009,
          0.029,
          "disc",
          1,
        );
        for (const s of sides) {
          const x = 0.799 * s;
          insert("black", x, 0.151, 0.147, 0.111, 0.283, 0.011, 0.399);
          ring("graphite", x, 0.197, 0.067, 0.079, 0.018);
          ring("chrome", x, 0.197, 0.059, 0.071, 0.022, 0.858);
          ring("reflector", x, 0.197, 0.051, 0.062, 0.021, 0, 0.009);
          ring("lamp", x, 0.197, 0.019, 0.028, 0.035, 0, 0.004);
          ring("lens", x, 0.197, 0.057, 0.069, 0.035, 0, 0.009);
          const marker = 0.822 * s;
          insert("rubber", marker, 0.169, 0.159, 0.34, 0.525, 0.009, 0.285);
          insert("amber", marker, 0.153, 0.146, 0.359, 0.508, 0.016, 0.329);
          insert("chrome", marker, 0.131, 0.124, 0.466, 0.497, 0.022, 0.404);
          for (let j = -5; j <= 5; j++)
            insert(
              "amber",
              marker + j * 0.024,
              0.002,
              0.002,
              0.387,
              0.482,
              0.023,
            );
          insert("lens", marker, 0.155, 0.149, 0.358, 0.506, 0.026, 0.317);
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
        grille(lo, hi, b, t, 0, "rubber", 0.018, 0.219);
        for (let j = -7; j <= 7; j++) {
          const x = j * 0.049;
          insert(
            "rubber",
            x,
            0.0018,
            0.0018,
            b + 0.022 + 0.026 * (x / 0.34) ** 4,
            t - 0.015,
            0.024,
          );
        }
        for (let i = 1; i <= 3; i++) {
          const y = lerp(b, t, i / 4),
            w = lerp(lo, hi, i / 4) * 0.976;
          insert("ceramic", 0, w, w, y - 0.026, y + 0.021, 0.033);
          insert("alloy", 0, w, w, y - 0.003, y + 0.015, 0.038);
        }
        grille(0.546, 0.604, 0.081, 0.289, 3, "ceramic", 0.018, 0.246);
        for (let j of [-1, 1])
          insert("front", j * 0.333, 0.008, 0.009, 0.088, 0.281, 0.031);
        insert("rubber", 0, 0.304, 0.306, 0.279, 0.473, 0.025, 0.06);
        ring("chrome", 0, 0.951, 0.035, 0.021, 0.009);
        for (const s of sides) {
          insert("rubber", 0.758 * s, 0.144, 0.147, 0.079, 0.281, 0.011, 0.204);
          insert("black", 0.758 * s, 0.138, 0.141, 0.093, 0.266, 0.018, 0.204);
          ring("chrome", 0.748 * s, 0.184, 0.069, 0.073, 0.024);
          ring("disc", 0.748 * s, 0.184, 0.061, 0.064, 0.029);
          ring("lamp", 0.748 * s, 0.184, 0.039, 0.047, 0.033, 0, 0.006);
          insert("front", 0.696 * s, 0.303, 0.303, 0.364, 0.44, 0.016, 0.066);
          insert("alloy", 0.696 * s, 0.302, 0.301, 0.414, 0.425, 0.024, 0.061);
        }
      }
      if (benz) {
        const pw = 0.31,
          py = 0.382;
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
          "CLK 320",
          0,
          py,
          0.072,
          0.094,
          0.019,
          0.046,
          "black",
          1,
        );
      }
      {
        // Three-sided closure behind the lower air dam and folded lower lip
        // keep the chin flush on side views and prevent light through the floor.
        surface("rubber", 44, 5, (u, v) => {
          const x = (2 * u - 1) * 0.997;
          const p = point(x, 0.031 + 0.009 * v, 0.007);
          p[2] -= v * 0.188;
          p[1] -= 0.008 * Math.sin(PI * v);
          return p;
        });
        surface("front", 44, 6, (u, v) => {
          const x = 0.99 * (2 * u - 1);
          return point(
            x,
            0.022 + 0.071 * v,
            0.005 + 0.019 * Math.sin(PI * v) * (1 - x ** 10),
          );
        });
      }
      surface(m.front ? "splitter" : "rubber", 44, 4, (u, v) =>
        point(
          (u * 2 - 1) * 0.979,
          0.008 + 0.026 * v,
          0.004 + (1 - (2 * u - 1) ** 8) * (0.012 + 0.006 * Math.sin(v * PI)),
        ),
      );
    } else {
      const ridge = chevy ? 0.456 : 0.407;
      surface("rear", 36, 5, (u, v) => {
        const x = 0.979 * (2 * u - 1);
        return point(
          x,
          ridge + 0.057 * v + 0.031 * x * x,
          0.003 + 0.012 * Math.sin(PI * v) * Math.min(1, Math.abs(3 * x)),
        );
      });
      if (chevy) {
        for (const s of sides) {
          stroke(
            "ceramic",
            [
              [s * 0.826, 0.998],
              [s * 0.829, 0.864],
            ],
            0.005,
            0.006,
          );
          stroke(
            "rubber",
            [
              [0, 0.896],
              [s * 0.292, 0.898],
              [s * 0.653, 0.915],
              [s * 0.921, 0.895],
            ],
            0.006,
            0.006,
          );
        }
        insert("rubber", 0, 0.661, 0.686, 0.596, 0.866, 0.007);
        insert("body", 0, 0.476, 0.464, 0.605, 0.857, 0.011);
        rearScript(
          stroke,
          "CAMARO",
          0,
          0.723,
          0.082,
          0.041,
          0.008,
          0.018,
          "ceramic",
        );
        rearScript(
          stroke,
          "Z28",
          0.616,
          0.538,
          0.052,
          0.048,
          0.013,
          0.021,
          "graphite",
        );
      }
      if (chevy) {
        // Chamfered license well and lower fascia lip follow the pipe exits.
        insert("ceramic", 0, 0.244, 0.268, 0.236, 0.472, 0.008, 0.239);
        insert("black", 0, 0.228, 0.247, 0.245, 0.459, 0.011, 0.21);
        for (const s of sides) {
          insert("rubber", 0.696 * s, 0.103, 0.09, 0.001, 0.109, 0.019, 0.427);
          ring("black", 0.696 * s, 0.028, 0.09, 0.069, 0.025);
        }
      }
      if (benz) {
        insert("filter", 0, 0.213, 0.219, 0.915, 0.952, 0.015, 0.245);
        insert("red", 0, 0.204, 0.209, 0.92, 0.946, 0.022, 0.236);
        for (const s of sides) {
          stroke(
            "rubber",
            [
              [s * 0.853, 1],
              [s * 0.851, 0.836],
            ],
            0.005,
            0.006,
          );
          stroke(
            "rubber",
            [
              [0, 0.703],
              [s * 0.327, 0.703],
              [s * 0.381, 0.681],
              [s * 0.381, 0.516],
            ],
            0.006,
            0.009,
          );
        }
        insert("alloy", 0, 0.377, 0.381, 0.71, 0.724, 0.016);
        rearScript(stroke, "CLK 320", 0.56, 0.834, 0.04, 0.033, 0.009, 0.014);
        for (const s of sides) {
          insert("alloy", s * 0.706, 0.291, 0.289, 0.425, 0.435, 0.018);
          stroke(
            "rubber",
            [
              [s * 0.852, 0.998],
              [s * 0.85, 0.829],
              [s * 0.424, 0.567],
              [s * 0.359, 0.498],
              [0, 0.498],
            ],
            0.006,
            0.008,
          );
        }
      }
      // Registration panel, bezel and stamped DRAG DISTRICT initials.
      const plateY = benz ? 0.598 : 0.354;
      const dx = (chevy ? 0.176 : 0.252) / (W * 0.83),
        dy = (chevy ? 0.066 : 0.053) / h;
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
        benz ? "paper" : "alloy",
        0,
        dx,
        dx,
        plateY - dy,
        plateY + dy,
        0.015,
        0.041,
      );
      {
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
      }
      const diff = chevy ? 0.08 : 0.101;
      insert("rubber", 0, 0.912, 0.79, 0, diff, 0.012);
      for (const s of sides) {
        insert(
          "red",
          s * 0.785,
          0.086,
          0.079,
          diff + (chevy ? 0.098 : 0.091),
          diff + (chevy ? 0.144 : 0.122),
          0.015,
        );
      }
    }

    // Side returns share a lamp surface with the rear clusters. Blend
    // the relief vector from rear-facing at the seam to outward at the edge.
    function tailReturn(s, x, v, depth) {
      const t = 1 - (x - 1) * (chevy ? 0.157 : 0.188);
      const angle = unit((x - 1) / 0.075) * PI * 0.5;
      const y = lerp(sill, deck, v) + (belt(t) - deck) * (chevy ? 0.74 : 0.91);
      const p = sideAt(
        t,
        y + depth * 0.453 * v ** 7 * Math.cos(angle),
        s,
        depth * Math.sin(angle),
      );
      p[2] -= depth * Math.cos(angle);
      return p;
    }
    // Unwrap the Z28's one-piece cover across the hood break. Preserve a
    // near-constant horizontal pitch so the paired reflector cups stay
    // circular as the surrounding bumper rolls into the front fender.
    function opticalPoint(x, v, d) {
      const p = point(x, v, d);
      if (!chevy) return p;
      const blend = unit((v - 0.694) / 0.556);
      const radius =
        lerp(0.817, 0.806, blend) - 0.022 * unit((Math.abs(x) - 0.85) / 0.13);
      const dx = x * radius - p[0];
      p[0] += dx;
      p[2] -= dx * Math.sign(x) * 1.29 * x * x;
      return p;
    }
    // Distinct lamp apertures, bulbs, reflectors and light guides.
    for (const sign of sides) {
      const rows = end ? tailShape : head;
      const x0 = rows[0][0],
        x1 = rows.at(-1)[0];
      function map(f, v, d) {
        const x = lerp(x0, x1, f);
        const lo = sample(rows, x, 1),
          hi = sample(rows, x, 2);
        return end && x > 1
          ? tailReturn(sign, x, lerp(lo, hi, v), d)
          : end
            ? point(sign * x, lerp(lo, hi, v), d)
            : opticalPoint(sign * x, lerp(lo, hi, v), d);
      }
      function lens(k, a, b, low, high, d, crown = 0) {
        surface(
          k,
          b - a < 0.451 ? 15 : 42,
          high - low > 0.25 ? 6 : 2,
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
      if (!end) {
        // The clean external perimeter follows the compound curve of the
        // wing. Recessed cups sit in two independent circular pockets.
        const shell = (k, xs, xe, ys, ye, depth, crown = 0) => {
          surface(k, 44, 6, (u, v) => {
            const q = lerp(xs, xe, u);
            return map(
              q,
              lerp(ys, ye, v),
              depth + crown * Math.sin(PI * u) * Math.sin(PI * v),
            );
          });
        };
        shell("black", 0, 1, 0, 1, 0.005);
        shell("chrome", 0.013, 0.987, 0.053, 0.944, 0.009);
        shell(
          chevy ? "reflector" : "ceramic",
          0.026,
          0.975,
          0.081,
          0.917,
          0.013,
        );
        shell(chevy ? "graphite" : "disc", 0.038, 0.955, 0.138, 0.865, 0.015);
        function bowl(cx, cy, w, r, tilt, outer) {
          // Roll the bowls slightly forwards so the reflector doesn't
          // flatten out over the bonnet. Stepped flutes scatter highlights.
          const optical = (mat, ri, ro, d0, d1, flutes = 0) => {
            surface(mat, 36, 2, (u, v) => {
              const angle = u * 2 * PI;
              const rho = lerp(ri, ro, v);
              const flatten = (q) =>
                chevy ? Math.sign(q) * Math.abs(q) ** 0.965 : q;
              const dx = w * rho * flatten(Math.cos(angle));
              const dy = r * rho * flatten(Math.sin(angle));
              const ridge = flutes * Math.cos(angle * 18) * rho;
              return opticalPoint(
                sign * (cx + dx + dy * (benz ? 0.102 : 0.039)),
                cy + dy + dx * tilt,
                lerp(d0, d1, v) + ridge + (0.009 * dy) / r,
              );
            });
          };
          if (chevy) {
            // Two nearly circular parabolic reflectors, each with its own
            // bezel, radial fluting and covered bulb under a shared lens.
            optical("black", 0.893, 1, 0.027, 0.022);
            optical("chrome", 0.814, 0.901, 0.037, 0.029);
            optical("disc", 0.76, 0.819, 0.032, 0.037);
            optical("reflector", 0.337, 0.766, 0.019, 0.034, 0.0031);
            optical("graphite", 0.158, 0.354, 0.032, 0.021);
            optical("projector", 0, 0.161, 0.039, 0.033);
            return;
          }
          optical("rubber", 0.933, 1, 0.025, 0.023);
          optical("chrome", 0.806, 0.94, 0.028, 0.031);
          optical("graphite", 0.721, 0.81, 0.024, 0.029);
          optical("reflector", 0.434, 0.735, 0.023, 0.027, 0.0025);
          optical("alloy", 0.242, 0.44, 0.026, 0.023, 0.002);
          if (outer && benz) {
            optical("graphite", 0.254, 0.55, 0.036, 0.032);
            optical("chrome", 0.53, 0.596, 0.037, 0.031);
            optical("projector", 0, 0.337, 0.044, 0.037);
          } else {
            optical("ceramic", 0.206, 0.348, 0.03, 0.027);
            optical("projector", 0, 0.198, 0.035, 0.028);
          }
        }
        if (benz) {
          bowl(0.518, 0.727, 0.091, 0.112, -0.045, false);
          bowl(0.758, 0.783, 0.118, 0.145, 0.056, true);
          // Slim upper indicator under the lifted outer cover.
          shell("alloy", 0.536, 0.945, 0.798, 0.93, 0.027, 0.002);
          shell("chrome", 0.558, 0.911, 0.824, 0.908, 0.029);
          shell("amber", 0.864, 0.947, 0.464, 0.681, 0.033, 0.004);
          for (let j = 0; j < 5; j++)
            shell(
              "chrome",
              0.861 + j * 0.017,
              0.864 + j * 0.017,
              0.465,
              0.685,
              0.039,
            );
        } else {
          bowl(0.473, 0.877, 0.097, 0.128, 0.084, false);
          bowl(0.706, 0.937, 0.109, 0.152, 0.067, true);
          shell("rubber", 0.775, 0.964, 0.153, 0.876, 0.022);
          shell("disc", 0.787, 0.951, 0.174, 0.851, 0.027, 0.003);
          for (let j = 0; j < 6; j++)
            shell(
              "chrome",
              0.798 + j * 0.026,
              0.805 + j * 0.026,
              0.266,
              0.819,
              0.034,
            );
        }
        shell("lens", 0.008, 0.992, 0.028, 0.973, chevy ? 0.043 : 0.035, 0.014);
        continue;
      }
      lens("black", 0, 1, 0, 1, 0.012);
      if (end) {
        if (chevy) {
          // The late F-body has amber inboard of the two red segments
          // and a clear reversing strip in the middle. A continuous red
          // reflector runs below the three chambers.
          lens("tailRuby", 0.011, 0.992, 0.039, 0.962, 0.018, 0.006);
          lens("red", 0.03, 0.979, 0.061, 0.258, 0.023, 0.003);
          for (const [i, j, k, low] of [
            [0.035, 0.229, "amber", 0.291],
            [0.251, 0.468, "red", 0.504],
            [0.491, 0.696, "red", 0.28],
            [0.72, 0.979, "red", 0.216],
          ]) {
            lens(k, i, j, low, 0.922, 0.029, 0.008);
            for (let r = 0; r < 4; r++) {
              const h = low + ((r + 1) * (0.914 - low)) / 5;
              lens(k, i + 0.014, j - 0.014, h, h + 0.028, 0.04, 0.003);
            }
          }
          lens("disc", 0.256, 0.461, 0.269, 0.478, 0.043, 0.004);
          lens("lamp", 0.263, 0.45, 0.301, 0.451, 0.047, 0.003);
          for (let r = 0; r < 5; r++)
            lens(
              "chrome",
              0.284 + 0.035 * r,
              0.288 + 0.035 * r,
              0.31,
              0.442,
              0.051,
            );
          lens("lens", 0.01, 0.982, 0.014, 0.982, 0.054, 0.003);
        } else if (benz) {
          // C209 has two slim, tapered reversing and indicator bands, both
          // carried through the seam onto the rear quarter.
          lens("red", 0.009, 0.991, 0.03, 0.976, 0.016, 0.004);
          for (const y of [0.265, 0.57]) {
            lens("filter", 0.023, 0.883, y - 0.047, y + 0.183, 0.021);
            lens("disc", 0.041, 0.865, y - 0.018, y + 0.151, 0.024);
            lens("lamp", 0.057, 0.851, y + 0.006, y + 0.127, 0.028, 0.003);
            lens("chrome", 0.071, 0.803, y + 0.048, y + 0.062, 0.033, 0.002);
          }
          for (const y of [0.126, 0.455, 0.802, 0.879])
            lens("red", 0.034, 0.916, y, y + 0.029, 0.024, 0.005);
        }
      }
    }
    // A small die-cast emblem on each grille and boot.
    const badgeY = end ? (benz ? 0.825 : 0.746) : benz ? 0.718 : 0.74;
    const em = end ? 0.65 : 1;
    const badge = (k, points, r = 0.012, d = 0.047) =>
      stroke(
        k,
        points.map(([x, y]) => [x * em * dir, badgeY + y * em]),
        r * em,
        d,
      );
    if (id === "clk") {
      const w = (end ? 0.095 : 0.127) * em,
        r = w / yScale;
      ring(end ? "badge" : "black", 0, badgeY, w, r, 0.044);
      ring("alloy", 0, badgeY, w, r, 0.047, 0.885);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3;
        badge(
          "alloy",
          [
            [0, 0],
            [(Math.sin(a) * w) / em, (Math.cos(a) * w) / em / yScale],
          ],
          0.025,
          0.052,
        );
      }
    } else if (id === "camaro" && !end) {
      for (const [k, w, d] of [
        ["chrome", 0.039, 0.009],
        ["black", 0.035, 0.013],
      ]) {
        surface(k, 8, 3, (u, v) =>
          point(
            (u * 2 - 1) * (w * (0.018 + 0.982 * v)),
            badgeY - 0.062 + 0.131 * v,
            d,
          ),
        );
      }
      for (const [x, k] of [
        [-0.017, "red"],
        [0, "chrome"],
        [0.017, "anodised"],
      ])
        badge(
          k,
          [
            [x * 0.236, -0.025],
            [x * 1.1, 0.044],
          ],
          0.013,
          0.017,
        );
    }
  }
  box(
    "rubber",
    0,
    0.178,
    0,
    W * (chevy ? 1.35 : 1.473),
    0.081,
    L * (chevy ? 1.487 : 1.792),
  );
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
