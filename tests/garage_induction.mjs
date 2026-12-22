// Across all saved grades, the one fitted induction system must drive the
// garage, exhaust layout, preview voice, and strip telemetry consistently.
import assert from "node:assert/strict";
import { compatibleParts, migrateParts, flowOptions, newParts } from "../custom.js";
import { engineSpec } from "../engine.js";
import { exhaustPart, stockTurbo } from "../exhaust.js";
import { chassis, donorPower, drivetrain, mph, ratedPower } from "../physics.js";

let tested = 0;
for (const id of Object.keys(chassis)) {
  for (const swap of ["", ...Object.keys(donorPower)]) {
    const original = swap ? ["k20", "jz"].includes(swap) : stockTurbo.has(id);
    const base = donorPower[swap] || 200;
    assert.equal(ratedPower(id, 200, {swap}), base);
    for (const compressor of [0, 1, 2]) {
      const turbo = compressor === 1 || (!compressor && original);
      const stockBlower = ["red_eye","hellephant"].includes(swap) || (!swap && ["trx", "trackhawk"].includes(id));
      const blower = compressor === 2 || (stockBlower && !compressor);
      for (let grade = 0; grade <= 6; grade++) {
        const raw = { swap, turbo: grade, compressor, ecu: 3, system: 4,
          decal: 1, livery: 3, powerStage: 4, tune: { boost: 1.1 } };
        const mods = compatibleParts(id, raw);
        assert.equal(raw.decal, 1, "previews leave the fitted car intact");
        for (const field of ["decal", "livery", "powerStage", "tune"])
          assert(!(field in mods));
        const parts = newParts(id, mods);
        const compressorOptions = parts.find(p => p[0] === "compressor")[3];
        if (stockBlower) assert.deepEqual(compressorOptions,
          ["Factory supercharger", "Turbo conversion", "Upgraded supercharger"]);
        if (!swap && ["rs4", "m3touring", "temerario"].includes(id)) {
          assert.equal(compressorOptions[0], "Factory twin turbos");
          assert.equal(engineSpec({id, mods}).twins, compressor === 0);
        }
        const title = key => parts.find(p => p[0] === key)[1];
        assert.equal(title("manifold"), turbo ? "Turbo manifold" : "Headers");
        assert.equal(title("intercooler"), turbo || blower ? "Charge cooling" : "Cooling");
        assert.equal(flowOptions(id, mods)[0], turbo ? "Turbo hardware" : blower ? "Blower drive" : "Cylinder head");
        assert.equal(exhaustPart(id, mods)[3][4] === "Turbo-back", turbo);
        const d = drivetrain(id, 200, mods);
        assert.equal(d.hp, ratedPower(id, 200, mods));
        assert.equal(d.peakBar > 0, turbo || blower);
        assert.equal(d.spec.turbo, turbo);
        assert.equal(d.spec.antiLag, turbo);
        assert.equal(d.spec.blower, blower);
        assert.equal(d.spec.exhaustName, exhaustPart(id, mods)[3][4]);
        assert.equal(engineSpec({id, mods: raw}).turbo, turbo);
        assert.equal(engineSpec({id, mods: raw}).blower, blower);
        tested++;
      }
    }
    const pro = drivetrain(id, 200, { swap, gearbox: 6, engine: 8 });
    assert(pro.hp >= 1650);
    const top = pro.spec.limit * Math.PI * 2 * pro.radius * mph / (60 * pro.ratios.at(-1));
    assert(top >= 249.99, id + " " + swap + " overdrive");
  }
}

const legacy = {
  parts: { engine: 1, turbo: 4, compressor: 0, decal: 2, pads: 3, brakes: 2 },
  owned: { compressor: [0], engine: [0, 1], brakes: [0, 2] },
};
const fleet = { powerStage: 3, unlockedStage: 6 };
migrateParts("350z", legacy, fleet);
assert.equal(legacy.parts.compressor, 2);
assert.equal(legacy.parts.brakes, 3);
assert.equal(legacy.parts.engine, 7);
assert.deepEqual(legacy.owned.engine, [0, 1, 6, 7, 8]);
assert.deepEqual(legacy.owned.compressor, [0, 2]);
assert.deepEqual(fleet, {});
legacy.parts.compressor = legacy.parts.engine = 0;
migrateParts("350z", legacy, fleet);
assert.equal(legacy.parts.compressor, 0, "refitting stock stays stock on reload");
assert.equal(legacy.parts.engine, 0);
console.log(tested, "induction configurations, donor power, overdrive and save migration passed.");
