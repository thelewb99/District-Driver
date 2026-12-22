import { headers } from "./headers.js";
import { inductionFor } from "./exhaust.js";

// Keep the saved numeric slots for existing upgrades. The only place a
// conversion can be fitted is compressor. The old turbo slot is a flow
// grade, adapted to the currently installed engine at no extra cost.
const retiredSlots = ["profile", "camber", "fitment", "finalDrive", "pads", "decal", "livery"];
export function compatibleParts(id, mods = {}) {
  const clean = { ...mods };
  for (const key of retiredSlots) delete clean[key];
  if (![0, 1, 2].includes(clean.compressor)) clean.compressor = 0;
  delete clean.powerStage;
  delete clean.tune;
  return clean;
}

// Called after validating the saved options for each individual car. The
// former implicit blower and paid engine packages become explicit, owned
// parts once. Refitting the stock engine later must stay possible.
export function migrateParts(id, build, fleet) {
  const { parts: m, owned } = build;
  const grant = (key, value) => {
    if (!owned[key].includes(value)) owned[key].push(value);
  };
  if (!build.inductionVersion && !fleet?.swap && !m.compressor && m.turbo === 4 &&
      ["mustang", "350z", "e46", "corvette", "m3"].includes(id)) {
    m.compressor = 2;
    grant("compressor", 2);
  }
  const stage = n => Number.isInteger(n) && n > 0 && n <= 6 ? 5 + Math.ceil(n / 2) : 0;
  const active = stage(fleet?.powerStage);
  const paid = Math.max(active, stage(fleet?.unlockedStage));
  for (let i = 6; i <= paid; i++) grant("engine", i);
  if (active) m.engine = Math.max(m.engine, active);
  if (fleet && typeof fleet === "object") {
    delete fleet.powerStage;
    delete fleet.unlockedStage;
  }
  if (Number.isInteger(m.pads) && m.pads > m.brakes && m.pads <= 7) {
    m.brakes = m.pads;
    grant("brakes", m.brakes);
  }
  build.parts = compatibleParts(id, m);
  build.inductionVersion = 1;
  return build;
}

export function flowOptions(id, mods) {
  const { turbo, blower, twins } = inductionFor(id, mods);
  if (blower) return ["Blower drive", ["Standard pulley", "Street pulley", "Sport pulley",
    "Track pulley", "Race pulley", "High-flow rotors", "Competition rotors"]];
  if (turbo) {
    return ["Turbo hardware", twins
      ? ["Factory twins", id === "r33" && !mods?.swap ? "N1-style twins" : "Street twins", "Hybrid twins", "High-flow twins", "Track twins", "Race twins", "Drag twins"]
      : ["Standard core", "Street core", "Sport core", "Hybrid core", "High-flow core", "Big turbo", "Drag turbo"]];
  }
  return ["Cylinder head", ["Factory ports", "Polished ports", "Street porting", "Sport porting",
    "High-flow head", "Race head", "Competition head"]];
}

// Maximum travel in millimetres, measured against each shell's arch and
// sill clearance. The garage and all 3D views use these same settings.
const travel = {
  rs4: 28, trx: 62, rs3: 26, m3touring: 28, gt3rs: 12, temerario: 12,
  lc500: 24, golfr: 30, trackhawk: 44, v12vantage: 9, f12: 5, "812": 23,
  mustang: 35, camaro: 48, challenger: 73, celica: 61, "350z": 67,
  e46: 41, tt: 46, mini: 55, escort: 50, corvette: 36, r33: 43,
  m3: 44, alpine: 48, vantage: 54, c2: 47, crz: 51, clk: 48,
  rcz: 53, "406": 52, laguna: 44, xk8: 45, mgb: 33,
};
const lowering = [0, .31, .45, .60, .71, .8, 1, .525];
export function suspensionDrop(id, n) {
  return (travel[id] || 46) * (lowering[n] || 0);
}
export function camberAngle(n, raceSetup) {
  // The service bay uses signed degrees. A negative value leans the top
  // inwards, with the rotation mirrored on the opposite side of the car.
  if (Number.isFinite(raceSetup?.camber))
    return Math.min(3, Math.max(0, -raceSetup.camber)) * Math.PI / 180;
  return ([0, 1, 2.5, 4][n] || 0) * Math.PI / 180;
}

// Option indices and costs form part of the career save format. Append only.
// New slots append without changing any prior part index or receipt.
const hardware = [
  ["rods", "Connecting rods", ["Factory conrods", "Uprated conrods", "Forged H-beam rods", "Billet competition rods"],
   [0, 1900, 6800, 19200], .07],
  ["crank", "Crankshaft", ["Factory crank", "Balanced crank assembly", "Forged crankshaft", "Billet stroker crank"],
   [0, 2300, 8200, 24500], .04],
  ["block", "Engine block & fasteners", ["Factory block", "High-tensile head studs", "Sleeved block & forged studs", "Closed-deck competition block"],
   [0, 1600, 5600, 21000], .09],
  ["valvetrain", "Valvetrain", ["Factory cams & springs", "Uprated valve springs", "Performance cams & retainers", "Race cams & titanium retainers"],
   [0, 1700, 5900, 16800], .07],
  ["carbonPanels", "Lightweight panels", ["Factory body panels", "Dry-carbon bonnet", "Dry-carbon bonnet & roof", "Forged-carbon competition panels"],
   [0, 2200, 8400, 24000], .028],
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
    [],
    [0, 200, 540, 910, 740],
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
    "launch",
    "Launch control",
    ["Manual launch", "Launch assist", "Race launch"],
    [0, 250, 610],
    0.018,
  ],
  [
    "compressor",
    "Induction",
    ["Original setup", "Turbo conversion", "Supercharger conversion"],
    [0, 1820, 2040],
    0.076,
  ],
];
const style = [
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
];
// Appended after the original X100 catalogue so prior kit and part indices
// continue to refer to the items a player bought in earlier builds.
export function addJaguarKit(body, kits, mods = {}) {
  const front = body.front.push(["XKR-style bright mesh grille", 275, 0, -1]) - 1;
  const hood = body.hood.push(["Twin louvred bonnet", 440, 0, -1]) - 1;
  const spoiler = body.spoiler.push(["X100 boot lip", 265, 0, -1]) - 1;
  kits.push([
    "XKR-style conversion",
    mods.swap ? "Supercharger · mesh grille · twin bonnet vents" : "Supercharged V8 · mesh grille · twin bonnet vents",
    { front, hood, spoiler, compressor: 2, intake: 1, manifold: 1 },
    "https://parts.jaguarlandroverclassic.com/parts/index/part/id/277.940.1648.6159.25281/brand/jaguar/",
  ]);
}

// Presets for existing parts, never extra hardware or manufacturer products.
// Keep the original catalogue first so kit indices on older builds stay valid.
const studioPresets = [
  ["Sport", "Side skirts and twin race tips",
    { front:1, splitter:1, hood:1, skirts:1, spoiler:1, diffuser:1, exhaust:4 }],
  ["Attack", "Deep splitter and swan-neck wing",
    { front:2, splitter:2, hood:3, skirts:2, spoiler:3, diffuser:2, fenders:1, exhaust:6 }],
  ["Touring", "Carbon roof and sports exhaust",
    { roof:1, mirrors:2, hood:2, splitter:1, rear:1, exhaust:1 }],
  ["Drift", "Wide arches and a high wing",
    { front:1, splitter:2, fenders:2, spoiler:2, skirts:1, exhaust:3 }],
  ["Sprint", "Front aero and rear diffuser",
    { front:2, hood:3, diffuser:1, mirrors:1, exhaust:2 }],
  ["Rally", "Flared arches and aero mirrors",
    { front:1, fenders:1, spoiler:1, skirts:1, splitter:1, mirrors:1, exhaust:2 }],
  ["Heritage", "Classic arch and bonnet accents",
    { hood:1, mirrors:1, fenders:1, spoiler:1, exhaust:1 }],
  ["Clubsport", "Carbon roof and track skirts",
    { front:2, splitter:1, roof:1, spoiler:2, skirts:2, exhaust:4 }],
  ["Endurance", "Diffuser, rear wing and quad exhaust",
    { front:1, hood:3, roof:1, spoiler:2, splitter:1, diffuser:2, mirrors:2, exhaust:5 }],
  ["Gravel", "Wide arches and side skirts",
    { front:2, hood:1, fenders:2, rear:2, skirts:1, spoiler:1, mirrors:2, exhaust:3 }],
];
const skylinePresets = [
  ["Street", "Factory lip and aero mirrors",
    { splitter:1, skirts:11, mirrors:1, rear:6 }],
  ["Circuit", "Carbon roof, rear wing and wide arches",
    { front:7, hood:8, roof:1, skirts:8, mirrors:2, fenders:3, spoiler:5, diffuser:3, splitter:3 }],
];
// Append after the legacy packages. The save identifies a part by its grade.
export function extendBody(id, body) {
  const designs = {
    front: ["Touring centre nose", "Endurance side ducts"],
    rear: ["Touring rolled apron", "Endurance vented apron"],
    skirts: ["Sculpted side skirts", "Flared sill blades"],
    splitter: ["Scalloped front lip", "Winglet splitter"],
    diffuser: ["Twin-channel diffuser", "Multi-fin diffuser"],
    mirrors: ["Round bullet mirrors", "Low-profile race mirrors"],
  };
  for (const [key, names] of Object.entries(designs)) {
    const list = body[key];
    const end = id === "xk8" && key === "mirrors" ? 3 : 4;
    while (list.length <= end) {
      const i = list.length;
      list.push([names[i-3], list[i-1][1] + 85, i, -1]);
    }
  }
  if (body.spoiler.length === 4)
    body.spoiler.push([["mini","c2"].includes(id) ? "Short roof lip" : "Low-profile boot lip", 315, 4, -1]);
  if (body.hood.length === 2)
    body.hood.push([id === "crz" ? "Raised intake" : "Woven carbon bonnet", 440, 2, -1],
                   ["Louvred bonnet", 525, 3, -1]);
  if (id === "vantage") {
    body.hood[1][0] = "Ram-air bonnet";
    body.hood[2][0] = "Carbon power bulge";
    body.hood[3][0] = "Twin louvred bonnet";
    body.roof[1][0] = "Carbon roof with twin fins";
  }
}

export function studioKits(id, body, existing) {
  const presets = id === "r33" ? skylinePresets : studioPresets;
  const extra = presets.slice(0, 12 - existing.length).map(([name, note, parts]) => {
    // A preset can reference only the grades supported by this body.
    const fitted = Object.entries(parts).filter(([key, grade]) => body[key]?.[grade]);
    if (id === "mgb" && name === "Clubsport") fitted.push(["rear",1]);
    return ["Revline " + name, note, Object.fromEntries(fitted), null];
  });
  return [...existing, ...extra];
}

export function newParts(id, mods = {}) {
  const { turbo, blower, factoryTurbo, factoryBlower } = inductionFor(id, mods);
  return [...hardware, ...style].map(([key, name, options, costs, effect]) => {
    if (key === "compressor") {
      const { twins } = inductionFor(id, { swap: mods.swap });
      const stock = factoryBlower ? "Factory supercharger" : twins ? "Factory twin turbos" : factoryTurbo ? "Factory turbo" : "Naturally aspirated";
      const replacement = twins ? "Single turbo conversion" : factoryTurbo ? "Upgraded turbo kit" : "Turbo conversion";
      options = [stock, replacement, factoryBlower ? "Upgraded supercharger" : "Supercharger conversion"];
    }
    if (key === "intercooler" && !turbo && !blower) {
      name = "Cooling";
      options = ["Factory radiator", "Alloy radiator", "High-flow radiator", "Race radiator"];
    }
    if (key === "ecu" && !turbo) {
      options = [...options.slice(0, 3), "Race map"];
    }
    if (key === "manifold") {
      const rows = headers(id, mods);
      return [key, turbo ? "Turbo manifold" : "Headers", "performance",
        rows.map(row => row.name), costs, rows.map(row => effect * row.grade / 3)];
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
const masks = new Map();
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
    config: { mods: m, night, raceSetup },
    cache,
    body,
    rotors,
    R,
  } = context;
  const angle = camberAngle(m.camber, raceSetup);
  if (angle || m.fitment) {
    for (const wheel of rotors) {
      const sign = Math.sign(wheel.position.x);
      const tilt = sign * angle;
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
  if (m.underglow) glow(context, neon[m.underglow]);
}
