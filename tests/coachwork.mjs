// Run from the repository root with node tests/coachwork.mjs.
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { fit, replacements } from "../models.js";

const cars = [
  "crz",
  "e46",
  "clk",
  "xk8",
  "rcz",
  "406",
  "laguna",
];
const html = readFileSync("index.html", "utf8");
const close = (actual, target, tolerance, label) =>
  assert(
    Math.abs(actual - target) <= tolerance,
    `${label}: got ${actual}, expected ${target} ± ${tolerance}`,
  );

for (const id of cars) {
  const [length, width, height, wb] = JSON.parse(
    html.split("          " + id + ": {\n            d: ")[1].split("],")[0] +
      "]",
  );
  const glb = readFileSync("models/" + id + ".glb");
  assert.equal(glb.readUInt32LE(8), glb.length);
  const end = 20 + glb.readUInt32LE(12);
  const data = JSON.parse(glb.subarray(20, end).toString());
  const bin = glb.subarray(end + 8);
  const [front, rear] = fit[id];
  close(front - rear, wb, 0.001, id + " wheelbase");
  const bounds = [
    [Infinity, -Infinity],
    [Infinity, -Infinity],
    [Infinity, -Infinity],
  ];
  let crown = 0;
  const slots = new Set();
  const scale = data.nodes[0].scale;
  for (const primitive of data.meshes[0].primitives) {
    const material = data.materials[primitive.material].name;
    slots.add(material);
    const vertices = data.accessors[primitive.attributes.POSITION];
    const normals = data.accessors[primitive.attributes.NORMAL];
    const indices = data.accessors[primitive.indices];
    const view = data.bufferViews[vertices.bufferView];
    const iv = data.bufferViews[indices.bufferView];
    assert.equal(vertices.componentType, 5122);
    assert(vertices.normalized);
    assert.equal(normals.count, vertices.count);
    assert.equal(indices.count % 3, 0);
    const seen = new Set();
    for (let i = 0; i < indices.count; i++) {
      const n = indices.componentType === 5123 ? 2 : 4;
      const j = bin.readUIntLE(
        (iv.byteOffset || 0) + (indices.byteOffset || 0) + n * i,
        n,
      );
      assert(j < vertices.count, id + " has an invalid triangle");
      if (seen.has(j)) continue;
      seen.add(j);
      if (
        ![
          "hood",
          "body",
          "roof",
          "rear",
          "front",
          "fenders",
          "mini_arch",
          "mini_sill",
          "skirts",
          "black",
          "rubber",
          "splitter",
          "diffuser",
          "glass",
        ].includes(material)
      )
        continue;
      const start =
        (view.byteOffset || 0) +
        (vertices.byteOffset || 0) +
        (view.byteStride || 6) * j;
      const xyz = scale.map(
        (v, k) => (v * bin.readInt16LE(start + 2 * k)) / 32767,
      );
      for (let axis = 0; axis < 3; axis++) {
        bounds[axis][0] = Math.min(bounds[axis][0], xyz[axis]);
        bounds[axis][1] = Math.max(bounds[axis][1], xyz[axis]);
      }
      // Exclude roof aerials and boot-mounted wings.
      if (Math.abs(xyz[2]) < 0.56 && Math.abs(xyz[0]) > 0.17)
        crown = Math.max(crown, xyz[1]);
    }
  }
  for (const material of ["front", "body", "rear", "glass", "lamp", "red"])
    assert(slots.has(material), id + " missing " + material);
  const span = (axis) => bounds[axis][1] - bounds[axis][0];
  close(span(2), length, 0.008, id + " length");
  close(span(0), width, 0.005, id + " width");
  close(crown, height, 0.018, id + " roof");
  console.log(
    id,
    [span(2), span(0), crown].map((v) => Math.round(v * 1000)).join(" × ") +
      " mm",
  );
}

// These artist files replace the old hand-shaped bodies. Test the exact
// assets shipped to the renderer, including both float and quantised meshes.
for (const id of ["mustang", "camaro", "mini", "escort", "vantage"]) {
  const source = replacements[id];
  const [length, , , wb] = JSON.parse(
    html.split("          " + id + ": {\n            d: ")[1].split("],")[0] + "]",
  );
  const glb = readFileSync("models/" + id + "-source.glb");
  assert.equal(glb.readUInt32LE(8), glb.length);
  const data = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  const meta = data.asset.extras;
  assert.equal(meta.source, source.source);
  assert(meta.author.startsWith(source.author));
  assert(meta.license.startsWith(source.license));
  assert(meta.modifications);
  const node = data.nodes[0];
  const slots = new Set();
  let near = Infinity, far = -Infinity;
  for (const p of data.meshes[node.mesh].primitives) {
    const pos = data.accessors[p.attributes.POSITION];
    const factor = (node.scale?.[2] ?? 1) / (pos.normalized ? 32767 : 1);
    near = Math.min(near, pos.min[2] * factor);
    far = Math.max(far, pos.max[2] * factor);
    assert.equal(pos.count, data.accessors[p.attributes.NORMAL].count);
    assert.equal(data.accessors[p.indices].count % 3, 0);
    slots.add(data.materials[p.material].name.replace(/^district_|_\d+$/g, ""));
  }
  for (const part of ["body", "roof", "front", "rear", "glass", "hood", "tail", "fenders"])
    assert(slots.has(part), id + " missing " + part);
  close(far - near, length, 0.002, id + " length");
  close(fit[id][0] - fit[id][1], wb, 0.001, id + " wheelbase");
  console.log(id, "import, dimensions, material slots and credits passed");
}
