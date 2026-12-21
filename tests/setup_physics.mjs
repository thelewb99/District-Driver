// Compare actual six-driver runs and forecasts on the same street courses.
import assert from "node:assert/strict";
import { simulation, forecast } from "../modes.js";
import { stats, standardSetup } from "../engineering.js";
import { eventsFor } from "../world.js";
import { drivetrain } from "../physics.js";

function garage(id, hp) {
  const parts = {};
  return {
    S: { carId: id, cash: 5000, parts },
    city: { unlocked: 7, records: {}, bosses: {}, fleet: { [id]: {} }, xp: 80000, series: {} },
    base: () => drivetrain(id, hp, parts),
    getCar: key => [key, "", key, 0, hp],
    build: () => ({ parts }),
  };
}
const z = garage("350z", 276), skyline = garage("r33", 276), celica = garage("celica", 189);
const [launch, street, , , , wet, circuit, , , , drift] = eventsFor(z, 0);
const build = (ctx, event, setup) => ({
  ...stats(ctx, ctx.S.carId, event.weather), setup: { ...standardSetup, ...setup },
});
function run(s, e, action = "push", dt = 500) {
  // Draw the median field. Both setups must face exactly the same rivals.
  const sim = simulation(s, e, () => .5);
  for (let i = 0; !sim.result && i < 5000; i++) {
    if (sim.issue) assert(sim.act(action));
    sim.step(dt);
  }
  assert(sim.result && !sim.result.dnf);
  assert.equal(sim.result.standings.length, 6);
  assert.equal(sim.result.progress, 1);
  return sim.result;
}
const rivals = r => r.standings.filter(d => d.id).map(d => [d.id, d.time, d.value]);
function faster(ctx, event, expected, other) {
  const a = build(ctx, event, expected), b = build(ctx, event, other);
  const fa = forecast(a, event), fb = forecast(b, event);
  assert.equal(fa.target, fb.target);
  assert(fa.estimate < fb.estimate);
  const ra = run(a, event), rb = run(b, event);
  assert(ra.time < rb.time);
  assert.deepEqual(rivals(ra), rivals(rb));
  return [ra, rb];
}

const original = build(z, circuit);
// The first preview must never cache a benchmark that has already been
// scaled for this driver. Previewing the car twice must give the same odds.
const card = forecast(original, circuit);
assert.deepEqual(forecast(original, circuit), card);
const legacy = { ...original };
for (const key of ["setup", "oil", "filter"]) delete legacy[key];
assert.deepEqual(forecast(original, circuit), forecast(legacy, circuit));
assert.deepEqual(run(original, circuit), run(legacy, circuit));

faster(z, launch, {camber: 0}, {camber: -3});
const [negative, flat] = faster(z, circuit, {camber: -3}, {camber: 0});
assert(negative.condition.tyres < flat.condition.tyres);
faster(z, circuit, {height: -20}, {height: 20});
faster(z, street, {height: 20}, {height: -20});
faster(z, launch, {rear: 40}, {rear: 0});
faster(z, wet, {rear: 0}, {rear: 40});
faster(celica, launch, {rear: 0}, {rear: 40});
faster(skyline, launch, {split: 30}, {split: 70});
faster(skyline, wet, {split: 70}, {split: 30});
for (const ctx of [z, celica]) {
  assert.deepEqual(run(build(ctx, launch, {split: 30}), launch),
    run(build(ctx, launch, {split: 70}), launch));
}
const slide = build(skyline, drift, {split: 30});
const stable = build(skyline, drift, {split: 70});
assert(forecast(slide, drift).estimate > forecast(stable, drift).estimate);
assert(run(slide, drift).score > run(stable, drift).score);

// Demonstrate a position change with the same competitors and decisions.
const close = { ...circuit, level: 2, opponentTier: 1, hp: 260 };
const [win, loss] = faster(z, close, {camber: -3, height: -20}, {});
assert(win.win && !loss.win);
console.log("Launch, cornering, clearance, rear width, drift, AWD split and race result passed.");

const clean = run(original, circuit);
for (const key of ["filter", "oil", "engine", "clutch", "radiator", "shafts", "tyres"]) {
  const worn = ["filter", "oil"].includes(key)
    ? { ...original, [key]: 40 }
    : { ...original, condition: { ...original.condition, [key]: 40 } };
  const result = run(worn, circuit);
  assert(forecast(worn, circuit).estimate > forecast(original, circuit).estimate, key);
  assert(result.time > clean.time, key);
  if (key === "oil") {
    assert(forecast(worn, circuit).risk > forecast(original, circuit).risk);
    assert(result.condition.engine < clean.condition.engine);
  }
}
const due = simulation({...original, oil: 10}, circuit, () => .8);
due.step(500);
assert.match(due.issue.title, /oil/i);
assert(due.act("repair"));
const punctureCar = garage("350z", 276);
const fleet = punctureCar.city.fleet["350z"];
fleet.condition = {tyres: 80};
const tread = stats(punctureCar);
fleet.tyreHealth = {fl: 100, fr: 100, rl: 20, rr: 100};
const wornWheel = stats(punctureCar);
assert.equal(wornWheel.condition.tyres, tread.condition.tyres);
assert.equal(wornWheel.weakestTyre, 20);
assert(forecast(wornWheel, circuit).risk > forecast(tread, circuit).risk);
const puncture = simulation(wornWheel, circuit, () => .8);
puncture.step(500);
assert.match(puncture.issue.text, /Weakest tyre/);
const risk = puncture.risk;
assert(puncture.act("repair"));
puncture.step(500);
assert(puncture.condition.tyres > tread.condition.tyres);
assert(puncture.risk < risk);
const blowout = simulation(wornWheel, circuit, () => .1);
blowout.step(500);
assert(blowout.act("push"));
blowout.step(500);
assert(blowout.result.dnf && blowout.result.condition.tyres === 0);
assert(blowout.result.progress > 0 && blowout.result.progress < 1);
const early = simulation(original, circuit);
assert(early.act("retire"));
assert.equal(early.result.progress, 0);
assert.equal(early.result.reduced, 0);
const safe = run(slide, drift, "ease"), stepped = run(slide, drift, "ease", .05);
assert(safe.reduced > 0 && safe.reduced < 1);
assert(Math.abs(safe.reduced - stepped.reduced) < 1e-8);
assert(Math.abs(safe.time - stepped.time) < 1e-8);
assert.deepEqual(safe.condition, stepped.condition);
console.log("Service life, oil pressure, retirement and reduced-power distance passed.");
