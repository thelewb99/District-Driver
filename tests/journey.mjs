// Drive the 75 hp starter through the city with the public simulation, prices,
// event gates and mechanical wear. The driver receives no free money or parts.
import assert from "node:assert/strict";
import { migrateCity } from "../city.js";
import { drivetrain } from "../physics.js";
import { stats, wear, workOrder } from "../engineering.js";
import { eventsFor, settle, districts } from "../world.js";
import { simulation, forecast } from "../modes.js";
import { benefits } from "../business.js";
const id = "c2",
  row = [id, "France", "Citroën C2 1.4i", "2004", 75, 1550, 0];
const build = { parts: {}, owned: {}, finishOwned: [], paint: {} };
const S = { carId: id, cash: 1800, builds: { [id]: build }, ...build };
const city = migrateCity(S);
const ctx = {
  S,
  city,
  vehicles: [row],
  getCar: () => row,
  newBuild: () => structuredClone(build),
  build: () => S.builds[id],
  stats: (id, weather) => stats(ctx, id, weather),
  base: () => drivetrain(id, row[4], S.parts),
  benefits: () => benefits(ctx),
  money: (n) => "£" + Math.round(n),
  save() {
    assert(S.cash >= 0);
  },
  log() {},
  forecast: (e) => forecast(stats(ctx, id, e.weather), e),
};
let seed = 123;
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function drive(s, e) {
  const { r, tick, action } = simulation(s, e, rng);
  for (let i = 0; !r.result && i < 80000; i++) {
    const d = r.d;
    if (r.decision) action("resolve", 0);
    if (r.phase === "grid") {
      if (e.mode === "roll")
        while (
          d.gear < s.ratios.length &&
          (d.v * 9.55 * s.ratios[d.gear - 1] * s.finalDrive) / s.radius >
            0.9 * s.redline
        )
          action("gear", 1);
      if (e.mode === "bracket") action("dial", -0.7);
      action("start");
    } else if (r.phase === "lights") {
      if (e.mode !== "sprint") action("charge");
    } else {
      if ((r.reaction === null && r.elapsed > 0.16) || d.rev > 0.933)
        action("drive");
      if (e.mode === "drift") {
        const err = 0.62 * Math.sin((r.elapsed + 0.12) * 1.15) - r.drift;
        action("lean", Math.abs(err) < 0.025 ? 0 : Math.sign(err));
      }
      if (r.turn) action("brake", r.turn.brake);
      if (["circuit", "endurance"].includes(e.mode)) {
        action("pace", d.heat > 109 ? 0 : 2);
        if ((r.tyres < 10 || r.fuel < 9) && !r.pit) action("pit");
        if (r.position > 1 && r.elapsed > r.actionUntil && d.heat < 106)
          action("pass");
      }
    }
    tick(1 / 60);
  }
  assert(r.result, e.name + " did not finish");
  return r.result;
}
let seq = 0,
  spent = 0;
function buy(key) {
  const cash = S.cash;
  const ok = workOrder(ctx, key);
  if (ok) spent += cash - S.cash;
  return ok;
}
function race(e) {
  const s = ctx.stats(id, e.weather);
  if (
    e.locked ||
    e.fee > S.cash ||
    (e.cap && s.hp > e.cap) ||
    (e.mode === "roll" && s.topSpeed < e.to)
  )
    return;
  S.cash -= e.fee;
  e.ticket = "journey-" + ++seq;
  const r = drive(s, e);
  const p = settle(ctx, e, r);
  const balance = S.cash;
  assert.equal(settle(ctx, e, r).cash, 0);
  assert.equal(balance, S.cash);
  wear(ctx, e, r);
  assert(S.cash >= 0 && Number.isFinite(S.cash));
  if (process.env.VERBOSE)
    console.log(e.id, e.mode, s.hp, r.win, "£" + S.cash, p.xp, "XP", r.reason);
  return r.win;
}
assert.equal(ctx.stats().hp, 75);
assert(!buy("swap-k20"));
assert.equal(S.cash, 1800);
const keys = () => Object.keys(ctx.stats().condition);
function support() {
  for (let i = 0; i < 3; i++) {
    let s = ctx.stats();
    for (const k of s.faults)
      buy("support-" + k + "-" + ((city.fleet[id].support?.[k] || 0) + 1));
  }
}
for (const d of districts) {
  const n = d.i,
    events = () => eventsFor(ctx, n);
  assert.equal(city.unlocked, n);
  for (let cycle = 0; cycle < 7 && !city.bosses[n]; cycle++) {
    for (let j = 0; j < 12; j++) {
      const e = events()[j],
        f = city.fleet[id];
      if (e.locked) continue;
      if (seq > 0) {
        if (ctx.stats().condition.tyres < 77 || ctx.stats().condition.oil < 70)
          buy("service");
        const aim = [1, 2, 3, 3, 4, 5, 5, 6][n];
        if ((f.powerStage || 0) < aim && S.cash > d.fee + 1800)
          buy("stage-" + ((f.powerStage || 0) + 1));
        if (n >= 2 && S.cash > 17000 && !f.swap) buy("swap-k20");
        if (n >= 2 && S.cash > 11000 && !f.sixSpeed) buy("box");
        if (n >= 2 && S.cash > 25000 && !f.awd) buy("awd");
        if (n >= 1 && S.cash > 3500 && f.compound !== "slick")
          buy("rubber-slick");
        if (["rain", "heavy"].includes(e.weather)) buy("rubber-wet");
        if (e.weather === "snow") buy("rubber-winter");
        support();
      }
      if (!e.repeated || cycle > 0) race(e);
    }
    if (S.cash > d.fee + 1000) {
      buy("service");
      buy("rubber-slick");
      support();
    }
    for (let k = 0; k < 3 && !city.bosses[n]; k++) {
      const boss = events()[13];
      if (boss.locked || S.cash < boss.fee) break;
      race(boss);
      if (!city.series?.[n]) break;
    }
  }
  console.log(
    d.name,
    city.xp + " XP",
    S.cash + " GBP",
    ctx.stats().hp + " hp",
    seq + " starts",
    events()[13].locked,
  );
  assert(city.bosses[n], "Stalled in " + d.name);
}
assert.equal(Object.keys(city.bosses).length, 8);
assert(city.fleet[id].swap === "k20");
assert(ctx.stats().hp >= 1500);
assert.equal(race(eventsFor(ctx, 0)[0]), true);
assert(spent > 300000);
console.log(
  "Completed all eight championships, repeated an early race and spent £" +
    spent +
    " on the starter.",
);
