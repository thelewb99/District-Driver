import { stockTurbo } from "./exhaust.js";
// Maximum travel in millimetres, measured against each shell's arch and
// sill clearance. The garage and all 3D views use these same settings.
const travel = {
  mustang: 35, camaro: 48, challenger: 73, celica: 61, "350z": 67,
  e46: 41, tt: 46, mini: 55, escort: 50, corvette: 36, r33: 43,
  m3: 44, alpine: 48, vantage: 54, c2: 47, crz: 51, clk: 48,
  rcz: 53, "406": 52, laguna: 44, xk8: 45, mgb: 33,
};
const lowering = [0, .31, .45, .60, .71, .8, 1, .525];
export function suspensionDrop(id, n) {
  return (travel[id] || 46) * (lowering[n] || 0);
}
export function camberAngle(n) {
  return ([0, 1, 2.5, 4][n] || 0) * Math.PI / 180;
}

// Option indices and costs form part of the career save format. Append only.
const hardware = [
  [
    "clutch",
    "Clutch",
    ["OE organic", "Uprated organic", "Twin plate", "Carbon triple plate"],
    [0, 240, 550, 980],
    0.019,
  ],
  [
    "differential",
    "Differential",
    ["Original differential", "Helical LSD", "Plate LSD", "Race LSD"],
    [0, 390, 750, 1190],
    0.023,
  ],
  [
    "intercooler",
    "Charge cooling",
    [
      "Factory cooling",
      "Air-to-air core",
      "Bar & plate core",
      "Water-to-air core",
    ],
    [0, 310, 670, 1150],
    0.016,
  ],
  [
    "manifold",
    "Exhaust manifold",
    [
      "Factory manifold",
      "Stainless headers",
      "Equal length",
      "Ceramic-coated race",
    ],
    [0, 200, 540, 910],
    0.02,
  ],
  [
    "fuel",
    "Fuel system",
    [
      "Factory fuelling",
      "Uprated fuel rail",
      "High-flow injectors",
      "Race injectors & pump",
    ],
    [0, 165, 460, 910],
    0.021,
  ],
  [
    "ecu",
    "ECU calibration",
    ["Factory map", "Road map", "Track map", "Race map · anti-lag on turbos"],
    [0, 210, 530, 1150],
    0.034,
  ],
  [
    "nitrous",
    "Nitrous",
    ["No system", "Street shot", "Progressive shot", "Twin bottle"],
    [0, 390, 780, 1560],
    0.032,
  ],
  [
    "finalDrive",
    "Final drive",
    ["Factory ratio", "Long · 0.94×", "Short · 1.06×", "Sprint · 1.12×"],
    [0, 195, 290, 390],
    0,
  ],
  [
    "launch",
    "Launch control",
    ["Manual launch", "Launch assist", "Race launch"],
    [0, 250, 610],
    0.018,
  ],
  [
    "compressor",
    "Forced induction",
    ["Original setup", "Turbo conversion", "Supercharger conversion"],
    [0, 1820, 2040],
    0.076,
  ],
];
const style = [
  [
    "profile",
    "Tyre profile",
    ["Factory sidewall", "Tall sidewall", "Low profile", "Ultra-low profile"],
    [0, 95, 160, 235],
  ],
  [
    "camber",
    "Camber",
    ["Upright", "Sport · −1°", "Circuit · −2.5°", "Show · −4°"],
    [0, 85, 170, 250],
  ],
  [
    "fitment",
    "Wheel offset",
    ["Original offset", "Out 8 mm", "Out 16 mm", "Out 24 mm"],
    [0, 60, 130, 185],
  ],
  [
    "tint",
    "Glass film",
    ["No film", "Smoke", "Privacy", "Blackout"],
    [0, 75, 135, 195],
  ],
  [
    "underglow",
    "Underglow",
    ["Off", "Polar blue", "Lime", "Hot pink", "Ultraviolet", "Amber", "Red"],
    [0, 150, 150, 150, 150, 150, 150],
  ],
  [
    "headlights",
    "Headlights",
    ["Original lamps", "Ice blue", "Amber", "Lemon", "Violet", "Mint"],
    [0, 95, 95, 95, 95, 95],
  ],
  [
    "livery",
    "Livery",
    [
      "Bare panels",
      "Twin stripe · white",
      "Twin stripe · black",
      "Offset · sunset",
      "Offset · aqua",
      "Sprint · lime",
      "Sprint · white",
    ],
    [0, 180, 180, 270, 270, 325, 325],
  ],
  [
    "decal",
    "Door decals",
    [
      "Bare doors",
      "Racing roundel · 07",
      "Racing roundel · 23",
      "Revline · white",
      "Revline · black",
    ],
    [0, 90, 90, 115, 115],
  ],
];
// Appended after the original X100 catalogue so prior kit and part indices
// continue to refer to the items a player bought in earlier builds.
export function addJaguarKit(body, kits) {
  const front = body.front.push(["XKR-style bright mesh grille", 275, 0, -1]) - 1;
  const hood = body.hood.push(["Twin louvred bonnet", 440, 0, -1]) - 1;
  const spoiler = body.spoiler.push(["X100 boot lip", 265, 0, -1]) - 1;
  kits.push([
    "XKR-style conversion",
    "Supercharged V8 · mesh grille · twin bonnet vents",
    { front, hood, spoiler, compressor: 2, intake: 1, manifold: 1 },
    "https://parts.jaguarlandroverclassic.com/parts/index/part/id/277.940.1648.6159.25281/brand/jaguar/",
  ]);
}

export function newParts(id) {
  return [...hardware, ...style].map(([key, name, options, costs, effect]) => {
    if (key === "manifold") {
      const turbo = stockTurbo.has(id);
      name = turbo ? "Turbo manifold" : "Headers";
      options = turbo
        ? [
            "Factory manifold",
            "High-flow cast manifold",
            "Equal-length turbo manifold",
            "Tubular race manifold",
          ]
        : [
            "Factory manifold",
            "Stainless headers",
            "Equal-length headers",
            "Ceramic race headers",
          ];
    }
    return [
      key,
      name,
      effect === undefined ? "body" : "performance",
      options,
      costs,
      options.map((_, i) => ((effect || 0) * i) / (options.length - 1)),
    ];
  });
}
// The collection of original masks is shared by every car, including rivals.
const masks = new Map();
function vinyl(T, kind, index) {
  const key = kind + index;
  if (masks.has(key)) return masks.get(key);
  const c = document.createElement("canvas");
  const decal = kind === "decal";
  c.width = decal ? 512 : 1024;
  c.height = decal ? 256 : index >= 5 ? 128 : 8;
  const g = c.getContext("2d");
  if (decal) {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fafafa";
    if (index <= 2) {
      g.beginPath();
      g.arc(256, 128, 125, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#0a111a";
      g.lineWidth = 8;
      g.beginPath();
      g.arc(256, 128, 114, 0, Math.PI * 2);
      g.stroke();
      g.font = "italic 900 146px Arial,sans-serif";
      g.fillStyle = "#0a111a";
      g.fillText(index === 1 ? "07" : "23", 251, 137);
    } else {
      g.fillStyle = index === 3 ? "#fafafa" : "#101820";
      g.font = "italic 900 90px Arial,sans-serif";
      g.strokeStyle = index === 3 ? "#13191d" : "#f8f9ff";
      g.lineWidth = 5;
      const left = g.measureText("REV").width,
        right = g.measureText("LINE").width;
      const textWidth = left + right;
      g.save();
      g.translate(250, 122);
      g.scale(Math.min(1, 460 / textWidth), 1);
      g.textAlign = "left";
      g.strokeText("REVLINE", -textWidth / 2, 0);
      g.fillText("LINE", left - textWidth / 2, 0);
      g.fillStyle = "#ff354b";
      g.fillText("REV", -textWidth / 2, 0);
      g.restore();
      g.transform(1, 0, -0.38, 1, 75, 0);
      g.fillRect(30, 173, 305, 12);
      for (let j = 0; j < 4; j++) g.fillRect(360 + j * 30, 173, 15, 12);
    }
  } else if (index <= 2) {
    g.fillStyle = index === 1 ? "#fafafa" : "#101318";
    for (const x of [235, 539]) g.fillRect(x, 0, 250, 8);
    for (const x of [197, 813]) g.fillRect(x, 0, 14, 8);
  } else if (index <= 4) {
    const colours =
      index === 3
        ? ["#ffb239", "#f45629", "#ae1028"]
        : ["#9affed", "#00b5d3", "#144881"];
    colours.forEach((colour, i) => {
      g.fillStyle = colour;
      g.fillRect(614 + i * 112, 0, 106, 8);
    });
  } else {
    g.fillStyle = index === 5 ? "#baff45" : "#fafafa";
    g.beginPath();
    g.moveTo(120, 46);
    g.lineTo(902, 72);
    g.lineTo(867, 87);
    g.lineTo(101, 85);
    g.closePath();
    g.fill();
    g.fillRect(85, 94, 754, 6);
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      const x = 124 + j * 47;
      g.moveTo(x, 39);
      g.lineTo(x + 26, 39);
      g.lineTo(x + 79, 5);
      g.lineTo(x + 53, 5);
      g.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.userData.decal = true;
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  masks.set(key, map);
  return map;
}

// Project onto the paintable panels after aero parts have deformed them.
// Preserve original positions, normals and artist UVs even on atlas GLBs.
function project({ T, body, cache, L, W, height, axles }, kind, index) {
  const decal = kind === "decal",
    side = decal || index >= 5;
  const pos = [],
    normals = [],
    uv = [],
    indices = [];
  const painted = new Set(
    [
      "body",
      "hood",
      "roof",
      "front",
      "rear",
      "skirts",
      "fenders",
      "trunk",
      "doors",
    ]
      .map((k) => cache[k])
      .filter(Boolean),
  );
  const centreZ = (axles[0] + axles[1]) / 2;
  const width = decal ? 0.704 : side ? L * 1.94 : 1.02;
  const centreY = decal ? height * 0.439 : height * 0.258;
  const band = decal ? 0.352 : 0.402;
  const point = new T.Vector3(),
    normal = new T.Vector3();
  for (const mesh of body.children) {
    if (!mesh.isMesh || !painted.has(mesh.material)) continue;
    const geo = mesh.geometry,
      { position: p, normal: n } = geo.attributes;
    if (!p || !n) continue;
    mesh.updateMatrix();
    const ixs = geo.index?.array;
    const local = new Int32Array(p.count).fill(-1);
    function vertex(v) {
      if (local[v] !== -1) return local[v];
      point.fromBufferAttribute(p, v).applyMatrix4(mesh.matrix);
      normal.fromBufferAttribute(n, v).transformDirection(mesh.matrix);
      const { x, y, z } = point;
      const u = side
        ? 0.5 - ((z - centreZ) * Math.sign(x)) / width
        : 0.5 + x / width;
      const t = side ? 0.5 - (y - centreY) / band : 0.5;
      const out = pos.length / 3;
      uv.push(u, t);
      // Mirrored panels can have inward normals on one door. Double-sided
      // shading handles winding, but the vinyl must always sit outside it.
      const outward = side && normal.x * x < 0 ? -1 : 1;
      point.addScaledVector(normal, outward * (decal ? 0.0028 : 0.0015));
      pos.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      local[v] = out;
      return out;
    }
    const limit = ixs ? ixs.length : p.count;
    for (let t = 0; t < limit; t += 3) {
      const a = ixs ? ixs[t] : t,
        b = ixs ? ixs[t + 1] : t + 1,
        c = ixs ? ixs[t + 2] : t + 2;
      if (side) {
        if (Math.abs(p.getX(a)) < W * 0.71 || Math.abs(n.getX(a)) < 0.31)
          continue;
        if (
          Math.min(p.getY(a), p.getY(b), p.getY(c)) > centreY + band * 0.5 ||
          Math.max(p.getY(a), p.getY(b), p.getY(c)) < centreY - band * 0.5
        )
          continue;
        if (
          decal &&
          (Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) > centreZ + width * 0.5 ||
            Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) < centreZ - width * 0.5)
        )
          continue;
      } else {
        if (p.getY(a) < 0.28 || n.getY(a) < -0.25) continue;
        if (
          Math.min(p.getX(a), p.getX(b), p.getX(c)) > width * 0.5 ||
          Math.max(p.getX(a), p.getX(b), p.getX(c)) < -width * 0.5
        )
          continue;
      }
      indices.push(vertex(a), vertex(b), vertex(c));
    }
  }
  if (!indices.length) return;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const mat = new T.MeshStandardMaterial({
    map: vinyl(T, kind, index),
    alphaTest: 0.4,
    roughness: 0.33,
    metalness: 0.09,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const wrap = new T.Mesh(geo, mat);
  wrap.name = "Revline " + kind;
  body.add(wrap);
}

export const neon = [0, 0x19beff, 0xb5ff3f, 0xff176b, 0x8e41ff, 0xff9c16, 0xff2e20];
export const lamps = [0, 0x55bbff, 0xff8c2d, 0xffef43, 0xb78bff, 0x33ffba];
function glow({ T, scene, body, box, axles, L, W, config }, colour) {
  const length = axles[0] - axles[1],
    mid = (axles[0] + axles[1]) / 2;
  // Recess the source behind the sill, leaving only the colour wash at
  // the front and rear where bumper heights differ across the roster.
  const tube = new T.MeshBasicMaterial({ color: colour, toneMapped: false });
  for (const side of [-1, 1])
    box(
      tube,
      side * (W - 0.166),
      0.183,
      mid,
      0.017,
      0.011,
      length - 0.84,
      0.005,
      body,
    );
  // The light pool remains on the ground even with lowered springs.
  let map = masks.get("ground" + colour);
  if (!map) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 192;
    const g = c.getContext("2d");
    // Explicit distance field keeps the feather identical on mobile Safari.
    const pixels = g.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      const v = Math.abs((y + 0.5) / c.height - 0.5);
      for (let x = 0; x < c.width; x++) {
        const u = Math.abs((x + 0.5) / c.width - 0.5);
        const dx = Math.max(0, u - 0.224),
          dy = Math.max(0, v - 0.284);
        const fade = Math.exp(-57 * dx * dx - 115 * dy * dy);
        const spot =
          0.32 +
          0.64 * Math.exp(-42 * (v - 0.01) ** 2) +
          0.28 * Math.exp(-50 * (u - 0.01) ** 2);
        const i = 4 * (x + y * c.width);
        pixels.data[i] = colour >> 16;
        pixels.data[i + 1] = (colour >> 8) & 255;
        pixels.data[i + 2] = colour & 255;
        pixels.data[i + 3] = Math.round(255 * fade * spot);
      }
    }
    g.putImageData(pixels, 0, 0);
    map = new T.CanvasTexture(c);
    map.flipY = false;
    map.colorSpace = T.SRGBColorSpace;
    map.userData.decal = true;
    masks.set("ground" + colour, map);
  }
  const pool = new T.Mesh(
    new T.PlaneGeometry(3.5 * W, 2.67 * L),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      opacity: config.night ? 0.95 : 0.71,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  pool.name = "LED pool";
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.007;
  pool.renderOrder = 1;
  scene.add(pool);
}

export function applyCustom(context) {
  const {
    config: { mods: m, night },
    cache,
    body,
    rotors,
    R,
  } = context;
  if (m.camber || m.fitment) {
    for (const wheel of rotors) {
      const sign = Math.sign(wheel.position.x);
      const tilt = sign * camberAngle(m.camber);
      const axis = new context.T.Vector3(0, 0, 1);
      const hub = wheel.position.clone();
      const halfTread = (wheel.userData.halfWidth || .102) - .021;
      for (const item of [wheel, wheel.userData.carrier]) {
        if (!item) continue;
        // The disc shares the wheel's axle. Rotate its offset around the hub
        // so even the deepest dish keeps a gap between caliper and spokes.
        item.position.sub(hub).applyAxisAngle(axis, tilt).add(hub);
        item.position.x += sign * (m.fitment || 0) * 0.008;
        item.position.y +=
          Math.abs(Math.sin(tilt)) * halfTread - R * (1 - Math.cos(tilt));
        item.rotateOnWorldAxis(axis, tilt);
      }
    }
  }
  if (!body.visible) return;
  if (m.tint && cache.glass) {
    const glass = cache.glass;
    glass.color.multiplyScalar([1, 0.64, 0.24, 0.045][m.tint]);
    glass.opacity = Math.max(glass.opacity, [0, 0.75, 0.89, 0.98][m.tint]);
    glass.metalness = 0.25;
    glass.roughness = 0.064;
  }
  if (m.headlights) {
    const colour = lamps[m.headlights];
    // The RCZ plinth lettering shares a slot with its fog lamps.
    const lights = new Set(
      [
        cache.projector,
        cache.reflector,
        context.config.id === "rcz" ? null : cache.lamp,
        cache.lens,
      ].filter(Boolean),
    );
    for (const child of body.children) {
      if (child.userData.slot === "bulb") lights.add(child.material);
    }
    for (const lamp of lights) {
      lamp.color.set(colour);
      lamp.emissive?.set(colour);
      lamp.emissiveIntensity = night ? 1.85 : 0.5;
      if (lamp === cache.lens) lamp.opacity = 0.61;
    }
  }
  if (m.livery) project(context, "livery", m.livery);
  if (m.decal) project(context, "decal", m.decal);
  if (m.underglow) glow(context, neon[m.underglow]);
}
