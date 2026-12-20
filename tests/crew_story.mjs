import assert from "node:assert/strict";
import { attachCollection } from "../collection.js";
import { space } from "../business.js";
import { eventsFor, settle } from "../world.js";
import {
  switchCrew, crewTerms, crewPurse, crewPartPrice, recordCrewWin, claimSkyline,
  availableCrewChapter, replyToCrew,
} from "../crew_story.js";

function fixture(state) {
  const S = state ?? {
    cash: 1800,
    carId: "350z",
    builds: { "350z": { paint: { body: "#ffffff" } } },
    city: {
      records: {}, wins: 0, losses: 0, business: { property: 0 },
      fleet: {}, crewStory: { claims: { invitation: "accept", patch: "join" } },
    },
  };
  const city = S.city;
  const ctx = {
    S, city, vehicles: [["r33"], ["350z"]], newBuild: () => ({ paint: {} }),
    space: () => space(ctx),
    save() { ctx.saved = JSON.stringify(S); return true; },
  };
  attachCollection(ctx);
  ctx.space();
  return ctx;
}
function win(city, id) {
  const record = city.records[id] ??= { wins: 0 };
  record.wins++;
  city.wins++;
  return recordCrewWin(city, { id });
}

const ctx = fixture(), { city, S } = ctx;
const snapshot = () => JSON.stringify(S);
const old = snapshot();
assert.equal(crewTerms(city).name, "Independent");
assert.equal(crewPurse(city, 300), 300);
assert.equal(crewPartPrice(city, "brakes", 250), 250);
assert.equal(switchCrew(ctx, "__proto__"), false);
assert.equal(switchCrew(ctx, "constructor"), false);
assert.equal(claimSkyline(ctx), false);
assert.equal(availableCrewChapter(city), null);
for (const save of [() => undefined, () => false, () => { throw Error("quota"); }]) {
  assert.equal(switchCrew({ ...ctx, save }, "ferry"), false);
  assert.equal(snapshot(), old);
}
assert.equal(switchCrew(ctx, "switchyard"), true);
assert.equal(crewTerms(city).name, "Switchyard");
assert.equal(crewPurse(city, 300), 270);
for (const key of ["brakes", "tyres", "suspension", "gearbox"]) {
  assert.equal(crewPartPrice(city, key, 200), 150);
  assert.equal(crewPartPrice(city, key, 0), 0);
}
assert.equal(crewPartPrice(city, "engine", 200), 200);
assert.equal(switchCrew(ctx, null), false);
assert.match(win(city, "d0-0"), /Switchyard/);
assert.equal(switchCrew(ctx, "ferry"), false);
city.losses += 2;
assert.equal(switchCrew(ctx, "kingsgate"), true);
assert.equal(crewPurse(city, 300), 345);
assert.equal(crewPurse(city, 50), 58);
assert.equal(crewPartPrice(city, "gearbox", 200), 250);
city.losses += 3;
assert.equal(switchCrew(ctx, "ferry"), true);
assert.equal(crewPurse(city, 300), 255);
assert.equal(crewPartPrice(city, "tyres", 200), 200);
assert.equal(claimSkyline(ctx), false);
assert.match(win(city, "d0-0"), /1\/8/);
for (let i = 0; i < 10; i++) assert.equal(win(city, "d0-0"), undefined);
assert.deepEqual(city.gangs.ferry.wins, ["d0-0"]);
assert.equal(recordCrewWin(city, { id: "d0-9" }), undefined, "unsettled race");
assert.equal(replyToCrew(ctx, "ferry", 1), false);
win(city, "d0-1");
win(city, "d0-2");
assert.match(availableCrewChapter(city).title, /reply/);
assert.equal(replyToCrew(ctx, "switchyard", 0), false);
assert.equal(replyToCrew(ctx, "ferry", 7), false);
assert.equal(replyToCrew(ctx, "ferry", 1), true);
assert.equal(replyToCrew(ctx, "ferry", 0), false);
assert.equal(switchCrew(ctx, null), true);
assert.equal(crewPurse(city, 500), 500);
assert.equal(win(city, "d0-3"), undefined);
assert.equal(switchCrew(ctx, "ferry"), true);
for (let n = 3; n < 7; n++) win(city, "d0-" + n);
assert.equal(claimSkyline(ctx), false);
win(city, "d0-7");
assert.match(availableCrewChapter(city).title, /Skyline/);
assert.equal(ctx.space(), 0, "one starter, one bay");
const ready = snapshot();
for (const save of [() => false, () => { throw Error("quota"); }]) {
  assert.equal(claimSkyline({ ...ctx, save }), false);
  assert.equal(snapshot(), ready, "failed saves must restore car, serial, bay and pending claim");
}
assert.equal(claimSkyline(ctx), true);
assert.equal(ctx.countCars(), 2);
assert.equal(ctx.space(), 0);
assert.equal(city.business.parking, 1);
assert.equal(S.carId, "350z");
assert.equal(city.fleet.r33.nickname, "Night Ferry R33");
assert.equal(S.cash, 1800);
assert.equal(city.crewStory.claims.patch, "join");
const restored = fixture(JSON.parse(ctx.saved));
assert.equal(restored.city.gangs.ferry.reply, 1);
assert.equal(claimSkyline(restored), false);
assert.equal(switchCrew(restored, "switchyard"), true);
assert.deepEqual(restored.city.gangs.switchyard.wins, ["d0-0"]);
restored.city.losses += 3;
assert.equal(switchCrew(restored, "ferry"), true);
assert.equal(claimSkyline(restored), false);

// A duplicate car gets its own serial and never replaces the player's build.
const duplicate = JSON.parse(ready);
duplicate.builds.r33 = { paint: { body: "#129f62" } };
duplicate.city.business.property = 2;
const extra = fixture(duplicate);
assert.equal(claimSkyline({ ...extra, save: () => false }), false);
assert.equal(extra.countCars(), 2);
assert.equal(claimSkyline(extra), true);
assert.equal(extra.totalFor("r33"), 2);
assert.equal(duplicate.builds.r33.paint.body, "#129f62");
assert.equal(duplicate.city.parked[0].fleet.nickname, "Night Ferry R33");
assert.notEqual(duplicate.city.parked[0].fleet.serial, duplicate.city.fleet.r33.serial);
assert.equal(duplicate.city.business.parking, 0);

const bad = fixture(JSON.parse(ready));
bad.city.gangs.ferry.wins = ["d0-1", "d0-1", "d0-2", "d9-1", "d1-55", {}, "constructor", "d0-11"];
assert.equal(claimSkyline(bad), false, "duplicate, unearned and malformed wins cannot unlock a car");

// Use the career's actual event catalogue and settlement path, including
// losses, old event wins, duplicate callbacks and the driver's bank balance.
for (const id of ["switchyard", "ferry", "kingsgate"]) {
  const game = fixture(), c = game.city;
  Object.assign(c, { bosses: {}, xp: 0, streak: 0, earned: 0, unlocked: 0 });
  Object.assign(game, {
    money: n => "£" + n, getCar: id => [id, "", id],
    stats: () => ({ hp: 280 }), forecast: () => ({ chance: .6 }), log() {},
  });
  assert.equal(switchCrew(game, id), true);
  const event = { ...eventsFor(game)[0], ticket: "first" };
  settle(game, event, { win: false });
  assert.equal(c.gangs[id], undefined);
  event.ticket = "second";
  const receipt = settle(game, event, { win: true, time: 12, usedNitrous: true, incident: true });
  assert.deepEqual(c.gangs[id].wins, [event.id]);
  assert.equal(receipt.cash, Math.round(crewPurse(c, event.reward) * 1.15), "gang adjusted prize plus first win");
  assert.equal(game.S.cash, 1800 + receipt.cash);
  assert.ok(receipt.lines.some(line => line.includes(crewTerms(c).name)));
  assert.equal(settle(game, event, { win: true }).cash, 0);
  settle(game, { ...event, ticket: "third" }, { win: true });
  assert.deepEqual(c.gangs[id].wins, [event.id]);
  assert.equal(switchCrew(game, null), true);
}
console.log("Verified gang contracts, prices, purses, individual progress, save rollback, free parking and one-time Skyline delivery.");
