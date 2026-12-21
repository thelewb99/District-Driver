import assert from "node:assert/strict";
import { gridRoster } from "../modes.js";
import { retired, starters } from "../roster.js";
import {
  districts,
  rank,
  eventsFor,
  settle,
  replayMultiplier,
  eventScreen,
  nextRace, recoveryRace,
} from "../world.js";
function make(chance = 0.6) {
  return {
    S: {
      cash: 1800,
      carId: "celica",
      owned: Object.fromEntries(districts.map((d) => [d.part, [0]])),
      finishOwned: [],
    },
    city: {
      records: {},
      bosses: {},
      unlocked: 0,
      wins: 0,
      losses: 0,
      streak: 0,
      xp: 0,
      earned: 0,
    },
    money: (n) => "£" + n,
    getCar: (id) => [id, 0, id],
    stats: () => ({ hp: 180, weight: 1200, drive: "FWD", topSpeed: 130 }),
    forecast: () => ({ chance }),
    log: () => {},
  };
}
let ticket = 0;
function run(ctx, index, win = true) {
  const e = eventsFor(ctx)[index];
  assert.ok(!e.locked, e.name + " " + e.locked);
  ctx.S.cash -= e.fee;
  assert.ok(ctx.S.cash >= 0);
  e.ticket = "test" + ++ticket;
  const result = {
    win,
    time: 12,
    speed: 110,
    score: 101,
    medal: win ? "gold" : "",
  };
  const receipt = settle(ctx, e, result);
  const before = JSON.stringify(ctx);
  assert.equal(settle(ctx, e, result).cash, 0);
  assert.equal(JSON.stringify(ctx), before);
  return receipt;
}
const sports = make();
sports.city.sportStart = true;
sports.city.unlocked = 7;
assert.equal(eventsFor(sports, 0)[0].hp, 200);
assert.equal(eventsFor(make(), 0)[0].hp, 80);
const field = new Set();
for (const d of districts) {
  sports.city.bosses[d.i] = true;
}
for (const d of districts) {
  const events = eventsFor(sports, d.i);
  assert.equal(events[12].carId, events[13].carId);
  for (const e of events) {
    assert(!retired.has(e.carId), "Retired opponent at " + e.id);
    for (const {car} of gridRoster(e).slice(1)) assert(!retired.has(car), e.id + " · " + car);
    field.add(e.carId);
  }
}
assert.deepEqual(
  field,
  new Set([...starters, "r33", "m3", "corvette", "alpine", "vantage", "golfr", "rs3", "rs4", "lc500", "m3touring", "trackhawk", "v12vantage", "trx", "gt3rs", "f12", "812", "temerario"]),
);
const ctx = make();
assert.equal(rank(0).level, 1);
assert.ok(eventsFor(ctx, 1).every((e) => e.locked));
const ids = new Set();
for (const d of districts) {
  assert.equal(ctx.city.unlocked, d.i);
  const list = eventsFor(ctx);
  assert.equal(list.length, 14);
  list.forEach((e) => ids.add(e.id));
  assert.ok(list[11].hidden && list[13].locked);
  for (let i = 0; i < 12; i++) {
    if (i === 5) assert.ok(!eventsFor(ctx)[11].hidden);
    assert.ok(run(ctx, i).cash > 0);
  }
  assert.ok(eventsFor(ctx)[12].locked);
  if (!d.i) {
    run(ctx, 13, false);
    run(ctx, 13, false);
    assert.ok(!ctx.city.bosses[0]);
    assert.equal(eventsFor(ctx)[13].round, 0);
  }
  assert.equal(run(ctx, 13).cash, 0);
  assert.equal(eventsFor(ctx)[13].fee, 0);
  assert.equal(run(ctx, 13, false).xp, 0);
  const crowned = run(ctx, 13);
  assert.ok(crowned.xp > 0);
  if (d.i === 7) assert.equal(crowned.headline, "City champion");
  assert.ok(ctx.city.bosses[d.i]);
  assert.ok(ctx.S.owned[d.part].includes(d.item));
  assert.ok(ctx.S.finishOwned.includes("body:" + d.finish));
  assert.ok(!eventsFor(ctx, d.i)[12].locked);
}
assert.equal(ids.size, 112);
assert.equal(Object.keys(ctx.city.full).length, 8);
assert.ok(rank(ctx.city.xp).level > 1);
const rewards = [0.95, 0.8, 0.6, 0.3, 0.2, 0.02].map(
  (chance) => run(make(chance), 0).cash,
);
assert.deepEqual(
  rewards,
  [...rewards].sort((a, b) => a - b),
);
assert.equal(new Set(rewards).size, 6);
console.log(
  "8 districts, 112 events, all championships, losses, retries, six forecast brackets, replay guards and awards checked.",
);

const repeated = make(0.02);
for (const factor of [1, 0.55, 0.4, 0.25, 0.25]) {
  const e = eventsFor(repeated)[0];
  assert.equal(replayMultiplier(e), factor);
  const { cash, xp } = run(repeated, 0);
  if (factor < 1) {
    assert(cash <= Math.round(Math.max(125, Math.round(e.reward * factor)) * 1.75));
    assert(xp <= Math.round(e.xp * factor));
  }
}
assert.equal(replayMultiplier({ boss: true, repeated: true }), 0.28);

function title(district, win = true) {
  const event = eventsFor(ctx, district)[14];
  assert(event.tour);
  event.ticket = "tour" + ++ticket;
  return settle(ctx, event, { win, time: 15 });
}
const original = eventsFor(ctx, 1)[14];
assert(!original.locked);
assert.equal(title(1, false).cash, 0);
assert.equal(ctx.city.defence.starts, 1);
assert(title(1).cash > 0);
assert.equal(ctx.city.defence.mask, 2);
assert(eventsFor(ctx, 1)[14].locked);
const snapshot = JSON.stringify(ctx.city);
assert.equal(title(1).cash, 0);
assert.equal(JSON.stringify(ctx.city), snapshot);
for (const i of [0, 4, 6, 5, 7, 2]) assert(title(i).cash > 0);
ctx.city = JSON.parse(JSON.stringify(ctx.city));
const prize = title(3);
assert.equal(prize.headline, "Title defended");
assert(prize.cash > 100000);
assert(ctx.S.finishOwned.includes("roof:Woven carbon"));
assert.deepEqual(ctx.city.defence, { mask: 0, season: 2, best: 9, starts: 0 });
assert.equal(settle(ctx, original, { win: true }).cash, 0);
const next = eventsFor(ctx, 1)[14];
assert.notEqual(next.weather, original.weather);
assert(next.hp > original.hp);
assert(!next.locked);
for (const d of districts) assert(title(d.i).cash > 0);
assert.equal(ctx.city.defence.best, 8);
assert(ctx.S.finishOwned.includes("hood:Woven carbon"));
assert.equal(Object.keys(ctx.city.records).length, 112); // 96 races, 8 bosses, 8 defences
const before = JSON.stringify(ctx.city);
const eventNode = {};
const mock = { querySelector: () => eventNode };
const preview = (district, index) => {
  eventScreen(mock, ctx, eventsFor(ctx, district)[index]);
  return mock.innerHTML;
};
const defaultForecast = ctx.forecast;
ctx.forecast = () => ({ chance: 0.3, unit: "s", target: 22.5, estimate: 22.75 });
for (const i of [0,2,6]) {
  assert.match(preview(i, 14), /Car condition/);
  assert.equal(mock.innerHTML.match(/data-advice/g)?.length, 1);
  assert.match(mock.innerHTML, />Service</);
  assert.doesNotMatch(mock.innerHTML, /data-(garage|swaps|dyno)/);
  assert.match(mock.innerHTML, /Simulate race/);
  assert.doesNotMatch(mock.innerHTML, /Presets|Engineering|NaN/);
}
ctx.go = (tab) => tab;
assert.equal(eventNode.onclick({ target: { closest: () => ({
  hasAttribute: (key) => key === "data-advice",
}) } }), "service");
ctx.forecast = defaultForecast;
assert.match(preview(7, 13), /series requires 1,200 hp/);
ctx.S.builds = { celica: {} };
ctx.countCars = () => 1;
ctx.space = () => 2;
assert.match(preview(0, 12), /Keep a spare car/);
ctx.countCars = () => 2;
assert.match(preview(0, 12), /Review stakes/);
assert.equal(JSON.stringify(ctx.city), before);
ctx.city.business = { orders: { celica: {} } };
assert.match(preview(0, 12), /Finish repairs first/);
assert.match(preview(1, 12), /Finish repairs first/);
console.log(
  "Title defences, round-trip save, season records, replay limits, power and spare-car checks passed.",
);

// Follow an unfinished district on the chosen difficulty, preserve a prepaid
// series, and never direct a player into a pink slip or a closed race.
const guided = make();
guided.city.sportStart = true;
const firstHard = eventsFor(guided,0,1)[0];
assert.equal(nextRace(guided,firstHard).level, 1);
assert.equal(nextRace(guided,firstHard).id, "d0-1");
run(guided,0,false);
assert.equal(guided.city.records["d0-0"].levels,0);
for (let n=0;n<6;n++) run(guided,n);
const last = eventsFor(guided,0)[5];
const boss = nextRace(guided,last);
assert.equal(boss.id, "d0-boss");
assert(!recoveryRace(guided, boss).e.fee);
run(guided,13);
const leg = nextRace(guided,boss);
assert.equal(leg.round,1);
assert.equal(leg.fee,0);
run(guided,13);
assert.equal(nextRace(guided,leg).id,"d1-0");
assert.equal(nextRace(guided,eventsFor(guided,0)[12]),null);
