// Exhaust choices are stored as numeric indices, including on retired cars.
import assert from "node:assert/strict";
import { systems, systemFor, exhaustPart, stockTurbo } from "../exhaust.js";
import { newParts } from "../custom.js";
import { engineSpec } from "../engine.js";
import { chassis, ratedPower, drivetrain } from "../physics.js";

const turboCars = new Set(["r33", "tt", "mini", "alpine", "laguna", "rcz"]);
const sources = new Set();
let upgrades = 0;
assert.deepEqual(stockTurbo, turboCars);
assert.equal(Object.keys(chassis).length, 21);

for (const id of Object.keys(chassis)) {
  const turbo = turboCars.has(id),
    classic = id === "mgb";
  const rows = systems(id);
  const [key, , category, names, costs, gains] = exhaustPart(id);
  assert.equal(key, "system");
  assert.equal(category, "performance");
  assert.deepEqual(
    names.slice(0, 5),
    [
      "Factory system",
      classic ? "Sports silencer" : "Cat-back",
      "Straight pipe",
      classic ? "Stainless manifold-back" : "Sports cat",
      turbo ? "Turbo-back" : "Resonated race system",
    ],
    id,
  );
  assert.equal(
    names.some((name) => /turbo-back/i.test(name)),
    turbo,
    id,
  );
  assert.equal(new Set(names).size, rows.length);
  assert.deepEqual(costs.slice(0, 5), [
    0,
    405,
    550,
    classic ? 600 : 475,
    turbo ? 955 : 790,
  ]);
  assert.ok(rows.length > 5, id);
  assert.equal(systemFor(id, undefined), rows[0]);
  assert.equal(systemFor(id, rows.length), rows[0]);

  const [, title, , choices] = newParts(id).find(
    ([part]) => part === "manifold",
  );
  assert.equal(title, turbo ? "Turbo manifold" : "Headers", id);
  assert.match(choices[3], turbo ? /race manifold/i : /race headers/i);
  const stock = engineSpec({ id });
  assert.equal(stock.turbo, turbo, id);
  assert.equal(stock.pipe, 0);

  for (const [system, row] of rows.entries()) {
    const label = id + " / " + row.name;
    assert.equal(systemFor(id, system), row);
    assert.deepEqual(
      [names[system], costs[system], gains[system]],
      [row.name, row.cost, row.gain],
      label,
    );
    if (system >= 5) {
      assert.equal(new URL(row.source).protocol, "https:", label);
      sources.add(row.source);
    } else assert.equal(row.source, undefined, label);
    if (!system) continue;
    upgrades++;
    assert.ok(Number.isInteger(row.cost) && row.cost > 0, label);
    assert.ok(row.mm === 0 || (row.mm >= 50 && row.mm <= 140), label);
    const mods = { system };
    const { hp, spec } = drivetrain(id, 200, mods);
    assert.ok(hp > 200 && hp === Math.round(200 * (1 + row.gain)), label);
    assert.equal(spec.pipe, row.open);
    assert.ok(spec.pipe > 0 && spec.pipe <= 1, label);
    assert.equal(spec.tone, stock.tone * row.pitch);
    assert.equal(spec.turbine > 1, turbo && system === 4, label);
    assert.equal(spec.overrun, 0, label);
    assert.ok(engineSpec({ id, mods: { system, ecu: 1 } }).overrun > 0, label);
  }

  // Rear trim and an exhaust must not give two full power bonuses.
  assert.ok(ratedPower(id, 200, { exhaust: 1 }) > 200);
  assert.equal(ratedPower(id, 200, { system: 0, exhaust: 6 }), 200);
  assert.equal(
    ratedPower(id, 200, { system: 0, exhaust: 6, legacyPipe: 6 }),
    ratedPower(id, 200, { exhaust: 6 }),
  );
  assert.equal(
    ratedPower(id, 200, { system: 5, exhaust: 6 }),
    ratedPower(id, 200, { system: 5 }),
  );
  assert.equal(
    ratedPower(id, 200, { exhaust: 1, system: 1 }),
    ratedPower(id, 200, { system: 1 }),
  );
  assert.ok(
    engineSpec({ id, mods: { system: 2 } }).pipe >
      engineSpec({ id, mods: { system: 1 } }).pipe,
  );
}
assert.equal(sources.size, 29);
// Renderer inputs. A zero diameter keeps the factory outlets intact.
assert.equal(systemFor("mini", 5).shape, "round");
assert.equal(systemFor("mini", 6).shape, "oval");
assert.equal(systemFor("r33", 5).shape, "single");
assert.equal(systemFor("clk", 5).shape, "quad");
assert.equal(systemFor("350z", 5).finish, "titanium");
assert.equal(systemFor("vantage", 5).mm, 0);
console.log(
  `21 cars, ${upgrades} upgrades, ${sources.size} references, manifold types, power, audio and outlet profiles passed.`,
);
