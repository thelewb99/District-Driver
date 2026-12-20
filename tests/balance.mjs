// Short deterministic, real-input regression. tests/journey.mjs covers whole careers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { starters } from "../roster.js";
import { migrateCity } from "../city.js";
import { drivetrain } from "../physics.js";
import { stats, wear, workOrder } from "../engineering.js";
import { districts, eventsFor, settle } from "../world.js";
import { simulation, forecast } from "../modes.js";
import { partLock, mastered, levelNames } from "../progression.js";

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
    build: () => ctx.S,
    stats: (key, weather) => stats(ctx, key, weather),
    base: () => drivetrain(id, stock[id], ctx.S.parts),
    forecast: (e) => forecast(ctx.stats(id, e.weather), e),
    money: String,
    log() {},
    save() {},
  };
  return ctx;
}
function drive(ctx, event, action) {
  const s = ctx.stats(ctx.S.carId, event.weather);
  const sim = simulation(s, event, () => .73);
  const positions = new Set([sim.place]);
  let turned = false, braked = false, peak = 0;
  for (let frame = 0; frame < 6000 && !sim.result; frame++) {
    if (sim.issue) sim.act(action);
    sim.step(.05);
    positions.add(sim.place);
    if (Math.abs(sim.turn) > .2) turned = true;
    if (sim.mph < peak - 1) braked = true;
    peak = Math.max(peak, sim.mph);
  }
  assert(sim.result, event.id + " did not finish");
  if (event.id === "d0-0" && action === "push") {
    assert(turned && braked, s.id + " should corner and brake on the opening street course");
    assert(positions.size >= 3, s.id + " should gain places in the field");
  }
  return sim.result;
}
assert.deepEqual(levelNames, ["Normal", "Hard", "Driver"]);
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const streetPrice = Number(html.match(/"engine",\s*"Engine",\s*"performance",\s*"[^"]+",\s*"0,(\d+),/)[1]);
for (const id of starters) {
  const ctx = garage(id);
  const [first, sprint, quarter, bracket] = eventsFor(ctx);
  assert.equal(first.level, 0);
  assert(!first.locked && first.fee === 0 && first.minimum <= stock[id]);
  assert(quarter.minimum > stock[id], id + " should need an upgrade for the first quarter mile");
  assert(drive(ctx, first, "push").win, id + " first event");
  for (const e of [first, sprint, quarter, bracket]) {
    const full = drive(ctx, e, "push"), safe = drive(ctx, e, "ease"), out = drive(ctx, e, "retire");
    assert(out.dnf && !out.win && out.time < full.time);
    assert(safe.time > full.time && safe.conserved && !full.conserved);
    assert(safe.condition.tyres > full.condition.tyres);
  }
  // Even after spending every penny and exhausting first-clear bonuses, a
  // stock car can earn a street rebuild in three free races, including service.
  ctx.S.cash = 0;
  ctx.city.records[first.id] = { wins: 3, attempts: 3, levels: 1 };
  for (let i = 0; i < 3; i++) {
    const e = eventsFor(ctx)[0];
    assert(!e.locked && !e.minimum && !e.fee);
    const result = drive(ctx, e, "push");
    assert(result.win);
    settle(ctx, e, result);
    wear(ctx, e, result);
    assert(workOrder(ctx, "service"));
  }
  assert(ctx.S.cash >= streetPrice && !partLock(ctx.city, "engine", 1), id + " cannot fund a tune");
  ctx.S.cash -= streetPrice;
  ctx.S.parts.engine = 1;
  assert(ctx.stats().hp >= quarter.minimum && drive(ctx, quarter, "push").win, id + " first tune");
}
{
  // Replaying a single grade cannot substitute for winning all three.
  const ctx = garage("350z");
  Object.assign(ctx.S.parts, { engine: 3, turbo: 2 });
  const event = (level, index = 0) => eventsFor(ctx, 0, level)[index];
  const [normal, hard, driver] = [0, 1, 2].map(level =>
    drive(ctx, event(level), "push").standings.find(car => car.id !== 0).time);
  assert(normal > hard && hard > driver, "Each difficulty needs a faster field");
  const podium = (level, win, index = 0) => {
    const e = event(level, index);
    assert.equal(e.level, level);
    assert(!e.locked, e.locked);
    return settle(ctx, e, { win, time: 45 });
  };
  assert.equal(event(0).levels, 0);
  assert(partLock(ctx.city, "clutch", 3));
  podium(0, true);
  podium(0, true);
  podium(0, true);
  assert.equal(event(0).levels, 1);
  assert.equal(mastered(ctx.city), 0);
  podium(1, false);
  assert.equal(event(1).levels, 1);
  podium(1, true);
  assert.equal(event(2).levels, 3);
  assert(partLock(ctx.city, "clutch", 3));
  podium(2, true);
  ctx.S = JSON.parse(JSON.stringify(ctx.S));
  ctx.city = migrateCity(ctx.S);
  assert.equal(event(0).levels, 7);
  assert.equal(mastered(ctx.city), 1);
  assert.equal(partLock(ctx.city, "clutch", 3), "");
  assert(partLock(ctx.city, "nitrous", 3));
  podium(2, true);
  assert.equal(mastered(ctx.city), 1);
  assert.equal(event(0, 1).levels, 0);
  assert(eventsFor(ctx, 0)[13].locked, "One event across three grades cannot unlock the boss");
}
{
  const ctx = garage("350z");
  ctx.city.settled = 12;
  ctx.city.records = {
    "d0-0": { attempts: 2, wins: 1, best: "bad", classes: { 0: "?", 1: 9.5 } },
    "d0-1": { attempts: 1, wins: 1, classes: "broken" },
    "d0-2": { attempts: 3, wins: 0 },
  };
  ctx.city = migrateCity(ctx.S);
  assert.equal(ctx.city.runs, 12);
  assert.equal(eventsFor(ctx, 0)[0].levels, 1, "A legacy win retains Normal credit");
  assert.equal(eventsFor(ctx, 0)[2].levels, 0, "A legacy attempt is not a win");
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
    " stock starters passed opening, pace, retirement and wear checks.",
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
  const perfect = { win: true, conserved: true, repaired: true };
  ctx.stats = () => ({ hp: 75 });
  const pay = settle(ctx, regular, perfect);
  assert(!pay.lines.some((l) => /Underdog|Lower class/.test(l)));
  const purse = Math.max([125,245,385,560,790,1100,1610,2360][i], Math.round(regular.reward * 0.125));
  assert.equal(pay.cash, Math.round(purse * 1.25));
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

// One cheap tune cannot skip a district, and no amount of repeating
// the first race alone unlocks a better engine or late mastery prizes.
{
  const ctx = garage("350z"), city = ctx.city;
  const unlock = (id, levels = 1) => city.records[id] = { wins:5, attempts:5, levels };
  const engine = grade => partLock(city, "engine", grade);
  assert.equal(eventsFor(ctx)[13].minimum,424);
  assert(engine(2) && engine(3) && partLock(city,"compressor",1));
  unlock("d0-0",7);
  assert(engine(2));
  unlock("d0-1",7);
  assert(!engine(2) && engine(3));
  unlock("d0-2",7);
  unlock("d0-3");
  assert(!engine(3));
  assert.match(partLock(city,"nitrous",3),/Docks/);
  assert.match(partLock(city,"brakes",7),/Airfield/);
  const copy = JSON.parse(JSON.stringify(ctx.S));
  assert(partLock(migrateCity(copy),"nitrous",3), "Reload cannot skip milestone");
  delete copy.city.priorMastery;
  assert(!partLock(migrateCity(copy),"brakes",7), "Save from 37 keeps earned access");
  unlock("d2-1",7);
  assert(!partLock(city,"nitrous",3) && partLock(city,"brakes",7));
  unlock("d5-1",7);
  assert(!partLock(city,"brakes",7));
}
