import * as T from "./three.js";

// Each fan has a small articulated rig. All visible rigs write into shared
// buffers by fabric/skin tone, so even a full meet costs only a few draw calls.
export function addCrowd(scene, cast = false) {
  const groups = new Map(),
    rigs = [],
    poses = new T.Group();
  const ink = 0x141620,
    denim = 0x25334a,
    grey = 0x585663,
    white = 0xe5e6df,
    flash = 0xcafaff;
  const jackets = [0xba3248, 0x2b958f, grey, 0xed9624, 0x5373d6, ink, white];
  const skin = [0xc08964, 0x784635, 0xe6b999, 0x9f644e];
  const places = [
    [-1.68, 2.84],
    [1.8, 2.73],
    [2.52, 3.32],
    [-2.41, 3.58],
    [-1.33, 0.73],
    [1.33, 1.07],
    [-3.24, 2.86],
    [3.31, 2.91],
    [-1.89, -2.98],
    [2.63, -3.09],
    [1.33, -0.82],
    [-1.33, -0.91],
    [1.86, -2.85],
    [-2.64, -3.25],
    [3.5, -3.05],
    [-3.45, -2.97],
  ];
  // The two speaking characters are a separate batch from the cheering fans.
  if (cast) places.splice(0, places.length, [0.54, 3.4], [-0.54, 3.4]);
  if (cast === "theft") places.push([0, 2.93]);
  const joint = (parent, x, y, z) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  // A garment consists of a stack of tapered elliptical sections.
  function shape(parent, color, x, y, z, rows, n = 7) {
    if (!groups.has(color))
      groups.set(color, { verts: [], idx: [], pieces: [] });
    const batch = groups.get(color),
      start = batch.verts.length / 3;
    for (let k = 0; k < rows.length; k++) {
      const [height, a, b = a, forward = 0] = rows[k];
      for (let i = 0; i < n; i++) {
        const phi = ((i + 0.5) * 2 * Math.PI) / n;
        batch.verts.push(
          x + a * Math.sin(phi),
          y + height,
          z + forward + b * Math.cos(phi),
        );
        const j = start + k * n + i,
          next = start + k * n + ((i + 1) % n);
        if (k) batch.idx.push(j - n, next - n, j, j, next - n, next);
        if (i > 0 && i < n - 1) {
          if (k === 0) batch.idx.push(start, j + 1, j);
          if (k === rows.length - 1) batch.idx.push(start + k * n, j, j + 1);
        }
      }
    }
    batch.pieces.push({
      parent,
      start,
      end: batch.verts.length / 3,
      indexEnd: batch.idx.length,
      fan: rigs.length,
    });
  }
  const patch = (parent, c, x, y, z, w, h, d) =>
    shape(
      parent,
      c,
      x,
      y,
      z,
      [
        [-h / 2, w * 0.707, d * 0.707],
        [h / 2, w * 0.707, d * 0.707],
      ],
      4,
    );
  for (const [index, [x, z]] of places.entries()) {
    const rep = cast && index === 0, driver = cast && index === 1, runner = cast && index === 2;
    const i = rep ? 17 : runner ? 3 : index;
    const scale = cast ? 1.03 : 0.911 + ((i * 13) % 9) * 0.018,
      coat = rep ? 0xef193c : driver ? ink : runner ? 0x078c94 : jackets[(i * 3 + Math.floor(i / 7) * 4) % 7],
      face = (driver || runner) ? ink : skin[(i + 1) % 4];
    const jeans = [denim, ink, grey, denim, ink][i % 5],
      hat = i % 4,
      filming = !cast && (i % 3 === 0 || i === 5 || i === 7);
    const root = joint(poses, x, 0, z),
      hip = joint(root, 0, 0.89, 0);
    root.scale.setScalar(scale);
    const torso = joint(hip, 0, 0.015, 0),
      neck = joint(torso, 0, 0.578, 0.016);
    const arms = [],
      legs = [];
    shape(hip, jeans, 0, 0, 0, [
      [-0.106, 0.164, 0.117],
      [0.01, 0.18, 0.127],
      [0.1, 0.15, 0.108],
    ]);
    shape(
      torso,
      coat,
      0,
      0,
      0,
      [
        [-0.058, 0.191, 0.139],
        [0.034, 0.211, 0.156],
        [0.176, 0.181, 0.138],
        [0.399, 0.239, 0.16],
        [0.477, 0.259, 0.126],
        [0.542, 0.122, 0.104],
      ],
      9,
    );
    const mouth = rep && joint(neck, 0, 0.047, 0.122);
    if (driver) {
      // Full-face helmet with a tinted visor and stepped chin guard.
      shape(neck, white, 0, 0, 0, [
        [-0.025,0.107,0.118,0.031],[0.014,0.133,0.163,0.024],
        [0.106,0.142,0.157],[0.187,0.138,0.148],[0.234,0.107,0.114],[0.263,0.055,0.069]
      ],20);
      shape(neck, ink, 0, 0, 0, [[0.049,0.139,0.144,0.029],[0.102,0.15,0.163,0.026],[0.17,0.148,0.151,0.019]],20);
      shape(neck, 0x5276ac, 0, 0, 0, [[0.125,0.15,0.16,0.027],[0.14,0.152,0.162,0.024]],20);
      shape(neck, 0xd41635, 0, 0, 0, [[0.177,0.145,0.155],[0.202,0.137,0.145]],20);
      patch(neck,ink,0,0.015,0.188,0.099,0.026,0.009);
      for (const side of [-1,1]) {
        patch(neck,grey,side*0.149,0.121,0,0.015,0.042,0.042);
        patch(torso,0xc72946,side*0.117,0.354,0.108,0.058,0.26,0.045);
        patch(torso,white,side*0.115,0.401,0.133,0.069,0.034,0.025);
      }
    } else {
      shape(neck, face, 0, 0, 0, [
        [-0.081, 0.059],
        [0.096, 0.066],
      ]);
      shape(
        neck,
        face,
        0,
        0,
        0.016,
        [
          [0.007, 0.055, 0.069, 0.033],
          [0.059, 0.092, 0.096, 0.017],
          [0.151, 0.098, 0.111],
          [0.217, 0.073, 0.086],
          [0.241, 0.039, 0.051],
        ],
        8,
      );
      for (const s of [-1, 1]) {
        patch(neck, runner ? white : ink, s * 0.038, 0.111, 0.114, 0.032, 0.012, 0.019);
        patch(neck, face, s * 0.098, 0.096, 0.006, 0.022, 0.056, 0.03);
      }
      patch(neck, face, 0, 0.082, 0.119, 0.026, 0.046, 0.039);
      shape(
        neck,
        ink,
        0,
        0,
        0.001,
        [
          [0.146, 0.113, 0.121],
          [0.218, 0.092, 0.106],
          [0.252, 0.044, 0.051],
        ],
        8,
      );
      if (hat === 0 || hat === 3) {
        shape(
          neck,
          coat,
          0,
          0,
          -0.057,
          [
            [-0.088, 0.149, 0.127],
            [0.061, 0.156, 0.125],
            [0.211, 0.126, 0.119],
            [0.278, 0.062, 0.064],
          ],
          8,
        );
        for (const s of [-1, 1])
          patch(torso, white, 0.045 * s, 0.426, 0.144, 0.007, 0.148, 0.008);
      } else if (hat === 1) {
        shape(
          neck,
          denim,
          0,
          0,
          0.019,
          [
            [0.144, 0.122, 0.131],
            [0.213, 0.11, 0.12],
            [0.243, 0.067, 0.073],
          ],
          8,
        );
        patch(neck, denim, 0, 0.156, 0.154, 0.191, 0.014, 0.128);
      } else {
        shape(neck, ink, 0, 0, -0.081, [
          [-0.135, 0.12, 0.073],
          [0.075, 0.13, 0.087],
          [0.223, 0.087, 0.066],
        ]);
      }
    }
    if (rep) {
      // Stubble, brows, cap trim and a mouth for the sponsor close-up.
      shape(neck,0x543533,0,0,0,[[0.001,0.056,0.077,0.032],[0.034,0.086,0.105,0.023],[0.061,0.097,0.1,0.013]],14);
      patch(mouth,0x331925,0,0,0.007,0.053,0.008,0.006);
      for (const side of [-1,1]) {
        patch(neck,ink,side*0.039,0.135,0.107,0.041,0.008,0.018);
        patch(neck,ink,side*0.092,0.109,0.053,0.01,0.094,0.026);
      }
      patch(neck,white,0,0.187,0.145,0.049,0.024,0.009);
      patch(neck,coat,0,0.159,0.215,0.18,0.013,0.01);
      // Contrasting pit jacket, race stripes, lanyard and a sponsor pass.
      shape(torso, white,0,0,0,[[.32,.224,.161],[.382,.244,.167]],14);
      shape(torso, ink,0,0,0,[[.281,.218,.159],[.32,.226,.161]],14);
      for (const side of [-1,1]) {
        patch(torso,ink,side*.033,.43,.146,.013,.207,.014);
      }
      patch(torso, white, 0, 0.28, 0.164, 0.118, 0.128, 0.018);
      patch(torso, coat, 0, 0.31, 0.176, 0.091, 0.028, 0.012);
    } else if (driver) {
      patch(torso,white,0,0.23,0.146,0.266,0.021,0.018);
    } else if (i % 2 === 1) {
      patch(torso, ink, 0, 0.209, 0.151, 0.013, 0.484, 0.013);
      patch(torso, white, 0.107, 0.365, 0.139, 0.085, 0.025, 0.012);
    } else {
      patch(
        torso,
        coat === white ? ink : white,
        0,
        0.291,
        0.153,
        0.24,
        0.034,
        0.014,
      );
      patch(torso, ink, 0, 0.248, 0.151, 0.19, 0.021, 0.015);
    }
    for (const side of [-1, 1]) {
      const leg = joint(hip, side * 0.104, -0.04, 0),
        knee = joint(leg, 0, -0.391, 0),
        shoe = joint(knee, 0, -0.38, 0.042);
      shape(
        leg,
        jeans,
        0,
        0,
        0,
        [
          [0.051, 0.091, 0.117],
          [-0.161, 0.104, 0.106],
          [-0.427, 0.071, 0.081],
        ].reverse(),
      );
      shape(knee, jeans, 0, 0, 0, [
        [-0.383, 0.067, 0.076],
        [-0.17, 0.079, 0.087],
        [0.036, 0.071, 0.079],
      ]);
      shape(
        shoe,
        white,
        0,
        0,
        0,
        [
          [-0.079, 0.069, 0.14],
          [-0.045, 0.07, 0.147],
          [-0.003, 0.064, 0.085, -0.033],
        ],
        8,
      );
      patch(shoe, ink, 0, -0.036, 0.056, 0.129, 0.021, 0.042);
      legs.push({ leg, knee, shoe, side });
      const shoulder = joint(torso, 0.215 * side, 0.436, 0),
        elbow = joint(shoulder, 0, -0.297, 0),
        hand = joint(elbow, 0, -0.265, 0);
      shape(shoulder, coat, 0, 0, 0, [
        [-0.31, 0.066],
        [-0.117, 0.081],
        [0.017, 0.087],
        [0.065, 0.054],
      ]);
      shape(elbow, coat, 0, 0, 0, [
        [-0.251, 0.05],
        [-0.132, 0.068],
        [0.039, 0.067],
      ]);
      shape(elbow, ink, 0, 0, 0, [
        [-0.26, 0.047],
        [-0.224, 0.055],
      ]);
      shape(
        hand,
        face,
        0,
        0,
        0,
        [
          [-0.09, 0.037, 0.047],
          [-0.027, 0.044, 0.056],
          [0.013, 0.035, 0.041],
        ],
        6,
      );
      if (cast) {
        for (const y of [-0.12,-0.156])
          shape(shoulder, driver && y < -0.14 ? 0xcd1e40 : white,0,y,0,[[-0.011,0.084],[0.011,0.084]],10);
        patch(hand,face,-side*0.039,-0.036,0.024,0.032,0.066,0.032);
        if (driver) patch(hand,white,side*0.041,-0.026,0,0.009,0.027,0.046);
      }
      const phone = filming && side === (z > 2 ? Math.sign(x) : 1);
      if (phone) {
        patch(hand, ink, 0, -0.11, 0.052, 0.099, 0.182, 0.024);
        patch(hand, flash, -0.018, -0.17, 0.067, 0.033, 0.031, 0.009);
        patch(hand, flash, 0, -0.115, 0.038, 0.081, 0.148, 0.005);
      }
      arms.push({ shoulder, elbow, hand, side, phone });
    }
    rigs.push({ root, hip, torso, neck, arms, legs, mouth, x, z });
  }
  for (const [color, b] of groups) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(b.verts, 3));
    g.setIndex(b.idx);
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({
      color,
      roughness: 0.86,
      side: T.DoubleSide,
    });
    if (color === flash) {
      m.emissive.set(flash);
      m.emissiveIntensity = 4;
    }
    b.mesh = new T.Mesh(g, m);
    b.mesh.frustumCulled = false;
    const { position, normal } = g.attributes;
    b.xyz = position.array.slice();
    b.norm = normal.array.slice();
    scene.add(b.mesh);
  }
  // All contact shadows share one alpha-faded material and draw call.
  const shadowSurface = document.createElement("canvas");
  shadowSurface.width = shadowSurface.height = 48;
  const g = shadowSurface.getContext("2d"),
    fade = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  fade.addColorStop(0, "#000000dc");
  fade.addColorStop(1, "#00000000");
  g.fillStyle = fade;
  g.fillRect(0, 0, 48, 48);
  const floorG = new T.BufferGeometry(),
    floats = new Float32Array(rigs.length * 12),
    uv = [],
    index = [];
  for (let i = 0; i < rigs.length; i++) {
    const start = i * 4;
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(start, start + 2, start + 1, start, start + 3, start + 2);
  }
  floorG.setAttribute("position", new T.Float32BufferAttribute(floats, 3));
  floorG.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  floorG.setIndex(index);
  floorG.computeVertexNormals();
  const floor = new T.Mesh(
    floorG,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadowSurface),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  floor.frustumCulled = false;
  scene.add(floor);
  const arrivals = [];
  let energy = 0,
    last = 0;
  function update(t, headcount, rev = 0, pose) {
    const dt = Math.min(0.125, Math.max(0, t - last));
    last = t;
    energy +=
      (Math.min(1, Math.max(0, rev)) - energy) * (1 - Math.exp(-dt * 5));

    const count = pose ? rigs.length : t < 3.6 ? 0 : Math.min(rigs.length, Math.max(0, Math.floor(headcount)));
    for (let i = 0; i < count; i++) {
      const { root, hip, torso, neck, arms, legs, x, z } = rigs[i];
      if (pose) { pose(rigs[i], i); continue; }
      arrivals[i] ??= Math.max(3.6, t);
      const time = Math.max(0, t - arrivals[i]);
      const front = z > 2;
      const phase = time * (4.5 + (i % 4) * 0.33) + i * 2.43;
      const u = Math.max(
        0,
        Math.min(
          1,
          (time - 0.068 * (i % 7)) / (z > 0 ? 1.54 : 1.2 + 0.09 * (i % 4)),
        ),
      );
      const walk = 1 - u * u * (3 - 2 * u),
        stride = time * 8.4 + i;
      const bounce = (1 - walk) * (0.5 + 0.5 * Math.sin(phase));
      const aisle = !front && z > -2;
      // Cars occupy x=0 and ±2.65. Enter through the two open aisles
      // and the space behind the line, staying inside the rear wall.
      const startZ = front ? z + 0.24 : aisle ? (z > 0 ? -2.42 : -3.62) : -4.44;
      const startX = front
        ? x + Math.sign(x) * 3.4
        : aisle
          ? x
          : x + Math.sign(x) * 0.68;
      const surge = energy * (1 - walk);
      root.position.set(
        x + walk * (startX - x) - (front ? 0.26 * Math.sign(x) * surge : 0),
        0,
        z + walk * (startZ - z) + (front ? -0.21 : 0.14) * surge,
      );
      root.rotation.y = front
        ? -Math.sign(x) * (Math.PI / 2 + (0.58 + 0.16 * surge) * (1 - walk))
        : (aisle ? -0.74 * Math.sign(x) : -0.21 * x) * (1 - walk);
      hip.position.y =
        0.89 +
        (0.008 + 0.005 * (i % 3) + 0.103 * surge) * bounce +
        0.022 * walk * Math.sin(stride) ** 2;
      torso.rotation.x = 0.045 + 0.09 * surge + 0.022 * Math.sin(phase * 0.6);
      torso.rotation.z = 0.055 * Math.sin(phase * 0.54);
      neck.rotation.x = 0.18 + 0.083 * Math.sin(phase);
      neck.rotation.y = 0.19 * Math.cos(phase * 0.49);
      for (const { leg, knee, shoe, side } of legs) {
        leg.rotation.z = side * (0.079 + 0.021 * (i % 4));
        leg.rotation.x = side * 0.542 * Math.sin(stride) * walk - 0.066;
        knee.rotation.x =
          0.11 + 0.44 * walk * Math.max(0, -side * Math.cos(stride));
        shoe.rotation.x = -leg.rotation.x - knee.rotation.x;
      }
      for (const { shoulder, elbow, hand, side, phone } of arms) {
        const up = aisle ? side === Math.sign(x) : side === 1 || i % 3 === 1;
        const raised = phone
          ? 1.22 + 0.27 * surge
          : up
            ? 0.46 + 0.25 * bounce + (1.82 + 0.3 * bounce) * surge
            : 0.14 + 0.32 * surge;
        shoulder.rotation.x =
          -raised * (1 - walk) + side * 0.46 * Math.sin(stride) * walk;
        shoulder.rotation.z =
          side *
          ((aisle ? 0.116 : 0.22) +
            (up && !phone ? (aisle ? 0.142 : 0.34) : 0) * (1 - walk) +
            0.063 * Math.sin(phase));
        elbow.rotation.x =
          -0.34 - (1 - walk) * (phone ? 1.13 : up ? 0.29 : 0.175);
        hand.rotation.x = phone
          ? -Math.PI - shoulder.rotation.x - elbow.rotation.x
          : 0;
      }
    }
    const pos = floorG.attributes.position;
    for (let i = 0; i < count; i++) {
      const { x, z } = rigs[i].root.position;
      pos.setXYZ(4 * i, x - 0.38, 0.013, z - 0.31);
      pos.setXYZ(4 * i + 1, x + 0.38, 0.013, z - 0.31);
      pos.setXYZ(4 * i + 2, x + 0.38, 0.013, z + 0.31);
      pos.setXYZ(4 * i + 3, x - 0.38, 0.013, z + 0.31);
    }
    pos.needsUpdate = true;
    floor.visible = count > 0;
    floorG.setDrawRange(0, count * 6);
    poses.updateMatrixWorld(true);
    for (const b of groups.values()) {
      const g = b.mesh.geometry,
        { position, normal } = g.attributes;
      let visible = 0,
        end = 0;
      for (const p of b.pieces) {
        if (p.fan >= count) break;
        visible = p.indexEnd;
        end = p.end;
        const e = p.parent.matrixWorld.elements;
        for (let j = p.start * 3; j < p.end * 3; j += 3) {
          for (let a = 0; a < 2; a++) {
            const src = a ? b.norm : b.xyz,
              dest = a ? normal.array : position.array;
            const x = src[j],
              y = src[j + 1],
              z = src[j + 2];
            for (let k = 0; k < 3; k++)
              dest[j + k] =
                x * e[k] + y * e[k + 4] + z * e[k + 8] + (a ? 0 : e[k + 12]);
          }
        }
      }
      b.mesh.visible = visible > 0;
      // Collapse unused triangles for the CPU rasteriser, which ignores drawRange.
      if (end < b.lastEnd) position.array.fill(0, end * 3, b.lastEnd * 3);
      b.lastEnd = end;
      g.setDrawRange(0, visible);
      position.needsUpdate = normal.needsUpdate = true;
    }
  }
  update(0, 0);
  return update;
}
