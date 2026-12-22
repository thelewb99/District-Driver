import assert from "node:assert/strict";
import { chassis, drivetrain, ratedPower } from "../physics.js";
import { stats } from "../engineering.js";
import { suggestFit } from "../race-fit.js";
import { raceAdvice, powerAdvice } from "../city.js";
import { forecast } from "../modes.js";
import { eventsFor } from "../world.js";

function garage(parts, owned = {}, swap = "", id = "350z", stock = 276) {
  const body = { parts, owned, partReceipts: { "engine:6": { gift: 4200 } } };
  return {
    S: { carId: id, cash: 0 },
    city: { fleet: { [id]: { swap } } },
    build: () => body,
    getCar: () => [id, "", id, "", stock],
    base: () => drivetrain(id, stock, parts),
  };
}
function fit(ctx, e) {
  ctx.stats = id => stats(ctx, id);
  const before = structuredClone([ctx.S, ctx.city, ctx.build()]);
  const proposal = suggestFit(ctx, e);
  assert.deepEqual([ctx.S, ctx.city, ctx.build()], before);
  if (proposal) {
    const { parts, hp, changes } = proposal;
    const { parts: original, owned } = ctx.build();
    assert.notEqual(parts, original);
    const copy = { ...original };
    for (const { key, from, to } of changes) {
      assert.equal(copy[key], from);
      assert(to < from && (to === 0 || owned[key].includes(to)));
      copy[key] = to;
    }
    assert.deepEqual(parts, copy);
    const adjusted = stats({ ...ctx, build: () => ({ parts }) }, ctx.S.carId, "rain");
    assert.equal(adjusted.hp, hp);
    assert(!e.cap || hp <= e.cap);
    assert(!e.noNitrous || adjusted.nitrous === 0);
  }
  return proposal;
}

const tuned = { engine: 7, compressor: 0, nitrous: 3, wheels: 2, exhaust: 5, system: 0, gearbox: 6 };
const z = garage(tuned, { engine: [0, 3, 6, 7] });
assert.equal(fit(z, {}), null);
assert.equal(fit(z, { cap: stats(z).hp }), null);
assert.equal(fit(z, { cap: 275 }), null);
assert.equal(fit(garage({}), { noNitrous: true }), null);
assert.deepEqual(fit(z, { noNitrous: true }).changes, [{ key: "nitrous", from: 3, to: 0 }]);
assert.deepEqual(fit(z, { cap: 406 }).changes, [{ key: "engine", from: 7, to: 6 }]);
const both = fit(z, { cap: 406, noNitrous: true });
assert.equal(both.hp, 404);
assert.equal(both.changes.length, 2);
assert.equal(fit(garage(tuned), { cap: 406 }).hp, 276, "unowned grade is unavailable");
assert.equal(fit(garage(tuned, {}, "jz"), { cap: 380 }), null, "never remove a swap");
assert.equal(fit(garage(tuned, {}, "jz"), { cap: 385 }).hp, 385);
assert.equal(fit(garage(tuned, {}, "s85"), { cap: 276 }).hp, 276, "ignore incompatible donor data");

// Prefer one small adjustment when extra refits would gain at most 2 hp.
// Slot order is not a power ranking for manifolds, exhausts or induction.
const internals = { compressor: 0, crank: 3, valvetrain: 3 };
const cappedInternals = fit(garage(internals, { crank:[0,1,2,3], valvetrain:[0,1,2,3] }), {cap:276});
assert.equal(cappedInternals.hp,276);
assert.deepEqual(new Set(cappedInternals.changes.map(c=>c.key)),new Set(["crank","valvetrain"]));
const full = { engine: 3, turbo: 3, intake: 2, ecu: 3, system: 3, manifold: 4, fuel: 3, compressor: 2, intercooler: 3 };
function allOwned(parts) {
  return Object.fromEntries(Object.entries(parts).map(([key, n]) =>
    [key, Array.from({ length: n + 1 }, (_, i) => i)]));
}
const one = fit(garage(full, allOwned(full)), { cap: 514 });
assert.equal(one.changes.length, 1);
assert(one.hp >= 512);

// A deliberately identical rating across all shells isolates the impact
// of factory induction, dynamic exhaust options and chassis-specific parts.
const max = { ...full, engine: 8, turbo: 6, system: 4, nitrous: 3 };
const owned = allOwned(max);
let cases = 0;
for (const id of Object.keys(chassis)) {
  const ctx = garage(max, owned, "", id);
  for (const cap of [276, 406, 943, 2175]) {
    const result = fit(ctx, { cap, noNitrous: true });
    assert(result && result.hp >= cap - 4, id + " at " + cap);
    const mods = { ...max };
    for (const { key, to } of result.changes) {
      const hp = ratedPower(id, 276, mods);
      mods[key] = to;
      assert(ratedPower(id, 276, mods) <= hp);
    }
    cases++;
  }
}

// On the Airfield speed trap, the Unlimited engine hits its thermal limit
// before the line. Check the mechanic's free alternative on the actual grid.
const airfield = garage({
  engine:8, turbo:6, gearbox:6, brakes:6, suspension:6, tyres:5, weight:3,
  intake:2, clutch:2, differential:3, intercooler:3, manifold:3, fuel:3,
  ecu:3, nitrous:2, launch:2, compressor:1,
}, { engine:[0,7,8] });
Object.assign(airfield.city, {
  xp:52000, unlocked:7, records:{}, bosses:{5:true}, sportStart:true, series:{},
});
airfield.stats = (id, weather) => stats(airfield, id, weather);
const engines = ["Stock", "Street", "Sport", "Pistons", "Forged", "Stroker", "Competition", "Pro modified", "Unlimited"];
airfield.catalog = () => [["engine", "", "", engines, []]];
const trap = eventsFor(airfield, 5, 2)[13];
assert.equal(trap.mode, "trap");
const before = structuredClone([airfield.S, airfield.city, airfield.build()]);
const fullPower = forecast(airfield.stats("350z", trap.weather), trap);
const [refit] = raceAdvice(airfield, trap);
assert.deepEqual([airfield.S, airfield.city, airfield.build()], before);
assert.equal(refit.part, "engine");
assert.equal(refit.level, 7);
assert.equal(refit.cost, 0);
assert(refit.hp >= trap.minimum && refit.hp < airfield.stats().hp);
assert(refit.chance > fullPower.chance && refit.risk < fullPower.risk);
assert.match(refit.text, /Win chance .* → .*Failure risk .* → /);
assert.deepEqual(raceAdvice(airfield, { ...trap, minimum:refit.hp + 1 }), []);
airfield.build().owned.engine = [0,8];
assert.deepEqual(raceAdvice(airfield, trap), []);
console.log("Race-only nitrous, grade ownership, swaps, free engine advice and", cases, "power cap fits passed.");

// A turbo conversion is eligible here, but would consume the entire repair
// budget. A rebuild and filter cover the gap together for far less.
{
  const ctx = garage({});
  Object.assign(ctx.S, { parts:{}, owned:{}, cash:500 });
  ctx.money = n => "£" + n;
  ctx.city.unlocked = 1;
  ctx.stats = () => ({ hp:276 });
  ctx.catalog = () => [
    ["compressor","","",["Stock","Turbo conversion"],[0,1820]],
    ["engine","","",["Stock","Street rebuild"],[0,350]],
    ["intake","","",["Stock","Panel filter"],[0,125]],
  ];
  const combo = powerAdvice(ctx,304,0,40);
  assert.equal(combo.total,475);
  assert.equal(combo.second,"Panel filter");
  assert.match(combo.text,/Earn £15 more including entry/);
  assert.equal(combo.finalHp,ratedPower("350z",276,{engine:1,intake:1}));
  assert.equal(ctx.S.cash,500);
  assert.deepEqual(ctx.S.parts,{});
  assert.equal(powerAdvice(ctx,335).part,"compressor");
  ctx.S.owned.compressor = [0,1];
  assert.equal(powerAdvice(ctx,304).cost,0);
}
