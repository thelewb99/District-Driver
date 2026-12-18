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
  // 2003 GT. Stations referenced to the wheel centres in profile.
  // The sharp bonnet edge falls forward of the flat front wheel haunch.
  mustang: {
    body: [
      [0, 0.695, 0.867, 0.014],
      [0.026, 0.723, 0.894, 0.022],
      [0.105, 0.787, 0.922, 0.032],
      [0.202, 0.834, 0.924, 0.034],
      [0.294, 0.855, 0.907, 0.034],
      [0.356, 0.856, 0.894, 0.026],
      [0.448, 0.873, 0.888, 0.019],
      [0.566, 0.896, 0.895, 0.021],
      [0.635, 0.913, 0.913, 0.023],
      [0.710, 0.935, 0.936, 0.024],
      [0.779, 0.951, 0.937, 0.024],
      [0.880, 0.970, 0.920, 0.018],
      [0.956, 0.981, 0.884, 0.013],
      [1, 0.969, 0.826, 0.014],
    ],
    roof: [
      [0.348, 0, 0],
      [0.4, 0.137, 0.049],
      [0.465, 0.301, 0.117],
      [0.508, 0.382, 0.142],
      [0.555, 0.423, 0.146],
      [0.617, 0.407, 0.151],
      [0.671, 0.358, 0.148],
      [0.717, 0.282, 0.127],
      [0.786, 0.131, 0.079],
      [0.855, 0, 0],
    ],
    glass: [0.501, 0.662, 0.716, 0.629],
    ends: [0.198, 0.154],
    sill: 0.16,
  },
  // R58 Coupé, measured from the front axle rather than from the hatch.
  // A steep windshield flows into a short visor with a separate floating brow.
  mini: {
    body: [
      [0, 0.746, 0.702, 0.038],
      [0.019, 0.781, 0.751, 0.034],
      [0.057, 0.818, 0.797, 0.036],
      [0.105, 0.854, 0.827, 0.038],
      [0.182, 0.879, 0.836, 0.037],
      [0.266, 0.894, 0.819, 0.03],
      [0.334, 0.898, 0.811, 0.019],
      [0.509, 0.909, 0.803, 0.016],
      [0.649, 0.922, 0.815, 0.019],
      [0.758, 0.931, 0.836, 0.021],
      [0.829, 0.941, 0.848, 0.023],
      [0.903, 0.943, 0.844, 0.027],
      [0.952, 0.935, 0.807, 0.03],
      [0.984, 0.918, 0.771, 0.036],
      [1, 0.894, 0.726, 0.041],
    ],
    roof: [
      [0.293, 0, 0],
      [0.348, 0.172, 0.047],
      [0.418, 0.363, 0.101],
      [0.448, 0.409, 0.106],
      [0.489, 0.431, 0.108],
      [0.562, 0.439, 0.11],
      [0.637, 0.423, 0.115],
      [0.695, 0.386, 0.123],
      [0.727, 0.336, 0.126],
      [0.766, 0.231, 0.111],
      [0.822, 0.095, 0.075],
      [0.866, 0, 0],
    ],
    glass: [0.433, 0.706, 0.773, 0.642],
    ends: [0.244, 0.151],
    sill: 0.14,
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
  const rad = R + (mini ? 0.023 : gt ? 0.04 : 0.028),
    cy = R + 0.72 * Math.min(0.062, drop);
  const axle = (t) => Math.min(...axles.map((a) => Math.abs(a - z(t))));
  const endpoint = (t, x) =>
    z(t) +
    Math.abs(x) ** (gt ? 2.52 : cr && t < 0.3 ? 2.87 : 2.72) *
      (ends[1] * clamp((t - 0.845) / 0.155) ** 1.67 -
        ends[0] * clamp(1 - t / (mini ? 0.119 : cr ? 0.185 : 0.177)) ** 1.55);
  const edge = (t) =>
    width(t) - (mini ? 0.062 : gt ? 0.052 : 0.043 + 0.039 * clamp(t / 0.21));
  function flank(t, y) {
    const h = belt(t) - y,
      low = clamp((y - sill) / (belt(t) - sill)),
      dist = axle(t);
    const rolls =
      (width(t) - edge(t)) * Math.exp(-Math.max(0, h) / (gt ? 0.091 : 0.083));
    const swell = bell((t - 0.48) / 0.182),
      lip = bell((dist - 0.29) / 0.22);
    const press = gt
      ? 0.012 * bell((h - 0.139) / 0.034) -
        0.022 * swell * bell((y - 0.549) / 0.211) +
        0.013 * bell((y - 0.377) / 0.044) * swell +
        0.006 * lip * bell((h - 0.223) / 0.109)
      : cr
        ? 0.022 * bell((h - 0.158 + 0.147 * t) / 0.037) -
          0.043 * swell * bell((low - 0.325 - 0.22 * (t - 0.45)) / 0.235) +
          0.019 * bell((t - 0.727) / 0.112) * bell((h - 0.189) / 0.144)
        : 0.019 * bell((h - 0.068) / 0.047) -
          0.022 * swell * bell((low - 0.381) / 0.225) +
          0.009 * lip * bell((low - 0.394) / 0.243) +
          0.013 * bell((h - 0.147) / 0.088) +
          0.017 * bell((low - 0.123) / 0.042);
    const wide = m.fenders ? 0.075 * clamp(1 - dist) : 0;
    const tuck = gt ? 0.036 * clamp((t - 0.883) / 0.117) +
      0.018 * clamp(1 - t / 0.14) : 0;
    return (
      width(t) -
      rolls - tuck * (1 - low) ** 2 +
      clamp(h / 0.057) * (press + wide) -
      (cr && t < 0.12 ? 0.024 : gt ? 0.032 : 0.065) * (1 - low) ** 4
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
        : 0.012 * bell(x / 0.62) +
          0.033 * bell((r - 0.81) / 0.123) -
          0.008 * bell((r - 0.625) / 0.066);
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
    if (gt && h <= rad) {
      // Keep the painted return outside the inner arch liner.
      return cy + Math.sqrt(Math.max(0, rad * rad - h * h)) + 0.01 * (1 - h / rad);
    }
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
        patch(k, Math.max(3, Math.ceil((to - from) * (gt ? 216 : 157))), 21, (u, v) => {
          const t = mix(from, to, 0.5 - 0.5 * Math.cos(u * pi));
          return side(t, mix(bottom(t), belt(t), 1 - (1 - v) ** 1.55), s);
        });
      }
    }
    for (const az of axles) {
      const ring = (u, v, d = 0) => {
        const a = pi * u,
          r = rad + v * (mini ? 0.069 : gt ? 0.089 : 0.036);
        const t = station(az + Math.cos(a) * r);
        return side(t, cy + Math.sin(a) * r, s, d);
      };
      patch("rubber", 55, 2, (u, v) =>
        ring(u, 0, mini ? 0.012 - 0.276 * v : (gt ? 0.033 : 0.008) - 0.172 * v),
      );
      if (mini) {
        // Close each tub behind the tyre, so the far wing cannot show
        // through the small daylight gap above the tread.
        patch("black", 55, 3, (u, v) => {
          const p = ring(u, 0, -0.264);
          return [p[0], mix(cy, p[1], v), mix(az, p[2], v)];
        });
        for (const e of [0, 1]) {
          patch("rubber", 4, 3, (u, v) => {
            const p = ring(e, 0, 0.011 - 0.275 * v);
            p[1] -= u * (cy - sill);
            return p;
          });
        }
      }
      patch(
        mini ? (baking ? "mini_arch" : "rubber") : "fenders",
        55,
        7,
        (u, v) =>
          ring(
            u,
            v,
            gt
              ? 0.033 * (1 - v) + 0.012 * Math.sin(pi * v)
              : (mini ? 0.0265 : 0.014) * Math.sin(pi * v) + 0.012 * (1 - v),
          ),
      );
      for (const end of [0, 1])
        patch(
          mini ? (baking ? "mini_arch" : "rubber") : "fenders",
          9,
          6,
          (u, v) => {
            const p = ring(end, v, gt
              ? 0.033 * (1 - v) + 0.012 * Math.sin(pi * v)
              : 0.012 * (1 - v) + 0.017 * Math.sin(pi * v));
            if (mini) {
              const r = rad + v * 0.069 + 0.015 * u;
              const t = station(az + (end ? -r : r));
              return side(
                t,
                mix(cy, sill, u),
                s,
                0.012 * (1 - v) + 0.0265 * Math.sin(pi * v) + 0.002 * v,
              );
            }
            p[1] -= u * (cy - sill);
            if (gt) {
              const t = station(az + (end ? -1 : 1) * (rad + 0.089 * v));
              p[0] = s * (flank(t, p[1]) +
                (0.033 * (1 - v) + 0.012 * Math.sin(pi * v)) * (1 - u * u));
            }
            return p;
          },
        );
    }
    const lo = station(axles[0] - rad - 0.064),
      hi = station(axles[1] + rad + 0.059);
    patch(mini ? (baking ? "mini_sill" : "rubber") : "skirts", 34, 7, (u, v) =>
      side(
        mix(lo - 0.011, hi + 0.01, u),
        sill + (mini ? 0.097 : 0.087) * v,
        s,
        0.03 * Math.sin(pi * v) + 0.004,
      ),
    );
    const start = Math.max(lo, A + (mini ? 0.036 : gt ? 0.014 : 0.018));
    for (const rear of [false, true])
      patch("rubber", 29, 1, (u, v) => {
        const t =
          (rear
            ? door - (gt ? 0.014 : 0.034) * (1 - u) ** 3 + 0.009 * Math.sin(pi * u)
            : start + 0.012 * (1 - u) ** 4 - 0.007 * Math.sin(pi * u)) +
          v * 0.00145;
        return side(t, mix(sill + 0.086, belt(t), u), s, 0.004);
      });
    patch("black", 42, 1, (u, v) =>
      side(
        mix(start + 0.012, door - (gt ? 0.014 : 0.034), u),
        sill + 0.085 + v * 0.005,
        s,
        0.004,
      ),
    );
    const handle = door - (cr ? 0.048 : gt ? 0.033 : 0.042);
    for (const [key, d, w, h] of [
      ["black", 0.006, 0.021, 0.019],
      [mini ? "chrome" : "body", 0.014, 0.019, 0.012],
    ]) {
      patch(key, 22, 6, (u, v) => {
        const t = handle + w * (gt ? 0.84 : 1) * (u * 2 - 1);
        return side(
          t,
          belt(t) - (gt ? 0.112 : 0.077) + (v * 2 - 1) * h * Math.sqrt(1 - (2 * u - 1) ** 6),
          s,
          d + 0.011 * Math.sin(pi * v),
        );
      });
    }
    if (gt) {
      // The door swage fans out to meet a deep scoop ahead of the rear arch.
      for (const upper of [false, true])
        patch("body", 56, 8, (u, v) => {
          const t = mix(start + 0.003, door - 0.005, u);
          const y = upper ? 0.718 + u * 0.024 : 0.338 + u * 0.012;
          return side(
            t,
            y + v * (0.039 + u * 0.008),
            s,
            0.003 +
              (0.004 + 0.006 * u) * Math.sin(pi * v) * Math.sin(pi * u * 0.84),
          );
        });
      // The lip sits proud of the deep vent and rolls into the rear quarter.
      const duct = (u, v, d) => {
        const t = 0.649 + 0.002 * v + 0.052 * u * (0.27 + v * 0.73);
        const y = mix(0.344 + 0.012 * u, 0.767 + 0.002 * u, v);
        return side(t, y, s, d * clamp(12 * v) * clamp(12 * (1 - v)));
      };
      patch("body", 25, 17, (u, v) =>
        duct(u, v, 0.004 + 0.054 * (1 - u) ** 1.4),
      );
      patch("body", 11, 22, (u, v) => {
        const p = duct(0, v, 0.054 * u);
        p[2] += 0.036 * (1 - u) * (0.75 + 0.29 * v);
        return p;
      });
      const grille = (u, v, d) => {
        const p = duct(0, 0.129 + 0.745 * v, 0.009 + u * 0.037 + d);
        p[2] += 0.036 * (1 - u) * (0.75 + 0.29 * v) + d;
        return p;
      };
      patch("black", 10, 18, (u, v) => grille(u, v, 0.006));
      for (let j = 1; j < 10; j++)
        patch("ceramic", 8, 1, (u, v) => grille(u, j * 0.1 + 0.013 * v, 0.008));
      // A return seam around the duct stays visible from the rear.
      for (const v of [0.04, 0.964])
        patch("rubber", 21, 1, (u, q) => {
          const p = duct(u, v, 0.007 + 0.046 * (1 - u));
          p[1] += (q - 0.5) * 0.005;
          return p;
        });
      patch("rubber", 19, 1, (u, v) => {
        const p = duct(0.945, u, 0.012);
        p[2] += 0.004 * v;
        return p;
      });
      // Door lock below the flush, body-coloured paddle.
      for (const [k, r, lift] of [["rubber", 0.015, 0.005], ["alloy", 0.009, 0.009]])
        patch(k, 18, 2, (u, v) =>
          side(door - 0.009 + r * Math.cos(pi * 2 * u) * v / (2 * L),
            0.732 + r * Math.sin(pi * 2 * u) * v, s, lift));
      // Small GT lettering on each front wing.
      const badge = (u, v) =>
        side(0.323 + 0.021 * u, 0.585 + 0.036 * v, s, 0.014);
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
      // The leading edge of the bonnet folds down inside the fascia,
      // keeping the shut line closed as the optional centre bulge rises.
      patch("hood", 37, 3, (u, v) => {
        const p = top(0, u * s);
        p[1] -= 0.041 * v;
        p[2] -= 0.011 * v;
        return p;
      });
      patch("rubber", 41, 1, (u, v) => top(0.002 * v, s * u * 0.774, 0.003));
      // Cooper S side scuttle.
      const scoop = (u, v, d) => {
        const t = lo - 0.029 + 0.042 * u;
        return side(
          t,
          belt(t) -
            0.132 +
            (2 * v - 1) * 0.036 * Math.sqrt(1 - (u * 2 - 1) ** 4),
          s,
          d - 0.011,
        );
      };
      for (const v of [0, 1]) {
        patch("black", 20, 3, (u, d) => scoop(u, v, mix(-0.003, 0.015, d)));
        patch("chrome", 7, 3, (u, d) =>
          scoop(v, u, d * (0.015 + 0.016 * Math.sin(pi * u))),
        );
        patch("rubber", 17, 2, (u, d) => {
          const t = handle + 0.021 * (2 * u - 1);
          const dy = (2 * v - 1) * 0.019 * Math.sqrt(1 - (2 * u - 1) ** 6);
          return side(t, belt(t) - 0.077 + dy, s, 0.006 * d);
        });
        patch("rubber", 8, 3, (u, d) =>
          side(
            handle + 0.021 * (2 * v - 1),
            belt(handle) - 0.077 + 0.006 * (u - 0.5),
            s,
            (0.006 + 0.011 * Math.sin(u * pi)) * d,
          ),
        );
      }
      // Supports behind the pull handle and the inset portion of the scuttle.
      for (const end of [-1, 1])
        patch("rubber", 14, 3, (u, v) => {
          const t = handle + end * 0.015 + 0.003 * Math.cos(pi * 2 * u);
          return side(
            t,
            belt(t) - 0.077 + 0.009 * Math.sin(pi * 2 * u),
            s,
            -0.003 + 0.027 * v,
          );
        });
      patch("chrome", 20, 9, (u, v) =>
        scoop(u, v, 0.015 + 0.016 * Math.sin(pi * v)),
      );
      patch("black", 20, 8, (u, v) =>
        scoop(
          0.067 + u * 0.876,
          0.118 + v * 0.762,
          0.017 + 0.016 * Math.sin(pi * (0.118 + 0.762 * v)),
        ),
      );
      patch("lamp", 15, 1, (u, v) =>
        scoop(0.071 + u * 0.485, 0.392 + 0.255 * v, 0.037),
      );
      patch("red", 17, 3, (u, v) =>
        scoop(
          0.683 + 0.093 * Math.cos(u * 2 * pi) * v,
          0.5 + 0.228 * Math.sin(u * 2 * pi) * v,
          0.038,
        ),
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
        const t = 0.005 + 0.308 * u;
        const y =
          belt(t) - 0.107 - 0.029 * Math.sin(u * pi) ** 2 - 0.099 * u ** 9;
        return side(t, y + 0.005 * v, s, 0.004);
      });
      // Black glass surround and polished belt rail.
      for (const [k, lo, h] of [
        ["rubber", 0.024, 0.018],
        ["chrome", 0.014, 0.011],
      ])
        patch(k, 70, 2, (u, v) => {
          const t = mix(A - 0.003, 0.897, u);
          return side(
            t,
            belt(t) - lo + h * v,
            s,
            k === "chrome" ? 0.014 : 0.009,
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
              s * (flank(t, y) + d + 0.006 * (1 - v * v) - 0.009 * v ** 7),
              y,
              endpoint(t, 1),
            ];
          });
        }
      }
    }
    // The side glass replaces the opening in the door frame.
    const frame = mini ? "black" : "body";
    const startGlass = A + (mini || gt ? 0.009 : 0.019);
    for (const [a, b] of [
      [A, startGlass],
      [quarter, B],
    ])
      patch(frame, 20, 12, (u, v) => pillar(mix(a, b, u), v, s));
    const pane = (u) => {
      const t = mix(startGlass, quarter, u),
        h = Math.max(0.025, arch(t));
      if (gt) {
        const below = Math.min(0.47, 0.015 / h);
        // Rounded quarter light, nearly upright B-pillar and black belt seals.
        const rise = clamp((t - startGlass) / 0.018);
        const aft = clamp((t - 0.64) / 0.076);
        const limit = Math.sqrt(Math.max(0, 1 - aft ** 2.75));
        return [t, below, below + Math.max(0, 1 - below - 0.045 / h) * rise * limit];
      }
      const pad = Math.min(0.44, (mini ? 0.012 : 0.026) / h);
      const below = pad + (cr ? 0.47 : mini ? 0.087 : 0.033) * u ** 5;
      const cap = clamp(
        Math.min(u * 19, (1 - u) * (mini ? 8.5 : gt ? 5.8 : 4.7)),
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
    if (gt) {
      // Line both door cards, the back of the C-pillar and the painted
      // window reveals. Otherwise exterior paint shows through the glass.
      patch("black", 46, 6, (u, v) => {
        const t = mix(A, B, u);
        return [s * (edge(t) - 0.026), belt(t) - 0.431 * v, z(t)];
      });
      patch("rubber", 38, 3, (u, v) => {
        const t = mix(A, B, u);
        return [s * (edge(t) - 0.033 * v), belt(t) + 0.006, z(t)];
      });
      for (const [a, b] of [[A, startGlass], [quarter, B]])
        patch("black", 20, 9, (u, v) => pillar(mix(a, b, u), v, s, -0.018));
      for (const upper of [false, true])
        patch("black", 80, 4, (u, v) => {
          const [t, lo, hi] = pane(u);
          return pillar(t, upper ? mix(hi, 1, v) : lo * v, s, -0.014);
        });
      for (const [a, b, span] of [[A, header, 0.1], [back, B, 0.263]])
        patch("rubber", 27, 3, (u, v) =>
          cabin(mix(a, b, u), s * (1 - span * v), -0.013),
        );
      patch("black", 26, 6, (u, v) =>
        cabin(mix(header, back, u), s * v, -0.014),
      );
    }
    const split = (door - startGlass) / (quarter - startGlass);
    patch("black", 5, 15, (u, v) =>
      glassPt(
        split +
          (cr ? 0.053 : 0.049) * u -
          (mini ? 0.011 : gt ? 0.008 : 0.046) * v,
        v,
        0.014,
      ),
    );
    if (mini) {
      // The helmet is a curved skin over a continuous black glasshouse.
      // It returns behind the quarter light and folds back underneath the brow.
      const visor = [
        [0.427, 0.002, 0.002],
        [0.437, 0.041, 0.028],
        [0.456, 0.055, 0.034],
        [0.502, 0.048, 0.037],
        [0.56, 0.053, 0.04],
        [0.607, 0.063, 0.042],
        [0.66, 0.094, 0.043],
        [0.704, 0.134, 0.045],
        [0.746, 0.158, 0.043],
        [0.773, 0.16, 0.032],
        [0.792, 0.063, 0.023],
        [0.803, 0, 0],
      ];
      const cap = (u, v, d) => {
        const t = mix(visor[0][0], visor.at(-1)[0], u);
        const rise = sample(visor, t, 1);
        const out = sample(visor, t, 2);
        const vArc = v * pi * 0.5;
        const p = pillar(
          t,
          1 - (rise * (1 - Math.sin(vArc))) / arch(t),
          s,
          out * Math.cos(vArc) * (d + 0.18 * Math.sin(vArc)),
        );
        p[1] += 0.0036 * v;
        return p;
      };
      patch(roofKey, 85, 14, (u, v) => cap(u, v, 1));
      patch("rubber", 85, 3, (u, v) => cap(u, 0, 1 - v));
      patch(roofKey, 85, 2, (u, v) => {
        const p = cap(u, 1, 1);
        p[1] -= 0.005 * v;
        return p;
      });
      // The blacked-out C-pillar curves up toward the backlight.
      patch("black", 36, 6, (u, v) =>
        cabin(mix(back, B, u), s * (0.767 + 0.232 * v), 0.007),
      );
      patch(roofKey, 36, 9, (u, v) => {
        const t = mix(back - 0.01, 0.803, u);
        return cabin(
          t,
          s * (1 - v * 0.151 * clamp((0.803 - t) / 0.075)),
          0.012 - 0.005 * u,
        );
      });
      // A polished strip returns around the glass, above the short boot.
      for (const [key, dt, rise] of [
        ["rubber", 0.009, 0.005],
        ["chrome", 0.0037, 0.009],
      ]) {
        patch(key, 52, 3, (u, v) => top(B + v * dt + 0.002, s * u, rise));
      }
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
    if (!mini)
      patch("black", 42, 1, (u, v) =>
        top(
          mix(gt ? 0.001 : 0.043, A, u),
          s * ((cr ? 0.663 : 0.744) + 0.07 * u + v * 0.006),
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
  // On the GT the upper grille and reflectors are recessed into the same
  // rake. Model the low grille, brake duct returns and impact bar separately.
  function gtFront(end) {
    const grille = (k, points, depth, bulge = 0, nx = 38) => {
      patch(k, nx, 10, (u, v) => {
        const f = Math.sin(pi * (v - 0.5)) * 0.5 + 0.5;
        const y = mix(points[0][0], points.at(-1)[0], f);
        const x = (u * 2 - 1) * sample(points, y, 1);
        return end(x, y, depth + bulge * Math.sin(v * pi));
      });
    };
    grille("rubber", [[0.716, 0.218], [0.724, 0.278], [0.758, 0.316], [0.99, 0.406]], 0.004);
    grille("black", [[0.746, 0.217], [0.755, 0.263], [0.781, 0.304], [0.977, 0.383]], 0.008);
    // Fine shadowed radiator slats behind the raised running-horse badge.
    for (let i = 0; i < 6; i++) {
      const y = 0.774 + i * 0.036;
      patch("rubber", 28, 3, (u, v) =>
        end((u * 2 - 1) * (0.286 + i * 0.015), y + 0.012 * v,
          0.011 + 0.003 * Math.sin(v * pi)));
    }
    grille("rubber", [[0.168, 0.379], [0.178, 0.429], [0.239, 0.456], [0.298, 0.462]], 0.004);
    grille("black", [[0.185, 0.376], [0.194, 0.42], [0.232, 0.437], [0.283, 0.451]], 0.009);
    for (let j = 0; j < 4; j++)
      patch("ceramic", 30, 2, (u, v) =>
        end((u * 2 - 1) * (0.403 + j * 0.011), 0.199 + j * 0.021 + 0.004 * v, 0.016));
    // Two painted braces in the lower intake and the stamped plate pad.
    for (const s of [-1, 1]) {
      patch("front", 8, 12, (u,v) => {
        const x = s * (0.174 + 0.024 * u);
        const p = end(x, 0.151 + v * 0.173);
        p[2] = mix(end(x, 0.149)[2], end(x, 0.328)[2], v) + 0.006 * Math.sin(u * pi);
        return p;
      });
    }
    patch("front", 36, 16, (u, v) => {
      const x = 2 * u - 1;
      const d = 0.019 * clamp((1 - Math.abs(x)) * 13) * clamp(v * 18) * clamp((1 - v) * 14);
      return end(0.222 * x * (1 - 0.042 * (2 * v - 1) ** 6), 0.312 + 0.309 * v, d);
    });
    for (const s of [-1,1]) {
      patch("graphite", 12, 3, (u,v) =>
        end(s * (0.109 + Math.cos(2 * pi * u) * 0.006 * v),
          0.557 + Math.sin(2 * pi * u) * 0.009 * v, 0.022));
      // Shallow rectangular fluted fog lamps set back inside the side pockets.
      const fog = (k, l, r, b, h, d, bow) => {
        patch(k, 23, 10, (u,v) => {
          const x = Math.sin((u - 0.5) * pi);
          const fall = Math.pow(Math.max(0, 1 - Math.abs(x) ** 3.6), 0.34);
          return end(s * mix(l,r,0.5 + x * 0.5 + 0.035 * (v - 0.5)),
            b + h * (0.5 + fall * (v - 0.5)) + 0.012 * x,
            d + bow * Math.sin(pi * v) * Math.cos(pi * x * 0.5));
        });
      };
      fog("black", 0.601, 0.839, 0.163, 0.137, 0.008, 0.002);
      fog("graphite", 0.616, 0.822, 0.175, 0.111, 0.012, 0.006);
      fog("reflector", 0.623, 0.809, 0.192, 0.079, 0.017, 0.006);
      for (let j = 0; j < 9; ++j)
        patch("chrome", 3, 4, (u, v) =>
          end(s * (0.641 + j * 0.018 + u * 0.007), 0.203 + v * 0.047,
            0.023 + 0.002 * Math.sin(u * pi)));
      fog("lens", 0.607, 0.825, 0.17, 0.123, 0.019, 0.014);
      // A single polycarbonate housing rolls into the wing. The top
      // outer corner is inset from the lower tip, giving the trapezoid
      // seen from both the side and the front of the production GT.
      const lamp = (u, v, d) => {
        const lo = 0.556 - 0.001 * u;
        const hi = 0.686 + 0.004 * u + 0.024 * u ** 5;
        const y = mix(lo, hi, v);
        const a = 0.414 + 0.042 * v + u * (0.793 - 0.102 * v);
        if (a < 1) {
          const p = end(s * a, (y - sill) / (0.695 - sill), d);
          p[0] += s * d * 0.78 * clamp((a - 0.63) / 0.37);
          return p;
        }
        const t = (a - 1) * 0.43;
        const p = side(t, y, s, d * 0.78);
        p[2] += d * clamp(1 - t / 0.04);
        return p;
      };
      const pane = (k, l, r, b, h, d, bow = 0, count = 32) => {
        patch(k, count, count > 10 ? 10 : 4, (u,v) => {
          const f = 2 * u - 1;
          const rad = Math.pow(Math.max(0, 1 - f ** 24), 0.104);
          return lamp(mix(l, r, u), mix(b,h, 0.5 + (v - 0.5) * rad),
            d + bow * Math.sin(pi * v) * Math.sin(pi * u));
        });
      };
      pane("black", 0, 1, 0, 1, 0.004, 0, 65);
      pane("rubber", 0.019, 0.983, 0.061, 0.948, 0.007, 0, 63);
      pane("black", 0.05, 0.968, 0.116, 0.893, 0.01, 0, 62);
      pane("chrome", 0.059, 0.929, 0.118, 0.169, 0.012, 0.002, 50);
      // Multi-facet parabola around the single horizontal halogen capsule.
      pane("graphite", 0.085, 0.525, 0.177, 0.871, 0.012);
      for (let i = 0; i < 13; ++i) {
        const x = 0.114 + 0.030 * i;
        pane(i % 4 === 0 ? "disc" : i % 2 ? "ceramic" : "reflector",
          x, x + 0.025, 0.22 + 0.066 * Math.sin(i * 1.85), 0.867 - 0.039 * i / 13, 0.013, 0.007, 5);
      }
      for (const [key,ra,rb,d] of [
        ["disc", 0, 1, 0.016],
        ["reflector", 0.84, 1, 0.021],
        ["ceramic", 0.26, 0.84, 0.023],
        ["chrome", 0, 0.46, 0.024],
        ["lamp", 0, 0.29, 0.026],
      ]) {
        patch(key, 24, 4, (u,v) => {
          const a = u * 2 * pi, r = mix(ra,rb,v);
          return lamp(0.284 + r * 0.056 * Math.cos(a), 0.506 + r * 0.209 * Math.sin(a),
            d + 0.003 * Math.sin(2 * pi * v));
        });
      }
      pane("rubber", 0.53, 0.59, 0.175, 0.89, 0.014, 0.003);
      pane("ceramic", 0.578, 0.953, 0.184, 0.876, 0.014, 0.004);
      for (let j = 0; j < 15; j++) {
        const x = 0.591 + j * 0.023;
        pane(j < 1 ? "disc" : j > 9 ? "graphite" : "amber", x, x + 0.021, 0.205,
          0.731 - 0.088 * Math.cos(pi * j / 8), 0.018, 0.003, 4);
      }
      pane("lens", 0.012, 0.985, 0.072, 0.948, 0.023, 0.009, 64);
      pane("rubber", 0.005, 0.989, 0.932, 0.99, 0.018, 0, 58);
    }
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
      if (gt && !tail) {
        const a = Math.abs(x);
        const ramp = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
        const rise = (v, w) => ramp((y - v) / w);
        const recessed = rise(0.12, 0.055) * (1 - rise(0.28, 0.054));
        const main = ramp((0.481 + 0.124 * (y - 0.235) - a) / 0.047);
        const fog = ramp((0.158 - Math.abs(a - 0.713)) / 0.045);
        const grille = rise(0.671, 0.082) * (1 - rise(0.981, 0.019)) *
          ramp((0.422 - 0.391 * (1 - y) - a) / 0.049);
        const bar = 0.097 + 0.012 * rise(0.19, 0.223) -
          0.071 * rise(0.409, 0.372) - 0.038 * rise(0.77, 0.23);
        const lip = 0.011 * bell((y - 0.09) / 0.065);
        const shoulder = flank(0, Math.min(H, h));
        return [
          x * shoulder,
          h + f * crown(0) * y * y,
          endpoint(0, x) + d + (1 - a ** 4) * (bar + lip) -
            recessed * (0.057 * main + 0.039 * fog) -
            0.057 * grille * clamp((1 - y) * 13),
        ];
      }
      const rim = tail ? 0.064 : mini ? 0.098 : 0.061;
      const tip = tail ? 0.395 : mini ? 0.41 : 0.391;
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
        gt && tail
            ? 0.016 * bell((y - 0.44) / 0.062) -
              0.06 * clamp((y - 0.49) / 0.085) * clamp((1 - y) / 0.125) -
              0.043 * clamp((0.153 - y) / 0.052) * clamp((0.507 - a) / 0.089) -
              0.029 *
                clamp((0.343 - a) / 0.066) *
                clamp((y - 0.48) / 0.021) *
                clamp((0.852 - y) / 0.075)
            : mini && !tail
              ? -0.046 *
                  clamp((0.696 - a - 0.29 * (y - 0.49)) / 0.075) *
                  clamp((y - 0.48) / 0.057) *
                  clamp((0.856 - y) / 0.049) -
                0.051 *
                  clamp((0.606 - a + 0.16 * y) / 0.05) *
                  clamp((y - 0.082) / 0.058) *
                  clamp((0.333 - y) / 0.054) -
                0.019 * bell((a - 0.808) / 0.123) * bell((y - 0.251) / 0.155) +
                0.031 * bell((y - 0.421) / 0.081) +
                0.015 * bell((y - 0.08) / 0.049) +
                0.028 * bell((a - 0.788) / 0.149) * bell((y - 0.546) / 0.206)
              : mini && tail
                ? -0.062 *
                    clamp((0.475 - a) / 0.123) *
                    clamp((y - 0.353) / 0.067) *
                    clamp((0.562 - y) / 0.063) +
                  0.037 * bell((y - 0.325) / 0.073) -
                  0.026 *
                    clamp((0.716 - a) / 0.126) *
                    clamp((y - 0.614) / 0.221) +
                  0.036 * bell((y - 0.911) / 0.092)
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
            tail ? (mini ? 0.486 : 0.523) : mini ? 0.457 : gt ? 0.542 : 0.469,
            tail ? (mini ? 0.45 : 0.516) : mini ? 0.467 : gt ? 0.539 : 0.44,
            u,
          ) +
            0.006 * v,
          s,
          0.004,
        ),
      );
      if (!mini && !gt)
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
      const outline = [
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
      {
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
        gtFront(end);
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
                  mix(poly[0][k], mix(poly[i][k], poly[i + 1][k], v), u) + (k ? 0.057 : 0),
                ),
                0.043,
              ),
            );
      } else {
        // The upper grille has a wide lower rail and rounded shoulders.
        // Fit the honeycomb behind a three-step rolled chrome surround.
        const signed = (q, e) => Math.sign(q) * Math.abs(q) ** e;
        const trimAt = (u, v, d, r = 1) => {
          const a = u * 2 * pi;
          const h = signed(Math.sin(a), 0.51);
          return end(
            (0.546 - 0.084 * h + v * 0.032) * signed(Math.cos(a), 0.51) * r,
            0.673 + (0.149 + v * 0.042) * h * r,
            d,
          );
        };
        patch("black", 82, 16, (u, v) => trimAt(u, 0.05, 0.009, v));
        patch("rubber", 82, 4, (u, v) => trimAt(u, v, 0.012));
        patch("chrome", 82, 6, (u, v) =>
          trimAt(u, 0.065 + v * 0.875, 0.015 + 0.017 * Math.sin(v * pi)),
        );
        const cells = (j, cols, y, pitch, halfWidth, base) => {
          for (let i = -cols; i <= cols; i++) {
            const x = (i + 0.5 * (j % 2)) * pitch;
            if (Math.abs(x) > halfWidth) continue;
            patch("rubber", 6, 1, (u, v) =>
              end(
                x + (0.57 - 0.111 * v) * pitch * Math.sin(2 * pi * u),
                y + (0.676 - 0.115 * v) * pitch * Math.cos(2 * pi * u),
                base + v * 0.002,
              ),
            );
          }
        };
        for (let j = 0; j < 7; j++) {
          const y = 0.548 + 0.0414 * j,
            v = (y - 0.673) / 0.149;
          cells(
            j,
            16,
            y,
            0.0416,
            (0.521 - 0.084 * v) * (1 - v ** 4) ** 0.29,
            0.021,
          );
        }
        // Raised S on the grille.
        const mark = [
          [0.46, 0.714],
          [0.373, 0.714],
          [0.365, 0.682],
          [0.45, 0.669],
          [0.438, 0.639],
          [0.352, 0.639],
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

        // The Cooper S split lower grille has a central mesh and two
        // narrow brake ducts, all inside the same tapered opening.
        band("rubber", 0, 0.531, 0.656, 0.082, 0.342, 0.012, 4.7);
        band("black", 0, 0.483, 0.541, 0.097, 0.301, 0.021, 5);
        for (let j = 0; j < 4; j++)
          cells(j, 11, 0.125 + j * 0.048, 0.048, 0.407 + 0.009 * j, 0.027);
        for (const s of [-1, 1]) {
          patch("black", 14, 9, (u, v) =>
            end(
              s * (0.445 + 0.064 * v + u * (0.067 + 0.034 * v)),
              0.115 + v * 0.186,
              0.03,
            ),
          );
          patch("ceramic", 16, 2, (u, v) =>
            end(s * (0.426 + 0.071 * u + 0.016 * v), 0.116 + u * 0.177, 0.032),
          );
          patch("ceramic", 30, 3, (u, v) =>
            end(s * 0.615 * u, 0.308 + v * 0.014, 0.026),
          );
          // The polish ring around each fog lamp sits inside a painted,
          // canted nacelle. The optic faces forward, not along the bumper.
          const fog = (key, r0, r1, d, lift) => {
            patch(key, 38, 4, (u, v) => {
              const r = mix(r0, r1, v),
                a = u * pi * 2;
              const x = 0.821 + 0.113 * r * Math.cos(a);
              const y = 0.249 + 0.128 * r * Math.sin(a);
              return end(
                s * x,
                y,
                d +
                  lift * Math.sin(pi * v) +
                  (x - 0.821) * clamp(2.6 - 2 * r) * 0.153,
              );
            });
          };
          fog("front", 0.91, 1.49, 0.005, 0.013);
          fog("rubber", 0, 1.04, 0.031, 0);
          fog("chrome", 0.756, 0.967, 0.033, 0.008);
          fog("disc", 0.274, 0.644, 0.037, -0.005);
          fog("lamp", 0, 0.266, 0.042, 0.006);
          fog("lens", 0, 0.697, 0.046, 0.009);
          for (let bar = 0; bar < 2; bar++)
            patch("ceramic", 16, 2, (u, v) =>
              end(
                s * (0.715 + 0.207 * u),
                0.082 + 0.017 * bar + 0.008 * v + 0.029 * u * u,
                0.015,
              ),
            );
          patch("black", 21, 3, (u, v) =>
            end(
              s * (0.715 + 0.207 * u),
              0.066 + 0.051 * v + 0.029 * u * u,
              0.011,
            ),
          );
          // The headlamp has a convex outer bezel leaning back over
          // the bonnet, a projector above centre and a separate indicator.
          const pod = (
            k,
            outer,
            d,
            inner = 0,
            offset = 0,
            ry = outer,
            depth = 0,
            across = 0,
          ) => {
            patch(
              k,
              outer > 0.77 ? 52 : 30,
              outer - inner < 0.33 ? 3 : 6,
              (u, v) => {
                const a = 2 * pi * u,
                  q = mix(inner, 1, v),
                  dx = 0.138 * outer * q * Math.cos(a) + across,
                  dy = 0.147 * ry * q * Math.sin(a) + offset;
                const x = 0.593 + dx + 0.228 * dy,
                  y = 0.684 + dy;
                const radius = Math.hypot(dx / 0.138, dy / 0.147);
                const fy = clamp((y - sill) / (H - sill)),
                  fx = clamp(x / flank(0, Math.min(y, H)));
                const base = end(fx, fy);
                const plane =
                  L - 0.136 - 0.581 * dx - 0.893 * dy - 0.017 * radius * radius;
                const blend = Math.hypot(plane - base[2], 0.012);
                const reach =
                  0.5 * (base[2] + plane + blend) +
                  d +
                  depth * Math.sin(pi * v);
                const ref = clamp((radius - 1.002) / 0.297);
                const wrap =
                  y < H
                    ? base[2] - 0.024
                    : mix(base[2], L - 0.548, clamp((y - H) / 0.107));
                return [
                  s * x,
                  y - ref ** 3 * 0.036,
                  mix(reach, wrap, ref * ref * (3 - 2 * ref)),
                ];
              },
            );
          };
          pod("body", 1.305, 0.012, 0.92, 0, 1.305, 0.003);
          pod("black", 1.038, 0.016, 0.933);
          pod("chrome", 1.008, 0.017, 0.978, 0, 1.008, 0.002);
          pod("chrome", 1, 0.018, 0.855, 0, 1, 0.007);
          pod("rubber", 0.866, 0.016);
          pod("black", 0.821, 0.021);
          pod("reflector", 0.782, 0.023, 0.822, 0, 0.782, 0.004);
          // The projector sits in the upper half of a dark sculpted
          // reflector. The clear indicator occupies the lower crescent.
          pod("ceramic", 0.538, 0.025, 0, 0.024);
          pod("alloy", 0.512, 0.029, 0.77, 0.025, 0.48, 0.006);
          pod("black", 0.41, 0.034, 0, 0.025);
          pod("chrome", 0.351, 0.037, 0.886, 0.025);
          pod("badge", 0.302, 0.038, 0, 0.025);
          pod("reflector", 0.212, 0.043, 0, 0.028);
          pod("lamp", 0.107, 0.046, 0, 0.038, 0.084, 0.001, -0.009);
          for (const [key, start, finish, h, d] of [
            ["chrome", 0.583, 1.418, 0.118, 0.031],
            ["alloy", 0.851, 1.15, 0.359, 0.035],
            ["lamp", 0.897, 1.103, 0.27, 0.038],
            ["amber", 0.954, 1.046, 0.178, 0.04],
          ]) {
            patch(key, 25, 4, (u, v) => {
              const a = mix(start, finish, u) * pi;
              const r = 0.764 - h * (1 - v) * Math.sin(pi * u) ** 0.414;
              const dx = 0.138 * r * Math.sin(a),
                dy = 0.147 * r * Math.cos(a);
              const x = 0.593 + dx + 0.228 * dy,
                y = 0.684 + dy;
              const p = end(
                clamp(x / flank(0, Math.min(H, y))),
                clamp((y - sill) / (H - sill)),
                0,
              );
              return [
                s * x,
                y,
                Math.max(
                  p[2],
                  L - 0.136 - 0.581 * dx - 0.893 * dy - 0.017 * r * r,
                ) +
                  d +
                  0.002 * Math.sin(pi * v),
              ];
            });
          }
          pod("lens", 0.867, 0.047);
          patch("front", 38, 8, (u, v) =>
            end(
              s * (0.53 + 0.47 * u),
              0.043 + 0.065 * v + 0.023 * u,
              0.004 + 0.014 * Math.sin(pi * v),
            ),
          );
          // Continuous black lip from the air dam, around the moulded
          // corner and back into the folded arch.
          patch("rubber", 67, 5, (u, v) =>
            end(
              s * u,
              (0.049 + 0.057 * u ** 7) * v,
              0.014 + 0.006 * Math.sin(pi * v),
            ),
          );
          patch("rubber", 31, 6, (u, v) =>
            side(
              mix(0, 0.087, u),
              sill + (0.068 - 0.008 * u) * v,
              s,
              0.006 + 0.014 * Math.sin(pi * v),
            ),
          );
          patch("rubber", 37, 1, (u, v) =>
            end(s * u, 0.467 + 0.046 * u * u + 0.006 * v, 0.009),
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
      const py = cr ? 0.346 : gt ? 0.671 : 0.462;
      const pw = gt ? 0.198 : mini ? 0.374 : 0.339,
        ph = gt ? 0.097 : mini ? 0.074 : 0.065;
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
                [0.759, 0.992],
                [0.662, 0.85],
                [0.654, 0.468],
                [0.597, 0.371],
                [0.492, 0.342],
                [0, 0.342],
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
      if (!gt) band(
        "rubber",
        0,
        0.946,
        0.768,
        0.005,
        mini ? 0.22 : cr ? 0.196 : 0.147,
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
        // Piano black hatch handle above the plate. The lower recess
        // continues across the bumper into the twin rear fog lamps.
        band("rubber", 0, 0.341, 0.335, 0.561, 0.634, 0.013, 5);
        band("chrome", 0, 0.349, 0.324, 0.602, 0.631, 0.023, 5);
        band("black", 0, 0.82, 0.954, 0.051, 0.237, 0.022, 4);
        band("rubber", 0, 0.576, 0.699, 0.106, 0.218, 0.03, 4);
        for (let j = 0; j < 3; j++)
          band(
            "black",
            0,
            0.578 + j * 0.025,
            0.594 + j * 0.025,
            0.126 + 0.033 * j,
            0.14 + 0.033 * j,
            0.036,
            6,
          );
        for (const s of [-1, 1]) {
          band("tailRuby", s * 0.787, 0.113, 0.119, 0.113, 0.205, 0.029, 2.5);
          band("red", s * 0.787, 0.087, 0.092, 0.125, 0.189, 0.037, 2.4);
          band("chrome", s * 0.787, 0.083, 0.092, 0.184, 0.197, 0.047, 4);
          patch("rubber", 21, 1, (u, v) =>
            end(s * (0.598 + 0.402 * u), 0.367 + 0.092 * u + 0.005 * v, 0.006),
          );
          patch("rubber", 21, 7, (u, v) =>
            side(
              mix(1, 0.939, u),
              sill + (0.087 - 0.033 * u) * v,
              s,
              0.007 + 0.011 * Math.sin(pi * v),
            ),
          );
          patch("rubber", 47, 5, (u, v) =>
            end(
              s * u,
              (0.071 + 0.025 * u ** 7) * v,
              0.012 + 0.007 * Math.sin(pi * v),
            ),
          );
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
              0.743 - 0.008 * Number(path[j + 1]),
            ];
            for (let j = 2; j < path.length; j += 2) {
              const [x, y] = pt(j - 2),
                [X, Y] = pt(j),
                a = Math.atan2(Y - y, X - x);
              patch(i === 6 ? "red" : "chrome", 3, 1, (u, v) =>
                end(
                  mix(x, X, u) + 0.006 * Math.sin(a) * v,
                  mix(y, Y, u) - 0.006 * Math.cos(a) * v,
                  0.016,
                ),
              );
            }
          }
        }
      }
      if (gt) {
        // Lower valance slots and satin panel connecting both triplets.
        band("black", 0, 0.582, 0.522, 0.515, 0.882, 0.008, 16);
        band("rubber", 0, 0.985, 0.985, 0.486, 0.493, 0.009);
        for (let i = 0; i < 8; ++i)
          band("rubber", (i - 3.5) * 0.109, 0.049, 0.05, 0.112, 0.13, 0.012, 5);
        for (const s of [-1, 1])
          patch("tailRuby", 16, 3, (u, v) =>
            side(0.916 + 0.034 * u, 0.462 + v * 0.026, s, 0.008));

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
                0.318 + (2 - Number(span[index + 1])) * 0.016,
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
                  -mix(x, X, u) + 0.005 * (v - 0.5) * Math.sin(a),
                  mix(y, Y, u) + 0.005 * (v - 0.5) * Math.cos(a),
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
              B + (1 - B) * u,
              side * (0.422 + 0.045 * u + 0.005 * v),
              0.003,
            ),
          );
        }
      }
      if (cr)
        for (const s of [-1, 1])
          band("red", s * 0.708, 0.11, 0.112, 0.217, 0.253, 0.019);
    }
    if (mini) {
      // Raised wheel and wings. Shape all four ribs on the same tangent
      // plane to avoid sinking the tips of the wings into the bonnet.
      const at = (x, y, d) => {
        const p = end(x, (tail ? 0.732 : 0.921) + y);
        p[2] += d * sign;
        return p;
      };
      for (const side of [-1, 1])
        for (let j = 0; j < 4; j++) {
          patch("chrome", 11, 2, (u, v) =>
            at(
              side * (0.026 + u * (0.062 + j * 0.013)),
              -0.03 + 0.018 * j + v * 0.012 + u * 0.008,
              0.012,
            ),
          );
        }
      for (const [key, r, d] of [
        ["chrome", 1, 0.018],
        ["black", 0.798, 0.023],
      ]) {
        patch(key, 32, 4, (u, v) =>
          at(
            0.048 * r * v * Math.cos(2 * pi * u),
            0.046 * r * v * Math.sin(2 * pi * u),
            d + 0.003 * (1 - v),
          ),
        );
      }
      patch("chrome", 8, 1, (u, v) =>
        at(0.057 * (u - 0.5), 0.012 * (v - 0.5), 0.028),
      );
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
        if (cr) sweptLight(s);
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
        if (gt) {
          const x = mix(0.568, 1, u) - (0.061 + 0.011 * u) * v;
          return end(s * x, 0.511 + 0.362 * v + 0.009 * u, d);
        }
        const x = mix(rows[0][0], rows.at(-1)[0], u);
        return end(s * x, mix(sample(rows, x, 1), sample(rows, x, 2), v), d);
      };
      function lens(k, a, b, c, e, d, curve = 0.003) {
        patch(k, 28, 9, (u, v) =>
          at(
            mix(a, b, u),
            0.5 +
              (mix(c, e, v) - 0.5) * Math.max(0, 1 - (u * 2 - 1) ** (gt ? 32 : 8)) ** (gt ? 0.078 : 0.154),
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
            lens("tailRuby", u + 0.009, u + 0.33, 0.014, 0.981, 0.021, 0.006);
            lens("red", u + 0.028, u + 0.316, 0.035, 0.953, 0.026, 0.007);
            if (!i) lens("lamp", 0.049, 0.287, 0.082, 0.258, 0.037);
            for (let j = 0; j < 7; j++)
              lens(
                "red",
                u + 0.046,
                u + 0.289,
                0.314 + j * 0.084,
                0.336 + j * 0.084,
                0.034,
                0.003,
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
    const span = gt ? 0.371 : 0.268,
      start = gt ? 0.142 : 0.069;
    const scoop = (u, v, d = 0) => {
      const x = (u * 2 - 1) * span;
      const pad = 1 - (2 * u - 1) ** (mini ? 4 : 8);
      return top(
        start + (gt ? 0.133 : 0.103) * v,
        x * (gt ? 1 + 0.122 * v : 1 + 0.257 * v),
        0.003 + (gt ? 0.057 : 0.036) * (1 - v * v) * pad + d,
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
    // The forward lip sweeps under the helmet, leaving the pillars black.
    patch(roofKey, 58, 7, (u, v) => {
      const x = u * 2 - 1;
      const p = cabin(header + 0.011 * v - 0.006 * x * x, x);
      p[1] += 0.002 + 0.007 * Math.sin(pi * v);
      p[2] += 0.012 * (1 - v);
      return p;
    });
    patch("rubber", 58, 3, (u, v) => {
      const x = u * 2 - 1;
      const p = cabin(header - 0.006 * x * x, x);
      p[1] += 0.002 - 0.013 * v;
      p[2] += 0.012 * (1 - v);
      return p;
    });
    // Short roof aerial immediately forward of the upper brake lamp.
    const socket = cabin(0.652, 0);
    for (const [rise, r0, r1] of [
      [0.029, 0.037, 0.014],
      [0.136, 0.0057, 0.0037],
    ]) {
      patch("black", 16, 4, (u, v) => {
        const a = pi * u * 2,
          r = mix(r0, r1, v);
        return [
          r * Math.cos(a),
          socket[1] - 0.005 + rise * v,
          socket[2] + 1.18 * r * Math.sin(a) - rise * v * 0.837,
        ];
      });
    }
    // Closed roof overhang shelters the hatch glass and carries the brake lamp.
    const brim = (u, v, h) => {
      const x = 2 * u - 1;
      const p = cabin(back - 0.031 + 0.043 * v, x * (1 - 0.028 * v));
      p[1] += 0.007 + 0.033 * v + 0.006 * Math.sin(v * pi) - 0.028 * h;
      p[2] -= 0.137 * v * (1 - 0.236 * x * x);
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
    // At rest the motorised spoiler lies flush with the rear deck.
    // When a custom wing is fitted this whole assembly comes off.
    if (!m.spoiler) {
      const lip = (u, v, d) => {
        const x = 2 * u - 1;
        const t = 0.913 + 0.064 * v - 0.027 * x * x;
        return top(t, 0.914 * x, d + 0.014 * v);
      };
      patch("body", 51, 15, (u, v) =>
        lip(u, v, 0.004 + 0.004 * Math.sin(pi * v)),
      );
      for (const e of [0, 1]) {
        patch("body", 51, 3, (u, v) => lip(u, e, 0.004 - v * 0.02));
        patch("body", 15, 3, (u, v) => lip(e, u, 0.004 - v * 0.02));
        patch("rubber", 15, 1, (u, v) =>
          lip(e + (e ? -1 : 1) * 0.004 * v, u, 0.01),
        );
      }
      patch("rubber", 51, 1, (u, v) => lip(u, 0.022 * v, 0.005));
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
      box("body", s * 0.564, 1.013, -L + 0.212, 0.101, 0.106, 0.151, 0.028);
    patch("body", 44, 22, (u, v) => {
      const x = 2 * u - 1,
        a = 2 * pi * v;
      return [
        0.803 * x,
        1.064 + 0.023 * Math.sin(a) - 0.017 * x * x - 0.015 * Math.cos(a),
        -L + 0.138 + (0.094 + 0.029 * x ** 4) * Math.cos(a) + 0.122 * x * x,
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
        // The valance kicks up towards the rear corner, leaving both
        // circular stock tailpipe notches in their original positions.
        if (gt && !nose) {
          const rise = clamp((-z + axles[1] - R) / 0.49);
          pos[i + 1] += 0.107 * rise * clamp((0.53 - pos[i + 1]) / 0.34) ** 2 *
            clamp((Math.abs(x) - 0.682) / 0.158);
        }
        const outer = Math.abs(axles[nose ? 0 : 1]) + R + 0.041;
        const d = nose ? (gt ? 0.025 : 0.029) : gt ? 0.005 : -0.003;
        pos[i] -=
          Math.sign(x) *
          (gt ? 0.0138 : 0.005) *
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
    const breadth = 0.136 + 0.008 * y;
    const p = end(
      side * (0.849 + x * breadth - 0.005 * y),
      0.684 + y * 0.21 + 0.016 * x,
      d * 0.86,
    );
    p[0] += side * d * 0.527;
    return p;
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
