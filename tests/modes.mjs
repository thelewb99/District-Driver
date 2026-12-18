// Run from the repository root with node tests/modes.mjs.
// simulation(stats,event,rng) supplies the identical action and tick handlers
// used by the real raceScreen. No timers, real money or player saves touched.
import assert from "node:assert/strict";
import { simulation, forecast } from "../modes.js";
import { stats } from "../engineering.js";
import { drivetrain, launchControl, launchFine, launchGrade, launchFactor } from "../physics.js";
import { eventsFor } from "../world.js";
const parts = {},
  S = { carId: "celica", parts },
  city = { unlocked: 7, records: {}, bosses: {}, fleet: {}, xp: 50000 };
const ctx = {
  S,
  city,
  getCar: (id) => [id, "", "Celica", 0, 189],
  build: () => ({ parts }),
  base: () => drivetrain("celica", 189, parts),
};
const stock = stats(ctx);
function play(s, e, options = {}) {
  const { r, tick, action } = simulation(s, e, () =>
    options.failure ? 0 : 0.99,
  );
  let frames = 0,
    decisions = 0,
    pits = 0;
  while (!r.result && frames++ < 100000) {
    if (r.phase === "grid") {
      if (e.mode === "roll") {
        while (
          r.d.gear < s.ratios.length &&
          (r.d.v * 9.55 * s.ratios[r.d.gear - 1] * s.finalDrive) / s.radius >
            0.9 * s.redline
        )
          action("gear", 1);
      }
      if (e.mode === "bracket") action("dial", -0.7);
      action("start");
    } else if (r.decision) {
      decisions++;
      action("resolve", options.failure ? 1 : 0);
    } else if (r.phase === "run") {
      if (r.reaction === null && r.elapsed > 0.14) action("drive");
      if (r.d.rev > 0.925 && !options.miss) action("drive");
      if (e.mode === "drift") {
        const next = 0.62 * Math.sin((r.elapsed + 0.11) * 1.15);
        action(
          "lean",
          Math.abs(next - r.drift) < 0.022 ? 0 : Math.sign(next - r.drift),
        );
      }
      if (r.turn && !options.miss) action("brake", r.turn.brake);
      if (["circuit", "endurance"].includes(e.mode)) {
        action("pace", r.d.heat > 109 ? 0 : 2);
        if ((r.tyres < 9 || r.fuel < 8) && !r.pit) {
          action("pit");
          pits++;
        }
      }
    }
    tick(1 / 60);
  }
  assert(r.result, "No finish in " + e.name);
  assert(
    Number.isFinite(r.result.speed) && Number.isFinite(r.result.time),
    e.name,
  );
  return { ...r.result, decisions, pits, rounds: r.rounds.length };
}
const seen = new Set(),
  wins = new Set();
let count = 0;
const built = {
  ...stock,
  hp: 2280,
  torque: 2550,
  weight: 1070,
  topSpeed: 270,
  grip: 2.04,
  braking: 1.46,
  cooling: 1.4,
  handling: 1.27,
  drive: "AWD",
  redline: 8600,
  finalDrive: 3.2,
  ratios: [3.2, 2.2, 1.65, 1.23, 0.91, 0.67],
};
for (let district = 0; district < 8; district++) {
  const events = eventsFor(ctx, district);
  for (let round = 1; round < 3; round++) {
    const another = {
      ...ctx,
      city: { ...city, series: { [district]: { wins: 1, losses: round - 1 } } },
    };
    events.push(eventsFor(another, district).at(-1));
  }
  for (const e of events) {
    const s = district === 0 ? stats(ctx, "celica", e.weather) : built;
    const f = forecast(s, e);
    assert(f.chance >= 0 && f.chance <= 1 && Number.isFinite(f.estimate));
    const result = play(s, e);
    count++;
    seen.add(e.mode);
    if (result.win) wins.add(e.mode);
    if (!result.win)
      console.log(
        e.mode,
        result.win,
        result.time.toFixed(2),
        f.target.toFixed(2),
      );
    if (e.mode === "sprint") assert(result.rounds >= 2);
    if (e.mode === "endurance") assert(result.decisions >= 2);
  }
}
const [first, sprint] = eventsFor(ctx, 0);
assert(play(stock, first).win);
assert.equal(launchFine(1800), 50);
assert.equal(launchFine(13), 13);
assert.equal(launchFine(0), 0);
for (const mode of ["drag","sprint","bracket","mile","roll","trap","pink"]) {
  const event = { ...first, mode, from: 35, to: 80 };
  const {r, action, tick} = simulation(stock, event, () => .5);
  for (const delay of [.1, 2.1]) {
    action("start");
    for (let i=0; i<delay*100; i++) tick(.01);
    assert.equal(action("drive"), "falseStart");
    assert.equal(action("drive"), undefined);
    assert(r.falseStart && r.phase==="grid" && !r.result);
    assert.equal(r.elapsed, 0);
    assert.equal(r.d.x, 0);
    assert.equal(r.rounds.length, 0);
  }
  action("start");
  while (r.phase==="lights") tick(.01);
  assert.equal(r.charge, 1);
  action("drive");
  assert(!r.d.late && !r.falseStart && r.reaction === 0);
}
function launchAt(delay) {
  const {r,action,tick}=simulation(stock, first);
  action("start");
  while (r.phase === "lights") tick(.01);
  for (let i=0;i<delay*100 && r.reaction===null;i++) tick(.01);
  if (delay<launchControl.timeout) action("drive");
  for(let i=0;i<50;i++) tick(.01);
  return r;
}
assert.equal(launchGrade(.15), "Perfect");
assert.equal(launchGrade(.151), "Good");
assert.equal(launchGrade(.4), "Good");
assert.equal(launchGrade(.401), "Late");
assert.equal(launchFactor(true,0),1.05);
assert.equal(launchFactor(false,0),1);
assert.equal(launchFactor(true,1),1);
const boosted=launchAt(.15), clean=launchAt(.16);
assert(boosted.d.perfectStart && !clean.d.perfectStart && !clean.d.late);
assert(boosted.d.v > clean.d.v*1.03 && boosted.d.v < clean.d.v*1.1);
const fast=launchAt(.22), slow=launchAt(.52), unattended=launchAt(3);
assert(fast.d.v > slow.d.v * 1.15);
assert(!fast.d.late && slow.d.late && unattended.d.late);
assert(unattended.reaction>=launchControl.timeout && unattended.reaction<2.02);
console.log("Seven starting grids, false starts, launch strength and unattended release passed");
assert(play(stock, first, { miss: true }).time > play(stock, first).time);
const fragile = {
  ...stock,
  risk: 1,
  faults: ["engine"],
  condition: { engine: 32 },
  stress: { engine: { danger: 1, ratio: 1.8 } },
};
assert.equal(play(fragile, first, { failure: true }).incident?.key, "engine");
assert(
  !play(
    stock,
    eventsFor(ctx, 0).find((e) => e.mode === "time"),
    { miss: true },
  ).win,
);
assert.equal(seen.size, 12);
assert.equal(wins.size, 12, [...seen].filter((x) => !wins.has(x)).join(","));
console.log(
  "All " +
    count +
    " event slots finished. All " +
    seen.size +
    " modes winnable.",
);
