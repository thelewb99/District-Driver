// Short deterministic, real-input regression. tests/journey.mjs covers whole careers.
import assert from "node:assert/strict";
import { starters } from "../roster.js";
import { migrateCity } from "../city.js";
import { drivetrain } from "../physics.js";
import { stats } from "../engineering.js";
import { districts, eventsFor, settle } from "../world.js";
import { simulation, forecast } from "../modes.js";

const stock = {
  "350z": 276,
  celica: 189,
  camaro: 505,
  mustang: 225,
  challenger: 250,
  e46: 231,
  tt: 200,
  escort: 105,
  mini: 178,
};
function garage(id) {
  const parts = {},
    build = { parts, owned: {}, finishOwned: [], paint: {} },
    S = { carId: id, cash: 1800, builds: { [id]: build }, ...build },
    city = migrateCity(S);
  city.sportStart = true;
  const ctx = {
    S,
    city,
    getCar: (key) => [key, "", key, "", stock[key]],
    build: () => build,
    stats: (key, weather) => stats(ctx, key, weather),
    base: () => drivetrain(id, stock[id], parts),
    forecast: (e) => forecast(ctx.stats(id, e.weather), e),
    money: String,
    log() {},
  };
  return ctx;
}
// Observe the tachometer ten times per second. React on the first cue
// after 290 ms and shift on reaching the blue band.
function drive(ctx, event, reaction = 0.29, shift = true, dial = 0) {
  const s = ctx.stats(ctx.S.carId, event.weather);
  const { r, action, tick } = simulation(s, event, () => 0.95);
  let next = 0;
  for (let frame = 0; frame < 6000 && !r.result; frame++) {
    if (r.phase === "grid") {
      if (event.mode === "bracket") action("dial", dial);
      action("start");
      next = 0;
    } else if (r.phase === "run" && r.elapsed >= next) {
      if (r.reaction === null ? r.elapsed >= reaction : shift && r.d.rev >= 0.9)
        action("drive");
      next = r.elapsed + 0.1;
    }
    tick(1 / 60);
  }
  assert(r.result, event.id + " did not finish");
  return r.result;
}
let passiveWins = 0;
for (const id of starters) {
  const ctx = garage(id);
  const [first, sprint, quarter, bracket] = eventsFor(ctx);
  assert(drive(ctx, first, 0.46).win, id + " first launch");
  assert(drive(ctx, sprint).win, id + " normal sprint");
  assert(drive(ctx, quarter).win, id + " quarter");
  if (drive(ctx, sprint, 0.42, false).win) passiveWins++;
  assert(!drive(ctx, sprint, 1.2, false).win, id + " late sprint");
  assert(drive(ctx, bracket).win, id + " suggested dial");
  assert.match(drive(ctx, bracket, 0.29, true, 1).reason, /Breakout/);
  assert(!drive(ctx, bracket, 0.29, true, -1).win);
}
assert(passiveWins < starters.length / 2);
{
  const ctx = garage("350z");
  ctx.city.settled = 12;
  ctx.city.records = {
    "d0-0": { attempts: 2, wins: 1, best: "bad", classes: { 0: "?", 1: 9.5 } },
    "d0-1": { attempts: 1, wins: 1, classes: "broken" },
  };
  ctx.city = migrateCity(ctx.S);
  assert.equal(ctx.city.runs, 12);
  assert.deepEqual(ctx.city.records["d0-0"].classes, { 1: 9.5 });
  for (const race of eventsFor(ctx).slice(0, 2)) {
    assert(race.repeated);
    settle(ctx, race, { win: true, time: 9 });
    const record = ctx.city.records[race.id];
    assert.equal(record.best, 9);
    assert.equal(record.wins, 2);
    assert(Object.values(record.classes).includes(9));
  }
}
console.log(
  starters.length +
    " stock starters passed manual launches, sprints and brackets.",
);

// Stress the smallest possible purse with no clean run or skill bonuses.
let replays = 0;
for (const { i } of districts) {
  const ctx = garage("350z");
  ctx.city.unlocked = 7;
  ctx.city.bosses[i] = true;
  ctx.forecast = () => ({ chance: 0.99 });
  ctx.stats = () => ({ hp: 2750 });
  for (let n = 0; n < 12; n++)
    ctx.city.records["d" + i + "-" + n] = { wins: 3, attempts: 3 };
  for (const e of eventsFor(ctx, i).slice(0, 12)) {
    const pay = settle(ctx, e, { win: true, usedNitrous: true, incident: {} });
    assert(pay.cash > e.fee, e.id + " costs more than the winner earns");
    replays++;
  }
  const regular = eventsFor(ctx, i).find((e) => e.mode === "bracket");
  const perfect = { win: true, perfectLaunch: true, allPerfect: true };
  ctx.stats = () => ({ hp: 75 });
  const pay = settle(ctx, regular, perfect);
  assert(!pay.lines.some((l) => /Underdog|Lower class/.test(l)));
  assert.equal(pay.cash, Math.round(Math.round(regular.reward * 0.125) * 1.25));
}
console.log(replays + " replay purses cover entry with no bonuses.");

// A pink-slip victory gives one car, including after a round trip through
// save migration. Only a completed championship victory resets the stake.
const c = garage("celica");
for (let index = 0; index < 6; index++)
  settle(c, eventsFor(c, 0)[index], { win: true });
const pink = () => eventsFor(c, 0)[12];
const round = (win) => settle(c, eventsFor(c, 0)[13], { win });
assert(pink().locked);
assert.equal(round(true).cash, 0);
assert.equal(round(true).cash, 2500);
assert(!pink().locked);
settle(c, pink(), { win: false });
assert(!pink().locked);
settle(c, pink(), { win: true });
c.S = JSON.parse(JSON.stringify(c.S));
c.city = migrateCity(c.S);
assert.match(pink().locked, /championship again/);
assert.equal(settle(c, pink(), { win: true }).xp, 0);
assert.equal(c.city.records["d0-12"].wins, 1);
round(true);
round(false);
round(false);
assert(pink().locked);
assert.equal(round(true).cash, 0);
assert(pink().locked);
assert.equal(round(true).cash, 700);
assert(!pink().locked);
settle(c, pink(), { win: true });
assert.equal(c.city.records["d0-12"].wins, 2);
// An imported title without its event history must still pay the replay purse.
delete c.city.records["d0-boss"];
assert.equal(round(true).cash, 0);
assert.equal(round(true).cash, 700);
console.log(
  "Pink slip rematch, save reload, series loss and rematch cash passed.",
);
