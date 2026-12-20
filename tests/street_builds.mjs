import assert from "node:assert/strict";
import { startCity } from "../city.js";

// Mirror the garage boundary. The active 350Z has changed since its last
// stash. The first opponent owns another 350Z, and we also own a tuned R33.
const models = ["350z", "350z", "r33", "vantage", "mini", "mustang"];
const vehicles = [...new Set(models)].map(id => [id, "", id, "", 276]);
const specs = Object.fromEntries(vehicles.map(([id]) => [id, { d: [4.3, 1.8, 1.4] }]));
const newBuild = id => ({
  parts: { spoiler: id === "r33" ? 2 : 0, wheels: 0 },
  paint: { body: "#112233", rim: "#333333", hood: null },
  finish: {},
});
const S = {
  carId: "350z", cash: 1800,
  builds: { "350z": newBuild("350z"), r33: newBuild("r33") },
  parts: { engine: 3, spoiler: 4, wheels: 2, hood: 1, suspension: 2, compressor: 2 },
  paint: { body: "#ffe099", hood: "#271824", rim: "#bbbbbb" },
  finish: { hood: "Woven carbon" },
  city: { fleet: { "350z": { swap: "ls" }, r33: { swap: "jz" } } },
};
S.builds.r33.parts.wheels = 4;
S.builds.r33.finish.rim = "Gloss";
const { ctx } = startCity({
  S, vehicles, newBuild, getCar: id => vehicles.find(v => v[0] === id),
  snapshot: () => ({ parts: S.parts, paint: S.paint, finish: S.finish }),
  config: (host, role, id, build) => ({
    host, role, id, spec: specs[id], mods: build.parts,
    colors: build.paint, fin: build.finish, night: true,
  }),
  save: () => assert.fail("Preparing the grid must not write a save"),
});
const racers = models.map((car, id) => ({ car, id, colour: "#f0000" + id })).reverse();
const before = structuredClone({ S, racers });
const grid = ctx.streetBuilds(racers);
assert.deepEqual(grid.map(c => c.id), models);
assert.deepEqual(grid[0], { ...ctx.config(), night: false,
  raceSetup: {camber: -1, height: 0, rear: 0, split: 50} });
assert(!grid[1].raceSetup, "a matching rival cannot inherit the player's setup");
assert.equal(grid[0].mods.swap, "ls");
assert.equal(grid[0].mods.spoiler, 4);
assert.deepEqual(grid[0].colors, S.paint);
assert.deepEqual(grid[0].fin, S.finish);
for (const { id, car, colour } of racers) {
  const c = grid[id];
  assert.equal(c.role, "garage");
  assert.equal(c.night, false);
  assert.equal(c.host, null);
  assert(!c.focus);
  assert.deepEqual(c.spec, specs[car]);
  if (id === 0) continue;
  const stock = newBuild(car);
  assert.deepEqual(c.mods, stock.parts);
  assert.deepEqual(c.colors, { ...stock.paint, body: colour });
  assert.deepEqual(c.fin, stock.finish);
}
grid[0].spec.d[0] = 0;
grid[0].colors.hood = "#888888";
grid[0].fin.hood = "Gloss";
grid[0].mods.wheels = 0;
assert.equal(grid[1].spec.d[0], 4.3);
assert.equal(specs["350z"].d[0], 4.3);
assert.deepEqual({ S, racers }, before);
console.log("Six detached garage models, fitted player parts, engine swap and stock opponents passed.");
