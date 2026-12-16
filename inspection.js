import * as T from "./three.js";
const tau = Math.PI * 2;
const internal = new Set([
  "intake",
  "engine",
  "turbo",
  "gearbox",
  "weight",
  "suspension",
]);
export function isBench(part) {
  return internal.has(part);
}
export const labels = {
  brakes: "Front brake · wheel off",
  pads: "Pads · exploded view",
  caliper: "Caliper · wheel off",
  wheels: "Front wheel",
  rim: "Front wheel",
  rimSize: "Front wheel",
  tyres: "Front tyre",
  suspension: "Suspension · cutaway",
  engine: "Engine · illustrative",
  intake: "Airbox · cutaway",
  turbo: "Induction · illustrative",
  gearbox: "Gearbox · cutaway",
  weight: "Cabin · illustrative",
  front: "Front bumper",
  rear: "Rear bumper",
  splitter: "Front lip",
  diffuser: "Rear valance",
  skirts: "Side skirt",
  fenders: "Front arch",
  hood: "Bonnet",
  roof: "Roof",
  spoiler: "Rear wing",
  mirrors: "Door mirror",
  mirror: "Door mirror",
  glass: "Windows",
  exhaust: "Tailpipes",
};
export const exposed = (k) => ["brakes", "pads", "caliper"].includes(k);
export function cameraFor(k, { L, W, height, R, axles, flare, drop, skyline }) {
  const x = W + flare(0),
    front = axles[0],
    top = height - drop;
  // Each frame describes a look-at point, visible vertical span, yaw and pitch.
  if (exposed(k))
    return [
      x,
      R,
      front + (k === "pads" ? 0.07 : 0),
      k === "pads" ? 0.48 : 0.456,
      1.32,
      0.1,
    ];
  if (internal.has(k))
    return {
      intake: [0.329, 0.251, 0.16, 0.621, 0.25, 1.04],
      engine: [0, 0.2, 0, 1.18, 0.48, 0.91],
      turbo: [0.32, 0.251, -0.176, 0.582, 0.33, 1.02],
      suspension: [0, 0, 0, 0.98, 0.39, 0.18],
      gearbox: [0, 0, 0, 0.77, 0.35, 0.55],
      weight: [0, 0.13, 0, 1.62, 0.62, 0.5],
    }[k];
  if (k === "tyres") return [x - 0.134, R, front, 2.56 * R, 0.58, 0.28];
  if (["wheels", "rimSize", "rim", "fenders"].includes(k))
    return [
      x - 0.05,
      R + (k === "fenders" ? 0.19 : 0),
      front,
      R * 2.65,
      1.39,
      0.14,
    ];
  return {
    front: [0, 0.46, L - 0.14, 1.19, 0.35, 0.15],
    splitter: [0, 0.26, L - 0.15, 0.99, 0.47, 0.12],
    rear: [0, 0.5, -L + 0.15, 1.24, 2.84, 0.18],
    diffuser: [0, 0.26, -L + 0.14, 1.04, 2.84, 0.11],
    exhaust: [0.39, 0.3, -L + 0.06, 0.56, 2.73, 0.13],
    skirts: [W, 0.26, 0, 1.37, 1.27, 0.12],
    spoiler: [0, top - 0.27, -L + 0.27, 1.23, 2.48, 0.28],
    hood: [0, 0.79, L * 0.65, 1.45, 0.32, 0.87],
    roof: [0, top, 0, 1.67, 1.47, 1.14],
    glass: [0, top - 0.19, 0, 1.98, 1.02, 0.44],
    mirrors: [W, top * 0.73, skyline ? 0.43 : L * 0.4, 0.56, 1.93, 0.22],
    mirror: [W, top * 0.73, skyline ? 0.43 : L * 0.4, 0.56, 1.93, 0.22],
  }[k];
}
function toolkit(parent, { add, box }) {
  const block = (mat, x, y, z, w, h, d, r = 0.012) =>
    box(mat, x, y, z, w, h, d, r, parent);
  const cylinder = (mat, x, y, z, r, d, axis = "y", r2 = r, n = 48) => {
    const o = add(new T.CylinderGeometry(r, r2, d, n), mat, x, y, z, parent);
    if (axis === "x") o.rotation.z = -Math.PI / 2;
    if (axis === "z") o.rotation.x = Math.PI / 2;
    return o;
  };
  const loop = (mat, x, y, z, r, t, axis = "x") => {
    const o = add(new T.TorusGeometry(r, t, 8, 56), mat, x, y, z, parent);
    if (axis === "x") o.rotation.y = Math.PI / 2;
    if (axis === "y") o.rotation.x = Math.PI / 2;
    return o;
  };
  return { block, cylinder, loop };
}
export function brakeAssembly(parent, tools, m, rr, detail, showPads) {
  const { block, cylinder, loop } = toolkit(parent, tools);
  const stage = m.brakes || 0,
    pad = m.pads || 0;
  const r = Math.min(
    rr - 0.035,
    [0.141, 0.146, 0.151, 0.159, 0.168, 0.181, 0.179, 0.185][stage],
  );
  const rotor = (k, x, r, d, n) => cylinder(k, x, 0, 0, r, d, "x", r, n);
  rotor("black", -0.023, r * 0.98, 0.026);
  rotor(stage === 7 ? "ceramic" : "disc", 0, r, 0.018, 80);
  rotor("black", 0.009, r * 0.46, 0.018);
  rotor("disc", 0.021, 0.039, 0.022);
  rotor("chrome", 0.035, 0.018, 0.014);
  const count = [1, 1, 1, 2, 3, 3, 3, 4][stage],
    reach = r * 0.88;
  const span = 0.119 + count * 0.018;
  block("caliper", 0.016, 0, reach, 0.046, span, 0.065, 0.021);
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * 0.041;
    cylinder(
      "caliper",
      0.035,
      y,
      reach - (y * y * 0.46) / r,
      0.025,
      0.023,
      "x",
    );
  }
  if (!detail) return;
  loop("chrome", 0.009, 0, 0, r - 0.002, 0.0016);
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * 0.041;
    cylinder("black", 0.047, y, reach, 0.017, 0.003, "x");
    cylinder("caliper", 0.049, y, reach, 0.014, 0.003, "x");
  }
  for (let i = 0; i < 6; i++)
    loop("disc", 0.009, 0, 0, r * (0.52 + i * 0.074), 0.00044);
  for (let i = 0; i < 5; i++) {
    let y = Math.sin((i * tau) / 5) * 0.048,
      z = Math.cos((i * tau) / 5) * 0.048;
    cylinder("chrome", 0.03, y, z, 0.0075, 0.021, "x", 0.0075, 6);
    cylinder("black", 0.041, y, z, 0.004, 0.002, "x", 0.004, 6);
  }
  if ([1, 3, 5, 7].includes(stage)) {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 22; i++) {
        let a = (tau * i) / 22 + j * 0.073,
          rad = r * (0.62 + 0.144 * j);
        cylinder(
          "black",
          0.0093,
          Math.cos(a) * rad,
          Math.sin(a) * rad,
          0.0034,
          0.001,
          "x",
          0.0034,
          10,
        );
      }
  }
  if ([2, 4, 5, 6].includes(stage)) {
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      block(
        "black",
        0.0093,
        r * 0.756 * Math.cos(a),
        r * 0.756 * Math.sin(a),
        0.0012,
        r * 0.37,
        0.004,
        0.0006,
      ).rotation.x = a + 0.38;
    }
  }
  if (stage >= 6) {
    loop("chrome", 0.012, 0, 0, 0.08, 0.003);
    for (let i = 0; i < 12; i++)
      cylinder(
        "bronze",
        0.014,
        0.078 * Math.cos((i * tau) / 12),
        0.078 * Math.sin((i * tau) / 12),
        0.006,
        0.008,
        "x",
        0.006,
        6,
      );
  }
  for (let sign of [-1, 1]) {
    cylinder(
      "chrome",
      0.04,
      sign * (span / 2 - 0.017),
      reach,
      0.006,
      0.009,
      "x",
      0.006,
      6,
    );
    block(
      "black",
      0.042,
      sign * 0.015,
      reach + 0.023,
      0.004,
      0.007,
      0.009,
      0.001,
    );
  }
  if (showPads) {
    const friction = [
      "rubber",
      "porcelain",
      "bronze",
      "ceramic",
      "rubber",
      "bronze",
      "ceramic",
      "black",
    ][pad];
    for (const s of [-1, 1]) {
      const group = new T.Group();
      group.position.set(0.121, s * 0.072, -0.053);
      group.rotation.y = -0.26;
      parent.add(group);
      const { block: panel } = toolkit(group, tools);
      panel("black", 0, 0, 0, 0.018, 0.094, 0.189);
      panel("disc", 0.001, 0, 0, 0.014, 0.051, 0.224);
      const sections = 1 + (pad % 4);
      for (let i = 0; i < sections; i++)
        panel(
          friction,
          0.019,
          0,
          ((i - (sections - 1) / 2) * 0.172) / sections,
          0.024 + pad * 0.001,
          0.081,
          0.172 / sections - 0.005,
          0.006,
        );
    }
  }
}
export function bench(scene, tools, config) {
  const { focus: k, mods: m, id } = config;
  const stand = new T.Group();
  scene.add(stand);
  const { block, cylinder, loop } = toolkit(stand, tools);
  const n = m[k] || 0;
  if (k === "suspension") {
    cylinder("disc", 0, -0.166, 0, 0.046, 0.422);
    cylinder("chrome", 0, 0.143, 0, 0.022, 0.449);
    for (const y of [-0.355, -0.129, 0.303 - n * 0.009, 0.355])
      cylinder("black", 0, y, 0, 0.113, 0.033);
    loop("disc", 0, -0.39, 0, 0.049, 0.017, "z");
    if (n === 6)
      for (let j = 0; j < 4; j++)
        cylinder("rubber", 0, -0.066 + j * 0.083, 0, 0.114, 0.074, "y", 0.101);
    else {
      const turns = 6 + n * 0.59;
      const points = Array.from({ length: 160 }, (_, i) => {
        const t = i / 159,
          a = t * turns * tau;
        return new T.Vector3(
          0.091 * Math.sin(a),
          -0.113 + t * (0.401 - 0.009 * n),
          0.091 * Math.cos(a),
        );
      });
      // One continuous helical surface keeps the spring to one draw call.
      const xyz = [],
        indices = [];
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        for (let j = 0; j < 10; j++) {
          const q = (j * tau) / 10;
          const radial = 1 + (0.011 * Math.cos(q)) / 0.091;
          xyz.push(p.x * radial, p.y + 0.011 * Math.sin(q), p.z * radial);
          const a = i * 10 + j,
            b = i * 10 + ((j + 1) % 10);
          if (i > 0) indices.push(a, b, a - 10, b, b - 10, a - 10);
        }
      }
      const helix = new T.BufferGeometry();
      helix.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      helix.setIndex(indices);
      helix.computeVertexNormals();
      tools.add(
        helix,
        n > 2 ? "anodised" : n ? "red" : "black",
        0,
        0,
        0,
        stand,
      );
    }
    if (n > 2)
      for (let i = 0; i < 3; i++)
        cylinder("bronze", 0, -0.164 - i * 0.023, 0, 0.074, 0.018);
    return;
  }
  if (k === "gearbox") {
    for (const y of [-0.094, 0.097])
      cylinder("chrome", 0, y, 0, 0.042, 1.18, "x");
    for (let i = 0; i < 5 + (n >= 3); i++) {
      let x = -0.43 + i * 0.167;
      for (const s of [-1, 1]) {
        const radius = 0.088 + s * (i - 2) * (0.012 - n * 0.0013),
          teeth = 12 + i * 2 + n;
        cylinder(
          i === n ? "bronze" : "disc",
          x,
          s * 0.095,
          0,
          radius,
          0.093,
          "x",
        );
        cylinder("bronze", x + 0.055, s * 0.095, 0, 0.062, 0.018, "x");
        for (let j = 0; j < teeth; j++) {
          let a = (tau * j) / teeth + (s < 0 ? Math.PI / teeth : 0);
          block(
            "disc",
            x,
            s * 0.095 + radius * Math.cos(a),
            radius * Math.sin(a),
            0.091,
            0.014,
            0.016,
            0.002,
          ).rotation.x = a;
        }
      }
    }
    return;
  }
  if (k === "weight") {
    block("body", 0, -0.26, 0, 1.44, 0.12, 1.09);
    for (const s of [-1, 1]) {
      const x = s * 0.335;
      if (!n || s === 1) {
        block("rubber", x, -0.1, 0, 0.5, 0.18, 0.55, 0.065);
        block(
          n ? "black" : "rubber",
          x,
          0.23,
          -0.22,
          0.49,
          0.812,
          0.148,
          0.072,
        ).rotation.x = -0.13;
        if (n)
          for (const a of [-1, 1])
            block(
              "red",
              x + a * 0.117,
              0.294,
              -0.12,
              0.043,
              0.53,
              0.027,
            ).rotation.x = -0.13;
      }
      if (n > 1)
        block("disc", s * 0.62, 0.178, -0.33, 0.052, 0.95, 0.052).rotation.z =
          s * 0.14;
      if (n === 3)
        block("disc", 0, 0.22, -0.46, 0.056, 1.39, 0.056).rotation.z = s * 0.96;
    }
    return;
  }
  // Open engine bay study. The filter remains visible with its airbox cover removed.
  block("black", 0, 0, 0, 1.61, 0.12, 1.08, 0.045);
  for (let s of [-1, 1]) {
    block("body", s * 0.744, 0.121, 0, 0.15, 0.29, 1.1, 0.043);
    cylinder("body", s * 0.615, 0.189, -0.28, 0.139, 0.23);
    cylinder("disc", s * 0.615, 0.319, -0.28, 0.076, 0.034);
    for (let j = 0; j < 3; j++)
      cylinder(
        "chrome",
        s * 0.615 + 0.055 * Math.sin((tau * j) / 3),
        0.343,
        -0.28 + 0.055 * Math.cos((tau * j) / 3),
        0.011,
        0.023,
        "y",
        0.011,
        6,
      );
    block("body", 0, 0.128, s * 0.52, 1.51, 0.17, 0.046);
  }
  block("black", 0, 0.235, 0.459, 1.21, 0.106, 0.092);
  for (let j = 0; j < 35; j++)
    block("disc", -0.56 + j * 0.033, 0.289, 0.459, 0.012, 0.008, 0.07, 0.002);
  // These are mechanical cutaways, not factory engine scans. Bank count,
  // cylinder count, placement and induction follow the selected car.
  const engine = m.engine || 0,
    turbo = m.turbo || 0;
  const is = (...ids) => ids.includes(id);
  const v8 = is("mustang", "camaro", "m3", "xk8", "corvette", "vantage");
  const v6 = is("challenger", "350z", "clk", "406");
  const straightSix = is("r33", "e46");
  const vee = v8 || v6;
  const inlineFour = !vee && !straightSix;
  const cylinders = v8 ? 8 : v6 || straightSix ? 6 : 4;
  const transverse = (inlineFour && id !== "mgb") || id === "406";
  const core = new T.Group();
  stand.add(core);
  core.position.set(-0.179, 0.195, -0.006);
  if (transverse) core.rotation.y = Math.PI / 2;
  const { block: part, cylinder: bore, loop: bead } = toolkit(core, tools);
  const len = straightSix ? 0.747 : v8 ? 0.656 : 0.551;
  const wide = vee ? 0.562 : 0.391;
  const count = vee ? cylinders / 2 : cylinders;
  const colour =
    engine >= 5
      ? "bronze"
      : engine >= 2
        ? "anodised"
        : is("r33", "corvette")
          ? "filter"
          : is("mgb", "350z", "e46", "tt")
            ? "disc"
            : "black";
  part("disc", 0, -0.033, 0, wide, 0.242, len, 0.043);
  part("ceramic", 0, -0.119, 0, wide + 0.022, 0.074, len + 0.025, 0.03);
  const pos = (j) => ((j + 0.5) / count - 0.5) * (len - 0.052);
  const span = vee ? 0.208 : 0.103;
  for (const side of [-1, 1]) {
    const x = span * side;
    part("rubber", x, 0.086, 0, 0.201, 0.063, len - 0.016, 0.023).rotation.z =
      vee ? -side * 0.36 : 0;
    part(colour, x, 0.139, 0, 0.185, 0.113, len - 0.029, 0.036).rotation.z = vee
      ? -side * 0.36
      : 0;
    for (let j = 0; j < count; j++) {
      const z = pos(j);
      bore(
        "chrome",
        x + side * 0.047,
        0.195 - (vee ? 0.018 : 0),
        z,
        0.009,
        0.012,
        "y",
        0.009,
        6,
      );
      if (vee) {
        part("rubber", x - side * 0.047, 0.214, z, 0.048, 0.033, 0.051, 0.012);
        bore("chrome", side * 0.102, 0.173, z, 0.033, 0.122, "x");
      }
    }
    part(
      engine > 1 ? "chrome" : "ceramic",
      x,
      0.196,
      0,
      0.012,
      0.009,
      len - 0.118,
      0.004,
    );
  }
  if (vee) {
    part(
      engine > 2 ? "chrome" : "ceramic",
      0,
      0.188,
      0,
      0.148,
      0.121,
      len - 0.103,
      0.052,
    );
    for (let j = 0; j < count; j++) {
      part(
        engine > 3 ? "anodised" : "disc",
        0,
        0.246,
        pos(j),
        0.166,
        0.018,
        0.023,
        0.007,
      );
    }
  } else {
    part("rubber", 0, 0.174, 0, 0.078, 0.042, len - 0.081);
    for (let j = 0; j < count; j++)
      part("ceramic", 0, 0.197, pos(j), 0.054, 0.022, 0.041, 0.007);
    if (id === "mgb") {
      bore("chrome", 0, 0.222, -0.096, 0.081, 0.036);
      bore("black", 0, 0.247, -0.096, 0.023, 0.021);
    }
  }
  bore("black", -span, 0.212, -len * 0.326, 0.036, 0.039);
  bead("chrome", -span, 0.231, -len * 0.326, 0.029, 0.002, "y");
  part("amber", -span, 0.233, -len * 0.326, 0.035, 0.006, 0.008, 0.002);
  for (const x of [-0.093, 0.087]) {
    bore("black", x, 0.012, len * 0.5, 0.078, 0.043, "z");
    bead("disc", x, 0.012, len * 0.5 + 0.024, 0.054, 0.008, "z");
    bore("chrome", x, 0.012, len * 0.5 + 0.024, 0.013, 0.014, "z", 0.013, 6);
  }
  if (engine) {
    const rail = engine >= 4 ? "bronze" : "disc";
    part(rail, 0, 0.087, -len * 0.5 - 0.017, wide * 0.89, 0.073, 0.058, 0.013);
    for (let j = 0; j < engine; j++) {
      const dx = (j - 0.5 * (engine - 1)) * 0.052;
      part(
        engine === 1 ? "amber" : "anodised",
        dx,
        0.131,
        -len * 0.5 - 0.017,
        0.025,
        0.032,
        0.041,
        0.004,
      );
    }
    if (engine >= 3) {
      bore("disc", 0, 0.27, 0.128, 0.014, 0.78, "x");
      for (const s of [-1, 1]) {
        bore("bronze", s * 0.345, 0.27, 0.128, 0.021, 0.051, "x");
        bore("rubber", s * 0.371, 0.159, 0.128, 0.022, 0.242);
      }
    }
  }
  // Coolant reservoir and wiring occupy the free corner of the cutaway.
  block("ceramic", -0.581, 0.154, 0.27, 0.159, 0.174, 0.23, 0.025);
  block("black", -0.581, 0.246, 0.27, 0.17, 0.038, 0.241, 0.012);
  for (const s of [-1, 1]) {
    cylinder(
      s < 0 ? "filter" : "disc",
      -0.581,
      0.277,
      0.27 + s * 0.081,
      0.022,
      0.031,
    );
    cylinder(
      "chrome",
      -0.581,
      0.294,
      0.27 + s * 0.081,
      0.011,
      0.01,
      "y",
      0.011,
      6,
    );
  }
  block("porcelain", 0.579, 0.148, 0.256, 0.103, 0.161, 0.161, 0.026);
  cylinder("anodised", 0.579, 0.24, 0.256, 0.041, 0.029);
  const twins = id === "r33" && turbo < 4 && engine < 5;
  const supercharger =
    turbo === 4 && is("mustang", "350z", "e46", "corvette", "m3");
  const boosted =
    id === "r33" || turbo >= 4 || is("tt", "laguna", "rcz", "mini", "alpine");
  cylinder("disc", 0.189, 0.183, -0.243, 0.05, 0.419, "x");
  if (supercharger) {
    block("disc", 0.321, 0.213, -0.211, 0.298, 0.15, 0.323, 0.038);
    for (let j = 0; j < 2; j++) {
      const x = 0.26 + j * 0.116;
      cylinder("chrome", x, 0.27, -0.22, 0.078, 0.312, "z");
      cylinder("black", x, 0.27, -0.048, 0.056, 0.032, "z");
      loop("bronze", x, 0.27, -0.031, 0.041, 0.006, "z");
      cylinder("chrome", x, 0.27, -0.023, 0.012, 0.023, "z", 0.012, 6);
    }
    for (let j = 0; j < 7; j++)
      block(
        "disc",
        0.317,
        0.343,
        -0.351 + j * 0.043,
        0.201,
        0.018,
        0.02,
        0.007,
      );
  } else if (boosted) {
    for (let i = 0; i < (twins ? 2 : 1); i++) {
      const x = twins ? 0.227 + i * 0.222 : 0.337;
      const r = (twins ? 0.071 : 0.098) + turbo * 0.005;
      const z = -0.228;
      cylinder("ceramic", x, 0.179, z, r + 0.016, 0.121);
      loop(turbo === 6 ? "bronze" : "disc", x, 0.251, z, r, 0.032, "y");
      loop("chrome", x, 0.271, z, r - 0.023, 0.007, "y");
      cylinder("black", x, 0.248, z, r * 0.802, 0.043);
      for (let j = 0; j < 10 + turbo; j++) {
        const a = (tau * j) / (10 + turbo);
        block(
          "chrome",
          x + Math.cos(a) * r * 0.398,
          0.274,
          z + Math.sin(a) * r * 0.398,
          r * 0.655,
          0.021,
          0.008,
          0.003,
        ).rotation.y = -a + 0.49;
      }
      cylinder("chrome", x, 0.291, z, 0.018, 0.028);
      cylinder("bronze", x, 0.308, z, 0.009, 0.014, "y", 0.009, 6);
      cylinder("disc", x - 0.6 * r, 0.232, z + 0.093, r * 0.365, 0.195, "z");
      cylinder(
        turbo >= 2 ? "anodised" : "rubber",
        x - 0.6 * r,
        0.232,
        z + 0.185,
        r * 0.391,
        0.046,
        "z",
      );
    }
  } else {
    const n = vee ? count : Math.min(6, cylinders);
    for (let i = 0; i < n; i++) {
      const x = 0.169 + 0.306 * ((i + 0.5) / n);
      const r = Math.min(0.045, 0.138 / n) + turbo * 0.003;
      cylinder(
        turbo === 2 ? "bronze" : "disc",
        x,
        0.223,
        -0.242,
        r,
        0.239,
        "z",
      );
      loop("chrome", x, 0.223, -0.116, r, 0.006, "z");
    }
    cylinder(
      turbo === 1 ? "anodised" : "black",
      0.314,
      0.218,
      -0.128,
      0.052,
      0.361,
      "x",
    );
    if (turbo === 3) {
      cylinder("anodised", 0.314, 0.304, -0.214, 0.018, 0.353, "x");
      for (let i = 0; i < n; i++)
        cylinder(
          "bronze",
          0.169 + 0.306 * ((i + 0.5) / n),
          0.27,
          -0.214,
          0.015,
          0.074,
        );
    }
  }
  cylinder(
    turbo > 4 ? "anodised" : "rubber",
    0.343,
    0.259,
    -0.025,
    0.057,
    0.246,
    "z",
  );
  for (let i = 0; i < 5; i++)
    cylinder("chrome", 0.343, 0.259, -0.072 + i * 0.031, 0.061, 0.009, "z");
  const f = m.intake || 0;
  if (f === 2) {
    cylinder("anodised", 0.343, 0.259, 0.116, 0.092, 0.066, "z");
    cylinder("red", 0.343, 0.259, 0.234, 0.132, 0.192, "z", 0.081);
    for (let j = 0; j < 48; j++) {
      let a = (tau * j) / 48;
      let rib = cylinder(
        "red",
        0.343 + 0.109 * Math.cos(a),
        0.259 + 0.109 * Math.sin(a),
        0.234,
        0.0065,
        0.199,
        "z",
        0.0065,
        6,
      );
      rib.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(
          0.051 * Math.cos(a),
          0.051 * Math.sin(a),
          0.192,
        ).normalize(),
      );
    }
    cylinder("chrome", 0.343, 0.259, 0.338, 0.139, 0.018, "z");
    cylinder("black", 0.343, 0.259, 0.35, 0.102, 0.013, "z");
    loop("chrome", 0.343, 0.259, 0.152, 0.088, 0.006, "z");
  } else {
    block("black", 0.343, 0.214, 0.237, 0.425, 0.172, 0.348, 0.026);
    block(f ? "red" : "rubber", 0.343, 0.303, 0.237, 0.413, 0.041, 0.338);
    for (let i = 0; i < 27; i++)
      block(
        f ? "filter" : "paper",
        0.161 + i * 0.014,
        0.324,
        0.237,
        0.011,
        0.031,
        0.286,
        0.003,
      ).rotation.z = 0.21;
    for (let s of [-1, 1])
      for (let t of [-1, 1])
        block(
          "chrome",
          0.343 + s * 0.201,
          0.302,
          0.237 + t * 0.093,
          0.022,
          0.052,
          0.042,
        );
    if (f)
      for (let i = 0; i < 10; i++)
        block("disc", 0.343, 0.342, 0.108 + i * 0.028, 0.375, 0.003, 0.003);
  }
}

// A single indexed tread mesh keeps the repeating grooves out of the draw loop.
export function tyreTread(wheel, tools, stage, R, width) {
  const { cylinder } = toolkit(wheel, tools);
  cylinder("black", 0, 0, 0, R - 0.001, width * 0.86, "x", R - 0.001, 96);
  const xyz = [],
    indices = [];
  const rows = [5, 4, 3, 2, 1, 3][stage],
    count = [52, 42, 38, 24, 1, 16][stage];
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < count; i++) {
      const slope =
        (row - (rows - 1) / 2) * [0.018, 0.043, 0.071, 0.105, 0, 0.009][stage];
      const segments = stage === 4 ? 96 : 4,
        start = xyz.length / 3;
      for (let j = 0; j <= segments; j++)
        for (let edge = 0; edge < 2; edge++) {
          const gap = stage === 4 ? 0 : 0.014;
          const u = (row + edge + (edge ? -gap : gap) * rows) / rows - 0.5;
          const angle =
            ((i + j / segments) * tau) / count +
            slope * (edge - 0.5) +
            (stage === 4 ? 0 : 0.012 * (0.5 - j / segments));
          const r = R + 0.003;
          xyz.push(u * width * 0.84, Math.cos(angle) * r, Math.sin(angle) * r);
          if (j < segments) {
            const v = start + j * 2 + edge;
            if (edge === 0) indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
          }
        }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  tools.add(g, "tread", 0, 0, 0, wheel);
}
