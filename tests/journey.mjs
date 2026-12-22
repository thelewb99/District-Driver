import { manage } from "./strategy.mjs";
// Drive the current starters, legacy builds including the 75 hp C2 through the city with the public simulation, prices,
// event gates and mechanical wear. The driver receives no free money or parts.
import assert from "node:assert/strict";
import { retired, starters } from "../roster.js";
import { migrateCity } from "../city.js";
import { drivetrain } from "../physics.js";
import { stats, wear, workOrder } from "../engineering.js";
import { eventsFor, settle, districts } from "../world.js";
import { simulation, forecast } from "../modes.js";
import { benefits } from "../business.js";
import { acquirePart } from "../career.js";
import { crewPartPrice } from "../crew_story.js";
import { mastered, partLock } from "../progression.js";
import { readFileSync } from "node:fs";
import { newParts } from "../custom.js";
const html = readFileSync(new URL("../index.html",import.meta.url), "utf8");
const standardPrices = Object.fromEntries([...html.matchAll(/"([a-zA-Z]+)",\s*"[^"]+",\s*"performance",\s*"[^"]+",\s*"([\d,]+)"/g)]
  .map(([,key,costs]) => [key, costs.split(",").map(Number)]));
const garage = [
  ["350z", "Japan", "Nissan 350Z", "2003–2005 Z33", 276, 8500, 0],
  [
    "celica",
    "Japan",
    "Toyota Celica T-Sport",
    "1999–2005 ZZT231",
    189,
    4000,
    0,
  ],
  [
    "camaro",
    "USA",
    "Chevrolet Camaro Z/28",
    "2014 · LS7",
    505,
    26000,
    0,
  ],
  ["mustang", "USA", "Ford Mustang Coupé", "1965 · 289 V8", 225, 10000, 0],
  ["challenger", "USA", "Dodge Challenger SE", "2008–2010 LC", 250, 8500, 0],
  ["e46", "Germany", "BMW 330Ci", "2000–2001 E46 coupé", 231, 5600, 0],
  [
    "tt",
    "Germany",
    "Audi TT 2.0 TFSI",
    "2006–2010 8J non S-line",
    200,
    5500,
    0,
  ],
  ["escort", "UK", "Ford Escort XR3i", "1986 · Mk4", 105, 3800, 0],
  ["mini", "UK", "MINI Cooper S", "2021–2024 · F56", 178, 8800, 0],
  ["xk8", "UK", "Jaguar XK8", "1996–2000 X100", 290, 7400, 0],
  ["c2", "France", "Citroën C2 1.4i", "2004", 75, 1550, 0],
];
assert.deepEqual(
  new Set(garage.filter(([id]) => !retired.has(id)).map(([id]) => id)),
  new Set(starters),
);
function journey(row) {
  const id = row[0],
    legacy = id === "c2";
  console.log("Journey", id);
  const prices = { ...standardPrices };
  for (const [key, , , , costs] of newParts(id)) prices[key] = costs;
  const owned = Object.fromEntries(Object.keys(prices).map(key => [key, [0]]));
  const build = { parts: {}, owned, finishOwned: [], paint: {} };
  const S = { carId: id, cash: 1800, builds: { [id]: build }, ...build };
  const city = migrateCity(S);
  if (!legacy) city.sportStart = true;
  const ctx = {
    S,
    city,
    vehicles: [row],
    getCar: () => row,
    newBuild: () => structuredClone(build),
    build: () => S,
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
  function drive(s, e, choice) {
    const sim = simulation(s, e, rng);
    for (let n = 0; n < 8000 && !sim.result; n++) {
      if (sim.issue) sim.act(choice || manage(sim));
      // Competent touch control follows the actual slide angle and turn
      // cue. It does not hold the drift button continuously or award points.
      if (sim.drift) {
        const d=sim.drift,a=Math.abs(d.angle);
        sim.setDrift((d.zone||d.cue==="PREPARE") && (a<.49 || d.held&&a<.66));
      }
      sim.step(sim.drift ? .045*sim.rate : .25);
    }
    assert(sim.result, e.name + " did not finish");
    assert.equal(sim.result.standings.length, 6);
    assert.equal(sim.result.standings[sim.result.place - 1].id, 0);
    return sim.result;
  }
  let seq = 0,
    spent = 0;
  function buy(key) {
    const cash = S.cash;
    const ok = workOrder(ctx, key);
    if (ok) spent += cash - S.cash;
    return ok;
  }
  function race(e, choice) {
    const s = ctx.stats(id, e.weather);
    if (
      e.locked ||
      e.fee > S.cash ||
      (e.cap && s.hp > e.cap) ||
      (e.minimum && s.hp < e.minimum) ||
      (e.noNitrous && s.nitrous > 0) ||
      Object.values(s.condition).some(n => n <= 0)
    )
      return;
    S.cash -= e.fee;
    e.ticket = "journey-" + ++seq;
    const r = drive(s, e, choice);
    if (seq === 1)
      assert(
        forecast(s,e).chance >= .65 && !r.dnf && r.place <= 4,
        id + " should be competitive in stock form on the opening street race",
      );
    const p = settle(ctx, e, r);
    const balance = S.cash;
    assert.equal(settle(ctx, e, r).cash, 0);
    assert.equal(balance, S.cash);
    wear(ctx, e, r);
    assert(S.cash >= 0 && Number.isFinite(S.cash));
    if (process.env.VERBOSE)
      console.log(
        e.id,
        e.mode,
        s.hp,
        r.win,
        "£" + S.cash,
        p.xp,
        "XP",
        r.reason,
      );
    return r.win;
  }
  assert.equal(ctx.stats().hp, row[4]);
  assert(!buy("swap-k20"));
  assert.equal(S.cash, 1800);
  function fit(key, tier, reserve) {
    // Fit the highest available grade up to the requested spec. A previously
    // earned part can be refitted without paying or unlocking it again.
    const options = S.owned[key];
    while (tier && !options.includes(tier) && partLock(city, key, tier)) tier--;
    if (tier === S.parts[key]) return;
    const price = options.includes(tier) ? 0 : crewPartPrice(city, key, prices[key][tier]);
    assert(Number.isFinite(price), key + " " + tier);
    if (S.cash < price + reserve) return;
    if (price) acquirePart(S, key, tier, price);
    S.cash -= price;
    spent += price;
    S.parts[key] = tier;
  }
  function prepare(d, e) {
    const n = d.i, cash = d.fee + 250;
    const health = Math.min(...Object.values(ctx.stats().condition));
    if (health < 89 || e.boss) buy("service");
    if (legacy && n >= 2 && S.cash > cash + 10500 && !city.fleet[id].swap) buy("swap-k20");
    fit("engine", [3, 5, 6, 7, 7, 8, 8, 8][n], cash);
    fit("tyres", ["rain","snow","heavy"].includes(e.weather) ? 2 : n ? 5 : 2, cash);
    fit("gearbox", n ? 6 : 2, cash);
    fit("turbo", n ? 6 : 3, cash);
    if (!n && e.boss) {
      fit("intake", 2, cash);
      fit("ecu", 2, cash);
      fit("fuel", 2, cash);
    }
    fit("brakes", n ? 7 : 3, cash);
    fit("differential", n ? 3 : 1, cash);
    fit("clutch", n ? 3 : 1, cash);
    if (n) {
      fit("suspension", 6, cash);
      fit("launch", 2, cash);
      fit("weight", 3, cash);
      fit("manifold", 3, cash);
      fit("fuel", 3, cash);
      if (n >= 3 && !e.noNitrous) fit("nitrous", 3, cash);
      if (e.noNitrous) fit("nitrous", 0, cash);
      fit("ecu", 3, cash);
      fit("intercooler", 3, cash);
      fit("compressor", 1, cash);
    }
  }
  for (const d of districts) {
    const n = d.i,
      events = () => eventsFor(ctx, n);
    assert.equal(city.unlocked, n);
    for (let cycle = 0; cycle < 7 && !city.bosses[n]; cycle++) {
      for (let j = 0; j < 12; j++) {
        const e = events()[j];

        if (e.locked) continue;
        if (seq > 0) prepare(d, e);
        if (!e.repeated || cycle > 0) race(e);
      }
      prepare(d, events()[13]);
      // Maintain the car between rounds. Retry a title directly if funds
      // permit. Losing the series never requires replaying the whole map.
      for (let k = 0; k < 12 && !city.bosses[n]; k++) {
        const boss = events()[13];
        if (boss.locked) break;
        buy("service");
        if (S.cash < boss.fee) break;
        race(boss);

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
    assert(city.bosses[n], id + " stalled in " + d.name + " at " + ctx.stats().hp + " hp and £" + S.cash);
    assert.equal(mastered(city), 0, "Normal must be enough to progress");
  }
  assert.equal(Object.keys(city.bosses).length, 8);
  if (legacy) assert(city.fleet[id].swap === "k20");
  assert(ctx.stats().hp >= 1500);
  buy("service");
  let replayed = false;
  for (let n=0; n<8 && !replayed; n++) { buy("service"); replayed = race(eventsFor(ctx, 0)[0], n ? null : "ease"); }
  assert(replayed);
  assert(spent >= 85000);
  console.log(
    "Completed all eight championships, repeated an early race and spent £" +
      spent +
      " on the starter.",
  );

  // Continue with the real car, preserving paid upgrades and wear. Three
  // seasons exercise all weather rotations. Each round must remain beatable.
  const seasons = Math.max(3, Number(process.env.TOUR_SEASONS) || 3);
  for (let season = 1; season <= seasons; season++) {
    const start = seq;
    for (const d of districts) {
      const e = eventsFor(ctx, d.i)[14];
      assert.equal(e.tour, season);
      assert(!e.locked);
      buy("service");
      prepare(districts[7], e);
      // Manual camber/height/split controls have gone. Spend earned
      // career income on actual workshop hardware for the prepared Crown field.
      for (const [part,grade] of [["carbonPanels",3],["intake",5],["rods",3],
        ["block",3],["crank",3],["valvetrain",3]]) fit(part,grade,e.fee+250);
      let won = false;
      for (let attempt = 0; attempt < 12 && !won; attempt++) { buy("service"); won = race(eventsFor(ctx, d.i)[14]); }
      assert(won, "Stalled in season " + season + " at " + e.name);
    }
    assert.equal(city.defence.season, season + 1);
    console.log("Crown Tour season", season, "won in", seq - start, "starts");
  }
  assert(S.finishOwned.includes("roof:Woven carbon"));

  // The complete Normal career, including title defences, must be possible
  // without these bonuses. Then earn and fit them with this same real build.
  const rewards = [["clutch", 3], ["nitrous", 3], ["brakes", 7]];
  for (const [index, [key, tier]] of rewards.entries()) {
    assert(partLock(city, key, tier));
    assert(!S.owned[key].includes(tier));
    for (const level of [0, 1, 2]) {
      const event = () => eventsFor(ctx, [0, 2, 5][index], level)[0];
      assert.equal(event().level, level);
      if (event().levels & (1 << level)) continue;
      let won = false;
      for (let k = 0; k < 12 && !won; k++) {
        buy("service");
        prepare(districts[7], event());
        won = race(event());
      }
      assert(won, id + " could not master " + event().id + " at level " + level);
      assert.equal(event().levels, (1 << (level + 1)) - 1);
    }
    assert.equal(mastered(city), index + 1);
    assert.equal(partLock(city, key, tier), "");
    const cash = S.cash;
    fit(key, tier, 0);
    assert.equal(S.parts[key], tier);
    assert.equal(cash - S.cash, prices[key][tier]);
  }
  console.log(id, "earned and fitted all three mastery parts after a Normal-only career.");
}
for (const row of garage) {
  if (!process.env.STARTER || process.env.STARTER === row[0]) journey(row);
}
