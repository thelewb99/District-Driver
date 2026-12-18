// Cross-sections in metres. Each station describes the edge of the bonnet,
// maximum body width, centre crown and the tumblehome above the doors.
import * as T from "./three.js";
import { sample } from "./coachwork.js";
const designs = {
  crz: {
    body: [
      [0, 0.643, 0.749, 0.021],
      [0.042, 0.721, 0.808, 0.027],
      [0.138, 0.823, 0.867, 0.032],
      [0.253, 0.879, 0.856, 0.033],
      [0.331, 0.901, 0.835, 0.024],
      [0.494, 0.945, 0.831, 0.023],
      [0.631, 0.988, 0.852, 0.019],
      [0.739, 1.047, 0.863, 0.025],
      [0.839, 1.099, 0.87, 0.019],
      [0.927, 1.122, 0.826, 0.016],
      [1, 1.078, 0.733, 0.01],
    ],
    roof: [
      [0.266, 0, 0],
      [0.363, 0.196, 0.085],
      [0.468, 0.353, 0.156],
      [0.54, 0.389, 0.171],
      [0.605, 0.364, 0.164],
      [0.677, 0.313, 0.14],
      [0.787, 0.199, 0.12],
      [0.86, 0.109, 0.093],
      [0.965, 0, 0],
    ],
    glass: [0.471, 0.649, 0.811, 0.657],
    ends: [0.301, 0.166],
    sill: 0.144,
  },
  mustang: {
    body: [
      [0, 0.727, 0.757, 0.029],
      [0.034, 0.765, 0.859, 0.033],
      [0.11, 0.799, 0.919, 0.039],
      [0.209, 0.825, 0.931, 0.036],
      [0.299, 0.824, 0.898, 0.036],
      [0.466, 0.824, 0.866, 0.018],
      [0.571, 0.832, 0.878, 0.023],
      [0.632, 0.845, 0.917, 0.026],
      [0.716, 0.896, 0.945, 0.028],
      [0.778, 0.922, 0.944, 0.025],
      [0.91, 0.961, 0.908, 0.018],
      [0.971, 0.971, 0.873, 0.015],
      [1, 0.954, 0.821, 0.015],
    ],
    roof: [
      [0.317, 0, 0],
      [0.391, 0.208, 0.084],
      [0.46, 0.4, 0.144],
      [0.491, 0.46, 0.156],
      [0.537, 0.478, 0.159],
      [0.604, 0.464, 0.17],
      [0.638, 0.426, 0.173],
      [0.681, 0.324, 0.148],
      [0.758, 0.085, 0.099],
      [0.804, 0, 0],
    ],
    glass: [0.474, 0.624, 0.705, 0.592],
    ends: [0.247, 0.138],
    sill: 0.148,
  },
  mini: {
    body: [
      [0, 0.744, 0.703, 0.027],
      [0.023, 0.791, 0.763, 0.032],
      [0.056, 0.826, 0.799, 0.035],
      [0.108, 0.854, 0.826, 0.036],
      [0.174, 0.875, 0.839, 0.041],
      [0.274, 0.899, 0.812, 0.033],
      [0.381, 0.902, 0.797, 0.024],
      [0.569, 0.915, 0.8, 0.026],
      [0.716, 0.942, 0.823, 0.022],
      [0.805, 0.957, 0.847, 0.025],
      [0.892, 0.97, 0.843, 0.024],
      [0.969, 0.971, 0.801, 0.021],
      [1, 0.946, 0.742, 0.025],
    ],
    roof: [
      [0.284, 0, 0],
      [0.352, 0.187, 0.059],
      [0.421, 0.362, 0.099],
      [0.467, 0.414, 0.115],
      [0.558, 0.423, 0.118],
      [0.634, 0.404, 0.119],
      [0.713, 0.351, 0.101],
      [0.752, 0.31, 0.085],
      [0.824, 0.147, 0.056],
      [0.913, 0, 0],
    ],
    glass: [0.439, 0.707, 0.866, 0.641],
    ends: [0.231, 0.126],
    sill: 0.151,
  },
};
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (t) => Math.min(1, Math.max(0, t)),
  bell = (x) => Math.exp(-x * x),
  pi = Math.PI;
export function sculpt({
  id,
  baking = false,
  gtDetails,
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
    Math.abs(x) ** (gt ? 3.17 : cr && t < 0.3 ? 2.87 : 2.72) *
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
      ? 0.026 * bell((h - 0.087) / 0.019) -
        0.064 * swell * bell((low - 0.626) / 0.205) +
        0.017 * lip * bell((h - 0.188) / 0.112) +
        0.014 * bell((h - 0.156) / 0.029) * clamp((t - 0.56) / 0.104)
      : cr
        ? 0.022 * bell((h - 0.158 + 0.147 * t) / 0.037) -
          0.043 * swell * bell((low - 0.325 - 0.22 * (t - 0.45)) / 0.235) +
          0.019 * bell((t - 0.727) / 0.112) * bell((h - 0.189) / 0.144)
        : 0.024 * bell((h - 0.091) / 0.069) -
          0.027 * swell * bell((low - 0.27) / 0.186) +
          0.012 * lip * bell((low - 0.394) / 0.243);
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
      ? 0.022 * bell((r - 0.425 - 0.35 * t) / 0.054) +
        0.022 * clamp((0.47 + t * 0.31 - r) / 0.135) -
        0.01 * bell((r - 0.578 - 0.32 * t) / 0.071)
      : cr
        ? 0.017 * bell((r - 0.789) / 0.141) - 0.009 * bell((r - 0.63) / 0.052)
        : 0.016 * bell(x / 0.52) + 0.026 * bell((r - 0.808) / 0.134);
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
    patch(k, 54, 46, (u, v) => {
      const x = 2 * v - 1;
      return top(
        mix(a, b, u),
        x,
        k === "black"
          ? -0.432 * (1 - x ** 10) * clamp(10 * u) * clamp(9 * (1 - u))
          : 0,
      );
    });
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
          ? (mini ? 0.159 : gt ? 0.184 : 0.096) + 0.076 * u
          : mini
            ? 0.081
            : 0.089;
      patch("rubber", 32, 4, (u, v) =>
        cabin(mix(a, b, u), s * (1 - (band(u) + 0.026) * v), 0.004),
      );
      patch(
        mini && a === back ? roofKey : mini ? "black" : "body",
        32,
        5,
        (u, v) =>
          cabin(
            mix(a, b, u),
            s * (1 - band(u) * v),
            mini && a === back ? 0.002 : 0.009,
          ),
      );
    }
    for (const y of [0, 0.964])
      patch("rubber", 3, 30, (u, v) =>
        cabin(mix(a, b, y + 0.036 * u), 1.875 * (v - 0.5), 0.005),
      );
  }
  for (const s of [-1, 1]) {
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
      patch(
        mini ? (baking ? "mini_arch" : "rubber") : "fenders",
        55,
        7,
        (u, v) =>
          ring(
            u,
            v,
            (mini ? 0.027 : 0.014) * Math.sin(pi * v) + 0.012 * (1 - v),
          ),
      );
      for (const end of [0, 1])
        patch(
          mini ? (baking ? "mini_arch" : "rubber") : "fenders",
          9,
          6,
          (u, v) => {
            const p = ring(end, v, 0.012 * (1 - v) + 0.017 * Math.sin(pi * v));
            p[1] -= u * (cy - sill);
            return p;
          },
        );
    }
    const lo = station(axles[0] - rad - 0.064),
      hi = station(axles[1] + rad + 0.059);
    patch(mini ? (baking ? "mini_sill" : "rubber") : "skirts", 34, 7, (u, v) =>
      side(
        mix(lo - 0.011, hi + 0.01, u),
        sill + 0.087 * v,
        s,
        0.03 * Math.sin(pi * v) + 0.004,
      ),
    );
    const start = Math.max(lo, A + (mini ? 0.036 : 0.018));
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
      // The door swage fans out to meet a deep scoop ahead of the rear arch.
      for (const upper of [false, true])
        patch("body", 56, 8, (u, v) => {
          const t = mix(start - 0.003, door + 0.008, u);
          const y = upper ? 0.657 + u * 0.036 : 0.439 - u * 0.147;
          return side(
            t,
            y + v * (0.039 + u * 0.008),
            s,
            0.003 +
              (0.009 + 0.023 * u) * Math.sin(pi * v) * Math.sin(pi * u * 0.84),
          );
        });
      // The lip sits proud of the deep vent and rolls into the rear quarter.
      const duct = (u, v, d) => {
        const t = 0.607 + 0.014 * v + 0.067 * u * (0.68 + v * 0.32);
        const y = mix(0.288 + 0.034 * u, 0.735 + 0.017 * u, v);
        return side(t, y, s, d * clamp(12 * v) * clamp(12 * (1 - v)));
      };
      patch("body", 25, 17, (u, v) =>
        duct(u, v, 0.004 + 0.067 * (1 - u) ** 1.4),
      );
      patch("body", 11, 22, (u, v) => {
        const p = duct(0, v, 0.066 * u);
        p[2] += 0.074 * (1 - u) * (0.75 + 0.29 * v);
        return p;
      });
      const grille = (u, v, d) => {
        const p = duct(0, 0.129 + 0.745 * v, 0.011 + u * 0.047 + d);
        p[2] += 0.074 * (1 - u) * (0.75 + 0.29 * v) + d;
        return p;
      };
      patch("black", 10, 18, (u, v) => grille(u, v, 0.006));
      for (let j = 1; j < 10; j++)
        patch("ceramic", 8, 1, (u, v) => grille(u, j * 0.1 + 0.013 * v, 0.008));
      // A return seam around the duct stays visible from the rear.
      for (const v of [0.04, 0.964])
        patch("rubber", 21, 1, (u, q) => {
          const p = duct(u, v, 0.016 + 0.046 * (1 - u));
          p[1] += (q - 0.5) * 0.005;
          return p;
        });
      patch("rubber", 19, 1, (u, v) => {
        const p = duct(0.945, u, 0.012);
        p[2] += 0.004 * v;
        return p;
      });
      // Small GT lettering on each front wing.
      const badge = (u, v) =>
        side(0.296 + 0.029 * u, 0.576 + 0.045 * v, s, 0.011);
      for (const [a, b, c, d] of [
        [0, 0, 0.096, 1],
        [0, 0.805, 0.5, 1],
        [0, 0, 0.5, 0.2],
        [0.407, 0, 0.5, 0.56],
        [0.246, 0.42, 0.5, 0.56],
        [0.55, 0.805, 1, 1],
        [0.72, 0, 0.814, 1],
      ])
        patch("chrome", 6, 2, (u, v) =>
          badge(mix(a, c, u) + 0.062 * v, mix(b, d, v)),
        );
    }
    if (mini) {
      // Cooper S side scuttle.
      const scoop = (u, v, d) => {
        const t = lo - 0.033 + 0.046 * u;
        return side(
          t,
          belt(t) -
            0.132 +
            (2 * v - 1) * 0.041 * Math.sqrt(1 - (u * 2 - 1) ** 8),
          s,
          d,
        );
      };
      patch("chrome", 20, 9, (u, v) =>
        scoop(u, v, 0.015 + 0.016 * Math.sin(pi * v)),
      );
      patch("black", 20, 8, (u, v) =>
        scoop(0.067 + u * 0.876, 0.118 + v * 0.762, 0.031),
      );
      patch("lamp", 15, 1, (u, v) =>
        scoop(0.073 + u * 0.816, 0.469 + 0.122 * v, 0.045),
      );
    }
    if (!mini && s === -1)
      patch("rubber", 34, 3, (u, v) => {
        const a = pi * 2 * u,
          r = 0.064 + v * 0.005;
        return side(
          0.842 + (Math.cos(a) * r) / (2 * L),
          belt(0.842) - 0.109 + Math.sin(a) * r,
          s,
          0.006,
        );
      });
    if (mini) {
      // The bonnet wraps past the headlight all the way to the arch band.
      patch("rubber", 51, 1, (u, v) => {
        const t = 0.036 + 0.272 * u;
        const y = belt(t) - 0.129 + 0.028 * Math.sin(u * pi) - 0.086 * u ** 10;
        return side(t, y + 0.005 * v, s, 0.004);
      });
      // Black glass surround and polished belt rail.
      for (const [k, lo, h] of [
        ["rubber", 0.024, 0.018],
        ["chrome", 0.014, 0.011],
      ])
        patch(k, 70, 2, (u, v) => {
          const t = mix(A, B, u);
          return side(
            t,
            belt(t) - lo + h * v,
            s,
            k === "chrome" ? 0.014 : 0.008,
          );
        });
      if (s === 1) {
        for (const [k, r, d] of [
          ["rubber", 0.083, 0.008],
          ["chrome", 0.075, 0.013],
          ["disc", 0.059, 0.022],
          ["chrome", 0.053, 0.027],
        ]) {
          patch(k, 34, 6, (u, v) => {
            const a = 2 * pi * u;
            const t = 0.829 + (Math.cos(a) * r * v) / (2 * L),
              y = belt(0.829) - 0.13 + Math.sin(a) * r * v;
            return [
              s * (flank(0.829, belt(0.829) - 0.13) + d + 0.006 * (1 - v * v)),
              y,
              endpoint(t, 1),
            ];
          });
        }
      }
    }
    // The side glass replaces the opening in the door frame.
    const frame = mini ? "black" : "body";
    const startGlass = A + (mini ? 0.009 : 0.019);
    for (const [a, b] of [
      [A, startGlass],
      [quarter, B],
    ])
      patch(frame, 20, 12, (u, v) => pillar(mix(a, b, u), v, s));
    const pane = (u) => {
      const t = mix(startGlass, quarter, u),
        h = Math.max(0.025, arch(t));
      const pad = Math.min(0.44, (mini ? 0.012 : gt ? 0.021 : 0.026) / h);
      const below = pad + (cr ? 0.47 : mini ? 0.016 : 0.033) * u ** 5;
      const cap = clamp(
        Math.min(u * 19, (1 - u) * (mini ? 7 : gt ? 5.8 : 4.7)),
      );
      return [t, below, below + Math.max(0, 1 - pad - below) * cap ** 0.64];
    };
    const glassPt = (u, v, d) => {
      const [t, lo, hi] = pane(u);
      return pillar(t, mix(lo, hi, v), s, d);
    };
    for (const upper of [false, true])
      patch(frame, 84, 7, (u, v) => {
        const [t, lo, hi] = pane(u);
        return pillar(t, upper ? mix(hi, 1, v) : lo * v, s);
      });
    patch("glass", 84, 12, (u, v) => glassPt(u, v, 0.001));
    for (const k of [0, 1])
      patch("rubber", 84, 3, (u, v) => glassPt(u, k, 0.009 - 0.024 * v));
    for (const k of [0, 0.96])
      patch(mini && !k ? "chrome" : "rubber", 60, 1, (u, v) =>
        glassPt(u, k + v * 0.04, 0.011),
      );
    const split = (door - startGlass) / (quarter - startGlass);
    patch("black", 5, 15, (u, v) =>
      glassPt(
        split +
          (cr ? 0.053 : gt ? 0.049 : 0.031) * u -
          (mini ? 0.004 : gt ? 0.089 : 0.046) * v,
        v,
        0.014,
      ),
    );
    if (mini) {
      // Helmet side panel follows the A-pillar to the long swept rear return.
      // Continue across the B-pillar to conceal the glazing join.
      const capEdge = (t) =>
        sample(
          [
            [0.386, 0.032],
            [0.444, 0.119],
            [0.512, 0.096],
            [0.592, 0.114],
            [0.643, 0.176],
            [0.703, 0.324],
            [0.76, 0.431],
            [0.789, 0.477],
            [0.821, 0.044],
          ],
          t,
          1,
        );
      const cap = (u, v, d) => {
        const t = mix(0.429, 0.819, u);
        const q = 1 - capEdge(t) * (1 - v) * clamp((t - 0.429) / 0.016);
        const p = pillar(
          t,
          q,
          s,
          (d * (1 - v) + 0.022 * Math.sin(pi * v)) * clamp((t - 0.429) / 0.016),
        );
        p[1] += 0.006 * v * clamp((t - 0.429) / 0.016);
        return p;
      };
      patch(roofKey, 74, 11, (u, v) => cap(u, v, 0.027));
      patch("rubber", 74, 3, (u, v) => cap(u, 0, 0.027 * (1 - v)));
      patch(roofKey, 74, 3, (u, v) => {
        const p = cap(u, 1, 0.027);
        p[1] -= 0.01 * v;
        return p;
      });
      // Rear glass sits within the dark C pillar, below the white roof return.
      patch("black", 36, 4, (u, v) =>
        cabin(mix(back + 0.006, B - 0.007, u), s * (0.76 + 0.235 * v), 0.006),
      );
      // Turn the cap around the upper glass, into the roof spoiler.
      patch(roofKey, 34, 6, (u, v) => {
        const t = mix(back - 0.017, 0.816, u);
        const p = cabin(
          t,
          s * (1 - v * 0.121 * clamp((0.819 - t) / 0.078)),
          0.015 - 0.006 * u,
        );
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
      const rim = tail ? 0.064 : gt ? 0.079 : mini ? 0.098 : 0.061;
      const tip = tail ? 0.395 : gt ? 0.451 : mini ? 0.41 : 0.391;
      const plane = 1 - ((y - tip) / (1 - tip)) ** 2;
      const crease = tail
        ? 0.024 * bell((y - 0.387) / 0.109)
        : gt
          ? 0.028 * bell((y - 0.49) / 0.109)
          : cr
            ? 0.02 * bell((y - 0.126) / 0.065)
            : 0.018 * bell((y - 0.45) / 0.131);
      const a = Math.abs(x);
      // Vertical lands separate the headlamp panel, impact bar and air dam.
      // Cut all three lower apertures into the painted bumper itself.
      const profile =
        gt && !tail
          ? 0.014 * bell((y - 0.553) / 0.057) -
            0.041 * bell((y - 0.353) / 0.117) * clamp((a - 0.502) / 0.111) +
            0.033 * bell((y - 0.086) / 0.086) -
            0.066 *
              clamp((0.552 + 0.224 * (y - 0.37) - a) / 0.064) *
              clamp((y - 0.07) / 0.063) *
              clamp((0.365 - y) / 0.055) -
            0.052 *
              clamp(
                (0.187 - Math.abs(a - 0.751 + 0.128 * (y - 0.22))) / 0.058,
              ) *
              clamp((y - 0.061) / 0.062) *
              clamp((0.387 - y) / 0.076) -
            0.058 *
              clamp((0.431 - 0.31 * (1 - y) - a) / 0.058) *
              clamp((y - 0.639) / 0.053) *
              clamp((1 - y) / 0.056)
          : gt && tail
            ? 0.021 * bell((y - 0.404) / 0.07) -
              0.033 * bell((y - 0.298) / 0.119) -
              0.046 *
                clamp((0.343 - a) / 0.066) *
                clamp((y - 0.48) / 0.021) *
                clamp((0.852 - y) / 0.075)
            : mini && !tail
              ? -0.036 *
                  clamp((0.683 - a - 0.324 * (y - 0.44)) / 0.059) *
                  clamp((y - 0.431) / 0.064) *
                  clamp((0.814 - y) / 0.038) -
                0.059 *
                  clamp((0.586 - a + 0.14 * y) / 0.084) *
                  clamp((y - 0.08) / 0.054) *
                  clamp((0.359 - y) / 0.046) -
                0.047 *
                  clamp((0.159 - Math.abs(a - 0.805)) / 0.063) *
                  clamp((y - 0.077) / 0.093) *
                  clamp((0.395 - y) / 0.075) +
                0.03 * bell((y - 0.409) / 0.091)
              : mini && tail
                ? -0.052 *
                    clamp((0.39 - a) / 0.08) *
                    clamp((y - 0.242) / 0.055) *
                    clamp((0.46 - y) / 0.071) +
                  0.028 * bell((y - 0.461) / 0.053)
                : 0;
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
                  profile +
                  crease * (1 - y) +
                  Math.min(kit, 2) * 0.032 * (1 - y) ** 2)),
      ];
    }
    patch(
      key,
      cr ? (tail ? 66 : 124) : !tail ? 112 : 74,
      cr ? (tail ? 34 : 58) : !tail ? 69 : 38,
      (u, v) => end(2 * u - 1, v),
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
          mix(
            tail ? 0.523 : mini ? 0.457 : gt ? 0.542 : 0.469,
            tail ? 0.516 : mini ? 0.467 : gt ? 0.498 : 0.44,
            u,
          ) +
            0.006 * v,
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
    // A continuous arc from the inner tip to the wing. Positions past the
    // bumper seam follow the side panel in metres, including its return.
    function sweptLight(s) {
      const outline = gt
        ? [
            [0.38, 0.519, 0.526],
            [0.42, 0.509, 0.59],
            [0.489, 0.513, 0.677],
            [0.54, 0.516, 0.691],
            [0.737, 0.528, 0.702],
            [0.94, 0.547, 0.706],
            [1, 0.559, 0.705],
            [1.087, 0.597, 0.701],
            [1.151, 0.682, 0.686],
          ]
        : [
            [0.49, 0.458, 0.463],
            [0.552, 0.466, 0.541],
            [0.635, 0.473, 0.621],
            [0.699, 0.48, 0.656],
            [0.963, 0.55, 0.714],
            [1, 0.58, 0.719],
            [1.065, 0.616, 0.735],
            [1.169, 0.684, 0.748],
            [1.218, 0.75, 0.751],
          ];
      const at = (a, y, d) => {
        if (a <= 1) {
          const p = end(s * a, (y - sill) / (H - sill), d);
          p[0] += s * d * 0.39 * clamp((a - 0.55) / 0.45);
          return p;
        }
        const t = (a - 1) * (gt ? 0.47 : 0.4);
        if (cr && y > belt(t)) {
          const p = top(t + ((y - belt(t)) * 0.159) / (H - sill), s);
          p[0] += s * d * 0.39;
          p[1] += d;
          p[2] += d * clamp(1 - t / 0.027);
          return p;
        }
        const p = side(t, y, s, d * 0.39);
        if (cr) p[1] += d * clamp((y - sill) / (belt(t) - sill)) ** 9;
        p[2] += d * clamp(1 - t / 0.027);
        return p;
      };
      const pane = (k, start, stop, lo, hi, depth, bow = 0) => {
        // Keep a shared station at the turn so the stitches never cross the fender.
        const points = [start, ...(start < 1 && stop > 1 ? [1] : []), stop];
        for (let i = 1; i < points.length; i++)
          patch(
            k,
            Math.max(3, Math.ceil((points[i] - points[i - 1]) * 68)),
            8,
            (u, v) => {
              const a = mix(points[i - 1], points[i], u);
              const frac = (a - start) / (stop - start);
              return at(
                a,
                mix(
                  sample(outline, a, 1),
                  sample(outline, a, 2),
                  mix(lo, hi, v),
                ),
                depth + bow * Math.sin(pi * frac) * Math.sin(pi * v),
              );
            },
          );
      };
      const a = outline[0][0],
        b = outline.at(-1)[0];
      pane("black", a, b, 0, 1, 0.008);
      pane("rubber", a + 0.017, b - 0.011, 0.044, 0.961, 0.013);
      pane("chrome", a + 0.034, b - 0.026, 0.083, 0.156, 0.018);
      if (gt) {
        // Fluted inner headlamp bucket and outboard indicator. Each facet
        // follows the headlamp, including the wrap around the front corner.
        pane("chrome", 0.468, 0.735, 0.158, 0.874, 0.019);
        pane("ceramic", 0.481, 0.703, 0.19, 0.846, 0.024, 0.003);
        for (let j = 0; j < 14; j++)
          pane(
            "reflector",
            0.483 + j * 0.016,
            0.495 + j * 0.016,
            0.195,
            0.828,
            0.029,
            0.005,
          );
        for (const [k, r, inner, d] of [
          ["reflector", 1, 0, 0.036],
          ["chrome", 0.89, 0.811, 0.039],
          ["disc", 0.74, 0, 0.04],
          ["reflector", 0.55, 0, 0.044],
          ["lamp", 0.28, 0, 0.046],
        ]) {
          patch(k, 28, 4, (u, v) => {
            const a = u * 2 * pi,
              q = mix(inner, 1, v) * r;
            const flat = (t) => Math.sign(t) * Math.abs(t) ** 0.73;
            return at(
              0.603 + 0.089 * q * flat(Math.cos(a)),
              0.603 + 0.064 * q * flat(Math.sin(a)),
              d + 0.007 * (1 - q * q),
            );
          });
        }
        pane("disc", 0.802, 0.945, 0.192, 0.811, 0.022, 0.004);
        for (let i = 0; i < 8; i++)
          pane(
            i === 4 ? "amber" : "chrome",
            0.79 + 0.018 * i,
            0.795 + 0.018 * i,
            0.202,
            0.766,
            0.031,
            0.003,
          );
        pane("amber", 0.968, 1.134, 0.19, 0.834, 0.018, 0.003);
        for (let j = 0; j < 6; j++)
          pane(
            "amber",
            0.969 + 0.025 * j,
            0.976 + 0.025 * j,
            0.224,
            0.827,
            0.024,
            0.002,
          );
        pane("reflector", 0.783, 1.124, 0.847, 0.909, 0.024);
        pane("black", 0.762, 1.121, 0.889, 0.938, 0.026);
      } else {
        for (const [x, y, rx, ry] of [
          [0.688, 0.554, 0.052, 0.044],
          [0.837, 0.581, 0.078, 0.061],
        ]) {
          for (const [k, r, t, d] of [
            ["chrome", 1, 0, 0.021],
            ["black", 0.9, 0, 0.024],
            ["reflector", 0.8, 0, 0.027],
            ["lamp", 0.78, 0.86, 0.03],
            ["black", 0.61, 0, 0.032],
            ["lens", 0.52, 0, 0.037],
            ["projector", 0.435, 0, 0.041],
          ]) {
            patch(k, 32, 5, (u, v) => {
              const f = mix(t, 1, v) * r;
              return at(
                x + rx * f * Math.cos(2 * pi * u),
                y + ry * f * Math.sin(2 * pi * u),
                d + 0.006 * (1 - f * f),
              );
            });
          }
        }
        pane("chrome", 0.931, b - 0.027, 0.212, 0.87, 0.023);
        pane("amber", 0.965, b - 0.048, 0.54, 0.718, 0.029);
        for (let i = 0; i < 10; i++)
          pane(
            "lamp",
            0.59 + 0.036 * i,
            0.616 + 0.036 * i,
            0.104,
            0.195,
            0.027,
          );
      }
      pane(
        "lens",
        a + 0.012,
        b - 0.01,
        0.032,
        0.966,
        gt ? 0.027 : 0.046,
        gt ? 0.029 : 0.009,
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
          end((2 * u - 1) * widthAt(v), 0.081 + 0.617 * v, d);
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
                0.081 + 0.617 * v + (0.033 - 0.006 * w) * Math.sin(u * 2 * pi),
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
                x = 0.445 + 0.512 * a;
              return end(
                s * x,
                0.088 +
                  0.013 * a +
                  (0.025 + 0.252 * Math.sin(a * 1.98)) * (v * (1 - 2 * t) + t),
                d,
              );
            });
          }
          for (let i = 0; i < 5; i++)
            patch("rubber", 21, 1, (u, v) =>
              end(
                s * (0.511 + 0.414 * u),
                0.128 +
                  0.014 * u +
                  (0.056 + 0.139 * Math.sin(1.83 * u)) * (i * 0.2 + v * 0.051),
                0.022,
              ),
            );
          projector(s * 0.833, 0.222, 0.065, 0.084, 0.026);
          patch("front", 36, 8, (u, v) =>
            end(
              s * (0.501 + 0.494 * u),
              0.357 + 0.171 * u + 0.107 * v,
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
        intake(0, 0.274, 0.404, 0.662, 0.98, 0.005, false, 0, 6);
        for (let row = 0; row < 7; row++)
          for (let col = -11; col <= 11; col++) {
            const y = 0.687 + row * 0.044,
              x = (col + 0.5 * (row % 2)) * 0.037;
            if (Math.abs(x) > 0.234 + row * 0.021) continue;
            patch("rubber", 6, 1, (u, v) =>
              end(
                x + (0.021 - 0.004 * v) * Math.cos(2 * pi * u),
                y + (0.028 - 0.006 * v) * Math.sin(2 * pi * u),
                0.021,
              ),
            );
          }
        // New Edge GT bumper. The broad centre mouth has crisp corners,
        // flanked by tapered fog pockets and a sculpted lower chin.
        intake(0, 0.451, 0.527, 0.105, 0.344, 0.007, false, 0, 7);
        for (let i = 0; i < 4; i++)
          band(
            "rubber",
            0,
            0.434 + 0.016 * i,
            0.434 + 0.016 * i,
            0.132 + 0.057 * i,
            0.143 + 0.057 * i,
            0.023,
            7,
          );
        for (const s of [-1, 1]) {
          const fog = (u, v, d) => {
            const r = 1 - (0.086 + 0.048 * v) * (v * 2 - 1) ** 4;
            const x =
              0.745 - 0.041 * (v - 0.5) + (u * 2 - 1) * (0.133 + 0.016 * v) * r;
            return end(s * x, 0.112 + v * (0.19 + 0.052 * u) + 0.02 * u, d);
          };
          patch("rubber", 18, 15, (u, v) => fog(u, v, 0.012));
          patch("black", 18, 15, (u, v) =>
            fog(0.048 + u * 0.904, 0.058 + v * 0.885, 0.017),
          );
          projector(s * 0.764, 0.239, 0.072, 0.093, 0.032);
          patch("front", 48, 10, (u, v) =>
            end(
              s * (0.517 + 0.483 * u),
              0.04 + 0.048 * u + v * (0.079 + 0.08 * u),
              0.002 + 0.034 * Math.sin(pi * v) * Math.sin(pi * u),
            ),
          );
          patch("rubber", 44, 1, (u, v) =>
            end(s * u, 0.629 + 0.061 * u * u + 0.008 * v, 0.005),
          );
          patch("front", 40, 9, (u, v) =>
            end(
              s * u,
              0.46 + 0.15 * v + 0.074 * u * u,
              0.003 + 0.018 * Math.sin(pi * v),
            ),
          );
          patch("black", 31, 1, (u, v) =>
            end(s * (0.438 + 0.547 * u), 0.989 + 0.006 * v, 0.006),
          );
          // Canted side returns tuck the lower lip behind each foglight.
          patch("front", 31, 8, (u, v) =>
            end(
              s * (0.557 + 0.424 * u),
              0.085 + 0.33 * v + 0.022 * u,
              0.002 +
                0.022 *
                  Math.sin(pi * u) *
                  Math.sin(pi * v) *
                  clamp((u - 0.68) / 0.219),
            ),
          );
          patch("rubber", 24, 4, (u, v) =>
            end(s * (0.36 + 0.605 * u), 0.025 + 0.016 * v + 0.01 * u, 0.017),
          );
        }
        const horse = [
          [
            [-0.069, 0.789],
            [-0.043, 0.828],
            [0.004, 0.81],
            [0.047, 0.856],
            [0.083, 0.832],
            [0.049, 0.825],
            [0.022, 0.774],
            [-0.029, 0.79],
          ],
          [
            [-0.04, 0.811],
            [-0.078, 0.82],
            [-0.115, 0.786],
            [-0.08, 0.799],
          ],
          [
            [-0.031, 0.797],
            [-0.044, 0.757],
            [-0.082, 0.741],
            [-0.055, 0.77],
            [-0.054, 0.812],
          ],
          [
            [0.013, 0.79],
            [0.052, 0.78],
            [0.087, 0.753],
            [0.042, 0.767],
            [0.008, 0.764],
          ],
        ];
        for (const poly of horse)
          for (let i = 1; i < poly.length - 1; i++)
            patch("alloy", 1, 1, (u, v) =>
              end(
                ...[0, 1].map((k) =>
                  mix(poly[0][k], mix(poly[i][k], poly[i + 1][k], v), u),
                ),
                0.062,
              ),
            );
      } else {
        // The grille is a mesh insert in a rolled chrome surround. All
        // four edges use a common perimeter to avoid the gap at the corners.
        const trimAt = (u, v, d) => {
          const a = u * 2 * pi;
          const sc = (q) => Math.sign(q) * Math.abs(q) ** 0.62;
          const h = sc(Math.sin(a));
          return end(
            (0.589 - 0.081 * h + v * 0.031) * sc(Math.cos(a)),
            0.634 + (0.157 + v * 0.036) * h,
            d,
          );
        };
        patch("black", 71, 12, (u, v) => {
          const a = u * 2 * pi;
          const sc = (q) => Math.sign(q) * Math.abs(q) ** 0.62;
          const h = sc(Math.sin(a));
          return end(
            v * (0.592 - 0.081 * h) * sc(Math.cos(a)),
            0.634 + 0.161 * v * h,
            0.013,
          );
        });
        patch("black", 78, 6, (u, v) => trimAt(u, v, 0.016));
        patch("chrome", 78, 7, (u, v) =>
          trimAt(u, 0.084 + v * 0.81, 0.019 + 0.013 * Math.sin(v * pi)),
        );
        for (let j = 0; j < 7; j++)
          for (let i = -13; i <= 13; i++) {
            const x = (i + 0.5 * (j % 2)) * 0.046,
              y = 0.496 + 0.043 * j;
            if (Math.abs(x) > 0.603 - 0.014 * j - 0.09 * (j === 0 || j === 6))
              continue;
            patch("rubber", 6, 1, (u, v) =>
              end(
                x + (0.026 - 0.004 * v) * Math.cos(2 * pi * u),
                y + (0.029 - 0.005 * v) * Math.sin(2 * pi * u),
                0.025,
              ),
            );
          }
        // Raised S on the grille.
        const mark = [
          [0.46, 0.684],
          [0.362, 0.684],
          [0.356, 0.641],
          [0.445, 0.629],
          [0.43, 0.586],
          [0.33, 0.586],
        ];
        for (let j = 1; j < mark.length; j++) {
          const [x, y] = mark[j - 1],
            [X, Y] = mark[j],
            a = Math.atan2(Y - y, X - x);
          for (const [k, w, d] of [
            ["chrome", 0.032, 0.038],
            ["red", 0.019, 0.044],
          ])
            patch(k, 5, 2, (u, v) =>
              end(
                mix(x, X, u) + w * (v - 0.5) * Math.sin(a),
                mix(y, Y, u) - w * (v - 0.5) * Math.cos(a),
                d,
              ),
            );
        }

        intake(0, 0.519, 0.621, 0.093, 0.327, 0.008, false, 4, 4);
        for (const s of [-1, 1]) {
          intake(s * 0.487, 0.068, 0.089, 0.107, 0.313, 0.024, false, 0, 4);
          intake(s * 0.815, 0.123, 0.135, 0.14, 0.349, 0.014, false, 0, 3);
          ring("chrome", s * 0.813, 0.247, 0.094, 0.121, 0.024, 0.8);
          projector(s * 0.809, 0.249, 0.077, 0.098, 0.029);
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
                dx = 0.132 * r * q * Math.cos(a),
                dy = 0.129 * ry * q * Math.sin(a) + offset;
              const x = 0.592 + dx + 0.189 * dy,
                y = 0.653 + dy;
              // Seat the bezel on the same clamshell surface as the bonnet.
              const fy = clamp((y - sill) / (H - sill)),
                fx = clamp(x / flank(0, y));
              const base = end(fx, fy);
              const rEdge = clamp((q * r - 1.002) / 0.193);
              const plane = L - 0.144 - 0.611 * dx - 0.832 * dy;
              return [
                s * x,
                y,
                mix(
                  Math.max(base[2] + d * 0.74, plane + d * 0.75) +
                    0.009 * (1 - q * q),
                  base[2] - 0.011,
                  rEdge,
                ),
              ];
            });
          };
          pod("body", 1.23, 0.011);
          pod("black", 1.047, 0.017);
          pod("chrome", 1, 0.023, 0.873);
          pod("rubber", 0.992, 0.024, 0.98);
          pod("chrome", 0.912, 0.025, 0.942);
          pod("rubber", 0.88, 0.027);
          pod("black", 0.815, 0.03);
          pod("chrome", 0.775, 0.037, 0.878);
          pod("ceramic", 0.699, 0.036);
          pod("chrome", 0.562, 0.041, 0.771, 0.012);
          pod("lamp", 0.504, 0.044, 0.919, 0.012);
          pod("black", 0.408, 0.045, 0, 0.012);
          pod("lens", 0.286, 0.049, 0, 0.012);
          pod("projector", 0.238, 0.052, 0.765, 0.012);
          pod("black", 0.185, 0.053, 0, 0.012);
          pod("projector", 0.118, 0.055, 0, 0.014);
          pod("black", 0.224, 0.051, 0, -0.067, 0.175);
          pod("lamp", 0.179, 0.053, 0, -0.067, 0.136);
          pod("amber", 0.068, 0.055, 0, -0.067, 0.058);
          pod("lens", 0.913, 0.057);
          patch("chrome", 21, 3, (u, v) =>
            end(
              s * (0.642 + 0.224 * u),
              0.08 + 0.007 * v + 0.047 * u * u,
              0.021,
            ),
          );
          patch("rubber", 26, 4, (u, v) =>
            end(
              s * (0.392 + 0.608 * u),
              0.006 + 0.043 * v + 0.012 * u,
              0.013 + 0.021 * Math.sin(pi * v),
            ),
          );
          patch("front", 34, 7, (u, v) => {
            const x = 0.549 + 0.434 * u;
            return end(
              s * x,
              0.329 + 0.053 * v + 0.036 * u,
              0.008 + 0.015 * Math.sin(pi * v) * Math.sin(pi * u),
            );
          });
          // Black return from the lower duct to the wheel arch.
          patch("rubber", 26, 5, (u, v) =>
            side(
              mix(0.001, 0.096, u),
              sill + 0.019 + (0.031 + 0.026 * u) * v,
              s,
              0.01,
            ),
          );
          patch("rubber", 37, 1, (u, v) =>
            end(s * u, 0.426 + 0.084 * u * u + 0.007 * v, 0.012),
          );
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
      const py = cr ? 0.346 : gt ? 0.671 : 0.363;
      const pw = gt ? 0.198 : 0.339,
        ph = gt ? 0.097 : 0.065;
      band(
        "rubber",
        0,
        pw + 0.042,
        pw + 0.057,
        py - ph - 0.026,
        py + ph + 0.026,
        0.011,
        6,
      );
      band("bronze", 0, pw, pw, py - ph, py + ph, 0.019, 14);
      const glyphs = {
        D: "04003041433404",
        C: "40000444",
        R: "0400404202,2244",
        Z: "00400444",
        G: "400004444222",
        T: "0040,2024",
        M: "0400224044",
        I: "2024",
        N: "04004440",
        S: "400002424404",
      };
      const word = cr ? "DD CRZ" : gt ? "GT" : "MINI S";
      for (let j = 0; j < word.length; j++) {
        const cx = (j - (word.length - 1) * 0.5) * 0.086;
        if (word[j] === " ") continue;
        for (const path of glyphs[word[j]].split(",")) {
          const pt = (i) => [
            cx + (Number(path[i]) - 2) * 0.012,
            py + (2 - Number(path[i + 1])) * 0.019,
          ];
          for (let k = 2; k < path.length; k += 2) {
            const [x, y] = pt(k - 2),
              [X, Y] = pt(k),
              a = Math.atan2(Y - y, X - x);
            patch("black", 4, 1, (u, v) =>
              end(
                -mix(x, X, u) - 0.012 * (v - 0.5) * Math.sin(a),
                mix(y, Y, u) - 0.012 * (v - 0.5) * Math.cos(a),
                0.027,
              ),
            );
          }
        }
      }
      for (const s of [-1, 1]) {
        const seam = cr
          ? [
              [0.872, 0.995],
              [0.807, 0.854],
              [0.49, 0.609],
              [0.569, 0.49],
              [0.537, 0.239],
              [0.424, 0.207],
              [0, 0.207],
            ]
          : gt
            ? [
                [0.356, 0.994],
                [0.339, 0.881],
                [0.336, 0.552],
                [0.289, 0.485],
                [0, 0.485],
              ]
            : [
                [0.79, 0.992],
                [0.657, 0.829],
                [0.632, 0.516],
                [0.526, 0.477],
                [0, 0.477],
              ];
        for (let i = 1; i < seam.length; i++)
          patch("rubber", 14, 1, (u, v) => {
            const [x, y] = seam[i - 1],
              [X, Y] = seam[i],
              a = Math.atan2(Y - y, X - x);
            return end(
              s * (mix(x, X, u) + 0.007 * Math.sin(a) * v),
              mix(y, Y, u) - 0.007 * Math.cos(a) * v,
              0.009,
            );
          });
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
      if (mini) {
        // Polished boot release with black grip beneath the winged emblem.
        band("rubber", 0, 0.318, 0.303, 0.457, 0.514, 0.014, 5);
        band("chrome", 0, 0.326, 0.317, 0.503, 0.53, 0.026, 5);
        for (const s of [-1, 1]) {
          band("rubber", s * 0.754, 0.114, 0.086, 0.209, 0.246, 0.019);
          band("red", s * 0.754, 0.097, 0.081, 0.217, 0.239, 0.027);
        }
        // Rear Cooper script with a small red S.
        const script = [
          "40000444",
          "0004444000",
          "0004444000",
          "0400402202",
          "40000444,0242",
          "0400402202,2244",
          "400002424404",
        ];
        for (let i = 0; i < script.length; i++) {
          for (const path of script[i].split(",")) {
            const pt = (j) => [
              -0.312 - 0.041 * i - 0.007 * Number(path[j]),
              0.604 - 0.009 * Number(path[j + 1]),
            ];
            for (let j = 2; j < path.length; j += 2) {
              const [x, y] = pt(j - 2),
                [X, Y] = pt(j),
                a = Math.atan2(Y - y, X - x);
              patch(i === 6 ? "red" : "chrome", 3, 1, (u, v) =>
                end(
                  mix(x, X, u) + 0.006 * Math.sin(a) * v,
                  mix(y, Y, u) - 0.006 * Math.cos(a) * v,
                  0.009,
                ),
              );
            }
          }
        }
      }
      if (gt) {
        band("rubber", 0, 0.985, 0.985, 0.426, 0.435, 0.009);
        // Embossed bumper lettering, modelled as bevels in the painted panel.
        const strokes = {
          ...glyphs,
          U: "000414344440",
          A: "0410203044,1232",
        };
        for (const [j, ch] of [..."MUSTANG"].entries()) {
          for (const span of strokes[ch].split(",")) {
            for (let i = 2; i < span.length; i += 2) {
              const pt = (index) => [
                (j - 3) * 0.138 + (Number(span[index]) - 2) * 0.023,
                0.27 + (2 - Number(span[index + 1])) * 0.022,
              ];
              const [x, y] = pt(i - 2),
                [X, Y] = pt(i);
              const a = Math.atan2(Y - y, X - x);
              patch("rear", 5, 5, (u, v) =>
                end(
                  -mix(x, X, u) + 0.018 * (v - 0.5) * Math.sin(a),
                  mix(y, Y, u) + 0.018 * (v - 0.5) * Math.cos(a),
                  0.004 + 0.006 * Math.sin(pi * v),
                ),
              );
              patch("rubber", 4, 1, (u, v) =>
                end(
                  -mix(x, X, u) + 0.009 * (v - 0.5) * Math.sin(a),
                  mix(y, Y, u) + 0.009 * (v - 0.5) * Math.cos(a),
                  0.011,
                ),
              );
            }
          }
        }
        // Third stop lamp inset at the edge of the decklid.
        if (!gtDetails) band("red", 0, 0.206, 0.206, 0.931, 0.966, 0.012, 5);
        for (const side of [-1, 1]) {
          patch("rubber", 26, 1, (u, v) =>
            top(
              0.804 + 0.195 * u,
              side * (0.422 + 0.045 * u + 0.005 * v),
              0.003,
            ),
          );
        }
      }
      if (!mini)
        for (const s of [-1, 1])
          band("red", s * 0.708, 0.11, 0.112, 0.217, 0.253, 0.019);
    }
    if (mini) {
      const cy = tail ? 0.689 : 0.876;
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
      band("chrome", 0, 0.039, 0.032, cy - 0.006, cy + 0.008, 0.058);
    }
    if (tail && gt) {
      if (gtDetails) gtDetails({ patch, band, ring, end, top });
      else ring("anodised", 0, 0.86, 0.068, 0.028, 0.022);
    }
    if (tail && cr) {
      band("chrome", 0, 0.061, 0.065, 0.541, 0.622, 0.019, 3);
      band("black", 0, 0.053, 0.057, 0.549, 0.614, 0.024, 3);
      band("chrome", 0, 0.032, 0.035, 0.572, 0.585, 0.031);
      for (const s of [-1, 1])
        band("chrome", s * 0.029, 0.01, 0.007, 0.547, 0.617, 0.032);
    }
    for (const s of [-1, 1]) {
      if (!tail) {
        if (!mini) sweptLight(s);
        continue;
      }
      if (mini) {
        miniTaillight(patch, end, s);
        continue;
      }
      const rows = gt
        ? [
            [0.348, 0.531, 0.875],
            [0.583, 0.536, 0.887],
            [0.889, 0.599, 0.911],
            [0.993, 0.667, 0.901],
          ]
        : [
            [0.486, 0.613, 0.633],
            [0.729, 0.553, 0.812],
            [0.944, 0.597, 0.928],
            [1, 0.646, 0.921],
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
            for (let j = 0; j < 7; j++)
              lens(
                "red",
                u + 0.046,
                u + 0.289,
                0.314 + j * 0.084,
                0.336 + j * 0.084,
                0.052,
                0.004,
              );
          }
        } else {
          lens("red", 0.016, 0.985, 0.068, 0.931, 0.023);
          lens("disc", 0.077, 0.963, 0.246, 0.824, 0.032);
          lens("lamp", 0.123, 0.939, 0.356, 0.663, 0.039);
          for (let j = 0; j < 12; j++)
            lens(
              "red",
              0.128 + j * 0.064,
              0.17 + j * 0.064,
              0.068,
              0.226,
              0.033,
              0.007,
            );
          lens("lens", 0.029, 0.972, 0.055, 0.959, 0.042, 0.01);
        }
        if (cr) {
          // Carry all three bands through the corner, with a shared edge.
          for (const [k, lo, hi, d] of [
            ["rubber", 0.637, 0.922, 0.009],
            ["red", 0.65, 0.91, 0.014],
            ["lamp", 0.735, 0.826, 0.02],
          ]) {
            patch(k, 20, 6, (u, v) =>
              end(s * (0.902 + 0.098 * u), mix(lo, hi, v), d + 0.039 * (1 - u)),
            );
            patch(k, 27, 7, (u, v) => {
              const t = 1 - 0.071 * u;
              const y =
                mix(
                  sill,
                  belt(1),
                  0.782 + (mix(lo, hi, v) - 0.782) * Math.sqrt(1 - u),
                ) +
                0.014 * u;
              const p = side(t, y, s, d * clamp(u * 16));
              p[2] -= d * clamp(1 - u * 16);
              return p;
            });
          }
        }
      }
    }
  }
  if ((gt || mini) && !m.hood) {
    // The original scoop is a separate assembly so the aftermarket bonnet
    // can replace it without leaving two overlapping intakes.
    const intakePart = (key) => (baking ? "scoop_" + key : key);
    const span = gt ? 0.345 : 0.242,
      start = gt ? 0.116 : 0.073;
    const scoop = (u, v, d = 0) => {
      const x = (u * 2 - 1) * span;
      const pad = 1 - (2 * u - 1) ** 8;
      return top(
        start + (gt ? 0.164 : 0.103) * v,
        x * (gt ? 1 + 0.122 * v : 1),
        0.003 + (gt ? 0.065 : 0.029) * (1 - v * v) * pad + d,
      );
    };
    patch(intakePart("hood"), 29, 19, (u, v) => scoop(u, v));
    const inlet = (u, v, d) => {
      const [x, y, z] = scoop(u, 0);
      const base = top(start, x / edge(start));
      return [x, mix(base[1], y - 0.007, v), z + d];
    };
    patch(intakePart("black"), 29, 7, (u, v) => inlet(u, v, 0.002));
    for (let i = 0; i < (gt ? 19 : 13); i++) {
      patch(intakePart("rubber"), 2, 4, (u, v) =>
        inlet(0.045 + (0.912 * (i + u * 0.23)) / (gt ? 19 : 13), v, 0.005),
      );
    }
    for (let i = 0; i < (gt ? 3 : 1); i++) {
      patch(intakePart("rubber"), 26, 1, (u, v) =>
        inlet(u, gt ? 0.256 * (i + 1) + v * 0.064 : 0.45 + v * 0.1, 0.006),
      );
    }
    patch(intakePart("hood"), 29, 4, (u, v) => {
      const p = scoop(u, 0);
      p[1] -= 0.008 * v;
      p[2] += 0.004 * Math.sin(pi * v);
      return p;
    });
  }
  if (mini) {
    // Closed roof overhang shelters the hatch glass. The centre supports
    // leave a visible slot either side above the rear window.
    const brim = (u, v, h) => {
      const x = 2 * u - 1;
      const p = cabin(back - 0.022 + 0.034 * v, x);
      p[1] += 0.008 + 0.009 * Math.sin(v * pi) - 0.03 * h;
      p[2] -= 0.112 * v * (1 - 0.146 * x * x);
      return p;
    };
    for (const d of [0, 1]) {
      patch(d ? "black" : roofKey, 48, 14, (u, v) => brim(u, v, d));
      patch(roofKey, 46, 4, (u, v) => brim(u, d, v));
      patch(roofKey, 15, 5, (u, v) => brim(d, u, v));
    }
    patch("red", 34, 3, (u, v) => {
      const p = brim(0.355 + 0.29 * u, 1, 0.311 + 0.385 * v);
      p[2] -= 0.005;
      return p;
    });
    if (!m.spoiler) {
      for (const s of [-1, 1])
        box("black", s * 0.31, 0.98, -L + 0.162, 0.056, 0.073, 0.066, 0.006);
      patch("body", 43, 14, (u, v) => {
        const x = u * 2 - 1,
          a = 2 * pi * v;
        const p = top(0.95 + 0.031 * Math.cos(a) - 0.023 * x * x, 0.866 * x);
        p[1] -= 0.022 * x * x;
        p[1] += 0.039 + 0.014 * Math.sin(a) + 0.018 * Math.cos(a);
        return p;
      });
    }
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
      box("body", s * 0.523, 0.996, -L + 0.328, 0.086, 0.133, 0.172, 0.028);
    patch("body", 44, 22, (u, v) => {
      const x = 2 * u - 1,
        a = 2 * pi * v;
      return [
        0.811 * x,
        1.069 + 0.021 * Math.sin(a) - 0.036 * x * x,
        -L + 0.269 + 0.112 * Math.cos(a) + 0.121 * x * x,
      ];
    });
  }
  for (const [key, { pos, uv, ix }] of groups) {
    const g = new T.BufferGeometry();
    // Keep bumper extensions within the quoted overall length. The taper
    // starts beyond both tyres so their centres stay on the factory wheelbase.
    if (gt || mini) {
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i],
          z = pos[i + 2],
          nose = z > 0;
        const outer = Math.abs(axles[nose ? 0 : 1]) + R + 0.041;
        const d = nose ? (gt ? 0.022 : 0.029) : gt ? 0.005 : -0.003;
        pos[i] -=
          Math.sign(x) *
          (gt ? 0.0115 : 0.005) *
          clamp((Math.abs(x) - 0.51) / 0.305) ** 2;
        pos[i + 2] -=
          Math.sign(z) * d * clamp((Math.abs(z) - outer) / (L - outer)) ** 2;
      }
    }
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    add(g, key);
  }
}

// R58 rear lamp. A single curved coordinate system keeps the return,
// pinched chrome lip and optic concentric across the rear press line.
function miniTaillight(patch, end, side) {
  function point(x, y, d) {
    const breadth = 0.144 + 0.009 * y;
    return end(
      side * (0.838 + x * breadth - 0.004 * y),
      0.679 + y * 0.226 + 0.018 * x,
      d,
    );
  }
  const round = (x, p) => Math.sign(x) * Math.abs(x) ** p;
  function casing(key, profile, exponent = 0.58) {
    patch(key, 62, profile.length - 1, (u, v) => {
      const [r, d] = profile[Math.round(v * (profile.length - 1))];
      return point(
        r * round(Math.cos(2 * pi * u), exponent),
        r * round(Math.sin(2 * pi * u), exponent),
        d,
      );
    });
  }
  casing("rubber", [
    [1, -0.004],
    [1, 0.009],
    [0.982, 0.015],
    [0.93, 0.018],
  ]);
  casing("chrome", [
    [0.968, 0.012],
    [0.953, 0.022],
    [0.91, 0.026],
    [0.874, 0.025],
    [0.846, 0.02],
  ]);
  casing("black", [
    [0.857, 0.019],
    [0.808, 0.022],
  ]);
  casing("red", [
    [0.824, 0.018],
    [0.813, 0.024],
    [0.79, 0.031],
    [0.694, 0.035],
    [0.63, 0.036],
    [0.55, 0.032],
  ]);
  casing("tailRuby", [
    [0.58, 0.031],
    [0.47, 0.033],
    [0.25, 0.034],
    [0, 0.034],
  ]);
  // Inner light guides cross the ruby prism, leaving the round indicator clear.
  for (const y of [-0.477, -0.396, 0.238, 0.318, 0.398, 0.478]) {
    const w = 0.562 - Math.abs(y) ** 3;
    patch("red", 9, 3, (u, v) =>
      point(
        (2 * u - 1) * w,
        y + 0.066 * (v - 0.5),
        0.035 + 0.004 * Math.sin(v * pi) + 0.001 * Math.sin(u * pi * 8),
      ),
    );
  }
  function optic(key, a, b, offset, depth) {
    patch(key, 42, 3, (u, v) => {
      const r = mix(a, b, v);
      const x = r * 0.472 * Math.cos(2 * pi * u);
      return point(
        x,
        -0.093 + r * 0.302 * Math.sin(2 * pi * u) - x * 0.078,
        offset + depth * Math.sin(v * pi),
      );
    });
  }
  optic("tailRuby", 1.1, 0, 0.041, 0);
  optic("chrome", 1, 0.872, 0.042, 0.004);
  optic("lens", 0.886, 0.51, 0.044, 0.004);
  optic("alloy", 0.527, 0.221, 0.047, 0.004);
  optic("amber", 0.235, 0, 0.048, 0.002);
}
