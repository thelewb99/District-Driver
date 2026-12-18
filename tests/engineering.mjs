import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { chassis, drivetrain } from "../physics.js";
import { stats, powerAt, incident, wear, workOrder } from "../engineering.js";
const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
function fixture(id = "crz", cash = 1e6) {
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
    base: () => drivetrain(id, car[4], parts),
    build: () => ({ parts }),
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
  assert.equal(s.risk, 0, id + " factory reliability");
  assert.equal(
    incident(s, { style: "attack", duration: 300 }, () => 0),
    null,
  );
  assert.ok(
    s.ratios.every((v, i) => v > 0 && (!i || s.ratios[i - 1] > v)),
    id + " gearing",
  );
  assert.equal(Object.keys(s.condition).length, 14);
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
  for (let i = 1; i <= 6; i++) assert.equal(workOrder(ctx, "stage-" + i), true);
  const boosted = stats(ctx);
  assert.ok(
    boosted.hp > 1800 && boosted.risk > 0.6 && boosted.faults.length > 3,
  );
  const problem = incident(
    boosted,
    { duration: 300, style: "attack" },
    () => 0,
  );
  assert.ok(problem.name && problem.cause && problem.fix && problem.power < 1);
  for (const key of Object.keys(boosted.condition))
    for (let i = 1; i <= 3; i++)
      assert.ok(workOrder(ctx, "support-" + key + "-" + i));
  assert.equal(stats(ctx).risk, 0, id + " safely reaches endgame");
  const paid = ctx.S.cash;
  assert.ok(workOrder(ctx, "stage-0"));
  assert.ok(workOrder(ctx, "stage-6"));
  assert.equal(ctx.S.cash, paid);
}
{
  for (const id of ["escort", "mini", "camaro", "mustang"]) {
    const ctx = fixture(id);
    const stock = stats(ctx);
    assert.ok(workOrder(ctx, "swap-k20"));
    assert.equal(stats(ctx).hp, 315);
    assert.ok(workOrder(ctx, "stock"));
    assert.equal(stats(ctx).hp, stock.hp);
    assert.equal(stats(ctx).weight, stock.weight);
    assert.equal(workOrder(ctx, "swap-ls"), stock.drive === "RWD");
  }
}
{
  const ctx = fixture("crz", 0);
  assert.equal(workOrder(ctx, "stage-1"), false);
  assert.equal(workOrder(ctx, "stage-6"), false);
  assert.equal(workOrder(ctx, "swap-s85"), false);
  assert.equal(workOrder(ctx, "repair-engine"), false);
  assert.equal(ctx.saves, 0);
  assert.deepEqual(ctx.f, {});
  ctx.S.cash = 100000;
  assert.equal(workOrder(ctx, "swap-s85"), false);
  assert.ok(workOrder(ctx, "swap-k20"));
  assert.equal(stats(ctx).hp, 315);
  assert.equal(stats(ctx).redline, 8400);
  assert.equal(workOrder(ctx, "swap-k20"), false);
  const paid = ctx.S.cash;
  assert.ok(workOrder(ctx, "stock"));
  assert.equal(stats(ctx).hp, 130);
  assert.ok(workOrder(ctx, "swap-k20"));
  assert.equal(ctx.S.cash, paid);
  const stock = stats(ctx);
  const tuned = stats(ctx, "crz", "dry", {
    boost: 1.2,
    limiter: 1.1,
    finalDrive: 0.9,
    gears: [1, 1, 1, 0.8, 1.2],
  });
  assert.ok(
    tuned.hp > stock.hp && tuned.boost > stock.boost && tuned.redline === 9240,
  );
  assert.ok(tuned.gearError);
  assert.ok(tuned.ratios.every((v, i) => !i || tuned.ratios[i - 1] > v));
  assert.deepEqual(stats(ctx), stock, "preview does not affect the save");
  assert.ok(workOrder(ctx, "awd"));
  assert.equal(stats(ctx).drive, "AWD");
  assert.equal(stats(ctx).weight, stock.weight + 89);
  assert.ok(workOrder(ctx, "box"));
  assert.ok(stats(ctx).shiftDelay < stock.shiftDelay);
}
{
  const ctx = fixture("350z");
  const s = stats(ctx),
    rain = stats(ctx, "350z", "rain"),
    snow = stats(ctx, "350z", "snow");
  assert.ok(s.grip > rain.grip && rain.grip > snow.grip);
  assert.ok(rain.braking < s.braking && snow.tyreTemp < rain.tyreTemp);
  assert.ok(stats(ctx, "350z", "heat").cooling < s.cooling);
  assert.ok(workOrder(ctx, "rubber-wet"));
  assert.ok(stats(ctx, "350z", "rain").grip > rain.grip);
  assert.ok(workOrder(ctx, "rubber-winter"));
  assert.ok(stats(ctx, "350z", "snow").grip > snow.grip);
  assert.ok(workOrder(ctx, "rubber-drag"));
  assert.ok(stats(ctx).grip > s.grip && stats(ctx).handling < s.handling);
  assert.ok(workOrder(ctx, "swap-jz"));
  assert.equal(stats(ctx).engine, "2JZ-GTE");
  assert.ok(stats(ctx).weight > s.weight);
  assert.ok(stats(ctx).front > s.front);
}
{
  const ctx = fixture();
  const e = { name: "Track", mode: "circuit", weather: "heat" };
  ctx.f.condition = { turbo: 0, intercooler: 0 };
  assert.equal(stats(ctx).risk, 0, "unfitted forced induction cannot fail");
  ctx.f.condition = { clutch: 42 };
  const s = stats(ctx),
    fault = incident(s, { style: "attack", duration: 180 }, () => 0);
  assert.equal(fault.key, "clutch");
  assert.match(fault.fix, /Service/);
  assert.equal(
    incident(s, { style: "conservative", duration: 10 }, () => 0.2),
    null,
  );
  const report = wear(ctx, e, { time: 180, stress: 1.65, incident: fault });
  assert.equal(ctx.saves, 0, "caller saves after settlement");
  assert.equal(report.length, 3);
  assert.ok(report[0].includes(fault.name));
  assert.ok(ctx.f.condition.clutch < 40);
  assert.ok(workOrder(ctx, "repair-clutch"));
  assert.equal(ctx.f.condition.clutch, 100);
  assert.equal(workOrder(ctx, "repair-clutch"), false);
  assert.ok(workOrder(ctx, "repair-oil"));
  assert.ok(workOrder(ctx, "service"));
  assert.equal(workOrder(ctx, "service"), false);
  assert.ok(Object.values(ctx.f.condition).every((v) => v === 100));
  assert.equal(ctx.f.fatigue, 0);
  for (let i = 0; i < 50; i++) wear(ctx, e, { time: 500, stress: 2 });
  assert.equal(ctx.f.serviceLog.length, 30);
  assert.ok(Object.values(ctx.f.condition).every((v) => v >= 0 && v <= 100));
  assert.ok(stats(ctx).risk > s.risk);
  assert.ok(workOrder(ctx, "service"));
  assert.equal(stats(ctx).risk, 0);
}
console.log(
  "Engineering passed for " +
    Object.keys(chassis).length +
    " chassis, 8 surfaces, mechanical failures, swap fit, repairs, pricing, dyno, tuning, endgame and saving.",
);
