import { stagedRPM, takeUp } from "./staging.js";
// Original longitudinal game calibrations, not manufacturer test figures.
// kg, drive, front mass fraction, CdA, rolling radius, final drive, ratios,
// relative torque at 0/20/40/60/80/100% of the limiter.
import { systemFor } from "./exhaust.js";
import { engineSpec } from "./engine.js";
export const chassis = {
  c2: [950,"FWD",0.62,0.658,0.293,3.77,[3.42,1.81,1.27,0.98,0.77],[0.58,0.78,0.96,1,0.93,0.76]],
  // A-code 289 four-speed and LS7 Z/28 close-ratio TR6060.
  mustang: [
    1258,
    "RWD",
    0.55,
    0.81,
    0.32,
    3.0,
    [2.78, 1.93, 1.36, 1],
    [0.48, 0.76, 0.94, 1, 0.94, 0.72],
  ],
  camaro: [
    1732,
    "RWD",
    0.53,
    0.8,
    0.333,
    3.91,
    [2.66, 1.78, 1.3, 1, 0.74, 0.5],
    [0.51, 0.78, 0.92, 1, 0.96, 0.77],
  ],
  challenger: [
    1735,
    "RWD",
    0.54,
    0.79,
    0.356,
    3.64,
    [2.84, 1.57, 1, 0.69],
    [0.41, 0.68, 0.87, 0.96, 1, 0.83],
  ],
  celica: [
    1155,
    "FWD",
    0.62,
    0.59,
    0.307,
    4.53,
    [3.17, 2.05, 1.48, 1.17, 0.92, 0.82],
    [0.32, 0.61, 0.79, 0.82, 1, 0.87],
  ],
  "350z": [
    1475,
    "RWD",
    0.53,
    0.59,
    0.337,
    3.54,
    [3.79, 2.32, 1.62, 1.27, 1, 0.79],
    [0.45, 0.72, 0.89, 1, 0.96, 0.82],
  ],
  crz: [
    1210,
    "FWD",
    0.61,
    0.59,
    0.304,
    4.29,
    [3.14, 1.87, 1.24, 0.95, 0.85, 0.69],
    [0.5, 0.92, 1, 0.96, 0.87, 0.72],
  ],
  e46: [
    1495,
    "RWD",
    0.51,
    0.61,
    0.316,
    2.93,
    [4.21, 2.49, 1.66, 1.24, 1],
    [0.45, 0.69, 0.91, 1, 0.94, 0.79],
  ],
  tt: [
    1290,
    "FWD",
    0.6,
    0.61,
    0.323,
    3.94,
    [3.36, 2.09, 1.47, 1.1, 0.87, 0.72],
    [0.39, 0.74, 0.99, 1, 0.86, 0.69],
  ],
  clk: [
    1590,
    "RWD",
    0.54,
    0.61,
    0.316,
    3.27,
    [3.59, 2.19, 1.41, 1, 0.83],
    [0.48, 0.72, 0.97, 1, 0.91, 0.75],
  ],
  rcz: [
    1297,
    "FWD",
    0.62,
    0.64,
    0.329,
    3.94,
    [3.54, 1.92, 1.32, 0.98, 0.82, 0.68],
    [0.36, 0.7, 1, 1, 0.89, 0.72],
  ],
  406: [
    1480,
    "FWD",
    0.64,
    0.65,
    0.324,
    4.18,
    [3.46, 1.87, 1.28, 0.95, 0.76],
    [0.42, 0.67, 0.9, 1, 0.95, 0.82],
  ],
  laguna: [
    1490,
    "FWD",
    0.62,
    0.64,
    0.33,
    3.89,
    [3.73, 2.05, 1.32, 0.97, 0.76, 0.63],
    [0.4, 0.76, 1, 0.97, 0.83, 0.65],
  ],
  // F56 LCI2 manual. The spread of the ratios matters to the boost curve.
  mini: [
    1205,
    "FWD",
    0.62,
    0.64,
    0.31,
    3.588,
    [3.923, 2.136, 1.393, 1.088, 0.892, 0.756],
    [0.39, 0.86, 1, 1, 0.84, 0.62],
  ],
  escort: [
    860,
    "FWD",
    0.62,
    0.69,
    0.285,
    3.82,
    [3.15, 1.91, 1.28, 0.95, 0.76],
    [0.37, 0.61, 0.84, 0.98, 1, 0.79],
  ],
  xk8: [
    1645,
    "RWD",
    0.53,
    0.72,
    0.334,
    3.06,
    [3.57, 2.2, 1.51, 1, 0.8],
    [0.42, 0.69, 0.91, 0.99, 0.98, 0.8],
  ],
  mgb: [
    991,
    "RWD",
    0.52,
    0.78,
    0.307,
    3.91,
    [3.44, 2.17, 1.38, 1],
    [0.45, 0.67, 0.92, 1, 0.89, 0.73],
  ],
  corvette: [
    1460,
    "RWD",
    0.51,
    0.57,
    0.336,
    3.42,
    [2.66, 1.78, 1.3, 1, 0.74, 0.5],
    [0.49, 0.8, 0.93, 0.99, 1, 0.84],
  ],
  r33: [
    1540,
    "AWD",
    0.56,
    0.69,
    0.325,
    4.11,
    [3.21, 1.93, 1.3, 1, 0.75],
    [0.32, 0.56, 0.9, 1, 0.9, 0.71],
  ],
  m3: [
    1655,
    "RWD",
    0.51,
    0.68,
    0.332,
    3.85,
    [4.06, 2.4, 1.58, 1.19, 1, 0.87],
    [0.33, 0.63, 0.89, 0.96, 1, 0.94],
  ],
  alpine: [
    1103,
    "RWD",
    0.44,
    0.57,
    0.321,
    3.86,
    [3.45, 2.17, 1.59, 1.2, 0.97, 0.78, 0.63],
    [0.42, 0.77, 1, 0.98, 0.82, 0.7],
  ],
  vantage: [
    1620,
    "RWD",
    0.49,
    0.66,
    0.336,
    3.91,
    [3.15, 1.95, 1.44, 1.15, 0.94, 0.77],
    [0.35, 0.66, 0.85, 0.94, 1, 0.89],
  ],
  // The newer cars use effective single-final-drive ratios where the
  // production gearbox has multiple output shafts. See FLEET.md.
  rs4: [
    1745, "AWD", 0.57, 0.76, 0.334, 3.204,
    [5, 3.2, 2.143, 1.72, 1.313, 1, 0.823, 0.64],
    [0.46, 0.8, 1, 1, 0.953, 0.769],
  ],
  trx: [
    2880, "AWD", 0.57, 1.55, 0.434, 3.55,
    [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67],
    [0.54, 0.78, 0.9, 0.96, 1, 0.915],
  ],
  rs3: [
    1570, "AWD", 0.59, 0.71, 0.319, 4.059,
    [3.56, 2.32, 1.65, 1.23, 0.96, 0.79, 0.63],
    [0.41, 0.71, 1, 1, 0.985, 0.8],
  ],
  m3touring: [
    1865, "AWD", 0.53, 0.842, 0.342, 3.15,
    [5, 3.2, 2.143, 1.72, 1.313, 1, 0.823, 0.64],
    [0.4, 0.69, 1, 1, 0.94, 0.76],
  ],
  gt3rs: [
    1450, "RWD", 0.39, 0.78, 0.353, 4.27,
    [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84],
    [0.36, 0.66, 0.79, 0.92, 1, 0.881],
  ],
  // The combined HPEV acceleration is represented by one torque curve.
  temerario: [
    1850, "AWD", 0.43, 0.77, 0.351, 4.11,
    [4.2, 2.88, 2.13, 1.68, 1.38, 1.14, 0.93, 0.74],
    [0.72, 0.91, 1, 0.99, 0.92, 0.82],
  ],
  lc500: [
    1969, "RWD", 0.52, 0.65, 0.35, 2.94,
    [4.923, 3.153, 2.349, 1.879, 1.462, 1.193, 1, 0.792, 0.64, 0.598],
    [0.42, 0.69, 0.88, 0.98, 1, 0.851],
  ],
  golfr: [
    1473, "AWD", 0.59, 0.71, 0.317, 4.167,
    [3.19, 2.19, 1.55, 1.15, 0.92, 0.73, 0.58],
    [0.37, 0.73, 1, 1, 0.985, 0.83],
  ],
  trackhawk: [
    2433, "AWD", 0.55, 1.06, 0.372, 3.7,
    [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67],
    [0.54, 0.78, 0.91, 0.97, 1, 0.928],
  ],
  f12: [
    1630, "RWD", 0.46, 0.66, 0.344, 4.38,
    [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69],
    [0.42, 0.73, 0.88, 0.99, 1, 0.866],
  ],
  // The 812's shorter gearing is approximated by a 6% final-drive change.
  "812": [
    1630, "RWD", 0.47, 0.68, 0.344, 4.645,
    [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69],
    [0.4, 0.69, 0.84, 0.95, 1, 0.879],
  ],
  v12vantage: [
    1680, "RWD", 0.51, 0.72, 0.334, 3.71,
    [3.15, 1.95, 1.44, 1.15, 0.94, 0.77],
    [0.45, 0.72, 0.89, 0.985, 1, 0.904],
  ],
};
// Peak gauge pressures in bar for the factory turbo installations. The
// shaft-speed fraction used for audio and torque stays in the 0ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“1 range.
const turboPressure = Object.freeze({ golfr: 1.7, rs3: 1.6, rs4: 1.5, m3touring: 1.7, temerario: 2.5 });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const launchControl = Object.freeze({
  red: 1.3, amber: 1.1, green: .4, perfect: .15, timeout: 2, fine: 50,
  bonus: .05, duration: 1,
});
// Time starts at the first displayed release frame. Do not round the
// reaction for judging. Both simulations use the same boundary rules.
export function launchGrade(seconds) {
  if (seconds <= launchControl.perfect + 1e-8) return "Perfect";
  if (seconds <= launchControl.green + 1e-8) return "Good";
  return seconds >= launchControl.timeout ? "Auto" : "Late";
}
export function launchFactor(perfect, seconds) {
  if (!perfect || seconds >= launchControl.duration) return 1;
  // A brief traction advantage. Taper over the final quarter second.
  return 1 + launchControl.bonus * Math.min(1, (launchControl.duration - seconds) * 4);
}
export function launchFine(balance) {
  return Math.min(launchControl.fine, Math.max(0, balance));
}
export const mile = 1609.344,
  step = 1 / 120,
  mph = 1 / 0.44704;
export const distanceFor = (tier) => (tier < 8 ? mile / 4 : mile / 2);
// Needle position (% of the strip) at the ideal upshift RPM.
export const shiftTarget = 76;
export const ladderShiftTuning = (tier, level = "normal") => {
  const advanced = clamp(tier - 4, 0, 7);
  // The target RPM stays the same. Easier levels give the driver more
  // time to react and a wider blue band, even on a low refresh rate.
  const help = level === "driver" ? 0 : level === "hard" ? .5 : 1;
  const rate = 1.1 - .1 * help + (tier * .13 + Math.max(0, tier - 3) * .05) * (1 - .45 * help);
  return {
    rate,
    // Perfect spans 8% on Rookie Normal, down to 3.44% on King Driver.
    // The wider Good zone still catches a near miss with some clutch slip.
    greenHalf: 2.6 + 1.4 * help - tier * .08,
    amberHalf: 15 + 5 * help - tier * .30,
    limiterGrace: (0.38 - advanced * 0.01) / rate,
  };
};
export function shiftGrade(progress, { greenHalf, amberHalf }) {
  if (progress >= shiftTarget - greenHalf && progress <= shiftTarget + greenHalf) return "green";
  if (progress >= shiftTarget - amberHalf && progress <= shiftTarget + amberHalf) return "amber";
  return "red";
}
// On a slow frame the needle can skip the entire band. Let the renderer
// show the centre once, then work off the remaining ticks next frame.
export function showShiftFrame(previous, d, { greenHalf }) {
  if (previous < shiftTarget - greenHalf && d.progress >= shiftTarget) {
    d.progress = shiftTarget;
    return true;
  }
  return false;
}
// These are stock donor ratings. A swap replaces the chassis engine before
// upgrades or condition are applied, including during the garage preview.
export const donorPower = Object.freeze({ k20: 315, jz: 385, ls: 472, s85: 525, red_eye: 797, hellephant: 1000 });
export function ratedPower(id, stockHp, mods = {}) {
  const {
    engine = 0,
    turbo = 0,
    intake = 0,
    exhaust = 0,
    ecu = 0,
    intercooler = 0,
    fuel = 0,
    compressor = 0, crank = 0, valvetrain = 0,
  } = mods;
  const spec = engineSpec({ id, mods });
  const gain =
    0.077 * Math.min(6, engine) +
    0.06 * turbo +
    ([0,.035,.07,.10,.13,.17][intake] || 0) +
    ([0,.01,.02,.04][crank] || 0) +
    ([0,.02,.04,.07][valvetrain] || 0) +
    // The rear trim used to be the only exhaust upgrade. Keep that
    // benefit on old builds without giving a second full exhaust bonus.
    (systemFor(id, mods.system, mods).gain || (mods.system === undefined || mods.legacyPipe === exhaust ? 0.012 * exhaust : 0)) +
    0.026 * ecu +
    0.021 * spec.header.grade +
    0.018 * fuel +
    (spec.turbo || spec.blower ? 0.023 : 0.006) * intercooler +
    ([0, 0.26, 0.22][compressor] || 0);
  const base = Object.hasOwn(donorPower, mods.swap) ? donorPower[mods.swap] : stockHp;
  const racing = engine === 8 ? 1600 : engine === 7 ? 500 : 0;
  return Math.round(base * (1 + gain) + racing);
}
function torqueAt(curve, fraction) {
  const x = clamp(fraction, 0, 1) * 5,
    i = Math.min(4, Math.floor(x));
  return curve[i] + (curve[i + 1] - curve[i]) * (x - i);
}
export function drivetrain(id, stockHp, mods = {}) {
  const [kg, axle, front, cdA, radius, finalDrive, gears, curve] = chassis[id];
  const spec = engineSpec({ id, mods }),
    hp = ratedPower(id, stockHp, mods);
  const ratio = [1, 0.94, 1.06, 1.12][mods.finalDrive || 0] * finalDrive;
  const box = mods.gearbox || 0;
  const ratios = gears.map((g, i) => ratio * g * (1 + box * 0.004 * (i - 1)));
  // The two race boxes include a long overdrive for Pro and Unlimited
  // motors. Use road speed at the fitted limiter so low-revving swaps and
  // old four-speeds can also finish the final mile events.
  if (box >= 5 && mods.engine >= 7) {
    const overdrive = spec.limit * 2 * Math.PI * radius / (60 * 250 / mph);
    if (ratios.at(-1) > overdrive) ratios.push(overdrive);
  }
  const mass =
    kg * (1 - [0, 0.025, 0.07, 0.13][mods.weight || 0]) +
    75 +
    (mods.rimSize || 0) * 3 -
    Math.min(8, (mods.wheels || 0) * 0.8) -
    ([0,14,26,48][mods.carbonPanels] || 0);
  let peak = 0;
  for (let i = 1; i <= 100; i++)
    peak = Math.max(peak, (torqueAt(curve, i / 100) * i) / 100);
  // Match peak crankshaft power to the garage rating.
  const torque = (hp * 745.7 * 60) / (2 * Math.PI * spec.limit * peak);
  return {
    id,
    hp,
    spec,
    curve,
    torque,
    axle,
    front,
    mass,
    mods,
    aero: cdA * (1 + (mods.fenders || 0) * 0.004 + (mods.spoiler || 0) * 0.001),
    radius:
      radius *
      (1 +
        0.003 * (mods.rimSize || 0) +
        [0, 0.006, -0.006, -0.012][mods.profile || 0]),
    ratios,
    efficiency: { FWD: 0.89, RWD: 0.86, AWD: 0.81 }[axle] + 0.003 * box,
    shiftDelay: 0.31 - 0.03 * box - 0.018 * (mods.clutch || 0),
    speed: 0,
    distance: 0,
    rpm: spec.idle,
    gear: 1,
    throttle: 0,
    spin: 0,
    boost: 0,
    peakBar: spec.turbo
      ? (mods.swap ? 0.72 : turboPressure[id] ?? 0.72) + 0.11 * (mods.turbo || 0) + 0.08 * (mods.ecu || 0)
      : spec.blower
        ? (spec.factoryBlower ? 0.8 : 0.48) + 0.06 * (mods.turbo || 0)
        : 0,
    pressure: 0,
    cut: false,
    launch: true,
    shift: 0,
    shiftCut: 0,
    clutchSlip: 0,
    shiftDuration: 0,
    accel: 0,
    nitrous: false,
    nitroLeft: (mods.nitrous || 0) * 1.6,
    temp: 23,
    times: {},
    clock: 0,
    over: 0,
    gate: 0,
    progress: 0,
    shaftRPM: 0,
    launchCharge: 0,
    perfectStart: false,
  };
}
export function stage(d, bars) {
  d.launchCharge = bars / 4;
  d.rpm = stagedRPM(d.spec,d.launchCharge);
  if (bars || !d.stagedRPM) d.stagedRPM = d.rpm;
  d.throttle = 0.16 + 0.5 * d.launchCharge;
  d.temp = 23 + bars * 5;
  d.boost = d.launchCharge * d.spec.staging.boost;
  d.pressure = d.boost * d.peakBar;
}
// Player shifts have a short clutch cut and progressive torque pickup.
export const playerShiftTime = (base) => clamp(0.060 + base * 0.20, 0.070, 0.129);

// Shift grade changes how strongly the clutch bites, not how long the
// engine sits almost unloaded. Rival timing is independent of this path.
export function startShiftRecovery(d, duration, base, responsive, automatic = false) {
  d.missedAutoShift = automatic;
  if (automatic) {
    d.shift = d.shiftDuration = duration;
    d.shiftCut = Math.min(duration, clamp(base * 0.48, 0.034, 0.105));
    return;
  }
  const miss = responsive ? clamp((duration - base) / 0.30, 0, 1) : 0;
  d.shiftCut = responsive ? clamp(base * 0.32, 0.026, 0.043) : duration;
  d.shift = d.shiftDuration = responsive ? base + 0.030 * miss : duration;
  d.shiftRamp = responsive ? Math.min(d.shift - d.shiftCut, 0.052 + 0.020 * miss) : 0;
  d.shiftBite = 0.77 - 0.22 * miss;
  d.shiftReturn = d.shift - d.shiftCut;
}
export function shiftDriveLoad(d) {
  if (!(d.shift > 0)) return 1;
  if (d.shiftCut > 0) return 0;
  if (d.missedAutoShift) {
    const recovery = clamp(1 - d.shift / d.shiftDuration, 0, 1);
    return 0.12 + 0.32 * recovery * recovery;
  }
  if (!(d.shiftRamp > 0)) return 1;
  const progress = clamp((d.shiftReturn - d.shift) / d.shiftRamp, 0, 1);
  return 1 - (1 - d.shiftBite) * (1 - progress) ** 2;
}
export function advanceShift(d, dt) {
  d.shift = Math.max(0, d.shift - dt);
  d.shiftCut = Math.max(0, d.shiftCut - dt);
}
export function shift(d, grade, responsive = true, automatic = false) {
  if (d.gear === d.ratios.length || d.shift > 0) return;
  d.gear++;
  const base = automatic ? Math.max(0.06, d.shiftDelay * .70)
    : responsive ? playerShiftTime(d.shiftDelay) : d.shiftDelay;
  const penalty = responsive
    ? { green: 0, amber: 0.10, red: automatic ? 0.65 : 0.30 }[grade]
    : { green: 0, amber: 0.16, red: 0.5 }[grade];
  startShiftRecovery(d, base + penalty, base, responsive, automatic);
  // An untidy shift slips the clutch under load. The gear engages straight
  // away, but acceleration suffers until the clutch bites. Missing the tap
  // entirely takes longest to recover. The timing slip needs no added fines.
  d.clutchSlip = !responsive || grade === "green" ? 0 :
    automatic ? 1 : grade === "red" ? .68 : .34;
  d.gate = d.progress = d.over = 0;
}
const speeds = [
  [60 * 0.44704, "sixty"],
  [100 * 0.44704, "hundred"],
  [130 * 0.44704, "oneThirty"],
];
const gates = [
  [mile / 8, "eighth"],
  [mile / 4, "quarter"],
  [mile / 2, "half"],
];
function timing(d, v0, x0, dt) {
  const t = d.clock,
    dv = d.speed - v0,
    dx = d.distance - x0;
  for (const [speed, name] of speeds)
    if (v0 < speed && d.speed >= speed && !d.times[name])
      d.times[name] = t + (dt * (speed - v0)) / dv;
  for (const [distance, name] of gates) {
    if (x0 >= distance || d.distance < distance) continue;
    const cross = (distance - x0) / dx;
    d.times[name] = t + dt * cross;
    d.times[name + "Trap"] = (v0 + dv * cross) * mph;
  }
}
// 120 Hz longitudinal integration. Driven axle loading is adjusted by the
// previous step's acceleration. Sliding tyres trade traction for heat.
export function advance(d, dt = step) {
  const { spec, mods: m, speed: v, distance: x } = d;
  d.launch = false;
  const gearing = d.ratios[d.gear - 1] / d.radius;
  const launchFloor =
    spec.idle + (spec.limit - spec.idle) * (0.135 + 0.315 * d.launchCharge);
  d.shaftRPM = (v * gearing * 60) / (2 * Math.PI);
  const locked = Math.max(d.shaftRPM, d.gear === 1 ? launchFloor : spec.idle);
  const shifting = d.shift > 0;
  const shiftLoad = shiftDriveLoad(d);
  advanceShift(d, dt);
  d.cut = !shifting && d.shaftRPM >= spec.limit;
  d.over = d.cut || d.over > 0 ? d.over + dt : 0;
  d.rpm = Math.round(
    clamp(
      shifting
        ? d.rpm + (locked - d.rpm) * Math.min(1, dt / 0.057)
        : locked * (1 + d.spin * 0.18),
      spec.idle,
      spec.limit,
    ),
  );
  const fraction = d.rpm / spec.limit;
  d.throttle = shifting ? shiftLoad : d.cut ? 0.04 : 1;
  const spool = spec.turbo
    ? shifting && m.ecu === 3
      ? 0.82
      : d.throttle * clamp((fraction - 0.18) * 3.4, 0, 1)
    : spec.blower
      ? fraction * d.throttle
      : 0;
  const lag = spec.turbo
    ? 0.32 +
      0.018 * (m.turbo || 0) -
      0.025 * spec.header.grade -
      0.03 * (m.ecu || 0)
    : 0.045;
  d.boost += (spool - d.boost) * Math.min(1, dt / lag);
  d.pressure = d.boost * d.peakBar;
  d.nitrous =
    d.nitroLeft > 0 && d.gear >= 2 && d.throttle === 1 && d.spin < 0.3;
  if (d.nitrous) d.nitroLeft = Math.max(0, d.nitroLeft - dt);
  const pressureLoss = spec.turbo ? 0.33 : spec.blower ? 0.13 : 0;
  const induction = 1 - (1 - d.boost) * pressureLoss;
  const nitro = d.nitrous ? 1 + 0.072 * m.nitrous : 1;
  const drive =
    d.torque *
    torqueAt(d.curve, fraction) *
    d.throttle *
    gearing *
    d.efficiency *
    induction *
    nitro;
  const launchAid = m.launch || 0;
  const transfer =
    clamp(d.accel / 9.81, -0.35, 1.6) * (0.192 - 0.004 * (m.suspension || 0));
  const loaded =
    d.axle === "AWD"
      ? 0.96
      : d.axle === "FWD"
        ? d.front - transfer
        : 1 - d.front + transfer;
  const grip =
    (1.102 +
      [0, 0.08, 0.15, 0.25, 0.34, 0.45][m.tyres || 0] +
      0.022 * (m.differential || 0) +
      0.006 * (m.fitment || 0) -
      0.01 * (m.camber || 0)) *
    (1 - 0.0023 * Math.abs(58 - d.temp)) *
    (0.95 + 0.008 * (m.suspension || 0) + 0.012 * launchAid);
  const limit = Math.max(0.16, loaded) * grip * d.mass * 9.81;
  const slip = clamp((drive / limit - 1) * 0.87, 0, 1) * (1 - 0.32 * launchAid);
  d.spin += (slip - d.spin) * Math.min(1, dt / 0.08);
  d.temp = clamp(
    d.temp + dt * (13 * d.spin + 0.017 * v - 0.04 * (d.temp - 23)),
    23,
    120,
  );
  const resistance = 0.5 * 1.225 * d.aero * v * v + 0.013 * d.mass * 9.81;
  const force = Math.min(
    drive,
    limit * (1 - (0.22 - 0.15 * d.launchCharge) * d.spin),
  );
  const delivered = force * (1 - d.clutchSlip);
  if (d.clutchSlip && !shifting)
    d.clutchSlip = Math.max(0, d.clutchSlip - dt * (d.missedAutoShift ? .85 : 1.35));
  d.accel = (delivered * launchFactor(d.perfectStart, d.clock) - resistance) / (d.mass * 1.04);
  d.speed = Math.max(0, v + d.accel * dt);
  d.distance = x + (v + d.speed) * 0.5 * dt;
  timing(d, v, x, dt);
  d.clock += dt;
  // Shift indication tracks wheel speed, independent of display refresh.
  if (!shifting && d.gear < d.ratios.length) {
    const near = spec.limit * 0.955;
    if (
      !d.gate &&
      d.shaftRPM > 0 &&
      d.shaftRPM + Math.max(0.1, d.accel) * gearing * 9.55 * 1.15 >= near
    )
      d.gate = Math.min(d.shaftRPM, near - 0.025 * spec.limit);
    if (d.gate) {
      // Compress the approach and overrun around the same ideal shaft RPM.
      // Only manual ladder cars carry a rate. The opponent keeps its tune.
      const position = shiftTarget * (d.shaftRPM - d.gate) / (near - d.gate) + d.over * 60;
      d.progress = clamp(shiftTarget + (position - shiftTarget) * (d.shiftRate || 1), 0, 100);
    }
  }
}

// The ladder races fixed builds on the same physics as the player. No rubber-banding.
const rivalTunes = [
  // Engine, tyres, gearbox, flow, reaction, clutch, weight, nitrous, launch, diff, intake, induction, extras
  [5, 1, 1, 1, .275, 0, 0, 0, 0, 0, 0, 0], // TT
  [2, 3, 1, 6, .250, 1, 1, 0, 0, 1, 0, 0], // Challenger
  [4, 3, 3, 4, .225, 1, 1, 0, 1, 1, 0, 0], // 330Ci
  [6, 4, 3, 2, .200, 1, 2, 0, 1, 1, 0, 0], // Mustang
  [4, 5, 4, 6, .190, 1, 2, 0, 1, 1, 0, 0], // 350Z
  [1, 5, 4, 4, .180, 2, 2, 0, 2, 2, 0, 0], // Z/28
  [6, 5, 5, 2, .170, 2, 2, 1, 2, 2, 0, 0], // RS 3
  [6, 5, 5, 6, .160, 2, 3, 3, 2, 3, 2, 1], // M3
  [6, 5, 6, 6, .150, 3, 3, 3, 2, 3, 2, 1, { ecu: 3, fuel: 3, intercooler: 3, suspension: 7 }], // Skyline
  [5, 5, 6, 6, .140, 3, 2, 3, 2, 3, 2, 2, { ecu: 1, fuel: 1, intercooler: 1, suspension: 7 }], // Trackhawk
  [6, 5, 6, 6, .130, 3, 3, 3, 2, 3, 2, 1, { ecu: 3, fuel: 3, intercooler: 3, suspension: 7 }], // M3 Touring
  [5, 4, 4, 6, .120, 3, 1, 1, 1, 3, 2, 1, { ecu: 3, fuel: 3, intercooler: 3, suspension: 7 }], // Temerario
];
// Each difficulty gets an authored competition tune in the same car.
// The race and the printed target still share identical physical builds;
// the opponent never scales to the player's power or changes mid-race.
const halfMileRivals = [
  {
    hard: {engine:7, weight:1, nitrous:1, turbo:3, ecu:1, gearbox:5, suspension:3},
    driver: {engine:8, tyres:4, weight:2, gearbox:5, ecu:1, nitrous:1, launch:1, suspension:5}
  },
  {
    hard: {engine:7, weight:2, nitrous:2, gearbox:5, ecu:2, fuel:3, intercooler:3},
    driver: {engine:8, weight:3, ecu:3, fuel:3, intercooler:3}
  },
  {
    hard: {engine:7},
    driver: {engine:8, weight:3, ecu:3, nitrous:3, gearbox:6, intake:3, carbonPanels:2, rods:2, block:2, crank:2, valvetrain:2}
  },
  {
    hard: {engine:6, tyres:5, weight:3, launch:2, nitrous:3, gearbox:6},
    driver: {engine:8, tyres:5, weight:3, launch:2, nitrous:3, gearbox:6, intake:5, carbonPanels:3, rods:3, block:3, crank:3, valvetrain:3}
  }
];
// Group opening rivals by the player's factory car, never by fitted parts.
// Each bracket is a fixed rival build. Tuning your car keeps its full gain.
const rookieClasses = {
  escort: "street", challenger: "street",
  celica: "sport", mini: "sport", tt: "sport", e46: "sport",
  camaro: "muscle",
};
// Engine, tyres and airflow. Converge gradually by Nitro so slower
// starters don't hit a sudden jump when they reach Torque.
const starterRivals = {
  street: [[0,0,0],[0,2,3],[1,1,0],[3,1,0],[2,3,3],[6,1,4],[6,0,0]],
  sport: [[3,0,1],[4,0,4],[3,3,2],[6,2,6],[4,5,4],[3,4,2],[6,4,0]],
  muscle: [[6,5,3],[7,2,6],[6,5,6],[6,5,6],[8,4,0],[6,4,4]],
};
export function rivalBuild(tier, id, stockHp, level = "normal", playerId) {
  const [engine, tyres, gearbox, turbo, reaction, clutch, weight, nitrous,
    launch, differential, intake, compressor, extras] = rivalTunes[tier];
  const group = rookieClasses[playerId];
  const [motor, grip, flow] = starterRivals[group]?.[tier] || [engine, tyres, turbo];
  const d = drivetrain(id, stockHp, { engine:motor, tyres:grip, gearbox, turbo:flow, clutch,
    weight, nitrous, launch, differential, intake, compressor, ...extras, ...halfMileRivals[tier-8]?.[level] });
  stage(d, 4);
  // Keep each rival's physical build intact. Their launch and clutch
  // speed vary by difficulty in both the target calculation and live race.
  d.reaction = level === "driver" && tier >= 8 ? [.075,.125,.075,.050][tier-8]
    : reaction + (level === "driver" ? 0 : level === "hard" ? .15 : .42);
  d.shiftDelay += level === "driver" ? 0 : level === "hard" ? .10 : .24;
  if (tier === 0 && group === "street" && level !== "driver") {
    d.reaction += level === "normal" ? .20 : .12;
    d.shiftDelay += .10;
  }
  d.grade = "green";
  d.perfectStart = launchGrade(d.reaction) === "Perfect";
  return d;
}
// Keep audio off the timing state. The opponent stops simulating at the
// beam, but can still be heard lifting and rolling away as the player finishes.
// d.temp is tyre heat here, so it must never drive engine-temperature effects.
export function stripTelemetry(d, coast = 0) {
  const rolling = Math.exp(-0.14 * coast);
  return {
    rpm: Math.max(d.spec.idle, takeUp(d.spec,d.stagedRPM,d.rpm,d.clock) * rolling),
    throttle: coast || d.shiftCut > 0 ? 0 : d.throttle,
    cut: !coast && d.cut,
    gear: d.gear,
    shift: coast ? 0 : d.shift,
    shiftCut: coast ? 0 : d.shiftCut,
    speed: d.speed * rolling,
    distance: d.distance + d.speed * (1 - rolling) / 0.14,
    spin: coast ? 0 : d.spin,
    boost: coast ? 0 : d.boost,
    pressure: coast ? 0 : d.pressure,
    nitrous: !coast && d.nitrous,
    launch: d.launch && !coast,
    staged: d.launch && !coast,
    launchCharge: d.launchCharge,
    // Charge persists through first gear for traction, but the two-step
    // limiter must stop the instant the clutch takes up.
    launchControl: d.launch && !coast && d.launchCharge >= .99,
  };
}
export function rivalStep(d) {
  if (d.progress >= (d.grade === "red" ? 95 : shiftTarget)) shift(d, d.grade, false);
  advance(d);
}
