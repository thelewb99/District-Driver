// Exhaust choices are stored as numeric indices, including on retired cars.
import assert from "node:assert/strict";
import { systems, systemFor, exhaustPart, stockTurbo } from "../exhaust.js";
import { headers, headerFor } from "../headers.js";
import { newParts } from "../custom.js";
import { engineSpec } from "../engine.js";
import { chassis, ratedPower, drivetrain } from "../physics.js";
import { fleetRows } from "../fleet.js";

const turboCars = new Set(["r33", "tt", "mini", "alpine", "laguna", "rcz",
  "rs4", "rs3", "m3touring", "temerario", "golfr"]);
const sources = new Set();
const namedSounds = new Set();
const responseCurves = new Set();
// Reject an exhaust that differs only in price, level or overrun settings.
// The firing rate must still be determined by the engine and actual RPM.
const profileBounds = {
  bass: [-3, 9], rasp: [-6, 9], peak: [300, 1850],
  pulse: [0.58, 1.45], ring: [0.2, 2.4], grain: [0.25, 2.85],
  reflection: [-0.63, 0.55], length: [0.5, 1.5], collector: [0.15, 1.4],
  cutoff: [0.54, 1.85], crackle: [0.46, 1.75],
  droneHz: [95, 225], drone: [0, 3.5], bite: [0, 4.5],
  attack: [0.7, 1.4], burble: [0, 0.52],
};
function signature({ peak, rasp, pulse, ring, cutoff, grain, reflection, length, collector }) {
  return JSON.stringify([peak, rasp, pulse, ring, cutoff, grain, reflection, length, collector]);
}
let upgrades = 0;
assert.deepEqual(stockTurbo, turboCars);
assert.equal(Object.keys(chassis).length, 34);

for (const id of Object.keys(chassis)) {
  const turbo = turboCars.has(id),
    classic = ["mgb", "mustang", "escort"].includes(id);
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
  const profiles = headers(id);
  assert.equal(profiles.length, 5);
  assert.deepEqual(choices, profiles.map(p => p.name));
  assert.equal(new Set(choices).size, 5);
  for (const profile of profiles) {
    const mods = { manifold: profile.index };
    const voice = engineSpec({id, mods});
    assert.equal(voice.header, profile);
    assert.equal(profile.turbo, turbo);
    assert.equal(voice.manifold, profile.grade / 3);
    assert.equal(voice.overrun, 0);
    assert.equal(ratedPower(id, 1000, mods), Math.round(1000 * (1 + .021 * profile.grade)));
    if (profile.source) assert.equal(new URL(profile.source).protocol, "https:");
    assert(profile.nearMs >= 0 && profile.nearMs <= profile.farMs && profile.farMs < 8);
    assert.equal(headerFor(id, profile.index, {swap:"ls"}).source, undefined);
    assert.equal(headerFor(id, profile.index, {compressor:1}).turbo, true);
  }
  assert.equal(headerFor(id, 99), profiles[0]);
  assert.equal(headerFor(id, -1), profiles[0]);
  if (["rs4","golfr"].includes(id)) assert(profiles.every(p=>p.shape==="integrated"));
  if (["rs3","m3touring"].includes(id)) assert(profiles.every(p=>p.shape==="cast"));
  if (["temerario","camaro"].includes(id)) {
    assert.equal(headerFor(id, 0, {system:5}).section,"Included in system");
    assert.notEqual(headerFor(id, 2, {system:5}).section,"Included in system");
  }
  const stock = engineSpec({ id });
  assert.equal(stock.turbo, turbo, id);
  assert.equal(stock.pipe, 0);
  assert.deepEqual(stock.sound, rows[0].sound);
  assert.equal(stock.sound.peak, 0);
  assert.equal(new Set(rows.map((row) => signature(row.sound))).size, rows.length, id);
  assert.ok(rows[1].sound.bass > rows[2].sound.bass, id);
  assert.ok(rows[2].sound.cutoff > rows[1].sound.cutoff, id);
  assert.ok(rows[2].sound.grain > rows[1].sound.grain, id);
  assert.ok(rows[2].sound.crackle > rows[1].sound.crackle, id);

  // Stock stays restrained on lift. The street system has more body, and
  // the open pipe responds most strongly of the three when pushed.
  const [factory, street, open, mid, full] = rows.map(row => row.sound);
  assert.equal(factory.burble, 0, id);
  for (const k of ["drone", "bite", "attack", "burble"])
    assert.ok(factory[k] < street[k] && street[k] < open[k], id + " " + k);
  assert.ok(mid.attack > street.attack, id);
  assert.ok(full.attack > street.attack && full.drone < open.drone, id);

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
      namedSounds.add(signature(row.sound));
    } else assert.equal(row.source, undefined, label);
    const { droneHz, drone, bite, attack, burble } = row.sound;
    const curve = JSON.stringify([droneHz, drone, bite, attack, burble]);
    assert.ok(!responseCurves.has(curve), "Duplicate acoustic response · " + label);
    responseCurves.add(curve);
    assert.ok(Object.isFrozen(row.sound), label);
    for (const [field, [min, max]] of Object.entries(profileBounds)) {
      if (!system && field === "peak") continue;
      const value = row.sound[field];
      assert.ok(
        Number.isFinite(value) && value >= min && value <= max,
        label + " · " + field,
      );
    }
    if (!system) continue;
    upgrades++;
    assert.ok(Number.isInteger(row.cost) && row.cost > 0, label);
    assert.ok(row.mm === 0 || (row.mm >= 50 && row.mm <= 140), label);
    const mods = { system };
    const { hp, spec } = drivetrain(id, 200, mods);
    assert.ok(hp > 200 && hp === Math.round(200 * (1 + row.gain)), label);
    assert.equal(spec.pipe, row.open);
    assert.deepEqual(spec.sound, row.sound, label);
    assert.equal(spec.idle, stock.idle, label);
    assert.equal(spec.limit, stock.limit, label);
    assert.deepEqual(
      engineSpec({ id, mods: { system, swap: "jz" } }).sound,
      systemFor(id, system, {swap: "jz"}).sound,
      label + " · engine swap",
    );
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
assert.equal(responseCurves.size, upgrades + Object.keys(chassis).length);
assert.equal(sources.size, 54);
for (const [id] of fleetRows) {
  const products = systems(id).filter(row => row.source);
  assert.equal(products.length, 2, id);
  assert(products.every(row => row.mm === 0), id + " keeps the shell's own outlets");
}
assert.equal(namedSounds.size, sources.size);
// Renderer inputs. A zero diameter keeps the factory outlets intact.
assert.equal(systemFor("mini", 5).shape, "round");
assert.equal(systemFor("mini", 6).finish, "titanium");
assert.match(systemFor("mini", 5).source, /F56_LCI/);
assert.match(systemFor("mustang", 6).source, /15817/);
assert.equal(systemFor("camaro", 5).shape, "quad");
assert.equal(systemFor("escort", 5).shape, "single");
assert.equal(systemFor("r33", 5).shape, "single");
assert.equal(systemFor("clk", 5).shape, "quad");
assert.equal(systemFor("350z", 5).finish, "titanium");
assert.equal(systemFor("vantage", 5).mm, 0);
console.log(
  `${Object.keys(chassis).length} cars, ${upgrades} upgrades, ${sources.size} references, ${responseCurves.size} response curves, power and outlet profiles passed.`,
);
