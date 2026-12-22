import { chassis, drivetrain, donorPower } from "./physics.js";
import { compatibleParts } from "./custom.js";
import { districtName } from "./progression.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const number = (v, fallback, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
const round = Math.round;
const esc = s => String(s).replace(/[<>&"']/g, c => "&#" + c.charCodeAt(0) + ";");

// Prices exclude mounts, adapter and wiring. Engine character and peak output
// are shared with the garage, the rolling road and the drag strip.
const donors = {
  k20: {
    name: "K20", kg: 146, price: 6400,
    curve: [0.31, 0.57, 0.76, 0.97, 1, 0.91],
    note: "A light four that pulls hardest at high revs.",
  },
  jz: {
    name: "2JZ-GTE", kg: 264, price: 13200,
    curve: [0.42, 0.65, 0.94, 1, 0.94, 0.8],
    note: "Strong mid-range pull with extra weight over the nose.",
    ids: ["350z", "e46", "clk", "mustang", "camaro", "challenger", "m3", "r33", "xk8", "vantage",
      "rs4", "m3touring", "lc500", "v12vantage"],
  },
  ls: {
    name: "LS3 V8", kg: 199, price: 15600,
    curve: [0.55, 0.81, 0.98, 1, 0.94, 0.79],
    note: "Early torque for hard launches and short straights.",
    ids: ["350z", "e46", "clk", "mustang", "camaro", "challenger", "m3", "r33", "xk8", "mgb", "vantage", "corvette",
      "trx", "trackhawk", "m3touring", "lc500", "rs4", "v12vantage", "f12", "812"],
  },
  red_eye: {
    name: "6.2 HEMI Redeye", kg: 282, price: 28900,
    curve: [0.51, 0.79, 0.96, 1, 0.97, 0.84],
    note: "A higher-output supercharged HEMI with strong low-end torque; direct family upgrade with substantial fabrication costs.",
    ids: ["trackhawk", "trx", "challenger"], district: 4,
  },
  hellephant: {
    name: "7.0 Hellephant V8", kg: 258, price: 62500,
    curve: [0.53, 0.81, 0.96, 1, 0.98, 0.87],
    note: "A 426-cubic-inch supercharged crate V8. Massive early torque; the high price leaves less money for supporting parts.",
    ids: ["trackhawk", "trx", "challenger"], district: 6,
  },
  s85: {
    name: "S85 V10", kg: 241, price: 28300,
    curve: [0.33, 0.59, 0.79, 0.94, 1, 0.87],
    note: "A high rev limit and a strong top end for longer runs.",
    ids: ["e46", "m3", "xk8", "clk", "vantage", "corvette", "mustang", "challenger",
      "m3touring", "lc500", "v12vantage", "f12", "812"],
  },
};

function engineOf(id, key) {
  const donor = Object.hasOwn(donors, key) && donors[key];
  return donor && (!donor.ids || donor.ids.includes(id)) ? donor : null;
}

// Earlier saves retain their appraisal value even though the separate tuning
// menus have gone. No retired setup can override a current garage selection.
const oldStages = [0, 1650, 5100, 12500, 36000, 89000, 190000];
const oldHardware = {
  engine: 1350, turbo: 950, gearbox: 1050, clutch: 480, differential: 710,
  shafts: 680, suspension: 520, brakes: 480, tyres: 260, radiator: 850,
  oil: 370, fuel: 640, gasket: 610, intercooler: 510,
};
const oldTyres = {
  performance: 225, semi: 480, slick: 935, radial: 780, drag: 1550,
  wet: 375, winter: 420, drift: 510,
};
export function fittedValue(id, f = {}) {
  let value = engineOf(id, f.swap)?.price || 0;
  for (let n = 1; n <= number(f.powerStage, 0, 0, 6); n++) value += oldStages[n];
  for (const [key, cost] of Object.entries(oldHardware))
    for (let n = 0; n < Math.floor(number(f.support?.[key], 0, 0, 3)); n++)
      value += round(cost * [1, 2.6, 6.2][n]);
  if (f.sixSpeed) value += 6400;
  if (f.awd) value += 18500;
  if (Object.hasOwn(oldTyres, f.compound)) value += oldTyres[f.compound];
  return value;
}

// Temperature °C, traction, braking and tyre wear.
const surfaces = {
  dry: [20, 1, 1, 1],
  rain: [13, 0.82, 0.84, 1.05],
  heavy: [10, 0.67, 0.72, 1.16],
  snow: [-4, 0.48, 0.59, 1.18],
  cold: [3, 0.89, 0.94, 1.12],
  heat: [39, 0.98, 0.95, 1.38],
  street: [18, 0.87, 0.89, 1.17],
  strip: [26, 1.13, 1, 1.06],
};
// The garage tyre index is the only selection. Dry grip, wet correction
// and cornering are independent. Race-specific tyre wear lives in modes.js.
const rubber = [
  [1, 1, 1],
  [1.07, 1.025, 1.05],
  [1.13, 1.02, 1.08],
  [1.19, 0.88, 1.11],
  [1.28, 0.66, 1.2],
  [1.31, 0.78, 0.94],
];
const components = {
  engine: ["Engine", 420],
  clutch: ["Clutch", 180],
  shafts: ["Driveshafts", 230],
  radiator: ["Radiator", 140],
  tyres: ["Tyres", 120],
};
const keys = Object.keys(components);
// The five instrument readings stay compatible with older saves and pit
// stops. Service keeps the four individual casings on the chassis as well.
const corners = ["fl", "fr", "rl", "rr"];
const services = {
  engine: components.engine,
  clutch: components.clutch,
  shafts: components.shafts,
  radiator: components.radiator,
  oil: ["Engine oil", 55],
  filter: ["Air filter", 32],
  fl: ["Front left", 30],
  fr: ["Front right", 30],
  rl: ["Rear left", 30],
  rr: ["Rear right", 30],
};
export const setupOptions = {
  camber: [0, -1, -2, -3],
  height: [-20, -10, 0, 10, 20],
  rear: [0, 20, 40],
  split: [30, 40, 50, 60, 70],
};
export const standardSetup = Object.freeze({ camber: -1, height: 0, rear: 0, split: 50 });
export function raceSetup(input, drive) {
  const setup = { ...standardSetup };
  for (const [key, values] of Object.entries(setupOptions)) {
    if (key === "split" && drive !== "AWD") continue;
    if (values.includes(input?.[key])) setup[key] = input[key];
  }
  return setup;
}
const hundredths = n => round(n * 100) / 100;
const health = n => number(n, 100, 0, 100);
function tyresFor(f) {
  return Object.fromEntries(corners.map(k => [k, number(f.tyreHealth?.[k], health(f.condition?.tyres), 0, 100)]));
}
function tyreReading(values) {
  // A single flat must block entry even when three tyres are still good.
  if (corners.some(k => values[k] === 0)) return 0;
  return Math.max(.01, hundredths(corners.reduce((n, k) => n + values[k], 0) / 4));
}
function conditions(f) {
  const current = Object.fromEntries(keys.map(k => [k, health(f.condition?.[k])]));
  if (f.tyreHealth) current.tyres = tyreReading(tyresFor(f));
  return current;
}

// Preserve the race's final reading. More rubber comes off the driven axle.
// A blowout is local to a single wheel, not a bill for four new tyres.
function settleTyres(f, before, after, drive, event) {
  const wheels = tyresFor(f);
  if (before === after) return wheels;
  if (after === 0) {
    const failed = corners.reduce((a,b) => wheels[a] < wheels[b] ? a : b);
    wheels[failed] = 0;
    return wheels;
  }
  if (after > before) {
    // A completed pit stop replenishes the most worn tyre first.
    let left = (after - before) * 4;
    for (const k of [...corners].sort((a,b) => wheels[a] - wheels[b])) {
      const gain = Math.min(100 - wheels[k], left);
      wheels[k] = hundredths(wheels[k] + gain);
      left -= gain;
    }
    return wheels;
  }
  const front = drive === "AWD" ? standardSetup.split / 100 : drive === "FWD" ? 1 : 0;
  const bias = clamp(.6 * (front - .5) - (event.mode === "drift" ? .28 : 0), -.55, .55);
  // Redistribute residual wear if a very worn wheel reaches the lower
  // limit. Only an actual simulation failure can leave a tyre at zero.
  const weights = { fl: 1 + bias, fr: 1 + bias, rl: 1 - bias, rr: 1 - bias };
  let left = round((before - after) * 400);
  const remaining = Object.fromEntries(corners.map(k => [k, round(wheels[k]*100)]));
  while (left > 0) {
    const active = corners.filter(k => remaining[k] > 1);
    if (!active.length) break;
    const total = active.reduce((n,k) => n + weights[k], 0);
    const batch = left;
    for (const k of active) {
      const wear = Math.min(left, remaining[k] - 1, Math.max(1, round(batch * weights[k] / total)));
      left -= wear;
      remaining[k] -= wear;
    }
  }
  return Object.fromEntries(corners.map(k => [k, remaining[k] / 100]));
}

function interpolate(curve, x) {
  const t = clamp(x, 0, 1) * 5, i = Math.min(4, Math.floor(t));
  return curve[i] + (curve[i + 1] - curve[i]) * (t - i);
}
export function powerAt(s, rpm) {
  const r = number(rpm, 0, 0, s.redline);
  const torque = interpolate(s.curve, r / s.redline) * s.torque;
  return { hp: (r * torque) / 7121, torque };
}

function assess(ctx, id, weather, f) {
  const car = ctx.getCar(id);
  const donor = engineOf(id, f.swap);
  const swap = donor ? f.swap : "";
  const parts = ctx.build(id).parts;
  const mods = compatibleParts(id, { ...parts, swap });
  const d = drivetrain(id, car[4], mods);
  const bonus = ctx.benefits?.() || {};
  const [ambient, traction, brakeRoad, wear] = surfaces[weather];
  const [dryGrip, wet, turn] = rubber[mods.tyres] || rubber[0];
  const wetGrip = ["rain", "heavy", "snow"].includes(weather) ? wet : 1;
  const weatherGrip = traction * wetGrip;
  const originalKg = donor && (["trx","trackhawk"].includes(id) ? 280 :
    { I4: 147, I5: 175, I6: 217, F6: 202, V6: 186, V8: 220, V12: 275 }[ctx.base(id).spec.layout] || 175);
  const addedKg = donor ? donor.kg - originalKg + 21 : 0;
  const weight = round(d.mass + addedKg);
  const front = clamp((d.front * d.mass + addedKg * 0.77) / weight, 0.36, 0.69);
  const redline = d.spec.limit;
  const source = donor?.curve || d.curve;
  const peak = Math.max(...source);
  const curve = source.map(n => n / peak);
  let peakPower = 0;
  for (let i = 1; i <= 100; i++)
    peakPower = Math.max(peakPower, (i / 100) * interpolate(curve, i / 100));
  const torque = (d.hp * 7121) / (redline * peakPower);
  const massFactor = clamp((1350 / weight) ** 0.29, 0.86, 1.18);
  const downforce = clamp(
    (mods.spoiler || 0) * 0.009 + (mods.splitter || 0) * 0.01 + (mods.diffuser || 0) * 0.009,
    0, 0.25,
  );
  const aero = d.aero * (1 + 0.63 * downforce - 0.005 * (mods.hood || 0));
  const dragLimit = Math.cbrt((d.hp * 745.7 * d.efficiency) / (0.6125 * aero)) * 2.23694;
  const rpmLimit = (redline * 2 * Math.PI * d.radius * 2.23694) / (60 * d.ratios.at(-1));
  const finalDrive = chassis[id][5];
  // The race simulation applies wear to pace and incident risk once. Power
  // on the dyno and in the garage stays at the build’s rated output.
  return {
    id, name: car[2], engine: donor?.name || "Factory " + d.spec.label,
    spec: d.spec, swap, mods, drive: d.axle, weight, front, hp: d.hp, stockHp: donorPower[swap] || car[4], torque,
    curve, idle: d.spec.idle, redline, ratios: d.ratios.map(x => x / finalDrive),
    finalDrive, radius: d.radius, efficiency: d.efficiency,
    boost: d.peakBar, turbo: d.spec.turbo, blower: d.spec.blower,
    nitrous: d.nitroLeft, shiftDelay: d.shiftDelay,
    topSpeed: round(Math.min(dragLimit, rpmLimit)), aero, downforce,
    grip: dryGrip * weatherGrip * (1 + 0.026 * (mods.differential || 0)) *
      (d.axle === "AWD" && weatherGrip < 1 ? 1 + 0.19 * (1 - weatherGrip) : 1) *
      (1 + 0.015 * (mods.launch || 0) + (bonus.prep || 0)),
    handling: massFactor * Math.sqrt(turn * weatherGrip) *
      (1 + 0.015 * (mods.suspension || 0)) * (1 + downforce - 0.43 * Math.abs(front - 0.5)),
    braking: brakeRoad * massFactor * (1 + 0.028 * (mods.brakes || 0)) *
      (1 - 0.58 * Math.abs(front - 0.54)) * Math.sqrt(dryGrip * wetGrip),
    cooling: (1 + 0.058 * (mods.intercooler || 0)) * (1 - (ambient - 20) * 0.009),
    engineReliability: 1 + .055*(mods.rods||0) + .075*(mods.block||0) +
      .034*(mods.crank||0) + .022*(mods.valvetrain||0),
    ambient, weather, wearFactor: wear, reliability: 1 + (bonus.reliability || 0),
    condition: conditions(f), oil: health(f.oil), filter: health(f.filter),
    weakestTyre: Math.min(...Object.values(tyresFor(f))),
    setup: { ...standardSetup },
  };
}

export function stats(ctx, id = ctx.S.carId, weather = "dry") {
  return assess(ctx, id, Object.hasOwn(surfaces, weather) ? weather : "dry", ctx.city.fleet[id] || {});
}

function record(f, text, changes) {
  const log = Array.isArray(f.serviceLog) ? f.serviceLog : [];
  f.serviceLog = [{ at: Date.now(), text, changes }, ...log.slice(0, 29)];
}

// Only city settlement calls this. A pit repair can improve a part, so apply
// the simulation's final values instead of rolling wear a second time.
export function wear(ctx, event, result) {
  const f = (ctx.city.fleet[ctx.S.carId] ??= {});
  const before = conditions(f);
  const changes = {};
  const after = { ...before };
  for (const k of keys) {
    after[k] = number(result.condition?.[k], before[k], 0, 100);
    changes[k] = [before[k], after[k]];
  }
  const drive = ctx.base(ctx.S.carId).axle;
  f.tyreHealth = settleTyres(f, before.tyres, after.tyres, drive, event);
  f.condition = after;
  // A retirement at the lights costs no oil or filter life. Partial runs
  // and reduced-power sections count for the actual distance covered.
  const distance = number(result.progress, 0, 0, 1);
  const load = distance - .6 * number(result.reduced, 0, 0, distance);
  const length = 1 + .48 * Math.log1p((event.distance || 0) / 1000);
  const oilLoss = 3.6 * length * load * (event.weather === "heat" ? 1.45 : 1);
  const filterLoss = 2.4 * length * (.7 * distance + .3 * load) * (event.weather === "street" ? 1.65 : 1);
  for (const [key, loss] of [["oil", oilLoss], ["filter", filterLoss]]) {
    const old = health(f[key]);
    f[key] = hundredths(Math.max(0, old - loss));
    changes[key] = [old, f[key]];
  }
  f.runCount = number(f.runCount, 0, 0, 1e8) + 1;
  const notes = [];
  const issue = result.incident;
  if (issue?.name) notes.push([issue.name, issue.cause, issue.fix].filter(Boolean).join(" · "));
  const percent = value => (round(value * 10) / 10) + "%";
  const changed = keys.filter(k => percent(after[k]) !== percent(before[k]) || after[k] === 0)
    .sort((a, b) => after[a] - after[b]);
  if (changed.length)
    notes.push(changed.map(k => components[k][0] + " " + percent(before[k]) + " → " +
      (after[k] === 0 ? "broken" : percent(after[k]))).join(" · "));
  if (after.tyres === 0) {
    const flats = corners.filter(k => !f.tyreHealth[k]).map(k => services[k][0].toLowerCase());
    notes.push("Replace the " + flats.join(" and ") + (flats.length === 1 ? " tyre." : " tyres."));
  }
  if (distance) notes.push("Oil life " + percent(f.oil) + " · Air filter " + percent(f.filter));
  if (!notes.length) notes.push("No change in component condition.");
  record(f, (event.name || "Career race") + " · " +
    (issue?.name || (result.dnf ? "Retired" : "Finished")), changes);
  return notes;
}

export function serviceQuote(ctx) {
  const f = ctx.city.fleet[ctx.S.carId] || {};
  const current = conditions(f);
  const life = { ...current, ...tyresFor(f), oil: health(f.oil), filter: health(f.filter) };
  const labour = number(ctx.benefits?.()?.repair, 1, .4, 1);
  const parts = Object.entries(services).map(([key, [label, cost]]) => {
    const condition = life[key];
    const price = condition < 100 ? Math.max(1, round((100 - condition) * cost * labour / 100)) : 0;
    return { key, label, condition, price };
  });
  const lowest = Math.min(...parts.map(p => p.condition));
  const broken = Object.values(current).some(n => !n);
  const price = parts.reduce((sum, part) => sum + part.price, 0);
  return { parts, lowest, broken, price };
}

export function applySetup(ctx, input) {
  const { city, S } = ctx;
  if (!input || city.business?.orders?.[S.carId]) return false;
  const setup = raceSetup(input, ctx.base(S.carId).axle);
  if (Object.keys(setup).some(key => input[key] !== setup[key])) return false;
  const f = city.fleet[S.carId] ??= {};
  f.setup = setup;
  ctx.save();
  return true;
}

function swaps(ctx) {
  const id = ctx.S.carId;
  const f = ctx.city.fleet[id] || {};
  const current = stats(ctx);
  const have = new Set(Array.isArray(f.donors) ? f.donors : []);
  if (current.swap) have.add(current.swap);
  const bonus = ctx.benefits?.() || {};
  const fabrication = number(bonus.fabrication, 1, 0.4, 1);
  const options = new Map();
  for (const swap of ["", ...Object.keys(donors)]) {
    const donor = engineOf(id, swap);
    if (current.swap === swap || (swap && !donor)) continue;
    const key = swap ? "swap-" + swap : "stock";
    const mounting = (current.drive === "FWD" || id === "mgb" ? 2100 : 1200) + (swap === "s85" ? 3300 : 0);
    const ecu = bonus.tuning || current.mods.ecu ? 0 : 690;
    const adapter = current.mods.gearbox >= 3 ? 650 : 1300;
    const price = !donor || have.has(swap) ? 0 :
      donor.price + round((mounting + adapter + ecu) * fabrication);
    const next = assess(ctx, id, "dry", { ...f, swap });
    // Previously bought donors remain available; new lower-power motors are
    // only offered when their mass saving improves the power-to-weight ratio.
    const notRecommended = donor && !have.has(swap) && next.hp < current.hp &&
        next.hp / next.weight <= current.hp / current.weight * 1.035;
    const locked = donor && !have.has(swap) && (ctx.city.unlocked || 0) < (donor.district || 0)
      ? "Reach " + districtName(donor.district) : "";
    const stored = Object.keys(current.mods).filter(k => k !== "swap" && current.mods[k] && current.mods[k] !== next.mods[k]);
    options.set(key, {
      key, swap, donor, next, price, stored, locked, notRecommended,
      donors: [...new Set([...have, swap])].filter(k => engineOf(id, k)),
    });
  }
  return options;
}

export function workOrder(ctx, key, expectedPrice) {
  const { S, city } = ctx;
  if (!Number.isSafeInteger(S.cash) || S.cash < 0) return false;
  let label, price, patch, parts;
  if (key === "service" || key === "recovery" || Object.hasOwn(services, key)) {
    if (city.business?.orders?.[S.carId]) return false;
    const f = city.fleet[S.carId] || {};
    const quote = serviceQuote(ctx);
    const item = quote.parts.find(p => p.key === key);
    const patchOnly = key === "recovery";
    if (!quote.price || (item && !item.price) || (patchOnly && (!quote.broken || S.cash >= quote.price))) return false;
    price = patchOnly ? 0 : item ? item.price : quote.price;
    label = patchOnly ? "Roadside recovery" : item ? item.label + (corners.includes(key) ? " tyre" : "") + " renewed" : "Full service";
    const condition = conditions(f), tyreHealth = tyresFor(f);
    patch = { condition, tyreHealth };
    for (const p of item ? [item] : quote.parts) {
      if (patchOnly && (p.condition || p.key === "filter" || p.key === "oil")) continue;
      const value = patchOnly ? 25 : 100;
      if (corners.includes(p.key)) tyreHealth[p.key] = value;
      else if (p.key === "oil" || p.key === "filter") patch[p.key] = value;
      else condition[p.key] = value;
    }
    condition.tyres = tyreReading(tyreHealth);
  } else {
    const offer = swaps(ctx).get(key);
    if (!offer || offer.locked) return false;
    price = offer.price;
    label = offer.next.engine;
    patch = { swap: offer.swap || null, donors: offer.donors };
    const { swap, ...fitted } = offer.next.mods;
    parts = fitted;
  }
  if (price > S.cash || (expectedPrice !== undefined && price !== expectedPrice)) return false;
  const f = (city.fleet[S.carId] ??= {});
  Object.assign(f, patch);
  if (parts) S.parts = parts;
  S.cash -= price;
  const receipt = label + " · " + (price ? ctx.money(price) : "Free");
  record(f, receipt);
  ctx.log?.("Workshop · " + receipt);
  ctx.save();
  return true;
}

const fmt = n => round(n).toLocaleString("en-GB");
const induction = s => s.blower ? "Supercharged" : s.turbo ? "Turbo" : "Naturally aspirated";
const title = s => s.swap ? s.engine : "Original " + s.spec.layout;
const description = s => s.spec.litres.toFixed(1) + " L · " + s.spec.layout + " · " + induction(s);

// A miniature cylinder-bank diagram identifies the engine layout at a glance.
function layout(spec) {
  const banks = /^[VF]/.test(spec.layout) ? 2 : 1;
  const count = parseInt(spec.layout.slice(1), 10) / banks;
  if (!(count >= 1)) return "";
  const w = 20 * count + 10, h = 28 * banks + 8;
  const bank = y => `<g transform="translate(0,${y})">
    <rect x="1" y="1" width="${w-2}" height="24" rx="5" fill="#131318"/>
    ${Array.from({ length: count }, (_, i) => `<g transform="translate(${15+i*20},13)">
       <circle r="8"/><circle r="5" opacity=".45"/><path d="M-2 0h4M0 -2v4"/>
       <path d="M-10 -10v2m0 16v2"/>
    </g>`).join("")}</g>`;
  return `<svg class="swap-banks" aria-hidden="true" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.25">
    <path opacity=".55" d="M3 1H${w-3}M3 ${h-1}H${w-3}"/>
    ${bank(4)}${banks === 2 ? bank(32) : ""}
  </svg>`;
}

export function swapsScreen(host, ctx) {
  const id = ctx.S.carId;
  const { money } = ctx;
  let dialog, options;
  const cost = item => item.price ? money(item.price) : "Free refit";
  function render() {
    const current = stats(ctx);
    options = swaps(ctx);
    const choice = item => {
      const s = item.next;
      const delta = s.hp - current.hp;
      return `<button class="swap-choice" data-swap="${item.key}" aria-haspopup="dialog">
        <span><b>${esc(title(s))}</b><small>${esc(description(s))}</small></span>
        <span class="swap-price">${item.locked || cost(item)} <i aria-hidden="true">›</i></span>
        <span class="swap-change">${fmt(s.hp)} hp <em class="${delta > 0 ? "gain" : delta < 0 ? "loss" : ""}">${delta > 0 ? "+" : ""}${fmt(delta)} hp</em></span>
        <span class="swap-rpm">${fmt(s.redline)} rpm</span>
      </button>`;
    };
    host.innerHTML = `<main class="ct-page swaps">
      <div class="ct-row swap-car"><h2>${esc(current.name)}</h2>
        <button class="secondary" data-swap-dyno>Dyno</button></div>
      <section class="swap-current">
        <div class="ct-tag">Fitted engine</div>
        <div class="ct-row"><div><h3>${esc(title(current))}</h3>
          <span>${esc(description(current))}</span></div>${layout(current.spec)}</div>
        <div class="swap-output">
          <b>${fmt(current.hp)} <small>hp</small></b>
          <b>${fmt(current.torque)} <small>Nm</small></b>
          <b>${fmt(current.redline)} <small>rpm</small></b>
        </div>
      </section>
      <div class="ct-row"><h3>Compatible engines</h3><span class="ct-tag">Tap to compare</span></div>
      <p>Prices include fitting. Keep your original engine and refit any engine you own for free. New engine offers focus on meaningful power or power-to-weight upgrades.</p>
      <div class="swap-list">${[...options.values()].filter(x=>!x.notRecommended).map(choice).join("") || "<p>Keep the fitted engine and invest in supporting parts.</p>"}</div>
      <dialog aria-labelledby="swap-review"></dialog>
    </main>`;
    dialog = host.querySelector("dialog");
  }
  function review(item) {
    const s = item.next, current = stats(ctx);
    const balance = ctx.S.cash - item.price;
    const rows = [
      ["Power", "hp", "hp"], ["Torque", "torque", "Nm"],
      ["Rev limit", "redline", "rpm"], ["Car weight", "weight", "kg"],
    ];
    dialog.innerHTML = `<div class="ct-tag">Engine swap</div>
      <h2 id="swap-review">${esc(title(s))}</h2><b>${esc(description(s))}</b>
      <p>${esc(item.donor?.note || "Refit the original engine supplied with this car.")}</p>
      <table><thead><tr><th>Output</th><th>Now</th><th>After</th></tr></thead>
        <tbody>${rows.map(([label, key, unit]) =>
          `<tr><th>${label}</th><td>${fmt(current[key])} ${unit}</td><td>${fmt(s[key])} ${unit}</td></tr>`).join("")}
        </tbody></table>
      <p>Component wear carries over. ${item.stored.length
        ? "Incompatible parts go into storage."
        : "Your fitted upgrades carry over to the new engine."}</p>
      <div class="ct-row"><b>${balance < 0 ? "Short by" : "Cash after fitting"}</b>
        <strong class="${balance < 0 ? "loss" : ""}">${money(Math.abs(balance))}</strong></div>
      <div class="swap-actions"><button class="secondary" data-swap-cancel>Cancel</button>
        <button class="primary" data-order="${item.key}" ${balance < 0 || item.locked ? "disabled" : ""}>
          ${item.locked || (item.price ? "Fit · " + cost(item) : cost(item))}
        </button></div>`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function click(event) {
    const b = event.target.closest("button");
    if (!b || b.disabled || ctx.S.carId !== id) return;
    const d = b.dataset;
    if (d.swapDyno !== undefined) return ctx.go("dyno");
    if (d.swapCancel !== undefined) return dialog.close();
    if (options.has(d.swap)) return review(options.get(d.swap));
    if (dialog.open && options.has(d.order)) {
      b.disabled = true;
      const offer = options.get(d.order);
      const ok = workOrder(ctx, offer.key, offer.price);
      dialog.close();
      const cash = host.ownerDocument.getElementById("ct-cash");
      if (cash) cash.textContent = money(ctx.S.cash);
      render();
      host.scrollTop = 0;
      ctx.notify(ok ? title(offer.next) + " fitted." : "Offer changed. Check the new price.");
    }
  }
  render();
  host.addEventListener("click", click);
  return () => {
    if (dialog.open) dialog.close();
    host.removeEventListener("click", click);
  };
}
