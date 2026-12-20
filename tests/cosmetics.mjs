// Exercise the in-game parts lists and the fitted panel meshes without WebGL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as custom from "../custom.js";
import * as fleet from "../fleet.js";
import { acquirePart, repairPaint, repairReceipts } from "../career.js";
import { crewPartPrice } from "../crew_story.js";
import { exhaustPart } from "../exhaust.js";
import { realKits, fittedKits } from "../real-kits.js";
import { addFittedAero, usesFittedCarbon } from "../fitted-aero.js";

function inventory(filename) {
  const html = readFileSync(new URL("../" + filename, import.meta.url), "utf8");
  function section(from, until) {
    const start = html.indexOf(from);
    const end = html.indexOf(until, start);
    assert(start >= 0 && end > start, filename + " " + from);
    return html.slice(start, end);
  }
  const source = [
    section("const catalog =", "const paintParts ="),
    section("const basePaint =", "const fresh ="),
    section("function newBuild(", "function snapshot("),
    section("function repairBuild(", "for (const [id, savedBuild]"),
    filename === "index.html" ? section("function partCost(", "function shopLock(")
      : section("const partCost =", "function horsepower("),
    section("function kitPrice(", "const opponentsById"),
    ";({vehicles, vehicleCatalog, newBuild, repairBuild, activateCatalog, kitPrice, S})",
  ].join("\n");
  return runInNewContext(source,
    { ...custom, ...fleet, exhaustPart, repairPaint, repairReceipts, crewPartPrice, S: {city:{}} },
    { filename });
}

const slots = ["front", "rear", "hood", "skirts", "diffuser", "splitter", "fenders", "spoiler", "roof", "exhaust"];
const game = inventory("index.html"), meet = inventory("meet-test.html");
const ids = catalogue => catalogue.vehicles.map(v => v[0]).join(",");
assert.equal(ids(game), ids(meet));
assert.equal(new Set(ids(game).split(",")).size, 34);

// Load a fully upgraded build in both editors. The parts, purchase history,
// individual colours and finishes must survive a save and reload.
function checkSave(id, rows) {
  const build = game.newBuild(id);
  for (const [index, key] of slots.entries()) {
    const prices = rows.get(key)[4];
    for (let grade = 1; grade < prices.length; grade++)
      acquirePart(build, key, grade, prices[grade]);
    build.parts[key] = prices.length - 1;
    assert(Object.hasOwn(build.paint, key), id + " no paint for " + key);
    build.paint[key] = "#" + (0x123456 * (index + 1)).toString(16);
    build.finish[key] = index % 2 ? "Gloss" : "Matte";
  }
  const save = JSON.stringify(build);
  for (const editor of [game, meet]) {
    const restored = editor.repairBuild(id, JSON.parse(save));
    assert.deepEqual(structuredClone(restored), JSON.parse(save), id + " lost saved choices");
  }
}

// Each kit costs only the missing parts. A saved purchase is free to refit,
// even where two packages share a component or the car starts with it.
function checkPrices(id, rows, kits) {
  for (const editor of [game, meet]) {
    const build = editor.newBuild(id);
    editor.activateCatalog(id);
    Object.assign(editor.S, build);
    for (const [index, [name, , selection]] of kits.entries()) {
      const quote = editor.kitPrice(index);
      let expected = 0;
      for (const [key, grade] of Object.entries(selection)) {
        if (build.owned[key].includes(grade)) continue;
        const cost = rows.get(key)[4][grade];
        expected += cost;
        acquirePart(build, key, grade, cost);
      }
      assert.equal(quote, expected, id + " " + name + " package price");
      assert.equal(editor.kitPrice(index), 0, id + " " + name + " refit");
    }
  }
}

// A save stores grade numbers per panel. Additional choices must leave the
// original packages in place and still resolve to the same named hardware.
function checkOriginalKits(vehicle, rows, kits) {
  const id = vehicle[0];
  if (realKits[id]) {
    for (const [index, branded] of realKits[id].entries()) {
      const [name, , selection, source] = kits[index];
      assert.equal(name, branded.name);
      assert.equal(source, branded.source);
      const expected = {};
      for (const key of branded.pieces) {
        const grade = realKits[id].filter(k => k.pieces.includes(key)).indexOf(branded) + 1;
        expected[key] = grade;
        const fitted = fittedKits[id].filter(k => k.pieces.includes(key))[grade - 1];
        assert.equal(fitted.style, branded.style, id + " " + key);
        assert(rows.get(key)[3][grade].includes(name), id + " " + key);
      }
      assert.deepEqual({ ...selection }, expected, id + " " + name);
    }
  } else if (id === "r33") {
    assert.deepEqual(Array.from(kits.slice(0, 10), k => k[2].front), [1,2,3,4,5,6,7,8,9,10]);
    assert.deepEqual(Array.from(kits.slice(3, 6), k => k[2].fenders), [1, 2, 3]);
  } else {
    const labels = {};
    for (const [index, [name, source, items]] of vehicle[10].entries()) {
      assert.equal(kits[index][0], name);
      assert.equal(kits[index][3], source);
      const expected = {};
      for (const [key, label] of Object.entries(items)) {
        const order = labels[key] ||= [];
        if (!order.includes(label)) order.push(label);
        expected[key] = order.indexOf(label) + 1;
        assert.equal(rows.get(key)[3][expected[key]], label);
      }
      assert.deepEqual({ ...kits[index][2] }, expected, id + " " + name);
    }
    if (id === "xk8")
      assert.deepEqual({ ...kits[3][2] }, {front:3, hood:4, spoiler:4, compressor:2, intake:1, manifold:1});
  }
}

// Sample the same profiles as the renderer. A part must add a distinct
// shape, have finite coordinates in metres and use its own paint channel.
function fittedShape(id, key, grade) {
  const [front, rear, , R] = fleet.fleetFit[id];
  const [length, width, height] = fleet.fleetSpecs[id].d;
  const label = id + " " + key + " #" + grade;
  const meshes = [], coords = [];
  addFittedAero({
    config: { id, mods: { [key]: grade } }, body: { userData: {} },
    axles: [front, rear], R,
    sweepPart(material, count, section, point) {
      const mesh = { material, userData: {} };
      meshes.push(mesh);
      for (let i = 0; i <= count; i++) for (const q of section) {
        const [x, y, z] = point(i / count, ...q);
        assert(Math.abs(x) < width / 2 + .35 && y >= 0 && y < height + .4 &&
          Math.abs(z) < length / 2 + .45, label + " invalid vertex");
        coords.push(Math.round(x * 10000), Math.round(y * 10000), Math.round(z * 10000));
      }
      return mesh;
    },
  });
  assert(coords.length, label + " missing geometry");
  assert(meshes.some(m => m.material === "kit_" + key), label + " missing paint channel");
  for (const mesh of meshes) {
    assert.equal(mesh.userData.fleetPiece, key, label);
    if (mesh.material.startsWith("kit_")) assert.equal(mesh.material, "kit_" + key, label);
  }
  if (key === "hood" || key === "roof") {
    // A long central bulge, full-width lip and ram scoop cross the
    // centreline. Paired ducts, fins and louvres must leave it clear.
    const central = grade === 2 || (key === "hood" && grade === 4);
    const intake = grade === 3 || (key === "hood" && grade === 4);
    assert.equal(coords.some((x,i) => i%3 === 0 && Math.abs(x)<100), central, label);
    assert.equal(meshes.some(m => m.material === "graphite"), intake, label);
    assert.equal(usesFittedCarbon(id,key,{[key]:grade}), grade >= 3, label);
  }
  return coords.join(",");
}

let count = 0, meshes = 0;
for (const vehicle of game.vehicles) {
  const id = vehicle[0];
  const { parts, kits } = game.vehicleCatalog(id);
  const other = meet.vehicleCatalog(id);
  assert(JSON.stringify(parts) === JSON.stringify(other.parts), id + " meet parts differ");
  assert(JSON.stringify(kits) === JSON.stringify(other.kits), id + " meet kits differ");
  const rows = new Map(parts.map(p => [p[0], p]));
  assert.equal(rows.size, parts.length, id + " duplicate slot");
  checkSave(id, rows);
  let bodyOptions = 0;
  for (const [key, , group, labels, prices, effects] of parts) {
    if (group !== "body") continue;
    bodyOptions += labels.length - 1;
    const label = id + " " + key;
    assert(labels.length > 1 && labels.every(s => s.trim()), label);
    assert.equal(new Set(labels).size, labels.length, label + " duplicate choice");
    assert.equal(labels.length, prices.length, label);
    assert.equal(labels.length, effects.length, label);
    assert.equal(prices[0], 0, label);
    assert(prices.slice(1).every(n => Number.isFinite(n) && n > 0), label);
  }
  assert.equal(bodyOptions, id === "r33" ? 80 : 54, id + " non-stock cosmetic count");
  for (const key of slots) {
    assert.equal(rows.get(key)?.[2], "body", id + " missing " + key);
    if (!fleet.fleetSpecs[id]) continue;
    const styles = fittedKits[id].filter(k => k.pieces.includes(key)).map(k => k.style);
    assert.equal(styles.length, 4, id + " " + key);
    assert.equal(rows.get(key)[3].length, 5, id + " " + key);
    const shapes = new Set();
    for (let grade = 1; grade <= 4; grade++) {
      const shape = fittedShape(id, key, grade);
      assert(!shapes.has(shape), id + " " + key + " duplicate geometry #" + grade);
      shapes.add(shape);
      meshes++;
    }
  }
  checkOriginalKits(vehicle, rows, kits);
  assert.equal(kits.length, 12, id + " kit count");
  const names = new Set(), combinations = new Set();
  for (const [name, description, selection, source] of kits) {
    const label = id + " " + name;
    assert(name.trim() && description.trim() && !names.has(name), label);
    names.add(name);
    const entries = Object.entries(selection).sort();
    const spec = JSON.stringify(entries);
    assert(!combinations.has(spec), label + " duplicate kit");
    combinations.add(spec);
    const revline = name.startsWith("Revline ");
    if (revline) assert.equal(source, null, label);
    assert(entries.length >= (revline ? 2 : 1), label);
    for (const [key, grade] of entries) {
      const row = rows.get(key);
      assert(Number.isInteger(grade) && grade > 0 && row?.[3][grade] && row[4][grade] > 0,
        label + " unavailable " + key + " #" + grade);
      if (revline && fittedKits[id])
        assert.equal(fittedKits[id].filter(k => k.pieces.includes(key))[grade - 1].source,
          null, label + " uses branded " + key);
    }
    count++;
  }
  checkPrices(id, rows, kits);
}
// Inspect the swept lip from the liner to the outside face. Its ends
// must close against the bumper and sill even at full suspension drop.
for (const [id, [front, rear, , R]] of Object.entries(fleet.fleetFit)) {
  for (const fenders of [1, 2, 3, 4]) for (const drop of [0, .054]) {
    let arches = 0;
    addFittedAero({
      config: { id, mods: { fenders } }, body: { userData: {} }, axles: [front, rear], R, drop,
      sweepPart(material, count, section, point) {
        assert.equal(material, "kit_fenders");
        const edge = [];
        for (let i = 0; i <= count; i++) {
          const row = section.map(q => point(i / count, ...q));
          const x = Math.max(...row.map(p => Math.abs(p[0])));
          const width = x - Math.abs(row[0][0]);
          assert(width <= (i === 0 || i === count ? .014 : .083), id + " protruding flare");
          if (id === "v12vantage" && row[0][2] > 0)
            assert(row.every(p => p[1] - drop < .740), "Flare reaches the V12 bonnet");
          edge.push(x);
        }
        for (let i = 1; i < count; i++)
          assert(Math.abs(edge[i-1] + edge[i+1] - 2*edge[i]) < .008, id + " uneven arch");
        arches++;
        return { userData: {} };
      },
    });
    assert.equal(arches, 4, id + " missing arch");
  }
}
console.log(game.vehicles.length + " cars, " + count + " kits and " + meshes + " individually fitted options passed.");
