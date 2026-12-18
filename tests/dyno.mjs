// Use the same drivetrain, power curve, tune and audio models as the UI.
import assert from "node:assert/strict";
import { chassis, drivetrain } from "../physics.js";
import { engineSpec, levels, setVolume } from "../engine.js";
import { stats, powerAt } from "../engineering.js";
import { sweep, tuneValues, tuneRecipe } from "../dyno.js";

function fixture(id, parts = {}, fleet = {}) {
  const hp = { "350z": 276, mustang: 225, camaro: 505, mini: 178, escort: 105, xk8: 290 }[id] ?? 215;
  return {
    S: { carId: id, parts },
    city: { fleet: { [id]: fleet } },
    base: () => drivetrain(id, hp, parts),
    build: () => ({ parts }),
    getCar: () => [id, "", id, "", hp],
  };
}

for (const id of Object.keys(chassis)) {
  const car = stats(fixture(id));
  const result = sweep(car);
  assert.equal(result.rows.length, 101);
  assert.equal(result.rows[0][0], car.idle);
  assert.equal(result.rows.at(-1)[0], car.redline);
  assert(Math.abs(result.hp - car.hp) <= 2, id);
  assert(
    Math.abs(result.torque - car.torque * Math.max(...car.curve)) <= 2,
    id,
  );
  assert.deepEqual(result, sweep(car));
  let last = -1;
  for (const [rpm, hp, torque] of result.rows) {
    assert(rpm > last);
    last = rpm;
    const point = powerAt(car, rpm);
    assert.equal(hp, Math.round(point.hp));
    assert.equal(torque, Math.round(point.torque));
  }
  assert(
    result.rows.some(([rpm, hp]) => result.hp === hp && result.hpAt === rpm),
  );
  assert(
    result.rows.some(
      ([rpm, , nm]) => result.torque === nm && result.torqueAt === rpm,
    ),
  );
}

const ctx = fixture("350z", { nitrous: 3, compressor: 1 });
const standard = stats(ctx);
const preview = (draft) => stats(ctx, "350z", "dry", tuneValues(draft));
for (const [control, value, result] of [
  ["boost", 1.18, "hp"],
  ["limiter", 1.03, "redline"],
  ["launch", 1.1, "launch"],
  ["nitrous", 1.2, "nitrous"],
  ["finalDrive", 0.94, "finalDrive"],
  ["pressure", 27, "grip"],
  ["suspension", 0.75, "handling"],
  ["differential", 0.8, "differential"],
  ["bias", 0.36, "braking"],
  ["aero", 0.65, "downforce"],
])
  assert.notEqual(
    preview({ [control]: value })[result],
    standard[result],
    control,
  );

for (let i = 0; i < standard.ratios.length; i++) {
  const gears = standard.ratios.map((_, g) => (g === i ? 1.02 : 1));
  const tuned = preview({ gears });
  assert(!tuned.gearError);
  assert.notEqual(tuned.ratios[i], standard.ratios[i]);
}
assert(preview({ gears: [1, 1, 1, 0.8, 1.2] }).gearError);
assert.deepEqual(stats(ctx), standard, "preview must not equip");
const presets = Array.from({ length: 6 }, (_, i) => tuneRecipe(i, 5));
assert.equal(new Set(presets.map((p) => JSON.stringify(p))).size, 6);
assert(presets.every((p) => p.gears.length === 5));
const invalid = tuneValues(
  {
    boost: 400,
    pressure: -1,
    limiter: NaN,
    bias: Infinity,
    gears: [-1, 100, NaN],
  },
  3,
);
assert.equal(invalid.boost, 1.2);
assert.equal(invalid.pressure, 20);
assert.equal(invalid.limiter, 1);
assert.equal(invalid.bias, 0.6);
assert.deepEqual(invalid.gears, [0.8, 1.2, 1]);

for (const [swap, layout, turbo] of [
  ["k20", "I4", true],
  ["jz", "I6", true],
  ["ls", "V8", false],
  ["s85", "V10", false],
]) {
  const tune = { limiter: 1.06 },
    parts = { engine: 3, ecu: 3 },
    id = "mustang";
  const installed = stats(fixture(id, parts, { swap, tune }));
  const sound = engineSpec({ id, mods: { ...parts, swap, tune } });
  assert.equal(sound.layout, layout);
  assert.equal(sound.turbo, turbo);
  assert.equal(sound.idle, installed.idle);
  assert.equal(sound.limit, installed.redline);
  assert.equal(sound.antiLag, turbo);
}
const boostKit = engineSpec({ id: "350z", mods: { powerStage: 4, ecu: 3 } });
assert(boostKit.turbo && boostKit.antiLag && boostKit.overrun > 0);
const original = levels();
for (const key of ["engine", "effects", "ambience", "interface", "music", "crowd"]) {
  setVolume(key, 3);
  assert.equal(levels()[key], 1);
  setVolume(key, -0.3);
  assert.equal(levels()[key], 0);
  setVolume(key, NaN);
  assert.equal(levels()[key], 0);
  setVolume(key, original[key]);
}
assert.deepEqual(levels(), original);
console.log(
  "Passed " +
    Object.keys(chassis).length +
    " vehicle dyno curves, 11 tuning groups, 6 presets, 4 swap voices and 6 mix levels.",
);
