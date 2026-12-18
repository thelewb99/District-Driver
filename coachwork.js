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
    mustang: [0.759, 0.876, 0.878, 0.837, 0.949, 0.93],
    camaro: [0.566, 0.786, 0.823, 0.791, 0.897, 0.863],
    crz: [0.703, 0.859, 0.876, 0.942, 1.075, 1.046],
    clk: [0.752, 0.861, 0.916, 0.913, 0.965, 0.946],
    rcz: [0.65, 0.844, 0.881, 0.943, 1.057, 1.013],
    406: [0.703, 0.812, 0.858, 0.851, 0.903, 0.939],
    laguna: [0.643, 0.841, 0.929, 0.967, 1.018, 0.999],
    mini: [0.782, 0.89, 0.929, 0.921, 0.956, 0.95],
    xk8: [0.582, 0.811, 0.843, 0.797, 0.899, 0.84],
    alpine: [0.588, 0.782, 0.826, 0.794, 0.901, 0.854],
    vantage: [0.606, 0.83, 0.833, 0.808, 0.949, 0.96],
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
      0.306, 0.47, 0.596, 0.706, 0.809, 0.605, 0.672, 0.092, 0.069, 0.183,
      0.146,
    ],
    camaro: [
      0.262, 0.457, 0.561, 0.672, 0.897, 0.61, 0.676, 0.074, 0.057, 0.328,
      0.207,
    ],
    crz: [
      0.247, 0.43, 0.548, 0.789, 0.949, 0.648, 0.693, 0.123, 0.064, 0.242,
      0.104,
    ],
    clk: [
      0.304, 0.456, 0.603, 0.782, 0.838, 0.634, 0.696, 0.085, 0.066, 0.201,
      0.163,
    ],
    rcz: [
      0.258, 0.427, 0.575, 0.726, 0.833, 0.589, 0.723, 0.103, 0.059, 0.277,
      0.202,
    ],
    406: [
      0.292, 0.472, 0.626, 0.762, 0.827, 0.618, 0.704, 0.086, 0.068, 0.231,
      0.123,
    ],
    laguna: [
      0.286, 0.455, 0.587, 0.803, 0.877, 0.584, 0.713, 0.091, 0.074, 0.328,
      0.192,
    ],
    mini: [
      0.26, 0.381, 0.64, 0.738, 0.82, 0.648, 0.798, 0.07, 0.049, 0.152, 0.108,
    ],
    xk8: [
      0.339, 0.492, 0.6, 0.739, 0.81, 0.643, 0.629, 0.098, 0.056, 0.342, 0.204,
    ],
    alpine: [
      0.281, 0.426, 0.56, 0.703, 0.868, 0.586, 0.684, 0.071, 0.073, 0.242,
      0.217,
    ],
    vantage: [
      0.342, 0.497, 0.608, 0.723, 0.896, 0.657, 0.653, 0.083, 0.068, 0.295,
      0.194,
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
  const french = is("406", "rcz", "laguna");
  const profile = [
    [
      0,
      nose,
      id === "alpine"
        ? 0.799
        : id === "406"
          ? 0.893
          : id === "rcz"
            ? 0.858
            : id === "laguna"
              ? 0.867
              : 0.838,
    ],
    [
      0.059,
      lerp(nose, haunch, id === "406" ? 0.412 : french ? 0.424 : 0.522),
      0.94,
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
      0.945,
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
    Math.abs(x) ** (id === "406" ? 3.45 : french ? 2.93 : 2.85) *
      (rearCurve * Math.max(0, (t - 0.841) / 0.159) ** 1.69 -
        frontCurve * Math.max(0, 1 - t / 0.163) ** 1.58);
  const edge = (t) => width(t) * (mini ? 0.966 : french ? 0.919 : 0.937);
  const sill = m.skirts ? 0.116 : mini ? 0.164 : 0.146;
  const arch = R + (french ? 0.024 : 0.028);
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
      flank *
      (mini ? 0.034 : french ? 0.081 : 0.063) *
      Math.exp(-Math.max(h, 0) / (french ? 0.08 : 0.057));
    const shoulderLine = (sharp ? 0.014 : 0.009) * bell((h - 0.095) / 0.043);
    const edgeRoll = unit((0.111 - t) / 0.111) + unit((t - 0.889) / 0.111);
    const creaseMask = bell((y - 0.48) / 0.039) * edgeRoll;
    const middle =
      cut *
      (crease ? 0.036 : 0.018) *
      bell((v - 0.37 + 0.17 * (t - 0.49)) / 0.28);
    const bottom =
      (french ? 0.056 : 0.066) * (1 - v) ** (french ? 3.7 : 6) -
      0.007 * bell((v - 0.12) / 0.058);
    const character = sharp ? 0.005 * bell((h - 0.177) / 0.031) : 0;
    const scallop =
      id === "alpine"
        ? -0.064 * bell((v - 0.44) / 0.164) * bell((t - 0.542) / 0.163) +
          0.018 * bell((v - 0.62) / 0.09)
        : id === "rcz"
          ? 0.051 * bell((t - 0.79) / 0.121) * bell((h - 0.112) / 0.102) -
            0.022 * bell((t - 0.41) / 0.15) * bell((v - 0.34) / 0.183)
          : id === "laguna"
            ? 0.012 * bell((h - 0.128) / 0.075) -
              0.021 * bell((v - 0.328 - 0.184 * (t - 0.41)) / 0.126) * cut
            : 0.009 * bell((h - 0.082) / 0.038);
    return (
      flank +
      scallop * unit(h / 0.064) +
      f -
      top -
      middle -
      bottom +
      shoulderLine -
      character +
      (french ? 0.001 : 0.013) * creaseMask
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
    const creaseWidth = is("camaro", "xk8", "mustang") ? 0.43 : 0.65;
    const ridge =
      bell((abs - creaseWidth) / 0.079) -
      0.73 * bell((abs - creaseWidth + 0.104) / 0.074);
    const hump = is("camaro", "mustang", "xk8")
      ? 0.035
      : id === "alpine"
        ? 0.025
        : 0.009;
    const rise = (1 - x * x) * (0.037 + (front && m.hood ? 0.033 * bonnet : 0));
    const curves = front
      ? bonnet *
        (id === "alpine"
          ? 0.064 * bell((abs - 0.73) / 0.159) +
            0.021 * bell(x / 0.112) -
            0.017 * bell((abs - 0.39) / 0.175)
          : id === "rcz"
            ? 0.037 * bell((abs - 0.775) / 0.165) + 0.021 * bell(x / 0.395)
            : id === "406"
              ? 0.009 * ridge + 0.014 * bell(x / 0.538)
              : (id === "laguna" ? 0.014 : 0.031) *
                  bell((abs - 0.576) / 0.108) +
                0.025 * bell(x / 0.433))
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
      lerp(belt(foot), height - dip, 0.268),
      edge(foot) * 0.938,
    ],
    [header, height - dip, W * breadth],
    [peak, height - 0.037, W * (breadth - 0.019)],
    [roofEnd, height - backDip, W * breadth],
    [
      lerp(roofEnd, rearFoot, 0.68),
      lerp(
        height - backDip,
        belt(rearFoot),
        mini ? 0.56 : id === "laguna" ? 0.71 : id === "rcz" ? 0.529 : 0.641,
      ),
      W * lerp(breadth, 0.91, 0.615),
    ],
    [rearFoot, belt(rearFoot), edge(rearFoot)],
  ];
  if (french) {
    const templates = {
      laguna: [
        [0.286, belt(foot), edge(foot)],
        [0.341, 1.081, 0.741],
        [0.426, 1.259, 0.668],
        [0.482, 1.327, 0.632],
        [0.54, 1.357, 0.617],
        [0.597, 1.33, 0.618],
        [0.695, 1.209, 0.647],
        [0.811, 1.064, 0.733],
        [0.877, belt(rearFoot), edge(rearFoot)],
      ],
      rcz: [
        [0.258, belt(foot), edge(foot)],
        [0.323, 1.03, 0.761],
        [0.422, 1.241, 0.677],
        [0.473, 1.302, 0.66],
        [0.523, 1.313, 0.645],
        [0.597, 1.272, 0.652],
        [0.699, 1.143, 0.693],
        [0.808, 1.068, 0.765],
        [0.833, belt(rearFoot), edge(rearFoot)],
      ],
      406: [
        [0.292, belt(foot), edge(foot)],
        [0.326, 0.948, 0.764],
        [0.451, 1.232, 0.639],
        [0.505, 1.297, 0.624],
        [0.559, 1.316, 0.62],
        [0.635, 1.279, 0.625],
        [0.714, 1.141, 0.672],
        [0.827, belt(rearFoot), edge(rearFoot)],
      ],
    };
    cabin.splice(0, cabin.length, ...templates[id]);
  }
  const cabinY = section(cabin, 1),
    cabinX = section(cabin, 2);
  const archTrim = id === "rcz" ? "chrome" : mini ? roofMat : "body";
  const cabinPoint = (t, x, d = 0) => {
    const k = 1 - x * x;
    const h = cabinY(t);
    const fall = unit((t - foot) / 0.117) * unit((rearFoot - t) / 0.126);
    const bubble =
      id === "rcz"
        ? fall *
          (0.022 * bell((Math.abs(x) - 0.51) / 0.315) - 0.038 * bell(x / 0.29))
        : 0;
    const curve =
      0.079 * bell((t - header) / 0.136) - 0.104 * bell((t - roofEnd) / 0.151);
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
    ]) {
      // Explicit tangent stations at both tyre cutouts keep the lip continuous.
      const knots = [
        a,
        ...(french
          ? axles
              .flatMap((z0) =>
                [-arch - 0.029, -arch, arch, arch + 0.029].map((x) =>
                  station(z0 + x),
                ),
              )
              .filter((t) => t > a && t < b)
              .sort((a, b) => a - b)
          : []),
        b,
      ];
      for (let j = 1; j < knots.length; j++) {
        const l = knots[j - 1],
          r = knots[j];
        surface(
          k,
          french ? Math.max(4, Math.ceil(170 * (r - l))) : n,
          french ? 20 : 15,
          (u, v) =>
            side(lerp(l, r, french ? 0.5 - 0.5 * Math.cos(PI * u) : u), v, s),
        );
      }
    }
    for (const axle of axles) {
      const opening = (u, v) => {
        const phi = PI * u,
          r =
            arch +
            v *
              (mini
                ? 0.057
                : id === "rcz"
                  ? 0.051
                  : id === "laguna"
                    ? 0.046
                    : 0.03);
        const t = station(axle + r * Math.cos(phi)),
          y = axleHeight + r * Math.sin(phi);
        return sideAt(
          t,
          y,
          s,
          0.002 + (mini ? 0.013 : 0.007) * Math.sin(v * PI) + 0.009 * (1 - v),
        );
      };
      if (!m.fenders) surface(mini ? "rubber" : "fenders", 52, 6, opening);
      if (french)
        for (const end of [0, 1])
          surface("fenders", 8, 6, (u, v) => {
            const p = opening(end, v);
            p[1] = lerp(p[1], sill, u);
            p[0] -= s * 0.018 * u ** 4;
            return p;
          });
      surface("rubber", 44, 1, (u, v) => {
        const p = opening(u, 0);
        p[0] -= s * v * 0.13;
        return p;
      });
    }
    // Rocker, sill, shut lines and handle follow each individual body.
    const lo = station(axles[0] - arch - 0.044),
      hi = station(axles[1] + arch + 0.044);
    if (id === "alpine") {
      // A110 scallop rises into the rear haunch.
      surface("body", 36, 5, (u, v) => {
        const t = lerp(lo, hi, u),
          y = sill + 0.156 + 0.27 * u ** 3 + 0.074 * v;
        return sideAt(
          t,
          y,
          s,
          0.004 + 0.026 * Math.sin(PI * v) * Math.sin(PI * u),
        );
      });
      for (let j = 0; j < 3; j++)
        surface(["anodised", "lamp", "red"][j], 3, 3, (u, v) =>
          sideCabin(0.61 + 0.009 * (j + u), 0.16 + 0.076 * v, s, 0.02),
        );
    }
    if (id === "laguna") {
      // Long sculpted flank, from behind the front wheel to the rear haunch.
      surface("body", 31, 5, (u, v) => {
        const t = lerp(lo, hi, u);
        const rise = 0.167 + 0.018 * u + 0.036 * u ** 4;
        const p = sideAt(
          t,
          sill + rise + v * 0.054,
          s,
          0.003 + 0.013 * Math.sin(PI * v) * Math.sin(PI * u),
        );
        return p;
      });
      surface("rubber", 38, 5, (u, v) =>
        sideAt(
          lerp(lo, hi, u),
          sill + 0.04 + 0.056 * v,
          s,
          0.008 + 0.024 * Math.sin(v * PI),
        ),
      );
    }
    if (id === "rcz") {
      // Keel beneath the swept shoulder, deeper as it meets the haunch.
      surface("body", 32, 6, (u, v) => {
        const t = lerp(lo + 0.013, hi, u);
        const y = sill + 0.199 - 0.023 * u + 0.052 * u ** 3 + 0.085 * v;
        return sideAt(
          t,
          y,
          s,
          0.002 + 0.025 * Math.sin(v * PI) * Math.sin(u * PI),
        );
      });
    }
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
        ? door -
          0.022 * (1 - v) ** 5 +
          (id === "rcz" ? -0.047 * (1 - v) : 0.009 * Math.sin(v * PI))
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
      const t0 = Math.min(0.876, ra + 0.069);
      const mid = Math.max(bottom(t0) + 0.087, belt(t0) - 0.116);
      surface(mini ? "chrome" : "rubber", 28, 2, (u, v) => {
        const phi = 2 * PI * u;
        const r = mini ? 0.063 + v * 0.014 : 0.066 + 0.004 * v;
        const t = t0 + (r * Math.cos(phi)) / (2 * L);
        return sideAt(t, mid + r * Math.sin(phi), s, 0.005);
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
    if (is("406", "clk", "xk8")) {
      const mid = lerp(waist, sill, 0.478);
      surface(id === "406" ? "rubber" : "body", 40, 6, (u, v) =>
        sideAt(
          lerp(lo, hi, u),
          mid + v * (id === "406" ? 0.045 : 0.034),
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
      const a = scoop ? 0.231 : aston ? 0.149 : 0.134;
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
      surface(broad || mini ? "black" : "lamp", 20, 6, (u, v) =>
        vent(u, v, 0.008),
      );
      if (broad || mini)
        surface(aston || mini ? "chrome" : "body", 20, 2, (u, v) =>
          vent(u, 0.47 + v * 0.138, 0.014),
        );
    }
    // Glazing sits in a recessed, model-specific aperture with a rubber seal.
    if (!french)
      surface("body", 42, 6, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), v, s),
      );
    const edgePt = (u, v, d = 0, panel = 0) => {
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
        (id === "rcz" ? 0.109 * unit((u - 0.576) / 0.074) : 0) +
          pad +
          (id === "crz"
            ? 0.47
            : mini
              ? 0
              : id === "laguna"
                ? 0.05
                : id === "rcz"
                  ? 0.115
                  : 0.07) *
            u ** 4,
      );
      const top = Math.max(
        bottom,
        1 - pad - (id === "mustang" ? 0.107 : 0) * u ** 6,
      );
      const upper = bottom + (top - bottom) * cap ** 0.61;
      const y =
        panel < 0
          ? bottom * v
          : panel > 0
            ? lerp(upper, 1, v)
            : bottom + v * (top - bottom) * cap ** 0.61;
      return sideCabin(t, y, s, d);
    };
    if (french) {
      // Real openings for the transparent cabin glass. The body, glass and
      // reveal all use the very same edge samples, even at the pointed tips.
      for (const panel of [-1, 1]) {
        surface("body", 52, 5, (u, v) => edgePt(u, v, 0, panel));
        surface("black", 52, 1, (u, v) =>
          edgePt(u, panel > 0 ? 1 : 0, 0.009 * v),
        );
      }
      for (const [a, b] of [
        [foot, foot + 0.019],
        [last, rearFoot],
      ])
        surface("body", 14, 8, (u, v) => sideCabin(lerp(a, b, u), v, s));
    } else surface("black", 52, 7, (u, v) => edgePt(u, v, 0.005));
    surface("glass", 52, 7, (u, v) => edgePt(u, v, 0.009));
    for (const y of [0, 0.965])
      surface(sideTrim, 52, 1, (u, v) => edgePt(u, y + 0.035 * v, 0.012));
    if (id === "rcz") {
      surface("black", 5, 16, (u, v) =>
        edgePt(0.642 + 0.033 * u + 0.071 * v, v, 0.017),
      );
    } else {
      const post = (door - foot - 0.019) / (last - foot - 0.019);
      surface("black", 3, 12, (u, v) =>
        edgePt(
          post +
            (id === "406" ? 0.04 : id === "laguna" ? 0.012 : 0.017) * u +
            (id === "laguna" ? 0.061 * v - 0.027 : 0) -
            (id === "alpine" ? 0.017 : 0.048) * v,
          v,
          0.014,
        ),
      );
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
    if (id === "mini")
      surface(roofMat, 26, 4, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), 0.888 + 0.112 * v, s, 0.005),
      );
    if (id === "rcz") {
      // Aluminium roof bows sit proud of both side glass and quarter panel.
      surface("disc", 54, 6, (u, v) => {
        const t = lerp(foot, rearFoot, u);
        return sideCabin(
          t,
          0.774 + 0.226 * v,
          s,
          0.016 + 0.007 * Math.sin(PI * v),
        );
      });
      surface("chrome", 57, 2, (u, v) =>
        sideCabin(lerp(foot, rearFoot, u), 0.886 + 0.029 * v, s, 0.024),
      );
    }
    // Bonnet and boot panel lines, placed above their surface to avoid flicker.
    for (const [a, b, x] of [
      [0.024, foot, 0.8],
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
      if (french && k === "black")
        p[1] -=
          0.415 * unit(u * 6) * unit((1 - u) * 5) * (1 - (2 * v - 1) ** 8);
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
      const cap = 0.011 + 0.034 * (1 - x * x);
      const p = cabinPoint(roofEnd - 0.017 + v * cap, x, 0.005);
      p[1] += 0.023 * Math.sin(PI * v);
      p[2] -= 0.087 * v;
      return p;
    });
    surface("rubber", 32, 4, (u, v) => {
      const x = 2 * u - 1;
      const p = cabinPoint(
        roofEnd - 0.006 + 0.034 * (1 - x * x),
        x,
        0.004 - 0.017 * v,
      );
      p[2] -= 0.087 - 0.114 * v;
      return p;
    });
  }
  if (is("vantage", "rcz") && !m.spoiler) {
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
      for (const side of sides) {
        surface("rubber", 12, 6, (u, v) => {
          const p = top(
            0.957 + 0.008 * Math.sin(PI * 2 * u),
            side * (0.41 + 0.024 * Math.cos(PI * 2 * u)),
          );
          p[1] += 0.047 * v;
          return p;
        });
      }
    if (!high)
      surface("body", 46, 8, (u, v) => {
        const p = top(0.943 + 0.045 * v, (u * 2 - 1) * 0.725);
        p[1] += 0.033 + 0.046 * v - 0.013 * (2 * u - 1) ** 2;
        return p;
      });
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
    surface(id === "406" ? "body" : "rubber", 22, 2, (u, v) =>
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
        [0.41, 0.68, 0.86],
        [0.54, 0.67, 0.91],
        [0.92, 0.71, 0.96],
        [0.99, 0.81, 0.94],
      ],
      [
        [0.31, 0.61, 0.83],
        [0.91, 0.57, 0.88],
      ],
      [0.375, 0.391, 0.638, 0.947],
    ],
    camaro: [
      [
        [0.34, 0.82, 0.85],
        [0.51, 0.74, 1.15],
        [0.75, 0.73, 1.22],
        [0.97, 0.94, 1.09],
      ],
      [
        [0.18, 0.59, 0.81],
        [0.58, 0.54, 0.89],
        [0.95, 0.63, 0.83],
      ],
      [0.61, 0.54, 0.19, 0.5],
    ],
    crz: [
      [
        [0.44, 0.73, 0.8],
        [0.61, 0.74, 0.99],
        [0.85, 0.85, 1.26],
        [0.97, 1.12, 1.37],
      ],
      [
        [0.48, 0.71, 0.77],
        [0.84, 0.65, 0.93],
        [0.98, 0.52, 0.98],
      ],
      [0.66, 0.48, 0.14, 0.71],
    ],
    clk: [
      null,
      [
        [0.43, 0.57, 0.64],
        [0.64, 0.56, 0.78],
        [0.96, 0.54, 0.91],
      ],
      [0.346, 0.411, 0.493, 0.975],
    ],
    rcz: [
      [
        [0.302, 0.763, 0.771],
        [0.439, 0.729, 0.901],
        [0.608, 0.752, 1.008],
        [0.759, 0.827, 1.219],
        [0.886, 1.11, 1.444],
        [0.941, 1.549, 1.562],
      ],
      [
        [0.487, 0.618, 0.629],
        [0.551, 0.611, 0.712],
        [0.696, 0.61, 0.846],
        [0.84, 0.612, 0.894],
        [1, 0.648, 0.909],
      ],
      [0.538, 0.783, 0.109, 0.684],
    ],
    406: [
      [
        [0.336, 0.683, 0.694],
        [0.414, 0.671, 0.814],
        [0.68, 0.652, 0.862],
        [0.9, 0.696, 0.903],
        [0.997, 0.836, 0.855],
      ],
      [
        [0.425, 0.599, 0.61],
        [0.466, 0.591, 0.67],
        [0.621, 0.586, 0.808],
        [0.744, 0.584, 0.849],
        [0.89, 0.587, 0.853],
        [1, 0.64, 0.824],
      ],
      [0.573, 0.467, 0.136, 0.398],
    ],
    laguna: [
      [
        [0.356, 0.735, 0.747],
        [0.517, 0.739, 0.954],
        [0.766, 0.857, 1.134],
        [0.934, 1.079, 1.354],
        [0.97, 1.363, 1.379],
      ],
      [
        [0.322, 0.675, 0.683],
        [0.341, 0.668, 0.729],
        [0.383, 0.665, 0.797],
        [0.425, 0.664, 0.804],
        [0.627, 0.668, 0.815],
        [0.779, 0.675, 0.827],
        [1, 0.688, 0.828],
      ],
      [0.664, 0.851, 0.167, 0.582],
    ],
    mini: [
      null,
      [
        [0.72, 0.48, 0.8],
        [0.84, 0.43, 0.87],
        [0.98, 0.53, 0.83],
      ],
      [0.468, 0.54, 0.5, 0.86],
    ],
    xk8: [
      [
        [0.378, 0.841, 0.897],
        [0.538, 0.712, 1.067],
        [0.755, 0.738, 1.115],
        [0.94, 0.91, 0.96],
      ],
      [
        [0.38, 0.68, 0.74],
        [0.73, 0.58, 0.89],
        [0.97, 0.63, 0.81],
      ],
      [0.48, 0.5, 0.24, 0.62],
    ],
    alpine: [
      null,
      [
        [0.27, 0.68, 0.77],
        [0.52, 0.62, 0.87],
        [0.72, 0.7, 0.81],
        [0.96, 0.71, 0.93],
      ],
      [0.503, 0.564, 0.114, 0.47],
    ],
    vantage: [
      [
        [0.38, 0.85, 0.89],
        [0.54, 0.72, 1.06],
        [0.83, 0.78, 1.27],
        [0.97, 1.15, 1.31],
      ],
      [
        [0.24, 0.71, 0.76],
        [0.62, 0.63, 0.84],
        [0.96, 0.72, 0.94],
      ],
      [0.492, 0.524, 0.419, 0.856],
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
    const plateCentre = id === "406" ? 0.354 : id === "laguna" ? 0.362 : 0.421;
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
      const bow = end
        ? 0.022
        : french
          ? 0.029
          : is("clk", "vantage")
            ? 0.039
            : 0.048;
      const recess = (end ? 0.019 : 0.032) * bell((v - 0.51) / 0.118);
      const chin = end
        ? 0.026 * bell((v - 0.316) / 0.25)
        : id === "406"
          ? 0.043 * bell((v - 0.543) / 0.112)
          : id === "alpine"
            ? 0.049 * bell((v - 0.141) / 0.117)
            : 0.055 * bell((v - 0.175) / 0.197);
      const wave =
        (bow + n * 0.035) * (1 - v ** 4) +
        (french ? -0.67 : 0.38) * recess +
        chin * Math.sin(v * PI);
      // Form a recessed backplate pocket in the actual bumper surface.
      if (french && end) {
        const r = v - plateCentre;
        const corner = Math.max(0, Math.abs(r) - 0.073);
        const side = 0.44 + 0.24 * r - 10 * corner * corner;
        d -=
          0.035 *
          unit((side - Math.abs(x)) / 0.055) *
          unit((0.123 - Math.abs(r)) / 0.035);
      }
      return [
        x * sideX(end, y),
        y + f * 0.037 * v + d * 0.453 * v ** 7,
        sweep(end, x) +
          dir *
            (d +
              wave * f +
              (french
                ? (end
                    ? 0.044 * bell((v - 0.421) / 0.18)
                    : id === "406"
                      ? 0.031 * bell((v - 0.59) / 0.103)
                      : id === "laguna"
                        ? 0.053 * bell((v - 0.62) / 0.121)
                        : 0.029 * bell((v - 0.705) / 0.096)) * f
                : 0)),
      ];
    }
    surface(bodyKey, french ? 72 : 44, french ? (end ? 56 : 36) : 24, (u, v) =>
      point(2 * u - 1, v),
    );
    // The pressed bumper channel and moulded valance turn into the sill.
    const grooveY =
      id === "406"
        ? lerp(waist, sill, 0.478)
        : end
          ? id === "crz"
            ? 0.48
            : 0.526
          : 0.483;
    for (const s of sides) {
      const wheel = end ? axles[1] - arch - 0.036 : axles[0] + arch + 0.036;
      surface(id === "406" ? "body" : "rubber", 22, 2, (u, v) => {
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
    // Cut metal letters, laid out in bumper coordinates. Reverse the
    // horizontal axis at the back so both plates read the same way.
    function lettering(word, x, y, pitch, height, weight, k, d) {
      const paths = {
        0: "10 30 41 45 36 16 05 01 10",
        4: "30 36 02 42",
        6: "45 36 16 05 01 10 30 41 42 33 03",
        A: "00 16 36 40/03 43",
        C: "45 36 16 05 01 10 30 41",
        D: "00 06 26 44 42 20 00",
        E: "46 06 00 40/03 33",
        G: "45 36 16 05 01 10 40 43 23",
        L: "06 00 40",
        N: "00 06 40 46",
        O: "10 30 41 45 36 16 05 01 10",
        P: "00 06 36 45 44 33 03",
        R: "00 06 36 45 44 33 03/23 40",
        T: "06 46/26 20",
        U: "06 01 10 30 41 46",
        Z: "06 46 00 40",
      };
      [...word].forEach((letter, i) => {
        if (letter === " ") return;
        const cx = x + (i - (word.length - 1) / 2) * pitch;
        for (const path of paths[letter].split("/")) {
          const xy = path
            .split(" ")
            .map(([a, b]) => [
              dir * (cx + (Number(a) - 2) * pitch * 0.169),
              y + (Number(b) / 6 - 0.5) * height,
            ]);
          stroke(k, xy, weight, d);
        }
      });
    }
    function registration(y, dy, d) {
      lettering(
        id === "406" ? "DD 406" : id === "rcz" ? "DD RCZ" : "DD LAG",
        0,
        y,
        0.093,
        dy * 1.28,
        0.014,
        "black",
        d,
      );
    }
    function roundLamp(x, y, w, r, tilt = 0, depth = 0.012) {
      for (const [k, mul, d, inner, crown] of [
        ["rubber", 1.06, 0, 0, 0],
        ["chrome", 1, 0.005, 0.78, 0.002],
        ["black", 0.88, 0.011, 0, 0.008],
        ["disc", 0.771, 0.014, 0, 0.014],
        ["lamp", 0.733, 0.02, 0.879, 0.013],
        ["rubber", 0.543, 0.028, 0, 0.008],
        ["chrome", 0.438, 0.035, 0.78, 0.007],
        ["lamp", 0.346, 0.039, 0, 0.008],
      ])
        ring(k, x, y, w * mul, r * mul, d + depth, inner, crown, tilt);
    }
    if (!end) {
      const [lo, hi, b, t] = intake;
      if (id === "406") {
        // Pronounced Pininfarina bumper line above the low-set grille.
        const mark = (grooveY - sill) / h;
        insert("body", 0, 0.998, 0.998, mark, mark + 0.043, 0.01, 0.039);
      }
      const bright = is("xk8", "mini", "clk", "vantage", "laguna");
      const shade = bright ? "chrome" : "rubber";
      const round = id === "xk8" ? 0.459 : id === "vantage" ? 0.244 : 0.138;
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
        {
          laguna: 4,
          rcz: 8,
          406: 2,
          clk: 3,
          vantage: 7,
          mini: 3,
          camaro: 2,
          xk8: 6,
        }[id] || 5;
      for (let i = 1; i <= bars; i++) {
        const v = i / (bars + 1),
          w =
            lerp(lo, hi, v) * (id === "xk8" ? 0.884 : 0.953) -
            (id === "vantage" ? 0.069 * bell((v - 0.714) / 0.194) : 0);
        const y = lerp(b, t, v);
        insert(
          is("clk", "vantage", "laguna")
            ? "chrome"
            : id === "xk8"
              ? "disc"
              : "ceramic",
          0,
          w,
          w,
          y,
          y + (id === "clk" ? 0.024 : 0.011),
          0.024,
        );
      }
      if (b > 0.3) {
        const lower = mini ? 0.553 : id === "vantage" ? 0.419 : 0.657;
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
      if (id === "406") {
        insert("front", 0, 0.946, 0.963, 0.575, 0.615, 0.019, 0.03);
        insert("front", 0, 0.938, 0.968, 0.464, 0.541, 0.009, 0.061);
        insert("black", 0, 0.356, 0.387, 0.673, 0.766, 0.014);
        insert("chrome", 0, 0.321, 0.358, 0.764, 0.774, 0.019);
        insert("body", 0, 0.086, 0.063, 0.693, 0.866, 0.023);
        for (const s of sides) {
          insert("front", s * 0.798, 0.146, 0.159, 0.188, 0.358, 0.016);
          insert("chrome", s * 0.798, 0.098, 0.132, 0.194, 0.333, 0.023);
          insert("disc", s * 0.798, 0.107, 0.125, 0.215, 0.332, 0.028);
          for (let j = -5; j <= 5; j++)
            insert(
              "lamp",
              s * (0.798 + 0.018 * j),
              0.004,
              0.004,
              0.224,
              0.32,
              0.035,
            );
        }
      }
      if (id === "rcz") {
        for (const s of sides) {
          insert("black", s * 0.834, 0.106, 0.084, 0.127, 0.335, 0.016);
          insert("chrome", s * 0.834, 0.081, 0.076, 0.16, 0.274, 0.025);
          insert("lamp", s * 0.834, 0.073, 0.063, 0.174, 0.251, 0.03);
        }
        insert("chrome", 0, 0.738, 0.755, 0.611, 0.639, 0.034);
        insert("black", 0, 0.651, 0.706, 0.27, 0.472, 0.034);
        insert("black", 0, 0.357, 0.359, 0.264, 0.479, 0.035);
        for (const s of sides) {
          roundLamp(s * 0.833, 0.217, 0.056, 0.073, 0.04 * s, 0.022);
          surface("body", 31, 4, (u, v) =>
            point(
              s * (0.583 + 0.39 * u),
              0.102 + 0.37 * u + 0.041 * v,
              0.007 + 0.019 * Math.sin(PI * v) * Math.sin(PI * u),
            ),
          );
        }
        insert("rubber", 0, 0.348, 0.358, 0.257, 0.484, 0.037);
        for (let j = -8; j <= 8; j++)
          insert("ceramic", j * 0.063, 0.004, 0.004, 0.157, 0.61, 0.019);
      }
      if (id === "laguna") {
        insert("black", 0, 0.357, 0.425, 0.746, 0.812, 0.012);
        for (let i = -6; i <= 6; i++)
          surface("disc", 3, 8, (u, v) =>
            point(
              (i + 0.088 * u) * (0.098 + 0.026 * v),
              0.191 + 0.369 * v,
              0.024,
            ),
          );
        for (const s of sides)
          surface("rubber", 36, 4, (u, v) =>
            point(s * u, 0.017 + 0.122 * v, 0.008 + 0.021 * Math.sin(PI * v)),
          );
      }
      if (id === "alpine") {
        for (const s of sides) {
          insert("rubber", s * 0.776, 0.16, 0.135, 0.049, 0.574, 0.016);
          insert("black", s * 0.776, 0.126, 0.114, 0.107, 0.526, 0.021);
          insert("body", s * 0.606, 0.045, 0.032, 0.073, 0.522, 0.024);
        }
        insert("chrome", 0, 0.512, 0.52, 0.466, 0.492, 0.022);
      }

      if (french) {
        const cy = id === "406" ? 0.491 : id === "laguna" ? 0.637 : 0.371;
        const w = 0.259 / (W * 0.865),
          h = 0.053 / (nose - sill);
        insert(
          "black",
          0,
          w + 0.013,
          w + 0.013,
          cy - h - 0.016,
          cy + h + 0.016,
          0.049,
          0.022,
        );
        insert("lamp", 0, w, w, cy - h, cy + h, 0.054, 0.022);
        registration(cy, h, 0.061);
      }
      if (mini && !m.hood) {
        insert("body", 0, 0.238, 0.202, 1.123, 1.332, 0.01);
        insert("black", 0, 0.189, 0.166, 1.175, 1.254, 0.024);
      }
      if (id === "mustang") {
        if (!m.hood) insert("hood", 0, 0.242, 0.202, 1.685, 2.18, 0.03);
        if (!m.hood) insert("black", 0, 0.221, 0.193, 1.692, 1.793, 0.042);
        for (const s of sides)
          ring("lamp", s * 0.286, 0.727, 0.067, 0.075, 0.032, 0, 0.009);
      }
      for (const s of sides) {
        const x = s * (id === "rcz" ? 0.834 : 0.817);
        const large = id === "alpine",
          fog = is("406", "camaro", "xk8", "mini", "clk", "crz", "mustang");
        const size = id === "vantage" ? 0.174 : 0.119;
        if (!is("vantage", "laguna", "mini", "xk8", "406", "rcz")) {
          insert(
            "rubber",
            x,
            size + 0.013,
            size - 0.003,
            0.1,
            large ? 0.591 : 0.331,
            0.008,
          );
          insert(
            "black",
            x,
            size,
            size - 0.024,
            0.123,
            large ? 0.574 : 0.314,
            0.014,
          );
        }
        if (fog && id !== "406") {
          const lampY = is("xk8", "mini") ? 0.313 : 0.221;
          ring("rubber", x, lampY, 0.075, 0.087, 0.021);
          ring("chrome", x, lampY, 0.061, 0.068, 0.025);
          ring("lamp", x, lampY, 0.048, 0.054, 0.03, 0, 0.009);
        }
        if (large)
          stroke(
            "lamp",
            [
              [x - 0.078 * s, 0.148],
              [x + 0.061 * s, 0.16],
              [x + 0.079 * s, large ? 0.413 : 0.227],
            ],
            0.019,
            0.022,
          );
        if (is("vantage"))
          insert("black", s * 0.761, 0.124, 0.117, 0.172, 0.223, 0.01);
      }
      surface(m.front ? "splitter" : "rubber", 44, 4, (u, v) =>
        point(
          (u * 2 - 1) * 0.979,
          0.021 + 0.042 * v,
          0.016 + 0.016 * Math.sin(v * PI),
        ),
      );
    } else {
      if (id === "406") {
        for (const sign of sides) {
          stroke(
            "black",
            [
              [0, 0.595],
              [sign * 0.435, 0.596],
            ],
            0.007,
            0.008,
          );
          stroke(
            "black",
            [
              [sign * 0.662, 0.828],
              [sign * 0.725, 1.022],
            ],
            0.006,
            0.007,
          );
        }
      }
      const ridge =
        id === "406"
          ? 0.505
          : id === "laguna"
            ? 0.163
            : id === "crz"
              ? 0.327
              : is("rcz", "mini")
                ? 0.521
                : 0.407;
      surface("rear", french ? 72 : 36, 5, (u, v) => {
        const x = 0.979 * (2 * u - 1);
        const cut =
          id === "laguna"
            ? 1 - x * x
            : french
              ? unit((Math.abs(x) - 0.43) / 0.16) *
                unit((0.979 - Math.abs(x)) / 0.08)
              : Math.min(1, Math.abs(3 * x));
        const dip =
          id === "rcz" ? 0.085 * bell((Math.abs(x) - 0.44) / 0.14) : 0;
        return point(
          x,
          ridge + 0.057 * v + 0.031 * x * x - dip,
          french
            ? (0.001 + 0.011 * Math.sin(PI * v)) * cut - 0.003
            : 0.003 + 0.012 * Math.sin(PI * v) * cut,
        );
      });
      if (id === "crz") {
        insert("black", 0, 0.672, 0.776, 0.755, 0.982);
        insert("glass", 0, 0.641, 0.745, 0.783, 0.956, 0.013);
        insert("rubber", 0, 0.764, 0.806, 0.938, 0.992, 0.024);
      }
      if (id === "camaro") insert("black", 0, 0.81, 0.834, 0.536, 0.875, 0.007);
      // Registration panel, bezel and stamped DRAG DISTRICT initials.
      const plateY =
        {
          clk: 0.598,
          laguna: 0.362,
          rcz: 0.421,
          mini: 0.426,
          crz: 0.44,
          406: 0.354,
          alpine: 0.414,
          xk8: 0.507,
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
      if (french) registration(plateY, dy, 0.022);
      else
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
      if (id === "alpine") {
        for (const s of sides)
          insert("black", s * 0.704, 0.16, 0.146, 0.194, 0.289, 0.018);
      }
      if (is("406", "rcz")) {
        const y = id === "406" ? 0.865 : 0.81;
        lettering(
          "PEUGEOT",
          id === "406" ? -0.504 : -0.39,
          y,
          0.034,
          0.029,
          0.0064,
          "chrome",
          0.012,
        );
        lettering(
          id === "406" ? "406" : "RCZ",
          id === "406" ? 0.499 : 0.411,
          y,
          0.036,
          0.036,
          0.008,
          "chrome",
          0.012,
        );
      }
      if (id === "laguna") {
        lettering("LAGUNA", 0, 0.595, 0.082, 0.037, 0.007, "chrome", 0.016);
        for (const s of sides)
          stroke(
            "black",
            [
              [0, 0.524],
              [s * 0.449, 0.524],
              [s * 0.519, 0.541],
              [s * 0.563, 0.585],
              [s * 0.605, 0.674],
              [s * 0.663, 0.817],
              [s * 0.724, 1.011],
            ],
            0.0065,
            0.012,
          );
      }
      const diff =
        id === "alpine"
          ? 0.276
          : id === "rcz"
            ? 0.226
            : id === "laguna"
              ? 0.185
              : 0.103;
      if (id === "rcz") {
        insert("black", 0, 0.832, 0.724, 0, 0.219, 0.015, 0.055);
        insert("red", 0, 0.267, 0.26, 0.903, 0.928, 0.015);
        insert("rubber", 0, 0.207, 0.238, 0.107, 0.189, 0.025);
        insert("red", 0, 0.076, 0.081, 0.123, 0.172, 0.033);
        for (const s of sides) {
          insert("disc", s * 0.13, 0.043, 0.058, 0.123, 0.17, 0.031);
          for (const x of [0.477, 0.886])
            ring("rubber", x * s, 0.282, 0.012, 0.011, 0.01, 0.67);
        }
        for (const s of sides)
          stroke(
            "rubber",
            [
              [0, 0.611],
              [s * 0.42, 0.611],
              [s * 0.579, 0.854],
              [s * 0.65, 0.959],
            ],
            0.004,
            0.014,
          );
      } else if (id === "laguna") {
        insert("rubber", 0, 0.982, 0.882, 0, 0.169, 0.012, 0.081);
        insert("black", 0, 0.541, 0.55, 0.005, 0.096, 0.023);
        insert("disc", 0, 0.645, 0.661, 0.091, 0.099, 0.025);
        for (const s of sides) {
          insert("red", s * 0.764, 0.088, 0.086, 0.116, 0.143, 0.023);
          insert("rubber", s * 0.333, 0.025, 0.011, 0.001, 0.089, 0.027);
          ring("black", s * 0.721, 0.061, 0.098, 0.051, 0.023);
        }
      } else if (id !== "406") insert("rubber", 0, 0.912, 0.79, 0, diff, 0.012);
      else insert("rear", 0, 0.994, 0.992, 0.008, 0.077, 0.013);
      for (const s of sides) {
        if (!french)
          insert(
            "red",
            s * 0.785,
            0.086,
            0.079,
            diff + 0.091,
            diff + 0.122,
            0.015,
          );
        if (id === "xk8" || mini)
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
        rcz: 0.098,
        406: 0.037,
        laguna: 0.091,
        mini: 0.039,
        xk8: 0.068,
        alpine: 0.081,
        vantage: 0.093,
      }[id];
      const [outer, low, high] = tailShape.at(-1);
      const v0 = lerp(low, high, 0.154),
        v1 = lerp(low, high, 0.846);
      for (const s of sides) {
        if (french) {
          // Carry the lens profile and depth around the corner without
          // a second black frame or an artificial cut at the join.
          const layers = [
            ["black", 0, 1, 0.012],
            ["red", 0.048, 0.949, 0.018],
          ];
          if (id === "laguna")
            layers.push(
              ["rubber", 0.167, 0.463, 0.024, 0.891],
              ["disc", 0.195, 0.382, 0.027, 0.804],
              ["lamp", 0.656, 0.863, 0.025, 0.835],
            );
          for (const [key, a, b, depth, length = 1] of layers) {
            surface(key, 21, length === 1 ? 7 : 2, (f, v) => {
              const u = f * length;
              const t = 1 - len * u;
              const loft =
                id === "406"
                  ? Math.sqrt(1 - u * u)
                  : id === "laguna"
                    ? Math.sqrt(1 - u ** 10)
                    : unit(1 - u ** 1.43);
              const frac = length === 1 ? v : 0.5 + (v - 0.5) * (1 - f ** 8);
              const y = lerp(sill, deck, lerp(low, high, lerp(a, b, frac)));
              const centre = lerp(sill, deck, (low + high) * 0.5);
              const rise = id === "406" ? 0.045 : id === "rcz" ? 0.498 : -0.094;
              const mid = belt(t) - (deck - centre) * (1 - rise * u);
              const angle = unit(4 * u) * PI * 0.5;
              const p = sideAt(
                t,
                mid + (y - centre) * loft,
                s,
                depth * Math.sin(angle),
              );
              p[2] -= depth * Math.cos(angle);
              return p;
            });
          }
          continue;
        }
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
            const mid = belt(t) - offset * (1 - 0.37 * u);
            const p = sideAt(t, mid + (y - centre) * loft, s, d * unit(12 * u));
            p[2] -= d * unit(1 - 12 * u);
            return p;
          });
        }
      }
    } else if (is("mustang", "camaro", "406", "clk", "xk8")) {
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
        const bulbs =
          id === "clk"
            ? [
                [0.736, 0.812, 0.175, 0.161, 0.239],
                [0.489, 0.762, 0.126, 0.12, 0.132],
              ]
            : mini
              ? [[0.744, 0.846, 0.167, 0.173, 0.102]]
              : [
                  [0.748, 0.896, 0.174, 0.189, 0.246],
                  [0.372, 0.745, 0.123, 0.175, 0.025],
                ];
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
      if (end && french) {
        surface("black", 32, 6, (u, v) => map(u, v, 0.012));
        surface("red", 32, 6, (u, v) =>
          map(
            u,
            lerp(0.048, 0.949, v),
            0.018 + 0.004 * Math.sin(PI * u) * Math.sin(PI * v),
          ),
        );
      } else lens("black", 0, 1, 0, 1, 0.012);
      if (end) {
        const tri = id === "mustang",
          split = id === "camaro";
        if (tri || split) {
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
        } else if (id === "406") {
          lens("rubber", 0.291, 0.971, 0.175, 0.591, 0.024);
          lens("disc", 0.322, 0.962, 0.205, 0.565, 0.026);
          lens("lamp", 0.59, 0.827, 0.218, 0.548, 0.029);
          for (let i = 0; i < 16; i++)
            lens(
              "chrome",
              0.333 + i * 0.04,
              0.343 + i * 0.04,
              0.236,
              0.545,
              0.031,
            );
        } else if (id === "rcz") {
          lens("lamp", 0.236, 0.985, 0.388, 0.524, 0.026);
          for (let j = 1; j < 14; j++)
            lens(
              "disc",
              0.193 + j * 0.057,
              0.2 + j * 0.057,
              0.399,
              0.517,
              0.03,
            );
        } else if (id === "laguna") {
          lens("rubber", 0.115, 0.995, 0.167, 0.463, 0.024);
          lens("disc", 0.234, 0.987, 0.195, 0.382, 0.027);
          lens("lamp", 0.168, 0.477, 0.633, 0.856, 0.028);
          stroke(
            "black",
            [
              [sign * 0.603, 0.657],
              [sign * 0.667, 0.822],
            ],
            0.012,
            0.033,
          );
          for (let i = 0; i < 14; i++) {
            const x = 0.501 + i * 0.036;
            ring(
              "rubber",
              sign * x,
              0.731 + 0.055 * (x - 0.501),
              0.012,
              0.014,
              0.029,
              0.74,
            );
          }
        } else {
          lens("red", 0.025, 0.978, 0.061, 0.946, 0.019, 0.004);
          const strip = 0.453;
          lens("rubber", 0.079, 0.914, strip - 0.16, strip + 0.11, 0.024);
          lens(
            is("alpine", "laguna", "vantage") ? "red" : "lamp",
            0.083,
            id === "clk" ? 0.926 : 0.756,
            strip - 0.129,
            strip + 0.037,
            0.028,
          );
          if (id === "alpine") {
            lens("black", 0.077, 0.939, 0.205, 0.785, 0.031);
            lens("red", 0.144, 0.885, 0.346, 0.614, 0.038);
          }
          if (id === "clk") lens("lamp", 0.075, 0.911, 0.623, 0.739, 0.03);
          if (id === "xk8") lens("amber", 0.72, 0.937, 0.41, 0.753, 0.027);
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
        if (!french) lens("amber", 0.826, 0.943, 0.313, 0.767, 0.025);
        const size = is("406", "mustang") ? 0.054 : 0.067;
        if (french) {
          lens(
            id === "rcz" ? "ceramic" : "disc",
            0.036,
            0.94,
            0.102,
            0.919,
            0.022,
            0.003,
          );
          lens("chrome", 0.092, 0.842, 0.791, 0.866, 0.025);
          if (id === "406") {
            lens("lamp", 0.056, 0.392, 0.155, 0.766, 0.029, 0.006);
            lens("lamp", 0.711, 0.907, 0.229, 0.823, 0.029, 0.005);
          }
          if (id === "laguna")
            lens("ceramic", 0.238, 0.924, 0.128, 0.734, 0.024, 0.006);
          if (id === "rcz" || id === "laguna") {
            lens("chrome", 0.084, 0.324, 0.183, 0.749, 0.026, 0.006);
            lens("lamp", 0.655, 0.935, 0.162, 0.765, 0.028, 0.008);
            for (let i = 0; i < 9; i++) {
              const x = 0.661 + i * 0.028;
              lens("disc", x, x + 0.009, 0.217, 0.732, 0.039);
            }
          }
          lens("lens", 0.017, 0.98, 0.04, 0.966, 0.049, 0.013);
          if (id === "406")
            for (let j = 0; j < 13; j++)
              lens(
                "disc",
                0.093 + 0.054 * j,
                0.105 + 0.054 * j,
                0.211,
                0.809,
                0.024,
              );
        }
        for (const f of id === "rcz"
          ? [0.352, 0.546]
          : id === "406"
            ? [0.513]
            : id === "laguna"
              ? [0.396]
              : [0.319, 0.629]) {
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
            french ? "reflector" : "lamp",
            sign * x,
            y,
            w * 0.633,
            r * 0.623,
            0.039,
            0,
            0.009,
            tilt,
          );
          if (french) {
            ring(
              "black",
              sign * x,
              y,
              w * 0.475,
              r * 0.465,
              0.05,
              0,
              0.003,
              tilt,
            );
            ring(
              "projector",
              sign * x - 0.004,
              y + 0.014,
              w * 0.364,
              r * 0.367,
              0.056,
              0,
              0.002,
              tilt,
            );
          }
        }
        if (id === "laguna") {
          lens("chrome", 0.041, 0.964, 0.14, 0.185, 0.042);
          lens("chrome", 0.643, 0.845, 0.552, 0.626, 0.039);
          lens("lamp", 0.641, 0.744, 0.196, 0.266, 0.041);
        }
        if (is("crz", "vantage", "rcz"))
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
          laguna: 0.939,
          camaro: 0.793,
          mini: 0.953,
          crz: 0.87,
          rcz: 0.825,
          xk8: 0.817,
          mustang: 0.753,
          406: 0.784,
          alpine: 0.894,
          vantage: 0.959,
        }[id];
    const em = end ? (id === "laguna" ? 0.836 : 0.65) : 1;
    const badge = (k, points, r = 0.012, d = 0.047) =>
      stroke(
        k,
        points.map(([x, y]) => [x * em * dir, badgeY + y * em]),
        r * em,
        d,
      );
    if (id === "clk") {
      const w = 0.139 * em,
        r = w / yScale;
      ring("black", 0, badgeY, w, r, 0.027);
      ring("chrome", 0, badgeY, w, r, 0.036, 0.873);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3;
        badge(
          "chrome",
          [
            [0, 0],
            [Math.sin(a) * 0.132, (Math.cos(a) * 0.132) / yScale],
          ],
          0.026,
        );
      }
    } else if (id === "laguna") {
      badge(
        "black",
        [
          [0, 0.079],
          [0.058, 0],
          [0, -0.079],
          [-0.058, 0],
          [0, 0.079],
        ],
        0.053,
        0.036,
      );
      badge(
        "chrome",
        [
          [0, 0.079],
          [0.058, 0],
          [0, -0.079],
          [-0.058, 0],
          [0, 0.079],
        ],
        0.03,
      );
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
    } else if (id === "camaro") {
      badge(
        "bronze",
        [
          [-0.105, 0],
          [0.105, 0],
        ],
        0.044,
      );
      badge(
        "bronze",
        [
          [-0.019, 0],
          [0.019, 0],
        ],
        0.104,
      );
    } else if (id === "alpine") {
      badge(
        "chrome",
        [
          [-0.046, -0.049],
          [0.015, 0.051],
          [0.033, -0.049],
        ],
        0.021,
      );
      badge(
        "chrome",
        [
          [-0.059, -0.01],
          [0.061, -0.01],
        ],
        0.017,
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
    } else if (is("406", "rcz")) {
      if (id !== "rcz" || !end)
        insert(
          "black",
          0,
          0.045 * em,
          0.068 * em,
          badgeY - 0.074 * em,
          badgeY + 0.068 * em,
          0.031,
          0.286,
        );
      badge(
        "chrome",
        [
          [-0.036, 0.051],
          [0.009, 0.042],
          [0.031, 0.003],
          [-0.021, 0.012],
        ],
        0.018,
      );
      badge(
        "chrome",
        [
          [0.03, 0.019],
          [-0.016, -0.043],
          [-0.048, -0.052],
        ],
        0.018,
      );
      badge(
        "chrome",
        [
          [0, -0.023],
          [0.034, -0.039],
          [0.057, 0.025],
        ],
        0.014,
      );
    } else {
      ring("chrome", 0, badgeY, 0.074 * em, 0.044 * em, 0.036);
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
  if (french) {
    box(
      "black",
      0,
      belt(foot) - 0.055,
      z(foot) - 0.221,
      1.317,
      0.13,
      0.338,
      0.045,
    );
    for (const side of sides) {
      box("rubber", side * 0.341, 0.917, -0.184, 0.434, 0.386, 0.167, 0.066);
      box("black", side * 0.341, 1.124, -0.228, 0.241, 0.154, 0.141, 0.048);
      surface("rubber", 26, 2, (u, v) =>
        cabinPoint(
          foot + 0.011 + 0.01 * u + 0.004 * v,
          0.411 * side + 0.53 * (u - 0.5),
          0.007,
        ),
      );
    }
  }
  box("rubber", 0, 0.178, 0, W * 1.473, 0.081, L * 1.792);
  flush();
}
