// A place change in the first metres used to send some meshes backwards
// a whole grid row, even as the simulation recorded increasing speed.
import assert from "node:assert/strict";
import { stats } from "../engineering.js";
import { simulation } from "../modes.js";
import { drivetrain } from "../physics.js";
import { positionField } from "../street-scene.js";
import { eventsFor } from "../world.js";

const audis = { tt: 200, rs3: 401, rs4: 444 };
const ids = Object.keys(audis);
let starts = 0;
for (const [index, id] of ids.entries()) {
  const parts = {};
  const ctx = {
    S: { carId: id, parts },
    city: { sportStart: true, unlocked: 0, series: {}, records: {}, bosses: {}, fleet: { [id]: {} } },
    getCar: key => [key, "", key, 0, audis[key]],
    build: () => ({ parts }),
    base: () => drivetrain(id, audis[id], parts),
  };
  const events = eventsFor(ctx, 0);
  for (const n of [0, 1, 3, 7]) {
    // Includes the RS 4 and TT pairing in the Backstreets sprint.
    const e = { ...events[n], carId: ids[(index + 1) % ids.length] };
    for (const fps of [12, 30, 60]) {
      const sim = simulation(stats(ctx, id, e.weather), e, () => .73);
      const views = [];
      let { focus } = positionField(views, sim, 0);
      const grid = views.map(v => v.d);
      for (let frame = 0; frame < fps * 4; frame++) {
        const before = views.map(({ d, raw }) => ({ d, raw }));
        sim.step(sim.rate / fps);
        const next = positionField(views, sim, 1 / fps);
        assert(next.focus >= focus, "Camera reversed at a place change");
        focus = next.focus;
        for (const { r, d, raw } of views) {
          const prev = before[r.id];
          const label = [e.id, id, r.car, fps, frame].join(" ");
          // At the exact release time a ~1e-16 m interpolation residual
          // can be smaller than a single representable step in the grid row.
          assert(d >= prev.d, "Reversed " + label);
          if (raw - prev.raw > 1e-12) assert(d > prev.d, "Stalled " + label);
          if (raw === prev.raw) assert.equal(d, prev.d, "Moved before release " + label);
          if (sim.elapsed >= 1) assert(d > grid[r.id], "Still on the grid " + label);
        }
        assert.equal(views[0].d, sim.progress * sim.total);
      }
      starts++;
    }
  }
}
console.log(starts, "six-car starts with every Audi as player and rival moved forward on the street.");
