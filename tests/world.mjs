import assert from "node:assert/strict";
import { districts, rank, eventsFor, settle } from "../world.js";
function make(chance = 0.6) {
  return {
    S: {
      cash: 1800,
      carId: "crz",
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
    stats: () => ({ hp: 180 }),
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
  assert.ok(run(ctx, 13).xp > 0);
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
  "8 districts, 112 events, all championships, losses, retries, six difficulty tiers, replay guards and awards checked.",
);
