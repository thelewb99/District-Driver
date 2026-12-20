// Model-year variants added after the original roster. The physical dimensions
// below are measurements of the supplied shells, in metres, not brochure sizes.
import { fittedKits } from "./real-kits.js";

export const fleetRows = [
  ["golfr", "Germany", "Volkswagen Golf R", "2025 · Mk8.5 2.0 TSI", 328, 23500, 3, "#174bb8"],
  ["rs3", "Germany", "Audi RS 3 Sedan Performance", "2023 · 8Y 2.5 TFSI", 401, 34500, 4, "#2966ae"],
  ["rs4", "Germany", "Audi RS 4 Avant", "2020 · B9.5 2.9 V6 biturbo", 444, 41500, 5, "#657885"],
  ["lc500", "Japan", "Lexus LC 500", "2025 · 5.0 V8", 471, 54000, 6, "#ac142b"],
  ["v12vantage", "UK", "Aston Martin V12 Vantage", "2010 · 6.0 V12", 510, 58000, 7, "#85919a"],
  ["m3touring", "Germany", "BMW M3 Competition Touring", "2023 · G81 3.0 biturbo", 503, 62000, 7, "#086854"],
  ["trackhawk", "USA", "Jeep Grand Cherokee Trackhawk", "2018–2021 · WK2 6.2 supercharged V8", 707, 68000, 7, "#474952"],
  ["trx", "USA", "Ram 1500 TRX", "2021 · 6.2 supercharged HEMI V8", 702, 74000, 8, "#b22b26"],
  ["f12", "Italy", "Ferrari F12berlinetta", "2013 · 6.3 V12", 730, 120000, 9, "#cf1619"],
  ["gt3rs", "Germany", "Porsche 911 GT3 RS", "2023 · 992 Tribute to Carrera RS 2.7", 518, 145000, 10, "#eeeeeb"],
  ["812", "Italy", "Ferrari 812 Superfast", "2018 · 6.5 V12", 789, 175000, 11, "#f6be0a"],
  ["temerario", "Italy", "Lamborghini Temerario", "2025 · 4.0 V8 biturbo hybrid", 907, 225000, 12, "#41ac86"],
].map(([id, country, name, variant, hp, price, gate, paint]) =>
  [id, country, name, variant, hp, price, gate, 1, [1, 1, 1, 0, 1, id], paint, []]);

// Length, body width, height, axle centres, half track, rolling radius,
// front & rear rim diameters (inches) and nominal half section widths.
const measurements = {
  v12vantage:[4.3708, 1.8665, 1.2579, 1.3149, -1.2830, .775, .334, 19, 19, .1225, .140],
  f12:       [4.6299, 1.9582, 1.2522, 1.3562, -1.3668, .814, .347, 20, 20, .1275, .150],
  "812":     [4.6588, 1.9835, 1.2672, 1.3785, -1.3426, .833, .350, 20, 20, .1380, .155],
  rs4:       [4.7806, 1.8565, 1.4989, 1.4651, -1.3534, .772, .343, 20, 20, .130, .130],
  trx:       [5.9379, 2.2346, 2.0724, 1.9663, -1.7207, .951, .450, 18, 18, .164, .164],
  rs3:       [4.5406, 1.8510, 1.3968, 1.3588, -1.2772, .774, .321, 19, 19, .125, .117],
  m3touring: [4.7953, 1.9028, 1.4652, 1.5346, -1.3244, .797, .337, 19, 20, .133, .140],
  gt3rs:     [4.5692, 1.8989, 1.3652, 1.2418, -1.2113, .805, .346, 20, 21, .137, .155],
  temerario: [4.7050, 1.9962, 1.2019, 1.1829, -1.4699, .851, .341, 20, 21, .130, .156],
  lc500:     [4.7689, 1.9148, 1.3039, 1.4194, -1.3526, .791, .352, 21, 21, .125, .137],
  golfr:     [4.2948, 1.7867, 1.4887, 1.2634, -1.3676, .754, .326, 19, 19, .110, .110],
  trackhawk: [4.8294, 1.9375, 1.7758, 1.5174, -1.3733, .804, .380, 20, 20, .147, .147],
};
const artistFiles = {
  v12vantage: "https://sketchfab.com/3d-models/2010-aston-martin-v12-vantage-ccc775b83e444fb7bbae9149f6d1db0b",
  f12: "https://sketchfab.com/3d-models/2013-ferrari-f12-berlinetta-8934abc630964e7a875d833c6d168a10",
  "812": "https://sketchfab.com/3d-models/2018-ferrari-812-superfast-6716d40cad6c4f7db9c42e2db3a94ce3",
  rs4: "https://sketchfab.com/3d-models/2020-audi-rs4-avant-37ac3f4b198146ad88dbaae9fcb54eae",
  trx: "https://sketchfab.com/3d-models/2021-ram-1500-trx-372fbf37230c46eca1997841bfaf0758",
  rs3: "https://sketchfab.com/3d-models/2023-audi-rs3-sedan-performance-baeb16a9d4234577a0a2ebea8a9e380e",
  m3touring: "https://sketchfab.com/3d-models/2023-bmw-m3-touring-f540fdbc0d93435d96ef354f01720dc0",
  gt3rs: "https://sketchfab.com/3d-models/2023-porsche-911-gt3-rs-27-carrera-tribute-992-f17a982d5d8a4d97baef4b00b51a4e9a",
  temerario: "https://sketchfab.com/3d-models/2025-lamborghini-temerario-223504eacee54eaf9169cc60db1c0a70",
  lc500: "https://sketchfab.com/3d-models/2025-lexus-lc-500-1abfcd9bf08a4828a320216a21003e48",
  golfr: "https://sketchfab.com/3d-models/2025-volkswagen-golf-r-d1a0e38cbb2b4cb3b0da13c2ccdcf730",
  trackhawk: "https://sketchfab.com/3d-models/jeep-grand-cherokee-trackhawk-f8024595e11c48119877c9c7cc554abc",
};
export const fleetModels = {}, fleetFit = {}, fleetSpecs = {};
for (const [id, [l, w, h, front, rear, offset, r, rf, rr, wf, wr]] of Object.entries(measurements)) {
  const jeep = id === "trackhawk";
  fleetModels[id] = {
    source: artistFiles[id], author: jeep ? "David_Holiday" : "Ddiaz Design",
    license: jeep || id === "f12" ? "CC-BY-4.0" : "CC-BY-NC-SA-4.0", version: "1",
  };
  fleetFit[id] = [front, rear, offset, r];
  fleetSpecs[id] = {
    d: [l, w, h, front - rear, l / 2 - front, r], sp: 5,
    rim: [rf, rr], tyre: [wf, wr], ref: artistFiles[id],
  };
}

export const seatPart = ["seats", "Front seats", "interior",
  ["Factory seats", "Sports seats", "Fixed-back buckets"], [0, 650, 1250], [0, 0, 0]];

const trim = {
  splitter: ["Front lip", 260], front: ["Front blades", 210],
  skirts: ["Side skirts", 290], rear: ["Rear spats", 195],
  diffuser: ["Rear diffuser", 410], spoiler: ["Spoiler extension", 335],
  hood: ["Bonnet", 350], fenders: ["Arch flares", 850],
  roof: ["Roof", 155], exhaust: ["Tailpipe sleeves", 125],
};
const names = {
  lc500: {front:"Canards", spoiler:"Boot lip"}, temerario: {spoiler:"Ducktail"},
  f12: {spoiler:"Boot lip"}, "812": {spoiler:"Boot spoiler"},
  trx: {skirts:"Rock rails", spoiler:"Tailgate lip"}, m3touring: {front:"Front flicks", spoiler:"Roof spoiler cap"},
  gt3rs: {front:"Dive planes", spoiler:"Wing extension"}, rs3: {spoiler:"Boot lip"},
  rs4: {spoiler:"Roof spoiler cap"}, golfr: {spoiler:"Roof spoiler cap"},
  trackhawk: {spoiler:"Roof spoiler cap"}, v12vantage: {spoiler:"Boot lip"},
};
const detail = {
  street:  {hood:"Twin louvres", roof:"Twin fins", exhaust:"Rolled tips"},
  sport:   {hood:"Power bulge", roof:"Swept roof lip", exhaust:"Slash-cut tips"},
  circuit: {hood:"Carbon twin intakes", roof:"Carbon air scoops", exhaust:"Flared tips"},
  attack:  {hood:"Carbon ram scoop", roof:"Carbon vortex fins", exhaust:"Stepped tips"},
};

// Packages reuse individual Revline pieces, so a part bought separately
// counts towards its kit. Never substitute a branded part into a custom set.
const packages = [
  ["Street", "street", "Low front blades and rolled tips",
    ["front", "splitter", "skirts", "rear", "spoiler", "exhaust"]],
  ["Sport", "sport", "Raised bonnet and slash-cut tips",
    ["front", "splitter", "skirts", "rear", "diffuser", "spoiler", "hood", "exhaust"]],
  ["Circuit", "circuit", "Carbon intakes and roof scoops",
    ["front", "splitter", "skirts", "rear", "diffuser", "spoiler", "hood", "roof"]],
  ["Attack", "attack", "Wide arches and stepped tips", Object.keys(trim)],
  ["Touring", "street", "Twin roof fins and rolled tips",
    ["skirts", "rear", "spoiler", "roof", "exhaust"]],
  ["Drift", "attack", "Wide arches and rear spats",
    ["front", "skirts", "rear", "fenders", "spoiler", "exhaust"]],
  ["Sprint", "sport", "Raised bonnet and front blades",
    ["front", "splitter", "hood", "fenders", "roof"]],
  ["Rally", "sport", "Flared arches and a swept roof lip",
    ["hood", "fenders", "roof", "exhaust", "skirts"]],
  ["Heritage", "street", "Twin louvres and rolled tips",
    ["hood", "exhaust", "front", "spoiler", "rear"]],
  ["Clubsport", "circuit", "Carbon twin intakes and flared tips",
    ["front", "rear", "diffuser", "spoiler", "splitter", "hood", "exhaust"]],
];
const preferred = {
  street:  ["street", "sport", "circuit", "attack"],
  sport:   ["sport", "street", "circuit", "attack"],
  circuit: ["circuit", "attack", "sport", "street"],
  attack:  ["attack", "circuit", "sport", "street"],
};

// Each physical location has a single slot shared by individual purchases,
// kits and gifts. Only offer parts that have geometry for this exact body.
export function fleetBody(id, tuning, upgrades) {
  const rows = new Map();
  const kits = [], custom = {};
  for (const kit of fittedKits[id]) {
    const mods = {};
    for (const key of kit.pieces) {
      const [label, price] = trim[key];
      const part = names[id]?.[key] || label;
      if (!rows.has(key)) rows.set(key, [key, part, "body", ["Factory"], [0], [0]]);
      const row = rows.get(key);
      const piece = kit.source ? part : detail[kit.style][key] || part;
      mods[key] = row[3].push(kit.name + " · " + piece) - 1;
      row[4].push(Math.round(price * (1 + (mods[key] - 1) * .15)));
      row[5].push(0);
    }
    if (kit.source) kits.push([kit.name, kit.note, mods, kit.source, kit]);
    else custom[kit.style] = mods;
  }
  for (const [name, style, note, pieces] of packages.slice(0, 12 - kits.length)) {
    const mods = {};
    for (const key of pieces) {
      const choice = preferred[style].find(s => custom[s][key]);
      if (choice) mods[key] = custom[choice][key];
    }
    kits.push(["Revline " + name, note, mods, null]);
  }
  return {parts: [...tuning, ...rows.values(), ...upgrades], kits};
}
