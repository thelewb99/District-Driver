import { manage } from "./strategy.mjs";
// node tests/economy.mjs                       all starters, Normal career
// STARTER=350z SEED=123 VERBOSE=1 node tests/economy.mjs
// ROUTE=rush   tests the old two-part shortcut through district one
// ROUTE=advice follows the race card's first suggestion
// FOLLOW=1 takes the suggested route and uses recovery deliveries for repairs
// NORMAL_ONLY=1 rules out Hard races as a source of extra earnings
// HARD_FIRST=1 prefers a new Hard win over another local Normal event
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as custom from "../custom.js";
import * as fleet from "../fleet.js";
import { exhaustPart } from "../exhaust.js";
import { starters, retired } from "../roster.js";
import * as career from "../city.js";
import { drivetrain } from "../physics.js";
import { stats, serviceQuote, wear, workOrder } from "../engineering.js";
import { eventsFor, settle, districts, nextRace, recoveryRace } from "../world.js";
import { simulation, forecast } from "../modes.js";
import { benefits, trade } from "../business.js";
import { acquirePart } from "../career.js";
import { crewPartPrice } from "../crew_story.js";
import { partLock, levelNames } from "../progression.js";

const { STARTER = "all", ROUTE = "tuned", SEED = "123", NORMAL_ONLY, HARD_FIRST, FOLLOW, VERBOSE } = process.env;
assert(["tuned", "rush", "advice"].includes(ROUTE));
assert(STARTER === "all" || starters.includes(STARTER));
assert(Number.isSafeInteger(+SEED) && +SEED > 0);
assert(!(NORMAL_ONLY && HARD_FIRST), "Select just one replay strategy");

// Read the actual starting cash, builds, prices and grades. No hard-coded
// grant, XP, race records, sponsor income, prize parts or test-only upgrades.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
function section(from, until) {
  const start = html.indexOf(from), end = html.indexOf(until, start);
  assert(start !== -1 && end > start, from);
  return html.slice(start, end);
}
const { vehicles, getCar, newBuild, vehicleCatalog, fresh } = runInNewContext([
  section("const catalog =", "function activateCatalog"),
  section("const basePaint =", "const showroomOnly"),
  section("function newBuild(", "function snapshot("),
  ";({vehicles, getCar, newBuild, vehicleCatalog, fresh})",
].join("\n"), { ...custom, ...fleet, exhaustPart });

const current = vehicles.filter(([id]) => !retired.has(id));
assert.equal(current.length, 23);
assert.equal(starters.length, 6);
for (const [id, , , , hp] of current) assert(hp >= 200, id);
for (const id of starters) assert(current.some(([model]) => model === id), id);

function garage(id) {
  const build = newBuild(id);
  const S = { ...fresh(), carId:id, builds:{[id]:build}, ...build };
  const city = career.migrateCity(S);
  city.sportStart = true;
  const ctx = {
    S, city, vehicles, getCar, newBuild,
    build: () => S,
    catalog: (key, mods = S.parts) => vehicleCatalog(key, mods).parts,
    base: () => drivetrain(id, getCar(id)[4], S.parts),
    stats: (key = id, weather) => stats(ctx, key, weather),
    buildStats(key, body, condition, weather) {
      return stats({ ...ctx, build: () => body,
        base: () => drivetrain(key, getCar(key)[4], body.parts),
        city: { ...city, fleet: { [key]:condition } },
      }, key, weather);
    },
    serviceQuote: () => serviceQuote(ctx),
    benefits: () => benefits(ctx),
    forecast: e => forecast(ctx.stats(id, e.weather), e),
    money: n => "£" + Math.round(n),
    save() { assert(Number.isSafeInteger(S.cash) && S.cash >= 0); },
    log() {},
  };
  return ctx;
}

function play(id) {
  const ctx = garage(id), { S, city } = ctx;
  const opening = S.cash;
  let seed = +SEED;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const log = (...args) => { if (VERBOSE) console.log(id, ...args); };
  const ledger = { starts:0, losses:0, midfield:0, dnfs:0, hard:0, replays:0, back:0, prizes:0, fees:0, parts:0, service:0 };
  const check = () => {
    ctx.save();
    assert.equal(S.cash, opening + ledger.prizes - ledger.fees - ledger.parts - ledger.service);
  };
  function service() {
    if (FOLLOW && S.cash < 300 && city.business?.help !== city.wins && serviceQuote(ctx).price > S.cash) {
      const before = S.cash;
      trade(ctx, "help", "");
      assert.equal(S.cash - before, 300);
      ledger.prizes += 300;
      log("delivery", 300, "balance", S.cash);
    }
    const cash = S.cash;
    const ok = workOrder(ctx, "service") || workOrder(ctx, "recovery");
    if (ok) {
      ledger.service += cash - S.cash;
      log("service", cash - S.cash, "balance", S.cash);
      check();
    }
    return ok;
  }
  function fit(key, grade, reserve = 0) {
    if (S.parts[key] === grade) return false;
    const owned = S.owned[key].includes(grade);
    if (!owned && partLock(city, key, grade)) return false;
    const row = ctx.catalog(id).find(p => p[0] === key);
    const price = owned ? 0 : crewPartPrice(city, key, row[4][grade]);
    assert(Number.isSafeInteger(price) && (owned || price > 0), key + " " + grade);
    if (price && price + reserve > S.cash) return false;
    acquirePart(S, key, grade, price);
    S.parts[key] = grade;
    ledger.parts += price;
    S.cash -= price;
    check();
    log("fit", row[3][grade], price, "balance", S.cash, ctx.stats().hp + "hp");
    return true;
  }
  function eligible(e) {
    const s = ctx.stats(id, e.weather);
    return !e.locked && S.cash >= e.fee && s.hp >= e.minimum &&
      (!e.cap || s.hp <= e.cap) && (!e.noNitrous || !s.nitrous) &&
      Object.values(s.condition).every(n => n > 0);
  }
  function race(e) {
    assert(eligible(e), e.id + " unavailable");
    if (e.level) ledger.hard++;
    if (e.levels & (1 << e.level)) ledger.replays++;
    if (e.district < city.unlocked) ledger.back++;
    ledger.fees += e.fee;
    S.cash -= e.fee;
    e.ticket = "economy-" + ++ledger.starts;
    const s = ctx.stats(id, e.weather);
    const sim = simulation(s, e, random);
    for (let frame = 0; !sim.result && frame < 8000; frame++) {
      if (sim.issue) sim.act(manage(sim));
      // Competent touch control follows the actual slide angle and turn
      // cue. It does not hold the drift button continuously or award points.
      if (sim.drift) {
        const d=sim.drift,a=Math.abs(d.angle);
        sim.setDrift((d.zone||d.cue==="PREPARE") && (a<.49 || d.held&&a<.66));
      }
      sim.step(sim.drift ? .045*sim.rate : .25);
    }
    assert(sim.result, e.id + " did not finish");
    if (!sim.result.win) ledger.losses++;
    if (sim.result.dnf) ledger.dnfs++;
    else if (sim.result.place > 1 && sim.result.place < 6) ledger.midfield++;
    const p = settle(ctx, e, sim.result);
    ledger.prizes += p.cash;
    wear(ctx, e, sim.result);
    check();
    log(e.id, levelNames[e.level], s.hp + "hp", sim.result.reason, "net", p.cash-e.fee, "balance", S.cash);
    return sim.result.win;
  }
  // Race stock first, then buy in stages. Check each grade at purchase
  // time. Keep enough for entry and a repair. No mastery parts are needed.
  function prepare(e) {
    if (ROUTE === "rush" || !ledger.starts) return;
    const n = e.district;
    if (e.noNitrous) fit("nitrous", 0);
    if (ROUTE === "advice") {
      for (let i = 0; i < 6; i++) {
        const tip = career.raceAdvice(ctx, e)[0];
        if (!tip) break;
        const ok = tip.part === "service" ? service() : fit(tip.part, tip.level, e.fee);
        if (!ok || eligible(e)) break;
      }
      return;
    }
    if (n === 0 && !e.minimum) return;
    const reserve = e.fee + (n ? 250 : 0);
    const install = (key, grade, fallback = false) => {
      while (S.parts[key] < grade) {
        if (fit(key, grade, reserve) || !fallback) break;
        grade--;
      }
    };
    if (!n) {
      // Avoid paying for every small HP step. Buy a rebuild and road
      // tyres on the first restricted race, then top up to the actual gate.
      if (!S.parts.engine) install("engine", 3, true);
      install("tyres", 2);
    }
    // Save for power before buying discretionary handling parts. A high
    // grade can be locked, so permit cheaper steps to the requirement.
    for (let i = 0; i < 6 && ctx.stats().hp < e.minimum; i++) {
      const tip = career.powerAdvice(ctx, e.minimum, e.cap);
      if (!tip || !fit(tip.part, tip.level, e.fee)) break;
    }
    if (!n || !eligible(e)) return;
    install("engine", [3,5,6,7,7,8,8,8][n]);
    install("intake", 2);
    if (n === 1) {
      install("gearbox", 2);
      install("clutch", 1);
      install("brakes", 3);
      return;
    }
    install("turbo", 6);
    install("ecu", 3);
    install("fuel", 3);
    install("manifold", 3);
    const wet = ["rain","snow","heavy"].includes(e.weather);
    fit("tyres", wet ? 2 : 5, reserve);
    install("gearbox", 6);
    install("brakes", 6);
    install("clutch", 2);
    install("differential", 3);
    install("suspension", 6);
    install("launch", 2);
    install("weight", 3);
    install("compressor", 1);
    install("intercooler", 3);
    if (!e.noNitrous && n >= 3) install("nitrous", 2);
    // High output isn't always faster on a championship: use the live
    // mechanic's free, lower-power recommendation when it improves safety.
    if (e.boss) {
      const advice = career.raceAdvice(ctx,e).find(x=>x.cost===0 && x.part==="engine" &&
        S.owned.engine.includes(x.level) && x.level<S.parts.engine);
      if (advice) fit("engine",advice.level,reserve);
    }
  }

  // If the next event is unaffordable, try a fresh Hard clear, then
  // free Normal replays. Work backwards only when a district has no entry.
  function hardClear(n) {
    if (!NORMAL_ONLY) return eventsFor(ctx, n, 1).slice(0,4).find(e =>
      e.levels === 1 && eligible(e) && city.records[e.id].attempts < 3 && ctx.forecast(e).chance >= .55);
  }
  function earn(n) {
    for (let i = n; i >= 0; i--) {
      const hard = hardClear(i);
      if (hard) return hard;
      const repeat = eventsFor(ctx, i).slice(0,4)
        .filter(e => e.repeated && eligible(e) && ctx.forecast(e).chance >= .65)
        .sort((a,b) => b.reward - a.reward)[0];
      if (repeat) return repeat;
    }
  }
  const results = [];
  let previous;
  for (const d of districts) {
    const n = d.i, before = { ...ledger }, attempts = {};
    assert.equal(city.unlocked, n);
    if (ROUTE === "rush") {
      fit("engine", 3);
      fit("intake", 2);
    }
    while (!city.bosses[n] && ledger.starts - before.starts < 45) {
      const events = eventsFor(ctx, n), boss = events[13];
      const suggested = FOLLOW && previous && nextRace(ctx, previous);
      if (suggested) assert(!suggested.locked && suggested.district === n);
      const e = suggested || (!boss.locked ? boss : events.slice(0,12)
        .filter(x => !x.locked && !x.repeated && (!x.cap || ctx.stats().hp <= x.cap))
        .sort((a,b) => (attempts[a.id] || 0) - (attempts[b.id] || 0))[0]);
      if ((e?.boss && !e.round) || Math.min(...Object.values(ctx.stats().condition)) < 89) service();
      if (e) prepare(e);
      let next = e && eligible(e) ? e : null;
      if (!next) {
        if (ROUTE === "rush") break;
        // Prefer unused local races before backtracking or grinding.
        next = (HARD_FIRST && hardClear(n)) ||
          events.slice(0,12).find(x => !x.repeated && !attempts[x.id] && eligible(x)) ||
          (FOLLOW && e && recoveryRace(ctx, e)?.e) || earn(n);
      }
      if (!next) break;
      if (ROUTE === "advice" && next !== e) {
        // A rain setup may be poor on the dry race we chose for cash.
        // Use any recommended free refit while saving for the blocked race.
        const refit = career.raceAdvice(ctx, next).find(tip =>
          tip.cost === 0 && tip.part !== "service" && S.owned[tip.part].includes(tip.level));
        if (refit) fit(refit.part, refit.level);
      }
      attempts[next.id] = (attempts[next.id] || 0) + 1;
      race(next);
      previous = next;
    }
    const delta = Object.fromEntries(Object.entries(ledger).map(([k,v]) => [k, v-before[k]]));
    const summary = { district:d.name, ...delta, hp:ctx.stats().hp, cash:S.cash, won:!!city.bosses[n] };
    results.push(summary);
    if (STARTER !== "all" || VERBOSE || !summary.won) console.log(id, JSON.stringify(summary));
    if (ROUTE === "rush" || !summary.won) break;
  }
  console.log(id, ROUTE, results.filter(r=>r.won).length, "titles", JSON.stringify({ ...ledger, cash:S.cash }));
  return { id, results, opening, cash:S.cash };
}

const runs = starters.filter(id => STARTER === "all" || STARTER === id).map(play);
for (const run of runs) {
  if (ROUTE === "rush") {
    assert(!run.results[0].won, run.id + " skipped the opening upgrade path");
    continue;
  }
  assert(run.results.at(-1).won, run.id + " stalled in " + run.results.at(-1).district);
  assert.equal(run.results.length, districts.length);
  assert(run.results[0].parts > run.opening, run.id + " never needed to earn the first upgrades");
  assert(run.results[0].service > 0);
  assert(run.cash >= getCar("r33")[5], run.id + " cannot afford a second sports car after eight titles");
  assert(run.cash < 1_000_000, run.id + " earned seven figures from a single career");
}
