// Pure deterministic race checks. The browser drives the same step and act
// methods. No timers, network calls, or changes to the user's current game.
import assert from "node:assert/strict";
import { simulation, forecast } from "../modes.js";
import { eventsFor } from "../world.js";
import { stats, wear, workOrder } from "../engineering.js";
import { drivetrain } from "../physics.js";

const parts = {
  engine: 8, gearbox: 6, turbo: 6, differential: 3, suspension: 6, brakes: 7,
  clutch: 3, compressor: 1, weight: 3, fuel: 3, manifold: 3, ecu: 3, launch: 2,
  intercooler: 3, tyres: 5,
};
const id = "350z";
const city = {
  unlocked: 7, records: {}, bosses: {}, fleet: { [id]: {} },
  xp: 80000, sportStart: true, series: {},
};
const ctx = {
  S: { carId: id, cash: 3000, parts }, city,
  base: () => drivetrain(id, 276, parts),
  getCar: key => [key, "", key, 0, 276],
  build: () => ({ parts }),
  money: String, save() {},
};
function drive(s, event, choice = "push", roll = .73, dt = .25) {
  const sim = simulation(s, event, () => roll);
  let issues = 0;
  for (let n = 0; !sim.result && n < 50000; n++) {
    if (sim.issue) {
      issues++;
      assert(sim.act(choice), event.mode + " should accept " + choice);
    }
    const old = sim.progress, rival = sim.rival;
    sim.step(dt);
    assert(sim.progress >= old && sim.progress <= 1);
    assert(sim.rival >= rival && sim.rival <= 1);
    for (const key of ["elapsed", "rpm", "rivalRpm", "mph", "rivalMph", "gear", "rivalGear", "turn", "gap", "risk"])
      assert(Number.isFinite(sim[key]), key);
  }
  assert(sim.result, event.mode + " never finished");
  const answer = structuredClone(sim.result);
  sim.step(120);
  assert(!sim.act("retire"));
  assert.deepEqual(sim.result, answer);
  return { ...answer, issues };
}

// Eight calendars, all three rounds of every best-of-three championship,
// pink slips and all three weather rotations of the post-game title tour.
const seen = new Set(), wins = new Set();
let count = 0;
for (let district = 0; district < 8; district++) city.bosses[district] = true;
for (let district = 0; district < 8; district++) {
  const field = eventsFor(ctx, district).slice(0, 14);
  for (const losses of [0, 1]) {
    city.series[district] = { wins: 1, losses };
    field.push(eventsFor(ctx, district)[13]);
  }
  for (const season of [1, 2, 3]) {
    city.defence = { season };
    field.push(eventsFor(ctx, district)[14]);
  }
  for (const event of field) {
    parts.tyres = ["rain","heavy","snow"].includes(event.weather) ? 2 : 5;
    const s = stats(ctx, id, event.weather);
    const f = forecast(s, event);
    assert(f.chance >= 0 && f.chance <= 1);
    assert(f.risk >= 0 && f.risk <= 1);
    assert(f.estimate > 0 && f.target > 0);
    assert.equal(f.unit, event.mode === "trap" ? "mph" : event.mode === "drift" ? "pts" : "s");
    const r = drive(s, event);
    assert(!r.dnf && r.time > 0 && r.speed > 0 && r.issues > 0);
    if (event.mode === "endurance") assert.equal(r.issues, 3);
    if (event.mode === "drift") assert(r.score > 0);
    if (event.mode === "roll") assert.equal(simulation(s, event).mph, event.from);
    seen.add(event.mode);
    if (r.win) wins.add(event.mode);
    count++;
  }
}
assert.equal(seen.size, 12);
assert.deepEqual(seen, wins);
assert.equal(count, 152);
console.log(count + " career starts completed. All twelve disciplines are winnable.");

// The race is genuinely paused at the decision, even across long frames.
// A driver can back off at any point without changing the rival's build.
const build = { hp: 230, drive: "RWD", weight: 1200, grip: 1.25 };
const close = { mode: "drag", hp: 370, opponentTier: 3 };
const sim = simulation(build, close, () => .5);
assert(sim.act("safe") && sim.power < 1);
assert(sim.act("full") && sim.power === 1);
sim.step(90);
const time = sim.elapsed;
assert(sim.issue && sim.progress > .2 && sim.progress < .8);
assert(!sim.issue.choices.some(c => /boost/i.test(c.label)));
assert(!sim.act("full"));
assert(!sim.act("invalid"));
sim.step(1000);
assert.equal(sim.elapsed, time);
assert(sim.act("retire"));
assert(sim.result.dnf && !sim.result.win && sim.result.time === time);
const fast = drive(build, close, "push", .5);
const safe = drive(build, close, "ease", .5);
assert(fast.win && !safe.win && safe.time > fast.time);
assert(!fast.conserved && safe.conserved);
for (const key of Object.keys(fast.condition)) {
  assert(safe.condition[key] > fast.condition[key]);
  assert(sim.result.condition[key] > fast.condition[key]);
}
const boosted = simulation({ ...build, turbo: true }, close, () => .5);
boosted.step(400);
assert(boosted.issue.choices.some(c => /boost/i.test(c.label)));

// Running through a driveline fault can break the part. Pit repairs cannot
// revive a mechanically retired car or re-enter a race that's already over.
for (const [key, reason] of [["shafts", /broken driveshaft/i], ["clutch", /distorted clutch/i]]) {
  const tired = { ...build, condition: { [key]: 15 } };
  const risk = forecast(tired, close).risk;
  assert(risk > forecast(build, close).risk);
  const event = simulation(tired, close, () => .2);
  event.step(30);
  assert(!event.issue.choices.some(c => c.id === "repair"));
  assert(!event.act("repair"));
  const fail = drive(tired, close, "push", .2);
  assert(fail.dnf && !fail.win && fail.incident.key === key);
  assert.match(fail.reason, reason);
  assert.equal(fail.condition[key], 0);
  const longFrame = drive(tired, close, "push", .2, 90);
  assert(Math.abs(longFrame.time - fail.time) < 1e-7);
  assert.deepEqual(longFrame.condition, fail.condition);
  assert(fail.time < fast.time);
  assert.equal(tired.condition[key], 15);
  const finish = drive(tired, close, "ease", .2);
  assert(!finish.dnf && finish.condition[key] > 0);
  // Switching to full immediately after the warning still incurs the risk.
  event.act("ease");
  assert(event.risk < risk);
  event.act("full");
  event.step(90);
  assert(event.result.dnf);
  wear(ctx, close, fail);
  assert.deepEqual(stats(ctx).condition, fail.condition);
  assert(simulation(stats(ctx), close).result.dnf);
  assert(workOrder(ctx, "service"));
  assert.equal(stats(ctx).condition[key], 100);
}

// The clock and rival keep moving while the driver is off the road.
for (const key of ["tyres", "engine", "radiator"]) {
  const damaged = { ...build, condition: { [key]: 54 } };
  const pit = simulation(damaged, close, () => .5);
  pit.step(50);
  assert(pit.act("repair"));
  assert.equal(pit.risk, 0);
  const { rival, progress, stop } = pit;
  assert(stop >= 5);
  pit.step(1);
  assert(pit.progress === progress && pit.rival > rival && pit.stop < stop);
  assert(!pit.act("full"));
  pit.step(60);
  const ignored = drive(damaged, close, "push", .5);
  assert(pit.result.repaired && !pit.result.dnf);
  assert(pit.result.time > ignored.time + stop);
  assert(pit.result.condition[key] > damaged.condition[key]);
  assert(pit.result.condition[key] > ignored.condition[key]);
  const quit = simulation(damaged, close, () => .5);
  quit.step(50);
  quit.act("repair");
  quit.step(1);
  quit.act("retire");
  assert(!quit.result.repaired && quit.result.condition[key] <= damaged.condition[key]);
}

for (const mode of ["sprint", "mile", "circuit", "endurance", "drift"]) {
  const e = { mode, hp: 260, weather: "rain" };
  const a = drive(build, e, "push", .87, .05);
  const b = drive(build, e, "push", .87, 90);
  assert(Math.abs(a.time - b.time) < 1e-7);
  assert.deepEqual(a.condition, b.condition);
  assert.equal(a.win, b.win);
}
console.log("Pace, boost, repair time, DNF, retirement, per-car wear and frame-rate independence passed.");
