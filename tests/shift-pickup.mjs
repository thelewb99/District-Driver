import assert from "node:assert/strict";
import { chassis, drivetrain, playerShiftTime, advanceShift, shiftDriveLoad, shift, step } from "../physics.js";

const oldPickup = (base, grade) => {
  const duration = Math.max(.06, base * .70) + {green: 0, amber: .10, red: .30}[grade];
  // Before this fix, even the last recovery tick only delivered 44%.
  return duration;
};
let maxCut = 0, maxPickup = 0, prevPickup = 0;
for (const id of Object.keys(chassis)) {
  for (const mods of [{}, {clutch: 3, gearbox: 6}, {compressor: 1}, {compressor: 2}]) {
    const losses = {};
    for (const grade of ["green", "amber", "red"]) {
      const d = drivetrain(id, 280, mods);
      shift(d, grade);
      assert.equal(d.gear, 2, id + " gear engages on input");
      assert.equal(shiftDriveLoad(d), 0, id + " brief clutch cut");
      let milliseconds = 0, cut, pickup, lost = 0, previous = 0;
      while (d.shift > 0) {
        advanceShift(d, step);
        milliseconds += step * 1000;
        const load = shiftDriveLoad(d);
        if (load > 0 && cut === undefined) cut = milliseconds;
        if (load >= .9 && pickup === undefined) pickup = milliseconds;
        assert(load >= previous && load <= 1, id + " monotonic pickup");
        previous = load;
        lost += 1 - load;
      }
      assert(cut <= 50.01 && pickup <= 100.01, [id,grade,cut,pickup]);
      maxCut = Math.max(maxCut, cut);
      maxPickup = Math.max(maxPickup, pickup);
      prevPickup = Math.max(prevPickup, oldPickup(d.shiftDelay,grade) * 1000);
      losses[grade] = lost;
    }
    assert(losses.red > losses.green && losses.amber > losses.green, id + " grades still matter");
    const missed = drivetrain(id, 280, mods);
    shift(missed, "red", true, true);
    assert(missed.shift > playerShiftTime(missed.shiftDelay) + .1, id + " unattended shift penalty");
  }
}
console.log("Roster manual shifts: maximum cut", Math.round(maxCut), "ms, 90% pickup", Math.round(maxPickup), "ms, previous worst", Math.round(prevPickup), "ms");
