// Use the same drivetrain, power curve and audio models as the UI.
import assert from "node:assert/strict";
import { chassis, drivetrain, ratedPower } from "../physics.js";
import { engineSpec, levels, setVolume } from "../engine.js";
import { stats, powerAt } from "../engineering.js";
import { sweep } from "../dyno.js";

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

// Cross-check the garage and dyno through every compatible engine,
// induction choice and race box, including the long overdrive.
let checked = 0;
for (const id of Object.keys(chassis)) {
  for (const swap of ["", "k20", "jz", "ls", "s85"]) {
    for (const compressor of [0, 1, 2]) {
      for (const engine of [0, 4, 7, 8]) {
        const parts = { compressor, engine, gearbox: 6, turbo: 6, clutch: 3,
          weight: 3, tyres: 4, intercooler: 3 };
        const ctx = fixture(id, parts, { swap });
        const installed = stats(ctx);
        if (installed.swap !== swap) continue;
        checked++;
        assert(!(installed.turbo && installed.blower));
        assert.equal(installed.hp, ratedPower(id, ctx.getCar(id)[4], { ...parts, swap }));
        assert(Math.abs(sweep(installed).hp - installed.hp) <= 2);
        assert(Number.isFinite(installed.topSpeed));
        assert(installed.ratios.every((v, i, ratios) => i === 0 || v < ratios[i - 1]));
      }
    }
  }
}

// Old presets are retained in saves but cannot silently retune a new build.
const legacy = { tune: { boost: 1.2, limiter: 1.1, gears: [0.8, 1.2] }, powerStage: 4 };
const originalCar = stats(fixture("350z"));
assert.deepEqual(stats(fixture("350z", {}, legacy)), originalCar);
assert.equal(originalCar.boost, 0);
const turboKit = stats(fixture("350z", { compressor: 1, ecu: 3 }));
const supercharger = stats(fixture("350z", { compressor: 2, ecu: 3 }));
assert(turboKit.turbo && !turboKit.blower && turboKit.boost > 0);
assert(supercharger.blower && !supercharger.turbo && supercharger.boost > 0);
assert(turboKit.spec.antiLag && !supercharger.spec.antiLag);
assert(sweep(supercharger).hp > sweep(originalCar).hp);

for (const [swap, layout, turbo] of [
  ["k20", "I4", true],
  ["jz", "I6", true],
  ["ls", "V8", false],
  ["s85", "V10", false],
]) {
  const parts = { engine: 3, ecu: 3 },
    id = "mustang";
  const installed = stats(fixture(id, parts, { swap, ...legacy }));
  const sound = engineSpec({ id, mods: { ...parts, swap } });
  assert.equal(sound.layout, layout);
  assert.equal(sound.turbo, turbo);
  assert.equal(sound.idle, installed.idle);
  assert.equal(sound.limit, installed.redline);
  assert.equal(sound.antiLag, turbo);
}
const boostKit = engineSpec({ id: "350z", mods: { powerStage: 4, ecu: 3 } });
assert(!boostKit.turbo && !boostKit.antiLag, "retired stage must not add a turbo");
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
    " vehicle dyno curves, " + checked + " builds, retired presets, 4 swap voices and 6 mix levels.",
);
