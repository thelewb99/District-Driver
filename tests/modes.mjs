// Pure deterministic race checks. The browser drives the same step and act
// methods. No timers, network calls, or changes to the user's current game.
import assert from "node:assert/strict";
import { simulation, forecast, gridRoster } from "../modes.js";
import { streetRoute } from "../street-route.js";
import { eventsFor } from "../world.js";
import { stats, wear, workOrder } from "../engineering.js";
import { drivetrain } from "../physics.js";
import { suggestFit } from "../race-fit.js";
import { manage } from "./strategy.mjs";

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
  const route = streetRoute(event);
  assert.equal(sim.total, route.total);
  assert.equal(sim.laps, route.laps);
  assert.deepEqual(sim.racers.map(({id,name,car,colour}) => ({id,name,car,colour})), gridRoster(event, s.id));
  assert.equal(new Set(sim.racers.map(d => d.name)).size, 6);
  assert.equal(new Set(sim.racers.slice(1).map(d => d.car)).size, 5);
  const distance = Array(6).fill(0);
  let issues = 0;
  for (let n = 0; !sim.result && n < 50000; n++) {
    if (sim.issue) {
      issues++;
      const action = typeof choice === "function" ? choice(sim) : choice;
      assert(sim.act(action), event.mode + " should accept " + action);
    }
    const old = sim.progress, rival = sim.rival;
    // Drift needs deliberate player inputs. Drive every test by the same
    // fixed human-scale control cadence, rather than auto-awarding points.
    if (sim.drift) {
      const d=sim.drift, a=Math.abs(d.angle);
      sim.setDrift((d.zone || d.cue==="PREPARE") && (a<.49 || d.held && a<.66));
    }
    sim.step(sim.drift ? .045*sim.rate : dt);
    assert(sim.progress >= old && sim.progress <= 1);
    assert(sim.rival >= rival && sim.rival <= 1);
    assert.equal(sim.place, sim.racers[0].place);
    let places = 0;
    for (const driver of sim.racers) {
      assert(driver.progress >= distance[driver.id] && driver.progress <= 1);
      assert(Number.isFinite(driver.gap) && driver.gap >= 0);
      distance[driver.id] = driver.progress;
      places |= 1 << driver.place;
    }
    assert.equal(places, 0b1111110);
    for (const key of ["elapsed", "rpm", "rivalRpm", "mph", "rivalMph", "gear", "rivalGear", "turn", "gap", "risk", "stress"])
      assert(Number.isFinite(sim[key]), key);
  }
  assert(sim.result, event.mode + " never finished");
  const answer = structuredClone(sim.result);
  const {standings, place, win, dnf, unit} = answer;
  assert.equal(standings.length, 6);
  assert.equal(standings[place - 1].id, 0);
  assert.equal(win, place === 1);
  if (dnf) assert.equal(place, 6);
  for (const [i, driver] of standings.entries()) {
    assert.equal(driver.place, i + 1);
    assert.equal(driver.finished, driver.id !== 0 || !dnf);
    assert.equal(driver.gap, Math.abs(driver.value - standings[0].value));
    if (driver.finished && i > 0)
      assert((driver.value - standings[i - 1].value) * (unit === "s" ? 1 : -1) >= 0);
  }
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
    // Also check each event with a legal build, including the capped
    // races. Give the same 350Z the same rivals and prepare its chassis.
    const fitted = { ...parts, nitrous: 3 };
    const garage = { ...ctx, build: () => ({ parts: fitted }) };
    const fit = suggestFit(garage, event);
    if (fit) Object.assign(fitted, fit.parts);
    const ready = stats(garage, id, event.weather);
    assert(!event.cap || ready.hp <= event.cap);
    assert(!event.noNitrous || !ready.nitrous);
    const launch = ["drag", "trap"].includes(event.mode);
    const wet = ["rain","heavy","snow"].includes(event.weather);
    ready.setup = {
      ...ready.setup, height: event.weather === "street" ? 20 : -20,
      camber: launch ? 0 : wet ? -1 : -2, rear: launch && !wet ? 40 : 0,
    };
    // Read the same two estimates the player gets. Pushing a big tune
    // into thermal protection can cost several mph at a speed trap.
    assert([.73, .5].some(draw => drive(ready, event, manage, draw, 500).win),
      event.id + " should be winnable with a legal tune");
    count++;
  }
}
assert.equal(seen.size, 12);
assert.deepEqual(seen, wins);
assert.equal(count, 152);
console.log(count + " career starts completed. All twelve disciplines are winnable.");

// Normal gives a stock car two ways to earn money before power gates.
// Test a range of meeting paces rather than only a single slow grid.
const standard = { ...ctx, build: () => ({ parts: {} }) };
const openers = eventsFor(ctx, 0).slice(0, 12);
const stock = openers.map(e => drive(stats(standard, id, e.weather), e, "push", .73, 500));
assert(stock[0].win && stock[1].win);
assert.deepEqual(openers.filter(e => !e.locked && e.minimum <= 276).map(e => e.id), ["d0-0", "d0-1"]);
const draws = Array.from({length:10}, (_,n) => (n+.5)/10);
const [normalWins, hardWins, driverWins] = [0,1,2].map(level =>
  eventsFor(ctx, 0, level).slice(0,12).reduce((wins, event) => {
    const car = stats(standard, id, event.weather);
    return wins + draws.filter(draw => drive(car, event, "push", draw, 500).win).length;
  }, 0));
assert(driverWins > 0 && driverWins <= 6 * draws.length);
assert(driverWins < hardWins && hardWins < normalWins);
const preview = [0,1,2].map(level => forecast(stats(standard, id, "dry"), eventsFor(ctx, 0, level)[0]));
assert(preview[0].target > preview[1].target && preview[1].target > preview[2].target);
assert(stock.every(r => !r.dnf), "Challenge should come from pace, not breakdowns");

// The race is genuinely paused at the decision, even across long frames.
// A driver can back off at any point without changing the rival's build.
const build = { hp: 370, drive: "RWD", weight: 1200, grip: 1.4 };
const close = { mode: "drag", hp: 370, opponentTier: 4 };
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
assert(!drive({ ...build, hp: 230, grip: 1.25 }, close, "push", .5).win);
const rivalTimes = r => r.standings.filter(d => d.id).map(d => [d.id, d.time]);
assert.deepEqual(rivalTimes(fast), rivalTimes(safe));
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
