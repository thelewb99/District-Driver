// Cross-sections in metres. Each station describes the edge of the bonnet,
// maximum body width, centre crown and the tumblehome above the doors.
import * as T from "./three.js";
import { sample } from "./coachwork.js";
const designs = {
  crz: {
    body: [
      [0, 0.675, 0.762, 0.021],
      [0.042, 0.745, 0.822, 0.027],
      [0.138, 0.839, 0.867, 0.032],
      [0.253, 0.926, 0.856, 0.033],
      [0.331, 0.941, 0.835, 0.024],
      [0.494, 0.985, 0.831, 0.023],
      [0.631, 1.024, 0.852, 0.019],
      [0.739, 1.057, 0.863, 0.025],
      [0.839, 1.132, 0.87, 0.019],
      [0.927, 1.184, 0.826, 0.016],
      [1, 1.155, 0.733, 0.01],
    ],
    roof: [
      [0.266, 0, 0],
      [0.363, 0.178, 0.085],
      [0.468, 0.322, 0.156],
      [0.518, 0.354, 0.171],
      [0.594, 0.335, 0.164],
      [0.677, 0.294, 0.14],
      [0.787, 0.202, 0.12],
      [0.86, 0.113, 0.093],
      [0.965, 0, 0],
    ],
    glass: [0.478, 0.647, 0.85, 0.681],
    ends: [0.301, 0.166],
    sill: 0.144,
  },
  mustang: {
    body: [
      [0, 0.726, 0.772, 0.026],
      [0.042, 0.767, 0.843, 0.032],
      [0.125, 0.811, 0.893, 0.032],
      [0.208, 0.844, 0.925, 0.019],
      [0.311, 0.832, 0.884, 0.022],
      [0.438, 0.835, 0.856, 0.021],
      [0.568, 0.85, 0.869, 0.022],
      [0.665, 0.884, 0.914, 0.028],
      [0.768, 0.925, 0.932, 0.022],
      [0.905, 0.941, 0.896, 0.018],
      [1, 0.919, 0.798, 0.018],
    ],
    roof: [
      [0.309, 0, 0],
      [0.382, 0.193, 0.082],
      [0.464, 0.399, 0.166],
      [0.52, 0.462, 0.176],
      [0.603, 0.435, 0.179],
      [0.67, 0.337, 0.148],
      [0.753, 0.107, 0.128],
      [0.818, 0, 0],
    ],
    glass: [0.467, 0.607, 0.716, 0.608],
    ends: [0.238, 0.146],
    sill: 0.148,
  },
  mini: {
    body: [
      [0, 0.843, 0.732, 0.021],
      [0.036, 0.859, 0.79, 0.029],
      [0.097, 0.866, 0.816, 0.033],
      [0.162, 0.873, 0.841, 0.038],
      [0.275, 0.895, 0.798, 0.024],
      [0.399, 0.92, 0.789, 0.024],
      [0.578, 0.97, 0.793, 0.026],
      [0.72, 0.99, 0.828, 0.019],
      [0.806, 1.009, 0.845, 0.024],
      [0.912, 1.012, 0.811, 0.029],
      [1, 0.981, 0.731, 0.032],
    ],
    roof: [
      [0.276, 0, 0],
      [0.358, 0.189, 0.053],
      [0.449, 0.358, 0.105],
      [0.527, 0.398, 0.123],
      [0.599, 0.394, 0.122],
      [0.69, 0.342, 0.113],
      [0.742, 0.305, 0.119],
      [0.824, 0.164, 0.092],
      [0.918, 0, 0],
    ],
    glass: [0.451, 0.739, 0.837, 0.659],
    ends: [0.17, 0.112],
    sill: 0.151,
  },
};
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (t) => Math.min(1, Math.max(0, t)),
  bell = (x) => Math.exp(-x * x),
  pi = Math.PI;
export function sculpt({
  id,
  add,
  L,
  W,
  R,
  axles,
  drop,
  m,
  colors,
  fin,
  box,
  oval,
}) {
  const { body, roof, glass, ends, sill } = designs[id],
    mini = id === "mini",
    gt = id === "mustang",
    cr = !mini && !gt;
  const [header, back, quarter, door] = glass,
    A = roof[0][0],
    B = roof.at(-1)[0];
  const groups = new Map();
  function patch(key, n, k, fn) {
    if (n > 12) n = Math.ceil(n * 0.77);
    if (k > 5) k = Math.ceil(k * 0.74);
    if (!groups.has(key)) groups.set(key, { pos: [], uv: [], ix: [] });
    const { pos, uv, ix } = groups.get(key);
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= k; j++) {
        const a = pos.length / 3,
          b = a + k + 1,
          [x, y, z] = fn(i / n, j / k);
        pos.push(x, y, z);
        uv.push(
          (Math.abs(x) > W * 0.69 ? z : x) * 1.45,
          (Math.abs(x) > W * 0.69 || Math.abs(z) > L * 0.82 ? y : z) * 1.45,
        );
        if (i < n && j < k) ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const z = (t) => L * (1 - 2 * t),
    station = (v) => (L - v) / (2 * L);
  const width = (t) => sample(body, t, 2),
    belt = (t) => sample(body, t, 1),
    crown = (t) => sample(body, t, 3);
  const rad = R + (mini ? 0.023 : gt ? 0.037 : 0.028),
    cy = R + 0.72 * Math.min(0.062, drop);
  const axle = (t) => Math.min(...axles.map((a) => Math.abs(a - z(t))));
  const endpoint = (t, x) =>
    z(t) +
    Math.abs(x) ** (gt ? 3.35 : cr && t < 0.3 ? 3.62 : 2.72) *
      (ends[1] * clamp((t - 0.845) / 0.155) ** 1.67 -
        ends[0] * clamp(1 - t / (mini ? 0.119 : cr ? 0.185 : 0.177)) ** 1.55);
  const edge = (t) =>
    width(t) - (mini ? 0.062 : gt ? 0.075 : 0.043 + 0.039 * clamp(t / 0.21));
  function flank(t, y) {
    const h = belt(t) - y,
      low = clamp((y - sill) / (belt(t) - sill)),
      dist = axle(t);
    const rolls =
      (width(t) - edge(t)) * Math.exp(-Math.max(0, h) / (gt ? 0.058 : 0.083));
    const swell = bell((t - 0.48) / 0.182),
      lip = bell((dist - 0.29) / 0.22);
    const press = gt
      ? 0.012 * bell((h - 0.079) / 0.039) -
        0.049 * swell * bell((low - 0.604) / 0.162) +
        0.016 * lip * bell((h - 0.177) / 0.124)
      : cr
        ? 0.009 * bell((h - 0.108) / 0.051) -
          0.043 * swell * bell((low - 0.325 - 0.22 * (t - 0.45)) / 0.235) +
          0.019 * bell((t - 0.727) / 0.112) * bell((h - 0.189) / 0.144)
        : 0.023 * bell((h - 0.112) / 0.109) -
          0.021 * swell * bell((low - 0.32) / 0.25);
    const wide = m.fenders ? 0.075 * clamp(1 - dist) : 0;
    return (
      width(t) -
      rolls +
      clamp(h / 0.057) * (press + wide) -
      (cr && t < 0.12 ? 0.024 : 0.065) * (1 - low) ** 4
    );
  }
  const side = (t, y, s, d = 0) => [s * (flank(t, y) + d), y, endpoint(t, 1)];
  function top(t, x, d = 0) {
    const bonnet = clamp(t / 0.076) * clamp((A - t) / 0.062);
    const r = Math.abs(x);
    const ribs = gt
      ? 0.021 * bell((r - 0.49) / 0.064) + 0.015 * bell(x / 0.42)
      : cr
        ? 0.017 * bell((r - 0.789) / 0.141) - 0.009 * bell((r - 0.63) / 0.052)
        : 0.026 * bell(x / 0.468);
    return [
      edge(t) * x,
      belt(t) +
        crown(t) * (1 - x * x) +
        d +
        bonnet * (ribs + (m.hood ? 0.033 : 0)) * (1 - r ** 10),
      endpoint(t, x),
    ];
  }
  const bottom = (t) => {
    const h = axle(t);
    return h <= rad
      ? cy + Math.sqrt(rad * rad - h * h)
      : mix(cy, sill, clamp((h - rad) / 0.019));
  };
  const roofKey =
    mini && !colors.roof && !fin.roof && !m.roof ? "black" : "roof";
  const arch = (t) => sample(roof, t, 1);
  function cabin(t, x, d = 0) {
    const f = clamp(arch(t) / 0.266);
    return [
      (edge(t) - sample(roof, t, 2)) * x,
      belt(t) + arch(t) + (1 - x * x) * (crown(t) + 0.029 * f) + d,
      endpoint(t, x) +
        (1 - x * x) *
          f *
          (0.098 * bell((t - header) / 0.109) -
            0.088 * bell((t - back) / 0.108)),
    ];
  }
  function pillar(t, v, s, d = 0) {
    const h = arch(t),
      sideBow = (mini ? 0.021 : 0.032) * clamp(h / 0.23) * Math.sin(v * pi);
    return [
      s * (edge(t) - sample(roof, t, 2) * v + sideBow + d),
      belt(t) + h * v,
      endpoint(t, 1),
    ];
  }
  for (const [a, b, k] of [
    [0, A, "hood"],
    [A, B, "black"],
    [B, 1, "body"],
  ])
    patch(k, 42, 44, (u, v) => top(mix(a, b, u), 2 * v - 1));
  for (const [a, b, k] of [
    [A, header, "glass"],
    [header, back, roofKey],
    [back, B, "glass"],
  ]) {
    patch(k, 32, 44, (u, v) => cabin(mix(a, b, u), 2 * v - 1));
    if (a === header) continue;
    for (const s of [-1, 1]) {
      const band = (u) =>
        a === back
          ? (mini ? 0.257 : gt ? 0.184 : 0.096) + 0.076 * u
          : mini
            ? 0.081
            : 0.089;
      patch("rubber", 32, 4, (u, v) =>
        cabin(mix(a, b, u), s * (1 - (band(u) + 0.026) * v), 0.004),
      );
      patch(mini ? "black" : "body", 32, 5, (u, v) =>
        cabin(mix(a, b, u), s * (1 - band(u) * v), 0.009),
      );
    }
    for (const y of [0, 0.964])
      patch("rubber", 3, 30, (u, v) =>
        cabin(mix(a, b, y + 0.036 * u), 1.875 * (v - 0.5), 0.005),
      );
  }
  // Dashboard and seat silhouettes are visible through the tinted windscreen.
  box("black", 0, belt(A) - 0.049, z(A) - 0.197, 1.29, 0.119, 0.317, 0.04);
  for (const s of [-1, 1]) {
    box(
      "rubber",
      s * 0.343,
      0.779,
      -0.212,
      0.435,
      0.615,
      0.152,
      0.066,
    ).rotation.x = -0.13;
    box("black", s * 0.343, 1.051, -0.258, 0.235, 0.196, 0.142, 0.055);
    const front = station(axles[0] + rad + 0.044),
      aft = station(axles[1] - rad - 0.044);
    for (const [a, b, k] of [
      [0, front, "front"],
      [front, aft, "body"],
      [aft, 1, "rear"],
    ]) {
      const cuts = [
        a,
        ...axles
          .flatMap((v) =>
            [-rad - 0.019, -rad, rad, rad + 0.019].map((dx) => station(v + dx)),
          )
          .filter((t) => t > a && t < b)
          .sort((x, y) => x - y),
        b,
      ];
      for (let i = 1; i < cuts.length; i++) {
        const from = cuts[i - 1],
          to = cuts[i];
        patch(k, Math.max(3, Math.ceil((to - from) * 157)), 21, (u, v) => {
          const t = mix(from, to, 0.5 - 0.5 * Math.cos(u * pi));
          return side(t, mix(bottom(t), belt(t), 1 - (1 - v) ** 1.55), s);
        });
      }
    }
    for (const az of axles) {
      const ring = (u, v, d = 0) => {
        const a = pi * u,
          r = rad + v * (mini ? 0.059 : gt ? 0.042 : 0.036);
        const t = station(az + Math.cos(a) * r);
        return side(t, cy + Math.sin(a) * r, s, d);
      };
      patch("rubber", 55, 2, (u, v) => ring(u, 0, 0.008 - 0.172 * v));
      patch(mini ? "rubber" : "fenders", 55, 7, (u, v) =>
        ring(u, v, (mini ? 0.027 : 0.014) * Math.sin(pi * v) + 0.012 * (1 - v)),
      );
      for (const end of [0, 1])
        patch(mini ? "rubber" : "fenders", 9, 6, (u, v) => {
          const p = ring(end, v, 0.012 * (1 - v) + 0.017 * Math.sin(pi * v));
          p[1] -= u * (cy - sill);
          return p;
        });
    }
    const lo = station(axles[0] - rad - 0.064),
      hi = station(axles[1] + rad + 0.059);
    patch(mini ? "rubber" : "skirts", 34, 7, (u, v) =>
      side(
        mix(lo - 0.011, hi + 0.01, u),
        sill + 0.087 * v,
        s,
        0.03 * Math.sin(pi * v) + 0.004,
      ),
    );
    const start = Math.max(lo, A + 0.018);
    for (const rear of [false, true])
      patch("rubber", 29, 1, (u, v) => {
        const t =
          (rear
            ? door - 0.034 * (1 - u) ** 3 + 0.009 * Math.sin(pi * u)
            : start + 0.012 * (1 - u) ** 4 - 0.007 * Math.sin(pi * u)) +
          v * 0.00145;
        return side(t, mix(sill + 0.086, belt(t), u), s, 0.004);
      });
    patch("black", 42, 1, (u, v) =>
      side(
        mix(start + 0.012, door - 0.034, u),
        sill + 0.085 + v * 0.005,
        s,
        0.004,
      ),
    );
    const handle = door - (cr ? 0.048 : 0.042);
    for (const [key, d, w, h] of [
      ["black", 0.006, 0.021, 0.019],
      [mini ? "chrome" : "body", 0.014, 0.019, 0.012],
    ]) {
      patch(key, 22, 6, (u, v) => {
        const t = handle + w * (u * 2 - 1);
        return side(
          t,
          belt(t) - 0.077 + (v * 2 - 1) * h * Math.sqrt(1 - (2 * u - 1) ** 6),
          s,
          d + 0.011 * Math.sin(pi * v),
        );
      });
    }
    if (gt) {
      // Recessed New Edge door and full-height return into the side intake.
      for (const h of [0.36, 0.707])
        patch("body", 44, 7, (u, v) => {
          const t = mix(start, door + 0.019, u);
          return side(
            t,
            h + u * (h > 0.6 ? 0.018 : -0.036) + v * 0.046,
            s,
            0.004 + 0.022 * Math.sin(pi * v) * u,
          );
        });
      for (let i = 0; i < 2; i++)
        patch("chrome", 8, 2, (u, v) =>
          side(0.307 + 0.009 * i + 0.007 * u, 0.617 + 0.026 * v, s, 0.013),
        );
    }
    if (gt || mini) {
      // Side scoop and Cooper S side scuttle.
      const scoop = (u, v, d) => {
        const t = gt ? door + 0.009 + 0.067 * u : lo + 0.009 + 0.049 * u;
        return side(
          t,
          belt(t) -
            (gt ? 0.296 : 0.132) +
            (2 * v - 1) *
              (gt ? 0.198 * (1 - 0.19 * u) : 0.041) *
              Math.sqrt(1 - (u * 2 - 1) ** 8),
          s,
          d,
        );
      };
      patch(gt ? "body" : "chrome", 20, 9, (u, v) =>
        scoop(u, v, 0.009 + 0.055 * (1 - u) * Math.sin(pi * v)),
      );
      patch("black", 20, 8, (u, v) =>
        scoop(
          0.067 + u * (gt ? 0.192 : 0.876),
          0.118 + v * 0.762,
          gt ? 0.069 : 0.043,
        ),
      );
      for (let i = 0; i < (gt ? 3 : 1); i++)
        patch(gt ? "ceramic" : "lamp", 15, 1, (u, v) =>
          scoop(
            0.073 + u * (gt ? 0.187 : 0.816),
            gt ? 0.293 + 0.193 * i + 0.028 * v : 0.469 + 0.122 * v,
            0.045,
          ),
        );
    }
    if (s === (mini ? 1 : -1))
      patch(mini ? "chrome" : "rubber", 34, 3, (u, v) => {
        const a = pi * 2 * u,
          r = 0.064 + v * (mini ? 0.015 : 0.005);
        return side(
          0.842 + (Math.cos(a) * r) / (2 * L),
          belt(0.842) - 0.109 + Math.sin(a) * r,
          s,
          0.006,
        );
      });
    patch(mini ? "black" : "body", 60, 10, (u, v) =>
      pillar(mix(A, B, u), v, s),
    );
    const glassPt = (u, v, d) => {
      const t = mix(A + 0.019, quarter, u),
        h = Math.max(0.031, arch(t)),
        pad = Math.min(0.45, (mini ? 0.018 : 0.027) / h);
      const below = pad + (cr ? 0.61 : mini ? 0.021 : 0.048) * u ** 4;
      const cap = clamp(Math.min(u * 17, (1 - u) * (mini ? 7 : gt ? 5 : 3.72)));
      return pillar(
        t,
        below + v * Math.max(0, 1 - pad - below) * cap ** 0.64,
        s,
        d,
      );
    };
    patch("glass", 60, 12, (u, v) => glassPt(u, v, 0.007));
    for (const k of [0, 0.96])
      patch(mini ? "chrome" : "rubber", 60, 1, (u, v) =>
        glassPt(u, k + v * 0.04, 0.011),
      );
    const split = (door - A - 0.019) / (quarter - A - 0.019);
    patch("black", 5, 15, (u, v) =>
      glassPt(
        split + (cr ? 0.053 : 0.031) * u - (mini ? 0.004 : 0.046) * v,
        v,
        0.014,
      ),
    );
    if (mini) {
      patch("chrome", 54, 2, (u, v) =>
        pillar(mix(A, B, u), 0.013 + 0.024 * v, s, 0.009),
      );
      patch(roofKey, 45, 8, (u, v) => {
        const t = mix(A + 0.065, B - 0.104, u);
        const p = pillar(
          t,
          1 - (0.165 + 0.241 * clamp((t - 0.622) / 0.036)) * (1 - v),
          s,
          0.023 + 0.018 * Math.sin(v * pi),
        );
        p[1] += 0.019 * Math.sin(v * pi * 0.5);
        return p;
      });
    }
    if (cr) {
      patch("body", 38, 7, (u, v) => {
        const t = mix(0.286, 0.774, u);
        return side(
          t,
          belt(t) - 0.118 + 0.096 * u + 0.063 * v,
          s,
          0.004 + 0.022 * Math.sin(pi * v) * Math.sin(pi * u),
        );
      });
      patch("body", 27, 9, (u, v) => {
        const t = mix(lo + 0.019, hi, u),
          y = sill + 0.177 + 0.117 * u;
        return side(
          t,
          y + v * 0.072,
          s,
          0.004 + 0.022 * Math.sin(pi * v) * Math.sin(pi * u),
        );
      });
    }
    patch("black", 42, 1, (u, v) =>
      top(
        mix(0.043, A, u),
        s * ((mini ? 0.891 : cr ? 0.663 : 0.695) + 0.07 * u + v * 0.006),
        0.004,
      ),
    );
    patch("rubber", 21, 2, (u, v) =>
      cabin(
        A + 0.016 + 0.008 * u + 0.006 * v,
        0.354 * s + 0.562 * (u - 0.5),
        0.006,
      ),
    );
  }
  // Shape the end panels and all their trim in a single curved coordinate system.
  for (const tail of [0, 1]) {
    const sign = tail ? -1 : 1,
      key = tail ? "rear" : "front",
      kit = m[key] || 0,
      H = belt(tail);
    function end(x, y, d = 0) {
      if (y > 1) {
        const t = tail + sign * (y - 1) * 0.159;
        const p = top(t, x);
        p[1] += d;
        p[2] += sign * d;
        return p;
      }
      const h = mix(sill, H, y),
        f = 1 - x * x;
      const rim = tail ? 0.064 : gt ? 0.072 : mini ? 0.091 : 0.061;
      const tip = tail ? 0.395 : gt ? 0.451 : mini ? 0.41 : 0.391;
      const plane = 1 - ((y - tip) / (1 - tip)) ** 2;
      const crease = tail
        ? 0.024 * bell((y - 0.387) / 0.109)
        : gt
          ? 0.028 * bell((y - 0.49) / 0.109)
          : cr
            ? 0.02 * bell((y - 0.126) / 0.065)
            : 0.018 * bell((y - 0.45) / 0.131);
      return [
        x * flank(tail, h),
        h + f * crown(tail) * y * y + d * y ** 9,
        endpoint(tail, x) -
          (!tail && cr
            ? 0.045 *
              clamp(
                (0.527 - 0.32 * (1 - clamp(y / 0.64)) ** 2 - Math.abs(x)) /
                  0.054,
              ) *
              clamp((y - 0.063) / 0.063) *
              clamp((0.685 - y) / 0.057)
            : 0) +
          sign *
            (d +
              f *
                (rim * plane +
                  crease * (1 - y) +
                  Math.min(kit, 2) * 0.032 * (1 - y) ** 2)),
      ];
    }
    patch(key, cr && !tail ? 124 : 66, cr && !tail ? 58 : 34, (u, v) =>
      end(2 * u - 1, v),
    );
    const band = (k, cx, w0, w1, lo, hi, d, shape = 5, bow = 0) => {
      patch(k, w0 > 0.33 ? 36 : 16, hi - lo > 0.1 ? 10 : 3, (u, v) => {
        const x = Math.sin((u - 0.5) * pi),
          r = Math.max(0, 1 - Math.abs(x) ** shape) ** (1 / shape);
        const f = 0.5 + (v - 0.5) * r;
        return end(cx + x * mix(w0, w1, f), mix(lo, hi, f) + bow * x * x, d);
      });
    };
    const ring = (k, x, y, w, h, d, inner = 0, tilt = 0, bulge = 0.006) => {
      patch(k, 36, 6, (u, v) => {
        const r = mix(inner, 1, v),
          dx = w * r * Math.cos(2 * pi * u);
        return end(
          x + dx,
          y + tilt * dx + h * r * Math.sin(2 * pi * u),
          d + bulge * (1 - r * r),
        );
      });
    };
    const projector = (x, y, w, h, d) => {
      for (const [k, r, offset, inside] of [
        ["black", 1.04, 0, 0],
        ["chrome", 0.976, 0.004, 0.756],
        ["disc", 0.797, 0.008, 0],
        ["lamp", 0.688, 0.014, 0.83],
        ["black", 0.582, 0.017, 0],
        ["lamp", 0.392, 0.022, 0],
      ])
        ring(k, x, y, r * w, r * h, d + offset, inside);
    };
    function intake(cx, lo, hi, b, t, depth, silver, slats, round = 5) {
      band(
        silver ? "chrome" : "rubber",
        cx,
        lo + 0.019,
        hi + 0.019,
        b - 0.021,
        t + 0.021,
        depth,
        round,
      );
      band("black", cx, lo, hi, b, t, depth + 0.008, round);
      for (let i = 1; i <= slats; i++) {
        const v = i / (1 + slats),
          w =
            mix(lo, hi, v) *
            Math.pow(1 - Math.abs(2 * v - 1) ** round, 1 / round) *
            0.961;
        const y = mix(b, t, v);
        band(
          gt ? "rubber" : "ceramic",
          cx,
          w,
          w,
          y - 0.007,
          y + 0.006,
          depth + 0.013,
          4,
        );
      }
    }
    for (const s of [-1, 1]) {
      const a = tail
        ? station(axles[1] - rad - 0.033)
        : station(axles[0] + rad + 0.033);
      patch("rubber", 22, 1, (u, v) =>
        side(
          mix(tail, a, u),
          mix(tail ? 0.523 : 0.469, tail ? 0.516 : 0.44, u) + 0.006 * v,
          s,
          0.004,
        ),
      );
      patch(key, 25, 6, (u, v) =>
        side(
          mix(tail, a, u),
          sill + 0.115 * v,
          s,
          0.002 + 0.022 * Math.sin(pi * v),
        ),
      );
    }
    if (!tail) {
      if (cr) {
        // Front view measured in fractions of the bumper, wider across the top.
        const widthAt = (v) =>
          sample(
            [
              [0, 0.168],
              [0.04, 0.25],
              [0.18, 0.342],
              [0.42, 0.438],
              [0.74, 0.493],
              [0.95, 0.511],
              [1, 0.492],
            ],
            v,
            1,
          );
        const opening = (u, v, d) =>
          end((2 * u - 1) * widthAt(v), 0.081 + 0.599 * v, d);
        patch("rubber", 66, 34, (u, v) => opening(u, v, 0.008));
        patch("black", 66, 34, (u, v) =>
          opening(0.016 + 0.968 * u, 0.021 + 0.945 * v, 0.014),
        );
        for (let j = 0; j < 10; j++)
          for (let i = -10; i <= 10; i++) {
            const x = (i + (j % 2) * 0.5) * 0.047,
              v = 0.081 + 0.091 * j;
            if (Math.abs(x) > 0.944 * widthAt(v) - 0.017) continue;
            patch("rubber", 6, 1, (u, w) =>
              end(
                x + (0.026 - 0.005 * w) * Math.cos(u * 2 * pi),
                0.081 + 0.599 * v + (0.033 - 0.006 * w) * Math.sin(u * 2 * pi),
                0.021,
              ),
            );
          }
        for (const s of [-1, 1]) {
          for (const [k, d, t] of [
            ["rubber", 0.009, 0],
            ["black", 0.015, 0.038],
          ]) {
            patch(k, 24, 10, (u, v) => {
              const a = mix(t, 1 - t, u),
                x = 0.429 + 0.526 * a;
              return end(
                s * x,
                0.088 +
                  0.053 * a +
                  (0.05 + 0.193 * Math.sin(a * 1.97)) * (v * (1 - 2 * t) + t),
                d,
              );
            });
          }
          for (let i = 0; i < 5; i++)
            patch("rubber", 21, 1, (u, v) =>
              end(
                s * (0.511 + 0.414 * u),
                0.128 +
                  0.046 * u +
                  (0.056 + 0.139 * Math.sin(1.83 * u)) * (i * 0.2 + v * 0.051),
                0.022,
              ),
            );
          patch("front", 36, 8, (u, v) =>
            end(
              s * (0.501 + 0.494 * u),
              0.426 + 0.17 * u + 0.114 * v,
              0.005 + 0.035 * Math.sin(pi * v) * Math.sin(pi * u),
            ),
          );
          patch("black", 26, 1, (u, v) =>
            end(s * 0.677 * u, 0.974 + 0.007 * v, 0.007),
          );
        }
        band("chrome", 0, 0.057, 0.065, 0.775, 0.886, 0.011, 3);
        band("black", 0, 0.05, 0.056, 0.783, 0.878, 0.016, 3);
        band("chrome", 0, 0.036, 0.038, 0.816, 0.829, 0.027);
        for (const s of [-1, 1])
          band("chrome", s * 0.026, 0.012, 0.006, 0.784, 0.881, 0.025);
      } else if (gt) {
        intake(0, 0.253, 0.38, 0.648, 0.927, 0.005, false, 0, 3);
        for (let j = 0; j < 5; j++)
          band(
            "rubber",
            0,
            0.253 + 0.021 * j,
            0.254 + 0.021 * j,
            0.68 + 0.052 * j,
            0.694 + 0.052 * j,
            0.021,
          );
        intake(0, 0.399, 0.479, 0.087, 0.247, 0.009, false, 1, 3);
        for (const s of [-1, 1]) {
          intake(s * 0.694, 0.134, 0.119, 0.116, 0.257, 0.009, false, 0, 3);
          projector(s * 0.709, 0.187, 0.058, 0.061, 0.019);
          patch("front", 36, 7, (u, v) =>
            end(s * u, 0.488 + 0.105 * v + 0.027 * u, 0.019 * Math.sin(pi * v)),
          );
        }
        band("chrome", 0, 0.081, 0.052, 0.779, 0.814, 0.043, 3);
        band("chrome", 0.065, 0.022, 0.012, 0.795, 0.841, 0.049);
        for (const s of [-1, 1])
          band("chrome", s * 0.051, 0.009, 0.007, 0.751, 0.785, 0.047);
      } else {
        intake(0, 0.615, 0.447, 0.458, 0.725, 0.012, true, 0, 3);
        for (let i = 0; i < 6; i++)
          band(
            "rubber",
            0,
            0.569 - 0.021 * i,
            0.566 - 0.021 * i,
            0.475 + i * 0.041,
            0.489 + i * 0.041,
            0.025,
            3,
          );
        band("black", 0, 0.981, 0.981, 0.469, 0.481, 0.028);
        intake(0, 0.519, 0.621, 0.087, 0.326, 0.007, false, 5, 4);
        for (const s of [-1, 1]) {
          intake(s * 0.478, 0.081, 0.102, 0.102, 0.294, 0.021, false, 0, 3);
          projector(s * 0.791, 0.296, 0.067, 0.079, 0.019);
          patch("rubber", 27, 5, (u, v) =>
            end(
              s * (0.614 + 0.386 * u),
              0.043 + 0.075 * v + 0.084 * u * u,
              0.013,
            ),
          );
          // Independent circular bezel on a raked, elliptical headlight bucket.
          const pod = (k, r, d, inner = 0, offset = 0, ry = r) => {
            patch(k, 48, 6, (u, v) => {
              const a = 2 * pi * u,
                q = mix(inner, 1, v),
                dx = 0.12 * r * q * Math.cos(a),
                dy = 0.13 * ry * q * Math.sin(a) + offset;
              const x = 0.579 + dx - 0.14 * dy,
                y = 0.703 + dy;
              // Seat the bezel on the same clamshell surface as the bonnet.
              const fy = clamp((y - sill) / (H - sill)),
                fx = clamp(x / flank(0, y));
              const base = end(fx, fy);
              const rEdge = clamp((q * r - 0.995) / 0.21);
              const plane = L - 0.04 - 0.53 * dx - 0.5 * dy;
              return [
                s * x,
                y,
                mix(
                  Math.max(base[2] + d * 0.55, plane + d * 0.67) +
                    0.009 * (1 - q * q),
                  base[2] - 0.011,
                  rEdge,
                ),
              ];
            });
          };
          pod("body", 1.23, 0.011);
          pod("black", 1.047, 0.017);
          pod("chrome", 1, 0.023, 0.876);
          pod("rubber", 0.88, 0.027);
          pod("disc", 0.812, 0.03);
          pod("lamp", 0.775, 0.037, 0.902);
          pod("chrome", 0.502, 0.041, 0.724, 0.012);
          pod("black", 0.376, 0.045, 0, 0.012);
          pod("lens", 0.286, 0.049, 0, 0.012);
          pod("lamp", 0.157, 0.052, 0, 0.012);
          pod("amber", 0.232, 0.054, 0, -0.06, 0.202);
        }
      }
      patch(m.splitter ? "splitter" : "rubber", 46, 5, (u, v) =>
        end(
          (u * 2 - 1) * 0.966,
          0.016 + 0.043 * v,
          0.011 + 0.012 * Math.sin(pi * v),
        ),
      );
    } else {
      const py = cr ? 0.346 : gt ? 0.671 : 0.338;
      band("black", 0, 0.357, 0.376, py - 0.104, py + 0.107, 0.013);
      band("bronze", 0, 0.319, 0.322, py - 0.077, py + 0.077, 0.023, 12);
      for (const c of [-0.181, -0.102, 0.017, 0.094, 0.169]) {
        band("black", c, 0.028, 0.028, py - 0.044, py + 0.044, 0.032, 6);
        band("bronze", c, 0.013, 0.013, py - 0.027, py + 0.026, 0.037, 4);
      }
      band(
        "rubber",
        0,
        0.946,
        0.768,
        0.005,
        mini ? 0.21 : cr ? 0.196 : 0.147,
        0.016,
        4,
      );
      if (cr) {
        band("black", 0, 0.812, 0.895, 0.682, 0.989, 0.016, 6);
        band("glass", 0, 0.779, 0.857, 0.704, 0.927, 0.024, 6);
        band("black", 0, 0.956, 0.949, 0.914, 0.974, 0.033, 4);
        band("red", 0, 0.367, 0.366, 0.921, 0.949, 0.045, 5);
      }
      if (gt) band("rubber", 0, 0.955, 0.955, 0.413, 0.43, 0.012);
      for (const s of [-1, 1])
        band("red", s * 0.708, 0.11, 0.112, 0.217, 0.253, 0.019);
    }
    if (mini) {
      const cy = tail ? 0.689 : 0.819;
      for (let j = 0; j < 3; j++)
        band(
          "chrome",
          0,
          0.113 + j * 0.021,
          0.112 + j * 0.021,
          cy - 0.034 + 0.026 * j,
          cy - 0.019 + 0.026 * j,
          0.026,
        );
      ring("chrome", 0, cy, 0.052, 0.04, 0.036);
      ring("black", 0, cy, 0.04, 0.033, 0.049);
      band("lamp", 0, 0.039, 0.032, cy - 0.006, cy + 0.008, 0.058);
    }
    if (tail && gt) ring("anodised", 0, 0.86, 0.068, 0.028, 0.022);
    if (tail && cr) ring("chrome", 0, 0.592, 0.061, 0.052, 0.021, 0.79);
    for (const s of [-1, 1]) {
      if (!tail && mini) continue;
      const rows = tail
        ? gt
          ? [
              [0.348, 0.568, 0.873],
              [0.583, 0.563, 0.887],
              [0.889, 0.599, 0.911],
              [0.993, 0.667, 0.901],
            ]
          : cr
            ? [
                [0.507, 0.592, 0.634],
                [0.785, 0.479, 0.806],
                [0.978, 0.538, 0.955],
                [1, 0.704, 0.932],
              ]
            : [
                [0.676, 0.503, 0.818],
                [0.726, 0.414, 0.882],
                [0.911, 0.455, 0.895],
                [0.985, 0.58, 0.806],
              ]
        : gt
          ? [
              [0.385, 0.657, 0.681],
              [0.454, 0.647, 0.868],
              [0.623, 0.646, 0.898],
              [0.952, 0.651, 0.919],
              [0.999, 0.657, 0.701],
            ]
          : [
              [0.583, 0.656, 0.668],
              [0.639, 0.676, 0.952],
              [0.706, 0.704, 0.979],
              [0.911, 0.797, 1.063],
              [0.989, 0.878, 1.151],
              [1, 0.932, 0.99],
            ];
      const at = (u, v, d) => {
        const x = mix(rows[0][0], rows.at(-1)[0], u);
        return end(s * x, mix(sample(rows, x, 1), sample(rows, x, 2), v), d);
      };
      function lens(k, a, b, c, e, d, curve = 0.003) {
        patch(k, 28, 9, (u, v) =>
          at(
            mix(a, b, u),
            0.5 +
              (mix(c, e, v) - 0.5) * Math.max(0, 1 - (u * 2 - 1) ** 8) ** 0.154,
            (cr && !tail ? d * 0.62 : d) +
              curve * Math.sin(pi * u) * Math.sin(pi * v),
          ),
        );
      }
      lens("black", 0, 1, 0, 1, 0.013);
      if (tail) {
        if (gt) {
          for (let i = 0; i < 3; i++) {
            const u = i / 3;
            lens("red", u + 0.014, u + 0.324, 0.032, 0.965, 0.022, 0.017);
            lens("red", u + 0.052, u + 0.283, 0.094, 0.91, 0.041, 0.005);
            if (!i) lens("lamp", 0.049, 0.287, 0.082, 0.28, 0.051);
          }
        } else if (mini) {
          lens("chrome", 0.025, 0.976, 0.021, 0.972, 0.021);
          lens("red", 0.077, 0.916, 0.055, 0.941, 0.028, 0.017);
          lens("black", 0.185, 0.791, 0.229, 0.756, 0.048);
          lens("red", 0.239, 0.742, 0.294, 0.702, 0.055);
          lens("lamp", 0.193, 0.803, 0.391, 0.502, 0.062);
        } else {
          lens("red", 0.016, 0.985, 0.068, 0.931, 0.023);
          lens("black", 0.077, 0.963, 0.235, 0.773, 0.032);
          lens("lamp", 0.123, 0.939, 0.367, 0.619, 0.039);
        }
        // Wrap the rear lenses onto the quarters.
        if (!gt)
          patch("red", 23, 7, (u, v) => {
            const t = 1 - u * (mini ? 0.031 : 0.069);
            const h = (mini ? 0.162 : 0.117) * Math.sqrt(1 - u);
            return side(
              t,
              belt(t) -
                (mini ? 0.291 : 0.212) +
                (mini ? 0.062 : -0.082) * u +
                (v * 2 - 1) * h,
              s,
              0.008,
            );
          });
      } else {
        lens(gt ? "black" : "disc", 0.019, 0.986, 0.046, 0.955, 0.018);
        lens("chrome", 0.048, 0.944, 0.086, 0.187, 0.026);
        if (cr) lens("lamp", 0.078, 0.914, 0.116, 0.233, 0.036);
        lens(
          gt ? "amber" : "lens",
          gt ? 0.698 : 0.773,
          0.943,
          0.222,
          0.882,
          0.033,
        );
        for (let j = 0; j < 4; j++)
          lens(
            gt ? "chrome" : "lamp",
            0.737 + 0.05 * j,
            0.754 + 0.05 * j,
            0.252,
            0.811,
            0.041,
          );
        const x = gt ? 0.554 : 0.796;
        projector(
          x * s,
          gt ? 0.768 : 0.868,
          gt ? 0.079 : 0.066,
          gt ? 0.082 : 0.085,
          0.034,
        );
        if (cr) projector(0.689 * s, 0.828, 0.035, 0.049, 0.033);
        lens("lens", 0.03, 0.96, 0.064, 0.961, 0.043);
        if (gt)
          patch("amber", 13, 3, (u, v) =>
            side(
              0.041 + 0.044 * u,
              belt(0.041 + 0.044 * u) - 0.147 + 0.026 * v,
              s,
              0.006,
            ),
          );
      }
    }
  }
  if ((gt || mini) && !m.hood) {
    const span = gt ? 0.284 : 0.259,
      start = gt ? 0.127 : 0.065;
    patch("hood", 19, 30, (u, v) => {
      const x = 2 * v - 1;
      return top(
        start + (gt ? 0.151 : 0.096) * u,
        x * span,
        0.005 + (gt ? 0.061 : 0.033) * (1 - u * u) * (1 - x ** 8),
      );
    });
    patch("black", 24, 6, (u, v) =>
      top(
        start - 0.001,
        (2 * u - 1) * span,
        0.004 + (gt ? 0.057 : 0.031) * v * (1 - (2 * u - 1) ** 8),
      ),
    );
  }
  if (mini) {
    // The helmet lip cantilevers over the steep glass, with a black underside.
    for (const [key, y] of [
      [roofKey, 0.024],
      ["rubber", -0.006],
    ])
      patch(key, 42, 11, (u, v) => {
        const x = u * 2 - 1,
          p = cabin(back - 0.016 + v * 0.021, x);
        p[1] += y + 0.017 * Math.sin(pi * v);
        p[2] -= 0.088 * v * (1 - 0.217 * x * x);
        return p;
      });
    if (!m.spoiler)
      patch("body", 36, 7, (u, v) =>
        top(0.929 + v * 0.065, 0.886 * (u * 2 - 1), 0.017 + 0.064 * v),
      );
  }
  if (cr) {
    patch("roof", 23, 15, (u, v) => {
      const p = cabin(0.658 + 0.036 * u, 0.037 * (2 * v - 1));
      p[1] += 0.009 + 0.066 * Math.sin(pi * v) * Math.sin(pi * u * u);
      return p;
    });
    patch("rubber", 32, 5, (u, v) =>
      cabin(0.914 + 0.028 * v, 0.89 * (2 * u - 1), 0.019),
    );
  }
  if (mini)
    for (const sideSign of [-1, 1]) {
      patch("amber", 20, 4, (u, v) => {
        const a = 0.29 + 0.28 * u;
        return side(
          station(axles[0] + (0.356 + 0.016 * v) * Math.cos(a)),
          cy + 0.366 * Math.sin(a),
          sideSign,
          0.04,
        );
      });
    }
  if (gt && !m.spoiler) {
    for (const s of [-1, 1])
      box("body", s * 0.527, 0.985, -L + 0.324, 0.075, 0.141, 0.139, 0.028);
    patch("body", 44, 22, (u, v) => {
      const x = 2 * u - 1,
        a = 2 * pi * v;
      return [
        0.739 * x,
        1.04 + 0.019 * Math.sin(a) - 0.012 * x * x,
        -L + 0.269 + 0.112 * Math.cos(a) + 0.121 * x * x,
      ];
    });
  }
  for (const [key, { pos, uv, ix }] of groups) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    add(g, key);
  }
}
