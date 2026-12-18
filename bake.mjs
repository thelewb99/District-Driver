// Rebuild the nine original vehicle shells with Node. Only meshes and materials ship to the loader.
import fs from "node:fs";
import { mustangDetails } from "./tools/mustang-details.mjs";
import { shapeShell } from "./models.js";
import * as T from "./three.js";
import { sculpt } from "./sculpt.js";
import { coachwork as sports } from "./sport.js";
import { coachwork as british } from "./british.js";
import { coachwork } from "./coachwork.js";
const html = fs.readFileSync("index.html", "utf8");
const ids = [
  "crz",
  "mustang",
  "mini",
  "camaro",
  "clk",
  "xk8",
  "rcz",
  "406",
  "laguna",
];
for (const id of ids) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
  const [length, width, height, wb, over, R] = JSON.parse(
    html.split("          " + id + ": {\n            d: ")[1].split("],")[0] +
      "]",
  );
  const L = length / 2,
    W = width / 2,
    axles = [L - over, L - over - wb];
  const build =
    ids.indexOf(id) < 3
      ? sculpt
      : id === "xk8"
        ? british
        : ids.indexOf(id) < 5
          ? sports
          : coachwork;
  const shape = shapeShell(id, L, W, height, axles, R);
  function collect(m) {
    const parts = [];
    function add(g, k) {
      const o = new T.Mesh(g);
      parts.push([o, k]);
      return o;
    }
    function box(k, x, y, z, w, h, d, r = 0.015) {
      const obj = add(new T.RoundedBoxGeometry(w, h, d, 1, r), k);
      obj.position.set(x, y, z);
      return obj;
    }
    build({
      baking: true,
      gtDetails: id === "mustang" ? mustangDetails : undefined,
      add,
      box,
      id,
      m,
      L,
      W,
      R,
      axles,
      height,
      drop: 0,
      colors: { roof: true },
      fin: {},
    });
    const groups = new Map();
    for (const [obj, k] of parts) {
      obj.updateMatrix();
      const g = obj.geometry;
      g.applyMatrix4(obj.matrix);
      const p = g.attributes.position,
        ix = g.index?.array || Array.from({ length: p.count }, (_, i) => i);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          edge = Math.min(1, Math.max(0, (Math.abs(z) - L + 0.61) / 0.61)),
          round = build !== coachwork;
        shape(
          p,
          i,
          x * (1 - (round ? 0.019 : 0.065) * edge ** 2),
          y + 0.05 * edge ** 2 * Math.max(0, 1 - y / 0.43),
          z -
            Math.sign(z) *
              edge ** 1.6 *
              (round ? 0.049 : 0.152) *
              ((y - (z > 0 ? 0.416 : 0.514)) / 0.48) ** 2,
        );
      }
      g.computeVertexNormals();
      if (!groups.has(k)) groups.set(k, []);
      const verts = Array.from({ length: p.count }, (_, i) => [
        ...Array.from(p.array.subarray(i * 3, i * 3 + 3), (v) =>
          Math.round((v * 32767) / 3),
        ),
        ...Array.from(
          g.attributes.normal.array.subarray(i * 3, i * 3 + 3),
          (v) => Math.round(v * 127),
        ),
      ]);
      for (let i = 0; i < ix.length; i += 3)
        groups.get(k).push([verts[ix[i]], verts[ix[i + 1]], verts[ix[i + 2]]]);
    }
    return groups;
  }
  const stock = collect({}),
    other = collect({ spoiler: 1 });
  const doc = {
    asset: { version: "2.0", generator: "Drag District" },
    extensionsUsed: ["KHR_mesh_quantization"],
    extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, scale: [3, 3, 3] }],
    meshes: [{ primitives: [] }],
    materials: [],
    bufferViews: [],
    accessors: [],
    buffers: [],
  };
  let bytes = 0,
    bins = [];
  function buffer(data, componentType, type, stride, opts = {}) {
    const bin = Buffer.from(data.buffer);
    const bufferView =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: bytes,
        byteLength: bin.length,
        ...(stride ? { byteStride: stride, target: 34962 } : { target: 34963 }),
      }) - 1;
    const pad = (4 - (bin.length % 4)) % 4;
    bins.push(bin, Buffer.alloc(pad));
    bytes += bin.length + pad;
    return (
      doc.accessors.push({
        bufferView,
        componentType,
        type,
        count: stride ? bin.length / stride : data.length,
        ...(stride ? { normalized: true } : {}),
        ...opts,
      }) - 1
    );
  }
  function mesh(name, tris) {
    if (!tris.length) return;
    const pos = [],
      norm = [],
      indices = [],
      seen = new Map(),
      min = [32767, 32767, 32767],
      max = [-32767, -32767, -32767];
    for (const tri of tris)
      for (const v of tri) {
        const key = v.join();
        if (!seen.has(key)) {
          if (!v.every(Number.isFinite)) throw Error(name);
          seen.set(key, seen.size);
          pos.push(...v.slice(0, 3), 0);
          norm.push(...v.slice(3), 0);
          for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], v[i]);
            max[i] = Math.max(max[i], v[i]);
          }
        }
        indices.push(seen.get(key));
      }
    if (seen.size >= 65535) throw Error(name);
    doc.meshes[0].primitives.push({
      material: doc.materials.push({ name, doubleSided: true }) - 1,
      attributes: {
        POSITION: buffer(new Int16Array(pos), 5122, "VEC3", 8, { min, max }),
        NORMAL: buffer(new Int8Array(norm), 5120, "VEC3", 4),
      },
      indices: buffer(new Uint16Array(indices), 5123, "SCALAR", 0),
    });
  }
  for (const [key, tris] of stock) {
    const bare = other.get(key) || [];
    if (bare.length === tris.length) mesh(key, tris);
    else {
      const common = new Set(
        bare.map((t) => t.flatMap((a) => a.slice(0, 3)).join()),
      );
      const fixed = [],
        wing = [];
      for (const t of tris)
        (common.has(t.flatMap((a) => a.slice(0, 3)).join())
          ? fixed
          : wing
        ).push(t);
      mesh(key, fixed);
      mesh("factory_" + key, wing);
    }
  }
  doc.buffers.push({ byteLength: bytes });
  const json = Buffer.from(JSON.stringify(doc)),
    j = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const words = (...a) => Buffer.from(new Uint32Array(a).buffer);
  const out = Buffer.concat([
    words(0x46546c67, 2, 28 + j.length + bytes, j.length, 0x4e4f534a),
    j,
    words(bytes, 0x004e4942),
    ...bins,
  ]);
  fs.writeFileSync("models/" + id + ".glb", out);
  console.log(id, axles, W - 0.133, R, out.length);
}
