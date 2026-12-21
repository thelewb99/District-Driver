import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as custom from "../custom.js";
import * as fleet from "../fleet.js";
import { acquirePart, partOffers, repairPaint, repairReceipts, sellPart } from "../career.js";
import { attachCollection } from "../collection.js";
import { exhaustPart } from "../exhaust.js";
import { flameControls, fuelLevel, fuelQuote, refuel } from "../fuel.js";
import { ratedPower } from "../physics.js";

// Use both real garage catalogues, including the save and load paths for
// a legacy chassis. A missing grade or tank must not block an old race.
function garage(file) {
  const html = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  function section(start, end) {
    const a = html.indexOf(start), b = html.indexOf(end, a);
    assert(a >= 0 && b > a, file + " " + start);
    return html.slice(a, b);
  }
  return runInNewContext([
    section("const catalog =", "const paintParts ="),
    section("const basePaint =", "const fresh ="),
    "const S = {cash: 1800, builds: {}, carId: null};",
    "let tab, selected, paintSelected, preview, kitSelected, sub;",
    section("function newBuild(", "repairCareer(S,vehicles,bots)"),
    section("function repairBuild(", "for (const [id, savedBuild]"),
    ";({vehicles, vehicleCatalog, newBuild, repairBuild, equipCar, snapshot, stash, S})",
  ].join("\n"), { ...custom, ...fleet, fuelLevel, exhaustPart, repairPaint, repairReceipts });
}
for (const file of ["index.html", "meet-test.html"]) {
  const ctx = garage(file), { S, newBuild, repairBuild, vehicleCatalog } = ctx;
  for (const [id,,,,hp] of ctx.vehicles) {
    const build = repairBuild(id, { parts: { fuel: 2 }, owned: { fuel: [0,2] } });
    const row = vehicleCatalog(id).parts.find(p => p[0] === "flameKit");
    assert.equal(row[2], "performance");
    assert.equal(row[4][1], 350);
    assert.equal(build.parts.fuel, 2);
    assert.equal(build.parts.flameKit, 0);
    assert.equal(fuelLevel(build), 100);
    assert.equal(ratedPower(id, hp, build.parts), ratedPower(id, hp, { ...build.parts, flameKit: 1 }));
  }
  const id = "350z", catalog = vehicleCatalog(id).parts;
  S.builds[id] = newBuild(id);
  ctx.equipCar(id);
  const stock = flameControls(S, () => assert.fail("No kit fitted"));
  assert(!stock.flameKit && !stock.burnFlame());
  acquirePart(S, "flameKit", 1, 350);
  S.parts.flameKit = 1;
  let saves = 0;
  const meet = flameControls(S, () => { ctx.stash(); saves++; });
  assert(meet.flameKit);
  for (let i=1; i<=10; i++) {
    assert(!meet.flameEmpty() && meet.burnFlame());
    assert.equal(fuelLevel(S), 100 - 10*i);
    assert.equal(fuelQuote(S), 6*i);
    const car = repairBuild(id, JSON.parse(JSON.stringify(S.builds[id])));
    assert.equal(car.fuelPct, S.fuelPct);
    assert.equal(car.parts.flameKit, 1);
    assert(car.owned.flameKit.includes(1));
  }
  assert(meet.flameEmpty() && !meet.burnFlame());
  assert.equal(saves, 10);
  assert.equal(S.cash, 1800);
  if (file === "index.html") {
    ctx.city = { fleet: {} };
    ctx.space = () => 2;
    attachCollection(ctx);
    const twin = ctx.deliver(id);
    assert(ctx.selectBuild(twin.serial));
    assert.equal(S.fuelPct, 100);
    assert.equal(S.parts.flameKit, 0);
    assert(ctx.selectBuild(1));
    assert.equal(S.fuelPct, 0);
    assert.equal(S.parts.flameKit, 1);
  }
  const quote = partOffers(S, catalog, newBuild(id)).find(o => o.key === "flameKit");
  assert.equal(quote.value, 210);
  assert(sellPart(S, catalog, newBuild(id), quote));
  assert.equal(fuelLevel(S), 0);
  assert(!meet.burnFlame());
  const cash = S.cash;
  assert(!refuel(S, 0) && refuel(S, 60) && !refuel(S, 60));
  assert.equal(fuelLevel(S), 100);
  assert.equal(S.cash, cash-60);
}
const broke = { cash:0, fuelPct:90 };
assert.equal(fuelQuote(broke), 0);
assert(refuel(broke, 0) && broke.cash === 0 && broke.fuelPct === 100);
const suspended = { cash:0, fuelPct:90 };
const oldPrice = fuelQuote(suspended);
suspended.cash = 15;
assert(!refuel(suspended, oldPrice));
assert(refuel(suspended, 6) && suspended.cash === 9);
console.log("Flame kit, tank, duplicate chassis, resale, stale quote and emergency refill passed.");
