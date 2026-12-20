import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { chassis, drivetrain } from "../physics.js";
import { fleetRows } from "../fleet.js";
import { stats, powerAt, wear, serviceQuote, workOrder } from "../engineering.js";
const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
function fixture(id = "crz", cash = 1e6) {
  const addition = fleetRows.find(row => row[0] === id);
  if (addition) return mock(id, addition[2], addition[4], cash);
  const row = source.match(
    new RegExp(
      '\\[\\s*"' +
        id +
        '"\\s*,\\s*"[^"]+"\\s*,\\s*"([^"]+)"\\s*,\\s*"[^"]+"\\s*,\\s*([0-9]+)',
    ),
  );
  if (id === "c2" && !row) return mock(id, "Citroën C2", 75, cash);
  assert.ok(row, id);
  return mock(id, row[1], Number(row[2]), cash);
}
function mock(id, title, hp, cash) {
  const car = [id, "", title, "", hp];
  const parts = {},
    f = {};
  return {
    S: { cash, carId: id, parts },
    city: { fleet: { [id]: f } },
    f,
    car,
    getCar: () => car,
    base() { return drivetrain(id, car[4], this.S.parts); },
    build() { return { parts: this.S.parts }; },
    money: (v) => "£" + v,
    saves: 0,
    save() {
      this.saves++;
    },
  };
}

for (const id of Object.keys(chassis)) {
  const ctx = fixture(id);
  const s = stats(ctx);
  assert.equal(s.hp, ctx.car[4], id);
  assert.equal(serviceQuote(ctx).price, 0);
  assert.equal(Object.keys(s.condition).length, 5);
  assert.ok(
    s.ratios.every((v, i) => v > 0 && (!i || s.ratios[i - 1] > v)),
    id + " gearing",
  );
  const measured = Math.max(
    ...Array.from(
      { length: 101 },
      (_, i) => powerAt(s, (s.redline * i) / 100).hp,
    ),
  );
  assert.ok(Math.abs(measured - s.hp) < 0.01, id + " dyno");
  for (const weather of [
    "dry",
    "rain",
    "snow",
    "heat",
    "heavy",
    "cold",
    "street",
    "strip",
  ]) {
    const t = stats(ctx, id, weather);
    for (const [key, value] of Object.entries(t)) {
      if (typeof value === "number")
        assert.ok(Number.isFinite(value), id + " " + key + " " + weather);
    }
  }
  ctx.S.parts.engine = 8;
  assert.ok(stats(ctx).hp >= 1650, id + " can qualify for the final district");
  ctx.S.parts.engine = 0;
  const cash = ctx.S.cash;
  for (const invalid of ["stage-1", "box", "awd", "rubber-drag", "support-engine-1", "repair-oil"])
    assert.equal(workOrder(ctx, invalid), false);
  assert.equal(ctx.S.cash, cash);
  assert.equal(ctx.saves, 0);
  assert(workOrder(ctx, "swap-k20"));
  assert.equal(stats(ctx).hp, 315);
  assert.equal(stats(ctx).redline, 8400);
  assert.equal(stats(ctx).turbo, true);
  assert(!("swap" in ctx.S.parts));
  assert.equal(workOrder(ctx, "swap-k20"), false);
  const paid = ctx.S.cash;
  assert(workOrder(ctx, "stock"));
  assert.equal(stats(ctx).hp, s.hp);
  assert.equal(stats(ctx).weight, s.weight);
  assert(workOrder(ctx, "swap-k20"));
  assert.equal(ctx.S.cash, paid);
}

{
  const ctx = fixture("crz", 0);
  assert(!workOrder(ctx, "swap-k20"));
  assert.deepEqual(ctx.f, {});
  ctx.S.cash = 100000;
  assert(!workOrder(ctx, "swap-s85"), "unsuitable chassis");
  assert(!workOrder(ctx, "swap-k20", 1), "stale price");
  assert.equal(ctx.S.cash, 100000);
  assert.equal(ctx.saves, 0);
}
{
  const ctx = fixture("350z");
  const stock = stats(ctx);
  assert(stock.grip > stats(ctx, "350z", "rain").grip);
  assert(stock.braking > stats(ctx, "350z", "heavy").braking);
  assert(stats(ctx, "350z", "heat").cooling < stock.cooling);
  assert(workOrder(ctx, "swap-jz"));
  assert.equal(stats(ctx).engine, "2JZ-GTE");
  assert(stats(ctx).weight > stock.weight);
  assert(stats(ctx).front > stock.front);
  ctx.S.parts.compressor = 2;
  assert(workOrder(ctx, "swap-k20"));
  const converted = stats(ctx);
  assert(converted.blower && !converted.turbo);
  assert(!converted.engine.includes("Turbo"));
  assert.equal(converted.hp, drivetrain("350z", 276, converted.mods).hp);
  const paid = ctx.S.cash;
  assert(workOrder(ctx, "swap-jz"));
  assert.equal(ctx.S.cash, paid);
  assert.equal(stats(ctx).spec.voiceId, "jz");
}
{
  const ctx = fixture();
  const event = { name: "Night run", weather: "heat" };
  const condition = { engine: 89, radiator: 70, clutch: 80, shafts: 0, tyres: 93.5 };
  ctx.f.condition = { clutch: 40 };
  const report = wear(ctx, event, {
    condition,
    dnf: true,
    incident: { key: "shafts", name: "Broken driveshaft", fix: "Service before next race" },
  });
  assert.deepEqual(ctx.f.condition, condition, "no duplicate wear after a pit repair");
  assert.match(report[0], /Broken driveshaft/);
  assert.equal(ctx.saves, 0, "race settlement owns the save");
  const quote = serviceQuote(ctx);
  assert(quote.broken && quote.lowest === 0 && quote.price > 0);
  assert(!workOrder(ctx, "recovery"), "cash available for full service");
  ctx.S.cash = 0;
  assert(!workOrder(ctx, "service"));
  assert(workOrder(ctx, "recovery"));
  assert.equal(ctx.S.cash, 0);
  assert.deepEqual(ctx.f.condition, { ...condition, shafts: 25 });
  assert(!workOrder(ctx, "recovery"));
  assert(!serviceQuote(ctx).broken);
  const cost = serviceQuote(ctx).price;
  ctx.benefits = () => ({ repair: 0.7 });
  assert(serviceQuote(ctx).price < cost);
  ctx.S.cash = serviceQuote(ctx).price;
  ctx.city.business = { orders: { crz: {} } };
  assert(!workOrder(ctx, "service"), "no simultaneous workshop jobs");
  ctx.city.business.orders = {};
  assert(workOrder(ctx, "service"));
  assert.equal(ctx.S.cash, 0);
  assert.equal(serviceQuote(ctx).price, 0);
  assert(!workOrder(ctx, "service"));
  assert(Object.values(ctx.f.condition).every(v => v === 100));
  assert.equal(ctx.saves, 2);
  for (let i = 0; i < 45; i++)
    wear(ctx, event, { condition: { engine: -5, clutch: 120, radiator: NaN, invalid: 0 } });
  assert.equal(ctx.f.serviceLog.length, 30);
  assert.deepEqual(ctx.f.condition, { engine: 0, clutch: 100, radiator: 100, shafts: 100, tyres: 100 });
}
console.log("Passed", Object.keys(chassis).length, "chassis, weather, swap compatibility, service and recovery.");
