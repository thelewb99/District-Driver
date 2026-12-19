import assert from "node:assert/strict";
import { acceptCrewChapter, availableCrewChapter, crewHistory, crewStory, crewChapters } from "../crew_story.js";

const best = { mode:"sprint", wins:1, attempts:2 };
const S = { cash: 400, tier: 7, unrelated: { keep:true } };
const city = { earned: 200, records: { "d0-12": best, "d0-tour": best, "d0-boss":best }, bosses: {} };
let saved, writes = 0;
const ctx = { S, city, save() { writes++; saved = JSON.stringify({ S, city }); return true; } };
const next = () => availableCrewChapter(city)?.id;
const accept = (id, choice, coins) => {
  assert.equal(acceptCrewChapter(ctx, id, choice)?.coins, coins);
  assert.equal(acceptCrewChapter(ctx, id, choice), null);
  const reload = JSON.parse(saved);
  assert.deepEqual(crewStory(reload.city), crewStory(city));
  assert.equal(reload.S.cash, S.cash);
};
assert.equal(next(), undefined, "special events aren't recruitment wins");
city.records["d0-0"] = { ...best, wins: 225 };
assert.equal(next(), "invitation");
assert.equal(acceptCrewChapter(ctx,"patch","join"), null);
assert.equal(acceptCrewChapter(ctx,"invitation","constructor"), null);
assert.equal(writes,0);
accept("invitation","accept",0);
assert.equal(next(),undefined, "one race replayed 225 times is still one event");
city.records["d0-1"] = best;
city.records["d0-2"] = best;
assert.equal(next(),"patch");
const before = JSON.stringify({ S, city });
for (const save of [() => false, () => undefined, () => { throw new Error("quota"); }]) {
  assert.equal(acceptCrewChapter({ ...ctx, save }, "patch", "join"),null);
  assert.equal(JSON.stringify({ S, city }), before, "failed saves roll back cash, earnings, and flags");
}
accept("patch","join",300);
assert.equal(next(),undefined);
city.bosses[0] = true;
assert.equal(next(),"backing");
accept("backing","showcase",650);
assert.equal(next(),undefined);
for (let i=3; i<12; ++i) city.records["d0-" + i] = best;
assert.equal(next(),"turn");
accept("turn","audit",0);
assert.equal(next(),undefined);
city.bosses[1]=true;
accept("ledger","fund",1100);
assert.equal(next(),undefined);
for (let i=2; i<8; ++i) city.bosses[i]=true;
accept("final","keys",1800);
assert.equal(next(),undefined);
assert.equal(writes, 6);
assert.equal(S.cash,4250);
assert.equal(city.earned,4050);
assert.equal(S.tier,7);
assert.equal(S.unrelated.keep,true);
assert.equal(city.records["d0-0"].wins,225);
assert.deepEqual(crewHistory(city).map(row=>row.id),crewChapters.map(beat=>beat.id));
assert.equal(crewHistory(city)[2].choice,"showcase");
// Corrupt/foreign keys aren't part of the career ledger.
assert.deepEqual(crewStory({ crewStory: {claims: {invitation:"accept",patch:"",ledger:"fund"} } }).claims,{invitation:"accept"});
console.log("Passed crew chapter gating, replay no-ops, six one-time reward settlements, legacy saves and save-failure rolls back.");
