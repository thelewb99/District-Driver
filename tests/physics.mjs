// Run with Node 22+. CPU-only reproducible timing and balance tests.
import assert from "node:assert/strict";
import {
  advance,
  chassis,
  distanceFor,
  drivetrain,
  mile,
  ratedPower,
  rivalBuild,
  rivalStep,
  shift,
  stage,
} from "../physics.js";

const stock = {
  c2: 75,
  mustang: 225,
  camaro: 505,
  challenger: 250,
  celica: 189,
  "350z": 276,
  crz: 130,
  e46: 231,
  tt: 200,
  clk: 218,
  rcz: 200,
  406: 210,
  laguna: 205,
  mini: 178,
  escort: 105,
  xk8: 290,
  mgb: 95,
  corvette: 430,
  r33: 280,
  m3: 414,
  alpine: 252,
  vantage: 380,
  rs4: 444, trx: 702, rs3: 401, m3touring: 503, gt3rs: 518, temerario: 907,
  lc500: 471, golfr: 328, trackhawk: 707, f12: 730, "812": 789, v12vantage: 510,
};
// Stock carousel, dyno and meet profiles must describe the same engine.
for (const [id, mass, axle, gears, redline, engine] of [
  ["mustang", 1333, "RWD", 4, 5500, "4.7 L V8"],
  ["camaro", 1807, "RWD", 6, 7000, "7.0 L V8"],
  ["mini", 1280, "FWD", 6, 6750, "2.0 L I4 Turbo"],
  ["escort", 935, "FWD", 5, 6500, "1.6 L I4"],
  ["rs4", 1820, "AWD", 8, 6800, "2.9 L V6 Twin Turbo"],
  ["trx", 2955, "AWD", 8, 6200, "6.2 L V8 SC"],
  ["rs3", 1645, "AWD", 7, 7100, "2.5 L I5 Turbo"],
  ["m3touring", 1940, "AWD", 8, 7200, "3.0 L I6 Twin Turbo"],
  ["gt3rs", 1525, "RWD", 7, 9000, "4.0 L F6"],
  ["temerario", 1925, "AWD", 8, 10000, "4.0 L V8 Twin Turbo Hybrid"],
  ["lc500", 2044, "RWD", 10, 7300, "5.0 L V8"],
  ["golfr", 1548, "AWD", 7, 6700, "2.0 L I4 Turbo"],
  ["trackhawk", 2508, "AWD", 8, 6200, "6.2 L V8 SC"],
  ["f12", 1705, "RWD", 7, 8700, "6.3 L V12"],
  ["812", 1705, "RWD", 7, 8900, "6.5 L V12"],
  ["v12vantage", 1755, "RWD", 6, 7050, "6.0 L V12"],
]) {
  const d = drivetrain(id, stock[id]);
  assert.deepEqual(
    [d.mass, d.axle, d.ratios.length, d.spec.limit, d.spec.label],
    [mass, axle, gears, redline, engine], id,
  );
}
const built = { engine: 6, turbo: 6, gearbox: 6, intake: 2, tyres: 5 };
for (const [id, torque, bar] of [
  ["golfr", 420, 1.7], ["rs3", 500, 1.6], ["rs4", 600, 1.5],
  ["lc500", 540, 0], ["m3touring", 650, 1.7], ["gt3rs", 465, 0],
  ["trx", 881, 0.8], ["trackhawk", 875, 0.8], ["temerario", 788, 2.5],
  ["v12vantage", 570, 0], ["f12", 690, 0], ["812", 718, 0],
]) {
  const stockCar = drivetrain(id, stock[id]);
  assert.equal(Math.round(stockCar.torque), torque, id);
  assert.equal(stockCar.peakBar, bar, id);
  const swapped = drivetrain(id, stock[id], {swap:"jz"});
  assert.equal(swapped.peakBar, .72);
  assert(swapped.spec.twins && !swapped.spec.blower);
  assert.equal(drivetrain(id, stock[id], {swap:"ls"}).peakBar, 0);
}
function timeTrial(id, mods = {}, crowd = false, miss = false) {
  const d = drivetrain(id, stock[id], mods, crowd);
  stage(d, miss ? 0 : 4);
  let sprayed = false,
    spun = false;
  while (d.clock < 45 && !d.times.half) {
    if (d.progress >= (miss ? 100 : 76)) shift(d, miss ? "red" : "green");
    advance(d);
    assert(d.rpm <= d.spec.limit && d.rpm >= d.spec.idle);
    assert(d.speed >= 0 && d.distance >= 0);
    sprayed ||= d.nitrous;
    spun ||= d.spin > 0.12;
  }
  const t = d.times;
  assert(t.eighth < t.quarter && t.quarter < t.half && t.sixty < t.quarter, id);
  assert(t.quarterTrap > 60 && t.halfTrap >= t.quarterTrap, id);
  return { ...t, sprayed, spun };
}
assert.deepEqual(Object.keys(chassis), Object.keys(stock));
for (const [id, hp] of Object.entries(stock)) {
  assert.equal(ratedPower(id, hp), hp);
  const basic = timeTrial(id);
  assert(basic.quarter < (id==="c2" ? 21 : 17.5));
  assert(timeTrial(id, built).half < basic.half);
  assert(timeTrial(id, {}, false, true).quarter > basic.quarter);
  assert(timeTrial(id, { ...built, nitrous: 3 }).sprayed);
}
const tests = [
  ["clutch", 3],
  ["finalDrive", 1],
  ["launch", 2],
  ["ecu", 3],
  ["compressor", 1],
  ["compressor", 2],
  ["intake", 2],
  ["nitrous", 3],
  ["manifold", 3],
  ["fuel", 3],
  ["intercooler", 3],
  ["weight", 3],
  ["suspension", 7],
  ["tyres", 5],
  ["differential", 3],
  ["gearbox", 6],
];
const base = timeTrial("celica");
assert.equal(timeTrial("celica", {}, true).quarter, base.quarter, "A legacy C2 crowd boost cannot improve launch times");
assert(timeTrial("celica", built).spun);
for (const [key, n] of tests)
  assert.notEqual(timeTrial("celica", { [key]: n }).half, base.half, key);
const bots =
  "celica mini e46 mustang 350z camaro challenger m3 r33 corvette alpine vantage".split(
    " ",
  );
let prev = Infinity,
  king = 0;
for (const [tier, id] of bots.entries()) {
  const d = rivalBuild(tier, id, stock[id]);
  while (d.distance < distanceFor(tier) && d.clock < 45) rivalStep(d);
  assert(d.distance >= distanceFor(tier));
  const split = distanceFor(tier) === mile / 4 ? "quarter" : "half";
  const finish = d.times[split] + d.reaction;
  if (tier !== 8) assert(finish < prev, [tier, finish, prev]);
  prev = king = finish;
}
assert(timeTrial("celica", built).half > king);
assert(timeTrial("350z", { engine: 8, gearbox: 6, tyres: 5, differential: 3,
  launch: 2, weight: 3, clutch: 3 }).half + 0.25 < king);
assert(timeTrial("celica").half > king);
console.log(
  "Passed", Object.keys(stock).length, "drivetrain profiles, strip gate interpolation, 16 build changes and 12 rival times",
);
