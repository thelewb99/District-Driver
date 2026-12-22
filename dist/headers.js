// The saved slot is a fabrication grade. Keep the original slots 0–3 stable.
// A swap keeps the grade but uses the donor's layout, never a chassis part.
import { inductionFor, systemFor } from "./exhaust.js";

const plain = [
  ["Factory manifold", "stock", "Original runners", "Original exhaust pulse"],
  ["Stainless headers", "short", "Short primaries", "Crisper midrange bark"],
  ["Equal-length headers", "equal", "Matched primaries", "Smoother rise through the revs"],
  ["Long-tube race headers", "long", "Ceramic long tubes", "Fuller growl under load"],
  ["Stepped headers", "stepped", "Two-stage primaries", "Harder edge at high revs"],
];
const boosted = [
  ["Factory manifold", "stock", "Factory runners", "Standard turbo note"],
  ["High-flow cast manifold", "turbo", "Short runners", "Rounder midrange"],
  ["Equal-length turbo manifold", "equal", "Matched runners", "Cleaner, more even pulse"],
  ["Tubular race manifold", "turbo", "Longer runners", "Sharper under boost"],
  ["Pulse-paired manifold", "paired", "Grouped runners", "Pulsing midrange growl"],
];
// Port profiles keep the cylinder head or the cast turbine assembly intact.
// These are workshop choices in the simulation, not bolt-on replacements.
const portWork = [
  ["Factory ports", "integrated", "Original outlets", "Muted turbo pulse"],
  ["Outlet port match", "integrated", "Matched outlets", "A little more midrange"],
  ["Runner blend", "integrated", "Blended passages", "Smoother under load"],
  ["Race manifold porting", "integrated", "Wider throat", "Sharper top end"],
  ["Sport outlet profile", "integrated", "Reshaped throat", "Fuller low mids"],
];

// Source links identify the hardware. The sound notes describe the game.
// Custom fabrication where no matching product was verified is unbranded.
const fittings = {
  mustang: {
    4: ["Patriot Tri-Y", "paired", "4-2-1 · H8426", "Rounder, pulsing V8 growl",
      "https://pertronixbrands.com/products/patriot-exhaust-h8426-1-1-2-full-length-tri-y-header-ford-mustang-small-block-ford-64-70-hi-temp-black-coating"],
  },
  "350z": {
    1: ["ISR Shorty", "short", "VQ35DE · 1¾″ tubes", "Tighter V6 bark",
      "https://www.isrperformance.com/isr-performance-shorty-headers-nissan-vq35de-350z/"],
    3: ["ISR HGC long tubes", "long", "VQ35DE · 304 stainless", "More VQ growl under load",
      "https://www.isrperformance.com/isr-performance-hgc-long-tube-headers-vq35de-hr-350z-g35-370z/"],
  },
  m3: {
    4: ["ARH Triple Step", "stepped", "S65 · 3-stage primaries", "Firmer high-rev snarl",
      "https://americanracingheaders.com/products/bmw-m3-2007-2013-triple-step-header-systems"],
  },
  corvette: {
    3: ["ARH long tubes", "long", "LS3 · 2009–13 fit", "Broader LS3 growl",
      "https://americanracingheaders.com/products/c6-corvette-2009-2013-long-system"],
  },
  e46: {
    1: ["Supersprint Tubolare", "short", "330Ci · 787401", "Crisper straight-six bark",
      "https://www.turnermotorsport.com/p-130-e46-325330icizhp-supersprint-tubolare-performance-headers/"],
  },
  lc500: {
    0: ["Factory V8 manifolds", "stock", "2UR-GSE", "Low cross-plane rumble"],
    2: ["PPE equal-length", "equal", "4-into-1 · 155001-SS", "Clearer V8 howl as revs rise",
      "https://ppeengineering.com/product/lc500-equal-length-headers/"],
  },
  trx: {
    0: ["Factory HEMI manifolds", "stock", "6.2 V8", "Low rumble with blower whine"],
    3: ["Kooks long tubes", "long", "1⅞″ · 35212400", "Deeper bark under the blower",
      "https://kooksheaders.com/products/35212400"],
  },
  trackhawk: {
    0: ["Factory HEMI manifolds", "stock", "WK2 · 6.2 V8", "Short, punchy V8 beat"],
    3: ["Kooks long tubes", "long", "1⅞″ · 34102401", "Harder midrange V8 growl",
      "https://kooksheaders.com/products/34102401"],
  },
  gt3rs: {
    0: ["Factory flat-six headers", "stock", "992 GT3 RS", "Clear rising flat-six note"],
    3: ["SOUL Competition", "long", "Long tubes · billet merge", "Louder, sharper top end",
      "https://soulpp.com/product/porsche-992-gt3-soul-competition-headers/"],
    4: ["Fabspeed RENNKRAFT", "modular", "Modular merge · HJS", "Bright, defined flat-six rasp",
      "https://www.fabspeed.com/fabspeed-porsche-992-gt3-gt3-rs-rennkraft-us-patented-modular-street-and-racing-headers-with-hjs-catalytic-converters-2022/"],
  },
  v12vantage: {
    0: ["Factory V12 manifolds", "stock", "6-3-2-1 per bank", "Deep, layered V12 note"],
    2: ["Bamford Rose 6-into-1", "equal", "Equal lengths · 316 steel", "Cleaner, more even V12 rise",
      "https://bamfordrose.com/road-car-upgrades/v12-upgrades/v12-generation-i-engine-upgrades/"],
    4: ["VelocityAP Inconel", "equal", "Knife-edge merge", "More upper-mid V12 bite",
      "https://www.velocityap.com/product/aston-martin-v12-vantage-db9-dbs-virage-vanquish-310-exhaust-manifolds-headers-inconel-625/"],
  },
  f12: {
    0: ["Factory 6-into-1", "equal", "Equal-length · F140", "Smooth, singing V12",
      "https://autocatalogarchive.com/wp-content/uploads/2016/05/Ferrari-F12-Berlinetta-2013.pdf#page=9"],
    2: ["Tuned 6-into-1", "equal", "Longer matched primaries", "Clearer upper V12 harmonics"],
  },
  "812": {
    0: ["Factory 6-into-1", "stock", "F140 · 6.5 V12", "Bright high-rev howl",
      "https://www.eurospares.co.uk/ferrari/812/812-superfast/part-diagrams/0014/pre-catalytic-and-catalytic-converter-not-applicable-for-vehicles-with-gpf-euro-6d"],
    2: ["Tuned 6-into-1", "equal", "Matched V12 primaries", "Smoother high-rev sweep"],
  },
  golfr: {0: ["In-head manifold", "integrated", "EA888 · cast into head", "Compact turbo-four beat"]},
  rs4: {0: ["In-head manifolds", "integrated", "V6 · cast into heads", "Low twin-turbo V6 pulse"]},
  rs3: {0: ["Cast turbo manifold", "cast", "Integral turbo housing", "Five-cylinder warble"]},
  m3touring: {0: ["Cast twin manifolds", "cast", "S58 · two 3-into-1s", "Raspy twin-turbo six"]},
  temerario: {
    0: ["Factory twin manifolds", "twin", "Flat-plane V8", "Sharp climbing V8 note"],
    1: ["Short twin runners", "twin", "Compact turbo feeds", "More midrange V8 punch"],
    2: ["Balanced twin runners", "twin", "Matched turbo feeds", "Clearer high-rev sweep"],
    3: ["Twin race manifolds", "twin", "Tubular turbo feeds", "Sharper note under boost"],
    4: ["Split twin collectors", "twin", "Grouped turbo feeds", "Broader midrange growl"],
  },
};

// Relative path length, collector spread and reflected pressure for the
// supplied cars. The values are voicing choices, not measured dimensions.
const scales = {
  clk: .82, escort: .85,
  rs3: .90, rs4: 1.04, golfr: .86, m3touring: .94, temerario: .82,
  trx: 1.14, trackhawk: 1.06, lc500: .98, gt3rs: .88, v12vantage: 1.09,
  f12: .93, "812": .84, k20: .9, jz: 1.08, ls: 1.16, s85: .91, red_eye: 1.06, hellephant: 1.12,
};
// Two short, non-feedback paths colour the dry exhaust. Delay values in
// milliseconds. Similar paths reinforce a narrower set of harmonics.
// Centre, separation, reflection, high-load emphasis.
const paths = [
  [0, 0, 0, 0], [1.22, .58, .27, 1.8], [2.18, .08, .26, 1.1],
  [3.24, .37, .39, 3.2], [1.91, 1.16, .37, 2.5],
];
const catalogues = new Map();
export function headers(id, mods = {}) {
  const { turbo } = inductionFor(id, mods);
  const original = !mods.swap && !mods.compressor;
  const voice = mods.swap || id;
  const fixed = ["rs4", "golfr"].includes(id) && original;
  const cast = ["m3touring", "rs3"].includes(id) && original;
  const bundle = original && ((id === "camaro" && mods.system === 5) ||
    (id === "temerario" && mods.system === 5));
  const conversion = mods.compressor === 1;
  const key = [voice, original, turbo, bundle, conversion].join("/");
  if (catalogues.has(key)) return catalogues.get(key);
  const options = fixed || cast ? portWork : turbo ? boosted : plain;
  const rows = options.map((option, index) => {
    const fit = original && fittings[id]?.[index];
    const [name, type, detail, note, source] = fit || option;
    const shape = cast ? "cast" : type;
    const grade = [0, 1, 2, 3, 2.5][index];
    const baseTurbo = conversion && !index;
    const [centre, spread, pressure, edge] = baseTurbo ? [1.14, .46, .27, .8] : paths[index];
    const scale = (scales[voice] || 1) * (fixed ? .47 : cast ? .62 : turbo ? .79 : 1);
    const offset = index && shape === "equal" ? .04 : spread * .5;
    // Some full exhaust kits already supply a front section. Choosing
    // another runner profile replaces it and leaves the rear system fitted.
    const supplied = bundle && !index;
    let label = { name, note, section: detail, source, shape };
    if (supplied) {
      const full = systemFor(id, mods.system, mods);
      label = { name: id === "camaro" ? "ARH kit headers" : "Akrapovič manifolds",
        shape: id === "camaro" ? "long" : "twin", section: "Included in system",
        note: full.note, source: full.source };
    } else if (baseTurbo) {
      label = { name: "Turbo kit manifold", shape: "turbo", section: "Included in conversion",
        note: "Short, muted turbo pulse" };
    }
    return Object.freeze({
      index, grade, turbo, scale, ...label,
      nearMs: (centre - offset) * scale, farMs: (centre + offset) * scale,
      reflection: pressure * (fixed ? .55 : turbo ? .78 : 1),
      edge: edge * (turbo ? .78 : 1),
    });
  });
  catalogues.set(key, Object.freeze(rows));
  return rows;
}
export function headerFor(id, index, mods) {
  const rows = headers(id, mods);
  return Number.isInteger(index) && rows[index] || rows[0];
}
