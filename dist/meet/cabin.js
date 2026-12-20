// The shop displays the pair on a cutaway floor. The same profiles, piping
// and upholstery are fitted inside each car, with fewer sections at distance.
import * as T from "./three.js";

const signs = [-1, 1];
const tau = 2 * Math.PI;
const round = (x, exponent) => Math.sign(x) * Math.abs(x) ** exponent;

// A small, repeating perforation pattern on the cloth inserts. Shared by
// every bench and never redrawn when the user moves a colour picker.
let perforation;
function seatGrain() {
  if (perforation) return perforation;
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const c = tile.getContext("2d");
  c.fillStyle = "#efefef";
  c.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 16; row++)
    for (let i = 0; i < 16; i++) {
      const x = 2 + i * 8 + (row % 2) * 4,
        y = 4 + row * 8;
      c.fillStyle = "#fff";
      c.fillRect(x - 1, y, 3, 2);
      c.fillStyle = "#858585";
      c.beginPath();
      c.arc(x, y - 0.5, 1.25, 0, tau);
      c.fill();
    }
  perforation = new T.CanvasTexture(tile);
  perforation.wrapS = perforation.wrapT = T.RepeatWrapping;
  perforation.colorSpace = T.SRGBColorSpace;
  return perforation;
}

function fabric(config) {
  const base = new T.Color(config.colors.seat || "#35373e");
  const trim = new T.Color(config.colors.trim || "#a7afb9");
  const material = (color, roughness = 0.68, metalness = 0.02) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
  const cushion = material(base.clone().multiplyScalar(0.75), 0.81);
  if (config.focus === "interior") cushion.map = seatGrain();
  return {
    leather: material(base, 0.49),
    cushion,
    contrast: material(base.clone().lerp(new T.Color(0x090a0e), 0.78), 0.55),
    seam: material(trim, 0.56),
    satin: material(trim, 0.34, 0.42),
    shell: material(0x13151b, 0.33, 0.22),
    edge: material(0x282b32, 0.42, 0.14),
    black: material(0x07080c, 0.84),
    belt: material(0xcc2134, 0.46),
    steel: material(0x757b80, 0.32, 0.65),
  };
}

// Corner cutting rounds bolster pads and their matching piping together.
function soften(row) {
  const result = [row[0]];
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1],
      b = row[i];
    for (const t of [0.22, 0.78]) result.push(a.map((v, j) => v * (1 - t) + t * b[j]));
  }
  result.push(row.at(-1));
  return result;
}
// Batch both seats into one draw call per finish.
function upholstery(parent, add, colours, detail) {
  const batches = new Map();
  function surface(key, rows, cols, at) {
    if (!batches.has(key)) batches.set(key, { pos: [], indices: [] });
    const { pos, indices } = batches.get(key);
    for (let i = 0; i < rows; ++i) {
      for (let j = 0; j < cols; ++j) {
        const a = pos.length / 3,
          b = j + 1 < cols ? a + 1 : a - j;
        pos.push(...at(i, (tau * j) / cols));
        if (i) indices.push(a - cols, b - cols, a, b - cols, b, a);
      }
    }
  }
  function finish() {
    for (const [key, { pos, indices }] of batches) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      if (key === "cushion" && detail) {
        const uv = [];
        for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 6, (pos[i + 1] + pos[i + 2]) * 6);
        geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      }
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = add(geometry, colours[key], 0, 0, 0, parent);
      mesh.userData.slot = "seat_" + key;
    }
  }
  // Rings in [station, lateral centre, depth, half-width, half-depth].
  // Rotate the profile into the squab plane for the horizontal cushion.
  function loft(key, rings, horizontal = false, exponent = 0.62) {
    const cap = ([t, x, z]) => [t, x, z, 0, 0];
    if (detail && rings.length > 3) rings = soften(rings);
    const all = [cap(rings[0]), ...rings, cap(rings.at(-1))];
    surface(key, all.length, detail ? 24 : 10, (i, a) => {
      const [t, x, z, w, d] = all[i],
        X = x + w * round(Math.cos(a), exponent);
      const offset = d * round(Math.sin(a), exponent);
      return horizontal ? [X, z + offset, t] : [X, t, z - offset];
    });
  }
  function cord(key, points, radius, horizontal = false) {
    if (detail && points.length > 3) points = soften(points);
    surface(key, points.length, detail ? 7 : 4, (i, a) => {
      const [x, y, z] = points[i];
      return horizontal
        ? [x + radius * Math.cos(a), y + radius * Math.sin(a), z]
        : [x + radius * Math.cos(a), y, z - radius * Math.sin(a)];
    });
  }
  return { loft, cord, surface, finish };
}

function frontSeats(parent, add, mats, grade, detail, spacing) {
  const { loft, cord, surface, finish } = upholstery(parent, add, mats, detail);
  const bucket = grade === 2,
    sport = grade === 1;
  const lean = bucket ? 0.145 : sport ? 0.19 : 0.225;
  const back = (y) => 0.012 - (y - 0.15) * lean;
  const projection = bucket ? 0.23 : sport ? 0.19 : 0.15;
  for (const mid of [-spacing, spacing]) {
    // The head pad curves forward at the nape. High shoulder lobes on
    // fixed-back seats carry the harness eyes clear of the cloth inserts.
    const panel = (key, rows, dx = 0) =>
      loft(
        key,
        rows.map(([y, w, d, z = 0]) => [y, mid + dx, back(y) + z, w, d]),
      );
    const base = (key, rows) =>
      loft(
        key,
        rows.map(([z, w, h, y]) => [z, mid, y, w, h]),
        true,
      );
    base("shell", [
      [-0.066, 0.18, 0.018, 0.082],
      [-0.047, 0.222, 0.04, 0.083],
      [0.023, 0.236, 0.053, 0.083],
      [0.302, 0.24, 0.054, 0.083],
      [0.435, 0.231, 0.047, 0.099],
      [0.473, 0.186, 0.021, 0.112],
    ]);
    base("leather", [
      [0.007, 0.132, 0.024, 0.137],
      [0.065, 0.154, 0.045, 0.14],
      [0.162, 0.162, 0.044, 0.145],
      [0.344, 0.175, 0.051, 0.154],
      [0.436, 0.181, 0.059, 0.166],
      [0.48, 0.167, 0.048, 0.161],
      [0.495, 0.135, 0.024, 0.156],
    ]);
    base("cushion", [
      [0.082, 0.126, 0.016, 0.18],
      [0.13, 0.132, 0.019, 0.184],
      [0.259, 0.139, 0.023, 0.19],
      [0.358, 0.141, 0.02, 0.201],
      [0.4, 0.133, 0.014, 0.205],
      [0.413, 0.123, 0.006, 0.206],
    ]);
    if (!bucket) {
      panel("contrast", [
        [0.087, 0.184, 0.043],
        [0.126, 0.222, 0.075],
        [0.299, 0.217, 0.073],
        [0.487, 0.221, 0.066],
        [0.602, sport ? 0.242 : 0.218, 0.058],
        [0.676, sport ? 0.205 : 0.189, 0.052],
        [0.701, 0.163, 0.037],
        [0.713, 0.13, 0.018],
      ]);
      if (sport) {
        panel("contrast", [
          [0.63, 0.215, 0.061],
          [0.698, 0.19, 0.057],
          [0.771, 0.123, 0.063, 0.026],
          [0.86, 0.114, 0.058, 0.046],
        ]);
        panel("seam", [
          [0.709, 0.126, 0.002, 0.055],
          [0.724, 0.113, 0.003, 0.058],
        ]);
      } else
        for (const side of signs)
          panel(
            "steel",
            [
              [0.676, 0.009, 0.009],
              [0.79, 0.009, 0.009],
            ],
            side * 0.069,
          );
      panel("leather", [
        [0.74, 0.085, 0.034, 0.037],
        [0.758, 0.124, 0.063, 0.037],
        [0.786, 0.136, 0.072, 0.039],
        [0.875, 0.127, 0.068, 0.056],
        [0.909, 0.112, 0.059, 0.061],
        [0.926, 0.083, 0.029, 0.059],
      ]);
      panel("cushion", [
        [0.766, 0.082, 0.01, 0.091],
        [0.787, 0.097, 0.022, 0.097],
        [0.883, 0.088, 0.023, 0.113],
        [0.901, 0.066, 0.013, 0.115],
      ]);
    } else {
      // The shell and upper pad stop either side of the open shoulder
      // channels. Separate side webs and centre web leave real apertures.
      panel("shell", [
        [0.048, 0.165, 0.035],
        [0.096, 0.227, 0.063],
        [0.238, 0.228, 0.067],
        [0.383, 0.222, 0.061],
        [0.578, 0.246, 0.055],
        [0.657, 0.265, 0.048],
        [0.678, 0.241, 0.044],
      ]);
      panel("shell", [
        [0.749, 0.21, 0.05],
        [0.786, 0.167, 0.055],
        [0.82, 0.142, 0.056],
        [0.93, 0.137, 0.049, 0.027],
        [0.966, 0.106, 0.036, 0.031],
        [0.976, 0.076, 0.021, 0.031],
      ]);
      panel("shell", [
        [0.655, 0.033, 0.048],
        [0.736, 0.028, 0.046],
        [0.765, 0.044, 0.051],
      ]);
      for (const side of signs) {
        loft("shell", [
          [0.651, mid + side * 0.182, back(0.651), 0.076, 0.053],
          [0.684, mid + side * 0.192, back(0.684), 0.058, 0.05],
          [0.752, mid + side * 0.166, back(0.752), 0.04, 0.051],
          [0.781, mid + side * 0.147, back(0.781), 0.034, 0.054],
        ]);
        // Reinforced moulded guides around each opening.
        const loops = [
          [-0.004, 0.055],
          [0.003, 0.055],
          [0.009, 0.05],
          [0.004, 0.041],
          [-0.048, 0.041],
        ];
        for (const face of signs) {
          surface("edge", loops.length, detail ? 28 : 12, (i, angle) => {
            const [d, w] = loops[i];
            const y = 0.713 + (w - 0.019) * round(Math.sin(angle), 0.56);
            return [
              mid + side * 0.082 + w * round(Math.cos(angle), 0.56),
              y,
              back(y) + face * (0.048 + d),
            ];
          });
        }
      }
      panel("leather", [
        [0.765, 0.096, 0.016, 0.05],
        [0.801, 0.129, 0.042, 0.055],
        [0.917, 0.117, 0.038, 0.082],
        [0.951, 0.081, 0.015, 0.086],
      ]);
    }
    // Centre panel, lumbar curve and a piped, quilted insert.
    panel("leather", [
      [0.138, 0.145, 0.027, 0.043],
      [0.198, 0.163, 0.052, 0.059],
      [0.293, 0.162, 0.048, 0.063],
      [0.394, 0.158, 0.044, 0.052],
      [0.55, 0.162, 0.041, 0.042],
      [0.61, 0.151, 0.034, 0.044],
      [0.655, 0.124, 0.019, 0.049],
    ]);
    const padZ = (y) => back(y) + 0.087 + 0.027 * Math.exp(-Math.pow((y - 0.272) / 0.132, 2));
    const rows = bucket ? 4 : sport ? 3 : 6;
    const pitch = 0.39 / rows;
    for (let i = 0; i < rows; i++) {
      const y = 0.218 + i * pitch;
      const band = [0, 0.12, 0.42, 0.8, 1].map((t) => {
        const h = y + t * (pitch - 0.003);
        return [
          h,
          mid,
          padZ(h) - 0.009,
          0.126 - 0.016 * Math.sin((i / rows) * Math.PI),
          0.011 + 0.009 * Math.sin(Math.PI * t),
        ];
      });
      loft("cushion", band);
    }
    for (const side of signs) {
      const shoulder = bucket ? 0.28 : sport ? 0.246 : 0.222;
      const lobes = [
        [0.15, 0.192, 0.043, 0.066, 0.061],
        [0.234, 0.19, 0.05, projection * 0.58, projection * 0.47],
        [0.335, 0.187, 0.049, projection * 0.59, projection * 0.46],
        [0.452, 0.182, 0.049, projection * 0.53, projection * 0.39],
        [0.543, 0.189, 0.053, projection * 0.49, projection * 0.37],
        [0.617, shoulder - 0.052, 0.055, projection * 0.51, projection * 0.45],
        [0.666, shoulder - 0.052, 0.048, projection * 0.46, projection * 0.4],
        [bucket ? 0.729 : 0.692, shoulder - 0.076, 0.039, projection * 0.31, projection * 0.27],
        [bucket ? 0.765 : 0.704, shoulder - 0.096, 0.025, 0.023, 0.031],
      ];
      loft(
        "leather",
        lobes.map(([y, x, w, d, z]) => [y, mid + side * x, back(y) + z, w, d]),
      );
      cord(
        "seam",
        lobes.map(([y, x, w, d, z]) => [mid + side * (x - 0.43 * w), y, back(y) + z + d * 0.98]),
        0.0037,
      );
      if (sport) {
        // Shoulder seam continues around the integrated sport head restraint.
        cord(
          "seam",
          [
            [mid + side * 0.193, 0.666, back(0.666) + 0.152],
            [mid + side * 0.175, 0.677, back(0.677) + 0.113],
            [mid + side * 0.15, 0.69, back(0.69) + 0.072],
            [mid + side * 0.118, 0.717, back(0.717) + 0.056],
          ],
          0.0045,
        );
      }
      if (detail)
        cord(
          "contrast",
          lobes.map(([y, x, w, d, z]) => [mid + side * (x - 0.64 * w), y, back(y) + z + d * 0.92]),
          0.0018,
        );
      // Deep bucket waist support and shallower thigh pads for road seats.
      const lip = bucket ? 0.292 : sport ? 0.253 : 0.222;
      const thigh = [
        [-0.008, 0.19, 0.048, 0.174, 0.054],
        [0.064, 0.186, 0.058, lip - 0.084, 0.086],
        [0.182, 0.192, 0.057, lip - 0.084, 0.084],
        [0.304, 0.196, 0.052, lip - 0.098, 0.078],
        [0.419, 0.208, 0.043, 0.181, 0.059],
        [0.467, 0.205, 0.034, 0.17, 0.041],
        [0.484, 0.188, 0.016, 0.15, 0.018],
      ];
      loft(
        "leather",
        thigh.map(([z, x, w, y, d]) => [z, mid + side * x, y, w, d]),
        true,
      );
      cord(
        "seam",
        thigh.map(([z, x, w, y, d]) => [mid + side * (x - w * 0.37), y + d * 0.99, z]),
        0.0034,
        true,
      );
      if (detail) {
        // Edge welting, topstitch on the head pad and front colour marker.
        cord(
          "contrast",
          thigh.map(([z, x, w, y, d]) => [mid + side * (x - w * 0.58), y + d * 0.94, z]),
          0.0016,
          true,
        );
        const h = bucket ? 0.852 : 0.848;
        const offset = bucket ? 0.121 : 0.132;
        const stripe = side * 0.012;
        loft("seam", [
          [h - 0.018, mid + stripe - 0.006, back(h) + offset - 0.008, 0.006, 0.004],
          [h + 0.018, mid + stripe + 0.006, back(h) + offset + 0.002, 0.006, 0.004],
        ]);
      }
    }
  }
  finish();
}

function centreConsole(root, { box, add }, mats) {
  const block = (mat, ...args) => box(mats[mat], ...args, root);
  const dial = (mat, x, y, z, r, h) =>
    add(new T.CylinderGeometry(r, r, h, 28), mats[mat], x, y, z, root);
  block("black", 0, 0.079, 0.157, 0.203, 0.16, 0.97, 0.042);
  block("edge", 0, 0.184, 0.172, 0.197, 0.189, 0.936, 0.041);
  block("shell", 0, 0.255, 0.194, 0.184, 0.052, 0.861, 0.025);
  block("contrast", 0, 0.316, -0.037, 0.193, 0.09, 0.38, 0.04);
  block("cushion", 0, 0.343, -0.036, 0.156, 0.037, 0.34, 0.018);
  for (const s of signs) {
    block("satin", s * 0.093, 0.275, 0.188, 0.018, 0.021, 0.874, 0.009);
    block("seam", s * 0.085, 0.34, -0.044, 0.006, 0.006, 0.3, 0.002);
    block("edge", s * 0.076, 0.286, 0.346, 0.012, 0.018, 0.324, 0.006);
    for (let j = 0; j < 4; j++)
      block("steel", s * 0.053, 0.287, 0.28 + j * 0.03, 0.02, 0.009, 0.017, 0.004);
  }
  dial("satin", 0, 0.288, 0.215, 0.039, 0.015);
  dial("black", 0, 0.301, 0.215, 0.033, 0.021);
  dial("steel", 0, 0.313, 0.215, 0.028, 0.007);
  block("satin", 0, 0.284, 0.372, 0.076, 0.013, 0.134, 0.006);
  block("black", 0, 0.291, 0.372, 0.058, 0.011, 0.115, 0.005);
  const stem = block("steel", 0, 0.342, 0.372, 0.024, 0.123, 0.028, 0.01);
  stem.rotation.x = 0.12;
  block("contrast", 0, 0.398, 0.378, 0.061, 0.068, 0.079, 0.026);
  block("satin", 0, 0.422, 0.378, 0.047, 0.024, 0.058, 0.011);
  block("black", 0, 0.278, 0.54, 0.127, 0.015, 0.112, 0.007);
  for (const s of signs) block("satin", s * 0.066, 0.287, 0.54, 0.007, 0.011, 0.103, 0.003);
}

export function cabinBench(scene, tools, config) {
  const group = new T.Group(),
    mats = fabric(config),
    spacing = 0.381;
  // Retain the relative width of the shell while keeping the seat stitching
  // visible on the narrowest screens.
  group.scale.x = Math.max(0.9, Math.min(1.09, (seats[config.id]?.[0] || spacing) / spacing));
  group.position.z = -0.13;
  scene.add(group);
  const { box, add } = tools;
  const block = (mat, ...args) => box(mats[mat], ...args, group);
  block("edge", 0, -0.032, 0.14, 1.488, 0.112, 1.093, 0.055);
  block("black", 0, 0.014, 0.14, 1.448, 0.05, 1.052, 0.024);
  for (const s of signs) {
    const mid = s * spacing;
    for (const d of signs) {
      block("steel", mid + d * 0.153, 0.05, 0.164, 0.036, 0.024, 0.62, 0.009);
      block("black", mid + d * 0.153, 0.069, 0.162, 0.039, 0.025, 0.55, 0.01);
    }
    block("black", mid, 0.034, 0.173, 0.57, 0.022, 0.86, 0.01);
    block("contrast", mid, 0.048, 0.545, 0.47, 0.02, 0.125, 0.01);
    block("satin", mid, 0.058, 0.597, 0.46, 0.009, 0.008, 0.004);
    // Door cutaways, sill mouldings, handles and ambient trim.
    block("shell", s * 0.702, 0.154, 0.108, 0.095, 0.29, 0.977, 0.044);
    block("contrast", s * 0.704, 0.31, 0.025, 0.083, 0.157, 0.755, 0.04).rotation.x = -0.137;
    block("satin", s * 0.669, 0.34, 0.025, 0.021, 0.031, 0.744, 0.01).rotation.x = -0.137;
    block("satin", s * 0.749, 0.112, 0.109, 0.01, 0.024, 0.886, 0.005);
    block("edge", s * 0.662, 0.218, 0.114, 0.044, 0.043, 0.417, 0.019);
    block("steel", s * 0.652, 0.25, 0.239, 0.026, 0.019, 0.127, 0.009);
    // Release latch, side switches and a pivot cap.
    const buckle = block("black", s * 0.124, 0.193, 0.087, 0.035, 0.125, 0.052, 0.016);
    buckle.rotation.x = 0.18;
    block("belt", s * 0.124, 0.255, 0.099, 0.026, 0.013, 0.042, 0.006).rotation.x = 0.18;
    for (let j = 0; j < 2; j++)
      block("satin", s * 0.621, 0.112, 0.26 + j * 0.066, 0.018, 0.015, 0.048, 0.007);
    const pivot = add(
      new T.CylinderGeometry(0.04, 0.04, 0.036, 24),
      mats.edge,
      s * 0.603,
      0.121,
      0.023,
      group,
    );
    pivot.rotation.z = Math.PI / 2;
  }
  centreConsole(group, tools, mats);
  frontSeats(group, add, mats, config.mods.seats || 0, true, spacing);
}

// Half-spacing, cushion height, front seat back Z and head restraint top.
// Values are in metres in the same space as the supplied shell and axles.
const seats = {
  rs4: [0.385, 0.52, -0.16, 1.27],
  trx: [0.48, 1.07, 0.23, 1.75],
  rs3: [0.35, 0.5, -0.2, 1.22],
  m3touring: [0.375, 0.55, -0.25, 1.26],
  gt3rs: [0.34, 0.43, -0.3, 1.11],
  temerario: [0.365, 0.36, -0.31, 1.02],
  lc500: [0.38, 0.45, -0.44, 1.18],
  golfr: [0.35, 0.53, -0.29, 1.27],
  trackhawk: [0.385, 0.76, -0.22, 1.5],
  f12: [0.4, 0.4, -0.72, 1.08],
  812: [0.4, 0.43, -0.69, 1.15],
  v12vantage: [0.37, 0.39, -0.65, 1.15],
  "350z": [0.375, 0.445, -0.465, 1.152],
  r33: [0.378, 0.414, -0.274, 1.173],
  laguna: [0.346, 0.516, -0.322, 1.19],
  crz: [0.342, 0.487, -0.342, 1.21],
  406: [0.371, 0.425, -0.164, 1.103],
  e46: [0.385, 0.442, -0.209, 1.15],
  m3: [0.35, 0.443, -0.173, 1.148],
  mini: [0.337, 0.506, -0.478, 1.23],
  vantage: [0.38, 0.362, -0.52, 1.078],
  camaro: [0.391, 0.444, -0.307, 1.159],
  escort: [0.34, 0.438, -0.32, 1.102],
  mustang: [0.369, 0.408, -0.255, 1.04],
  alpine: [0.37, 0.493, -0.446, 1.113],
  rcz: [0.352, 0.432, -0.303, 1.18],
  c2: [0.338, 0.491, -0.24, 1.147],
  challenger: [0.36, 0.53, -0.208, 1.19],
  clk: [0.373, 0.47, -0.226, 1.18],
  xk8: [0.382, 0.384, -0.326, 1.063],
  mgb: [0.292, 0.355, -0.229, 1.028],
  corvette: [0.369, 0.346, -0.421, 1.033],
  tt: [0.359, 0.411, -0.243, 1.12],
  celica: [0.354, 0.431, -0.204, 1.12],
};

// Older imported cars can share a material with a dashboard or headliner.
// Keep only the triangles outside that car's front seat envelope. Cache the
// index selection against the immutable source geometry, never the colour.
const kept = new WeakMap();
const seatMaterials = {
  "350z": ["black"],
  r33: ["leath33", "kreslo33", "stritch33"],
  laguna: ["original"],
  crz: ["original"],
  406: ["rubber", "ceramic", "disc"],
  e46: ["black"],
  m3: ["black"],
  mini: ["original"],
  vantage: ["original"],
  camaro: ["original"],
  escort: ["black"],
  mustang: ["original"],
  alpine: ["black", "trimCloth"],
  rcz: ["rubber"],
  c2: ["trimCloth", "disc"],
  challenger: ["black"],
};
function removeStock(mesh, fit) {
  const geo = mesh.geometry;
  if (!geo?.index) return;
  if (!kept.has(geo)) {
    const [spacing, cushion, back, head] = fit;
    const p = geo.attributes.position,
      ix = geo.index.array;
    const inside = (i) => {
      const x = Math.abs(p.getX(i)),
        y = p.getY(i),
        z = p.getZ(i) - back;
      return (
        x > 0.065 &&
        x < spacing + 0.303 &&
        y > cushion - 0.225 &&
        y < head + 0.036 &&
        z > -0.266 &&
        z < (y > cushion + 0.19 ? 0.265 : 0.61)
      );
    };
    const indices = [];
    for (let i = 0; i < ix.length; i += 3) {
      if (!inside(ix[i]) || !inside(ix[i + 1]) || !inside(ix[i + 2]))
        indices.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    kept.set(geo, indices.length === ix.length ? null : indices);
  }
  const result = kept.get(geo);
  if (!result) return;
  if (!result.length) mesh.visible = false;
  else {
    if (mesh.userData.shared) mesh.geometry = geo.clone();
    mesh.geometry.setIndex(result);
    mesh.userData.shared = false;
  }
}

export function applyCabin({ config, body, add, cache }) {
  const { mods, colors, id } = config;
  const fit = seats[id];
  if (!fit || !(mods.seats || colors.seat || colors.trim)) return;
  const mats = fabric(config);
  const hasSeats = body.children.some((obj) => obj.userData.slot === "seat");
  for (const obj of body.children) {
    const slot = obj.userData.slot;
    if (slot === "seat" && mods.seats) obj.visible = false;
    else if (slot === "seat" && colors.seat) {
      obj.material = mats.leather;
      obj.userData.original = false;
    } else if (slot === "trim" && colors.trim && hasSeats) {
      obj.material = mats.satin;
      obj.userData.original = false;
    } else if (!hasSeats && seatMaterials[id]?.includes(slot)) removeStock(obj, fit);
  }
  if (!hasSeats || mods.seats) {
    const [spacing, cushion, z, top] = fit;
    const scaleY = (top - cushion) / 0.78;
    const scaleX = Math.min(1.08, spacing / 0.38);
    const inside = new T.Group();
    body.add(inside);
    inside.name = "Fitted front seats";
    frontSeats(inside, add, mats, mods.seats || 0, false, spacing / scaleX);
    // Clear the 350Z bulkhead speakers just behind the stock seat backs.
    inside.position.set(0, cushion - 0.195 * scaleY, z + (id === "350z" ? 0.107 : 0));
    inside.scale.set(scaleX, scaleY, Math.min(1, scaleX));
  }
  // Do not lose the upholstered surfaces behind two layers of tinted glass.
  if (cache.glass && !mods.tint) cache.glass.opacity = Math.min(0.49, cache.glass.opacity);
}
