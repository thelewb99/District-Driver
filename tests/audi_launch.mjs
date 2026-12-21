// Check timing at the lights as well as at the flag. A race that finishes
// successfully can still leave a faster car sitting on the grid for seconds.
import assert from "node:assert/strict";
import { simulation, forecast } from "../modes.js";
import { eventsFor } from "../world.js";
import { drivetrain } from "../physics.js";
import { stats } from "../engineering.js";

const cars = { tt: 200, rs3: 401, rs4: 444 };
const upgrades = { engine: 6, turbo: 4, gearbox: 4, tyres: 3, clutch: 2, differential: 2 };
const city = { unlocked: 7, xp: 80000, sportStart: true, records: {}, bosses: {}, series: {} };
for (let i = 0; i < 8; i++) city.bosses[i] = true;
const neutral = () => .5;
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, a + " vs " + b);
let count = 0;
for (const [id, hp] of Object.entries(cars)) {
  for (const parts of [{}, upgrades]) {
    city.fleet = { [id]: {} };
    const ctx = {
      city, S: { carId: id, parts },
      build: () => ({ parts }), base: () => drivetrain(id, hp, parts),
      getCar: key => [key, "", key, 0, cars[key]],
    };
    const modes = new Set();
    for (let i = 0; i < 8; i++) for (const e of eventsFor(ctx, i)) {
      const s = stats(ctx, id, e.weather);
      const sim = simulation(s, e, neutral);
      modes.add(e.mode);
      count++;
      if (e.mode === "bracket") {
        // Equal start times even when the player is much quicker or slower.
        assert(sim.racers.every(r => r.time === sim.racers[0].time));
        const regular = forecast(s, { ...e, mode: "drag" });
        const handicap = forecast(s, e);
        near(handicap.estimate, regular.estimate);
        // A career handicap now matches the healthy build before the
        // draw. The neutral field should stay close, even with upgrades.
        assert(e.adaptive);
        assert(Math.abs(handicap.target / handicap.estimate - 1) < .05);
        // Standalone events retain the original 82% gap adjustment.
        const fixed = forecast(s, { ...e, adaptive: null });
        const fixedDrag = forecast(s, { ...e, mode: "drag", adaptive: null });
        near(fixed.target - fixed.estimate, .18 * (fixedDrag.target - fixedDrag.estimate));
        near(sim.target, handicap.target);
      }
      sim.step(.6);
      for (const r of sim.racers)
        assert(r.progress > 0 && r.mph > 0, id + " " + e.id + " stalled " + r.car);
      if (e.mode !== "bracket") continue;
      sim.step(1000);
      assert(sim.act("push"));
      sim.step(1000);
      const best = sim.result.standings.find(r => r.id);
      near(sim.target, best.time);
      assert.equal(sim.result.win, sim.result.time < best.time);
    }
    assert.equal(modes.size, 12);

    // The handicap is locked before the race. A repair or change of pace
    // replans only the player and never changes the other five finish times.
    const event = eventsFor(ctx, 0).find(e => e.mode === "bracket");
    const car = stats(ctx, id, event.weather);
    car.condition.engine = 55;
    const outcomes = ["push", "ease", "repair"].map(choice => {
      const race = simulation(car, event, neutral);
      race.step(1000);
      assert(race.act(choice));
      race.step(1000);
      assert(!race.result.dnf);
      return race.result;
    });
    const rivals = result => result.standings.filter(d => d.id).map(d => [d.id, d.time]);
    for (const other of outcomes.slice(1)) {
      assert.deepEqual(rivals(other), rivals(outcomes[0]));
      assert(other.time > outcomes[0].time);
    }
    assert(outcomes[2].repaired);
  }
}
console.log(count, "Audi starts, all 12 race modes, Handicap margins, pace changes and repairs passed.");
