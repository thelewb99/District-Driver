import { applyCabin } from "./cabin.js";
import { fleetSpecs } from "./fleet.js";
import { addFittedAero, addVantagePanels, fittedFlare, usesFittedCarbon } from "./fitted-aero.js";
import { fitSpoiler, spoilerKind, separateMustang, wingFlap } from "./aero.js";
import { exhaustFlash } from "./engine.js";
import { systemFor } from "./exhaust.js";
import { drawStockCard, useCard } from "./showroom.js";
import { settings } from "./settings.js";
import { applyCustom, suspensionDrop, camberAngle } from "./custom.js";
import { tailFX, patrol } from "./carpark.js";
import { sculpt } from "./sculpt.js";
import { softwareRenderer } from "./software.js";
import { coachwork, sample } from "./coachwork.js";
import { coachwork as british } from "./british.js";
import { coachwork as sports } from "./sport.js";
import { fit, districtFit, shapeShell, replacements } from "./models.js";
import {
  tyreTread,
  bench,
  brakeAssembly,
  cameraFor,
  exposed,
  isBench,
} from "./inspection.js";
import * as T from "./three.js";
const PI = Math.PI,
  sides = [-1, 1],
  clamp = (n, a, b) => Math.min(b, Math.max(a, n));
let renderer,
  environment,
  skyline,
  views = [],
  generation = 0;
const camera = new T.PerspectiveCamera(26, 1, 0.05, 50);
const angles = {
  front: [0.722, 0.151],
  rear: [PI - 0.745, 0.15],
  top: [PI / 2, PI / 2 - 0.002],
  side: [PI / 2, 0.028],
  nose: [0, 0.038],
  tail: [PI, 0.038],
};
const mainOrbit = { angle: angles.front[0], elevation: angles.front[1], zoom: 1 };
function showAngle(key) {
  document.querySelectorAll(".views [data-view]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.view === key)));
}

const textures = {};
function texture(kind) {
  if (textures[kind]) return textures[kind];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  if (kind === "shadow") {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#000");
    g.addColorStop(0.62, "#000c");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  } else {
    let seed = 32;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4096; i++) {
      let woven = kind === "Woven carbon",
        brush = kind === "Brushed metal";
      const x = i % 64,
        y = i >> 6;
      let light = brush
        ? 70 + random() * 30
        : woven
          ? ((x + y) % 4 < 2 ? 30 : 17) + random() * 5
          : 9 + random() * 38;
      c.fillStyle = "hsl(213,8%," + light + "%)";
      c.save();
      if (woven) {
        c.translate(x * 4, y * 4);
        if ((x + y) % 4 < 2) {
          c.translate(4, 0);
          c.rotate(PI / 2);
        }
        c.fillRect(0, 0, 4, 4);
        c.fillStyle = "#0006";
        c.fillRect(0, 0, 1, 4);
      } else {
        c.translate(random() * 256, random() * 256);
        if (!brush) c.rotate(random() * PI);
        c.fillRect(-10, -1, brush ? 110 : 19, brush ? 1 : 5);
      }
      c.restore();
    }
  }
  // The software renderer samples raw UVs without a texture matrix. Bake
  // the finer weave into the tile itself to keep the same scale in both
  // renderers. Each 625 mm body tile now has 256 tows instead of 64.
  let tile = canvas;
  if (kind.includes("carbon")) {
    tile = document.createElement("canvas");
    tile.width = tile.height = 512;
    const ctx = tile.getContext("2d");
    const size = kind === "Woven carbon" ? 128 : 256;
    for (let x=0;x<512;x+=size) for (let y=0;y<512;y+=size)
      ctx.drawImage(canvas,x,y,size,size);
  }
  const t = new T.CanvasTexture(tile);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return (textures[kind] = t);
}
// AA can only change when creating a context. Retire the old one before
// replacing it to stay within Safari's WebGL context budget.
let graphics, studioTarget, contextKey;
function setup() {
  graphics = settings();
  const next = graphics.aa + ":" + graphics.reflections;
  if (renderer && next === contextKey) return;
  contextKey = next;
  if (renderer && !renderer.software) {
    studioTarget?.dispose();
    studioTarget = null;
    renderer.dispose();
    renderer.forceContextLoss();
  }
  const canvas = document.createElement("canvas");
  const fallback = () => {
    renderer = softwareRenderer(document.createElement("canvas"));
    document.documentElement.dataset.graphics = "software";
    environment = null;
  };
  try {
    const context = canvas.getContext("webgl2", {
      antialias: graphics.aa,
      alpha: true,
    });
    if (!context) return fallback();
    renderer = new T.WebGLRenderer({
      canvas,
      context,
      antialias: graphics.aa,
      alpha: true,
    });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.77;
    const room = new T.RoomEnvironment(),
      pm = new T.PMREMGenerator(renderer);
    // Bake the soft box reflections once per session.
    if (graphics.reflections === "high") {
      for (const side of sides) {
        // Narrow vertical bounce cards give the rounded lamp covers and
        // bumpers readable edges when viewed straight on.
        const panel = new T.Mesh(
          new T.PlaneGeometry(0.6, 3.6),
          new T.MeshBasicMaterial({ color: new T.Color(3.7, 4.05, 4.5), side: T.DoubleSide }),
        );
        panel.position.set(side * 2.94, 1.1, 2.64);
        panel.lookAt(0, 0.7, 0);
        room.add(panel);
        const strip = new T.Mesh(
          new T.PlaneGeometry(7, 0.32),
          new T.MeshBasicMaterial({
            color: new T.Color(5, 5.6, 6.3),
            side: T.DoubleSide,
          }),
        );
        strip.position.set(side * 3.5, 1.82, 0);
        strip.rotation.y = PI / 2;
        room.add(strip);
      }
    }
    studioTarget = pm.fromScene(
      room,
      graphics.reflections === "high" ? 0.015 : 0.14,
    );
    environment = studioTarget.texture;
    room.dispose();
    pm.dispose();
    document.documentElement.dataset.graphics = "webgl";
    canvas.addEventListener("webglcontextlost", (e) => {
      if (renderer.domElement !== canvas) return;
      e.preventDefault();
      fallback();
      views.forEach(draw);
    });
  } catch (e) {
    console.warn("Switching to software 3D", e);
    fallback();
  }
}
// Some imported arches and undertrays span a wheel well in one long
// triangle. Split those edges once on load so the liner can follow the
// tyre. Limit the extra vertices to the affected slots on each shell.
function refineArches(id, meshes) {
  const slots = fleetSpecs[id] ? ["body", "original"] : {
    mustang: ["rubber"], camaro: ["rubber"], celica: ["rubber"], clk: ["rubber"],
    e46: ["black", "front", "fenders"], challenger: ["black", "body", "fenders"],
    r33: ["black", "etkc"], laguna: ["original"],
    c2: ["black"], xk8: ["black"], m3: ["black"], mgb: ["black"],
    alpine: ["black"], rcz: ["black"], corvette: ["black"],
    vantage: ["original"],
  }[id];
  if (!slots) return;
  for (const {geo, key} of meshes) {
    if (slots.includes(key)) splitEdges(geo, fit[id] || [1.292, -1.298, .757, .342]);
  }
}
function splitEdges(geo, [front, rear, center, radius], edge = .113) {
  const p = geo.attributes.position, indices = geo.index?.array;
  const cuts = new Map(), extra = [], output = [];
  const coord = (i,k) => i < p.count ? p.getComponent(i,k) : extra[i-p.count][2+k];
  function midpoint(a,b) {
    const key = Math.min(a,b) * 10000000 + Math.max(a,b);
    if (cuts.has(key)) return cuts.get(key);
    const n = p.count + extra.length;
    extra.push([a,b,...[0,1,2].map(k => (coord(a,k) + coord(b,k)) / 2)]);
    cuts.set(key,n);
    return n;
  }
  function split(a,b,c) {
    const x=coord(a,0), y=coord(a,1), z=coord(a,2),
      X=coord(b,0), Y=coord(b,1), Z=coord(b,2),
      u=coord(c,0), v=coord(c,1), w=coord(c,2);
    const high = Math.max(z,Z,w) + radius + .08;
    const low = Math.min(z,Z,w) - radius - .08;
    if (Math.max(Math.abs(x),Math.abs(X),Math.abs(u)) > center-.235 &&
        Math.min(y,Y,v) < radius*2+.13 &&
        ((high > front && low < front) || (high > rear && low < rear))) {
      const ab=(x-X)**2+(y-Y)**2+(z-Z)**2,
        bc=(u-X)**2+(v-Y)**2+(w-Z)**2,
        ca=(x-u)**2+(y-v)**2+(z-w)**2;
      // Longest-edge bisection preserves the winding and keeps neighbouring
      // triangles on the same edge, including across material boundaries.
      if (Math.max(ab,bc,ca) > edge**2) {
        if (bc>ab && bc>=ca) [a,b,c]=[b,c,a];
        else if (ca>ab) [a,b,c]=[c,a,b];
        const d = midpoint(a,b);
        split(a,d,c);
        split(d,b,c);
        return;
      }
    }
    output.push(a,b,c);
  }
  for (let i=0; i<(indices?.length ?? p.count); i+=3) {
    if (indices) split(indices[i],indices[i+1],indices[i+2]);
    else split(i,i+1,i+2);
  }
  if (!extra.length) return;
  for (const [name,attr] of Object.entries(geo.attributes)) {
    const n = attr.itemSize, data = new Float32Array((p.count+extra.length)*n);
    if (!attr.isInterleavedBufferAttribute && !attr.normalized) data.set(attr.array);
    else for (let i=0; i<p.count; i++)
      for (let j=0; j<n; j++) data[i*n+j]=attr.getComponent(i,j);
    extra.forEach(([a,b],i) => {
      for (let j=0; j<n; j++) data[(p.count+i)*n+j]=(data[a*n+j]+data[b*n+j])*.5;
    });
    geo.setAttribute(name, new T.Float32BufferAttribute(data,n));
  }
  geo.setIndex(output);
}
async function source() {
  if (!skyline)
    skyline = new T.GLTFLoader()
      .loadAsync("./r33-district.glb")
      .then(({ scene }) => {
        scene.updateMatrixWorld(true);
        const meshes = [];
        scene.traverse((o) => {
          if (!o.isMesh) return;
          const name = o.geometry.name || o.name;
          if (/^(Object_4|tire33)|brakedisc|caliper|^etkc_exhaust/.test(name))
            return;
          const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
          if (name.includes("bumper_F_tun_black")) {
            const p = geo.attributes.position;
            let ids = [];
            const ix = geo.index.array;
            for (let i = 0; i < ix.length; i += 3) {
              const tri = ix.slice(i, i + 3);
              if (!tri.some((k) => p.getY(k) < 0.26 || p.getZ(k) > 2.252))
                ids.push(...tri);
            }
            geo.setIndex(ids);
          }
          const mat = o.material.name.replace("DD_", "");
          if (
            name.includes("bumper_F_tun_chrome") ||
            name.includes("bumper_F_tun_red")
          )
            return;
          // The supplied export combines boot and wing, and roof and shell.
          const split = name.includes("trunk") || mat === "body",
            pos = geo.attributes.position;
          if (split) {
            let below = [],
              above = [],
              indices = geo.index.array;
            for (let i = 0; i < indices.length; i += 3) {
              const tri = indices.slice(i, i + 3);
              const high = tri.some(
                (k) => pos.getY(k) > (mat === "body" ? 1.245 : 1.023),
              );
              (high ? above : below).push(...tri);
            }
            if (above.length)
              meshes.push({
                geo: geo.clone().setIndex(above),
                key: mat === "body" ? "roof" : "wing",
                name,
              });
            geo.setIndex(below);
          }
          meshes.push({ geo, key: mat, name, original: o.material });
        });
        refineArches("r33", meshes);
        return meshes;
      })
      .catch((e) => {
        skyline = null;
        throw e;
      });
  return skyline;
}
// Several exports divide the bonnet or roof by triangle centroid. Woven
// finishes make the stair steps conspicuous. These sections trace a clean
// inset on the original shell (longitudinal position, half width, mm).
const panelSeams = {
  "350z": {
    hood: [[910,540],[1250,564],[1480,552],[1630,530],[1870,456],[1920,396],[1960,250]],
    roof: [[-761,478],[-685,509],[-40,510],[48,457],[77,337]],
  },
  mgb: { hood: [[838,428],[922,451],[1260,464],[1625,453],[1760,430],[1800,361]] },
  tt: { hood: [[1076,539],[1180,555],[1645,560],[1805,546],[1900,497],[1970,430]] },
  corvette: {
    hood: [[710,595],[995,594],[1540,578],[1660,568],[1750,493],[1805,408],[1834,306]],
    roof: [[-941,241],[-833,326],[-685,402],[-555,431],[-321,444],[-177,404],[-125,328]],
  },
};
// Split crossing triangles once, when loading the car. Adjacent finishes
// share their edge positions and normals without an extra layer of paint.
function splitPanel(geo, profile, meshes, minHeight, surround) {
  const p=geo.attributes.position, n=geo.attributes.normal, ix=geo.index?.array;
  const xyz=Array.from(p.array), normals=Array.from(n.array);
  const planes=[
    i=>xyz[i*3+2]*1000-profile[0][0],
    i=>profile[profile.length-1][0]-xyz[i*3+2]*1000,
  ];
  if (minHeight) planes.unshift(i=>xyz[i*3+1]-minHeight);
  for(let j=1;j<profile.length;j++) {
    const [z,w]=profile[j-1], [z1,w1]=profile[j];
    const slope=(w1-w)/(z1-z);
    for(const s of sides)
      planes.push(i=>w+slope*(xyz[i*3+2]*1000-z)-s*xyz[i*3]*1000);
  }
  const centre=[], border=[];
  function fan(indices,poly) {
    for(let j=2;j<poly.length;j++)indices.push(poly[0],poly[j-1],poly[j]);
  }
  for(let i=0;i<(ix?.length??p.count);i+=3) {
    let poly=ix?[ix[i],ix[i+1],ix[i+2]]:[i,i+1,i+2];
    for(const dist of planes) {
      const inner=[], outer=[];
      let outside=false;
      let a=poly[poly.length-1], da=dist(a);
      for(const b of poly) {
        const db=dist(b);
        if(da*db<0) {
          const t=da/(da-db), k=xyz.length/3;
          for(const data of [xyz,normals])
            for(let axis=0;axis<3;axis++)
              data.push((1-t)*data[3*a+axis]+t*data[3*b+axis]);
          inner.push(k);
          outer.push(k);
        }
        if(db>=0)inner.push(b);
        if(db<=0)outer.push(b);
        if(db<0)outside=true;
        a=b; da=db;
      }
      if(outside)fan(border,outer);
      poly=inner;
      if(poly.length<3)break;
    }
    fan(centre,poly);
  }
  for(const attr of Object.keys(geo.attributes)) geo.deleteAttribute(attr);
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  geo.normalizeNormals();
  geo.setIndex(centre);
  meshes.push({geo:geo.clone().setIndex(border),key:surround ? "original" : "body",
    name:"surround",original:surround});
}
// Select whole islands inside measured envelopes, never a slice through
// the door or mirror glass. Some files label door handles as mirrors and
// place the actual caps in the textured trim. For the Audis the cap
// reaches further forward than the lens and indicator strip.
const trimPanels = {
  rs4:   ["district_original_13", "mirror", .805, 1.003, 1.119, .499, .693, .64],
  rs3:   ["district_original_3",  "mirror", .79, .94, 1.05, .506, .69, .65],
  m3touring: ["district_original_1", "mirror", .77, .97, 1.1, .445, .645],
  trx:   ["district_original_3", "mirror", .99, 1.48, 1.635, .978, 1.19, 1.17],
  temerario: ["district_original_22", "mirror", .90, .82, .935, .477, .735, .70],
  golfr: ["district_original_7", "mirror", .825, .98, 1.081, .475, .675, .665],
  gt3rs: ["district_original_29", "mirror", .81, .861, 1.004, .23, .473],
  lc500: ["district_original_29", "roof", 0, 1.22, 1.305, -.934, .116],
  f12:   ["district_mirror_17", "mirror", .82, .865, 1.015, -.067, .17],
  "812": ["district_mirror_20", "mirror", .875, .915, 1.035, -.07, .165],
  trackhawk: ["district_mirror_4", "mirror", .87, 1.235, 1.38, .54, .73],
};
// The factory rear groups include boot lids and even roof spoilers.
// Keep only complete bumper islands below each model's upper joint.
const bumperHeight = {
  v12vantage:.73, f12:.79, "812":.878, rs4:.81, rs3:.81, m3touring:.83,
  gt3rs:.81, temerario:.84, lc500:.875, golfr:.83, trackhawk:1.0,
};
// These files put the roof skin in the main body and label the C-pillars
// as roof. Use an inset on the actual skin, above the passenger cabin.
const roofProfiles = {
  f12: [[-1010,390],[-930,500],[-510,532],[-305,520],[-268,420]],
  "812": [[-905,408],[-825,500],[-465,530],[-235,514],[-190,385]],
  rs3: [[-1090,410],[-990,490],[-620,529],[187,526],[305,465]],
};
function extractPanel(geo, key, envelope, meshes, original) {
  const selected = [], rest = outsidePanel(geo, envelope, selected);
  if (!selected.length) return;
  // Share immutable source attributes, but use disjoint indices.
  const part = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) part.setAttribute(name, attr);
  meshes.push({ geo: part.setIndex(selected), key,
    name: original ? "paintable_trim" : key, original });
  geo.setIndex(rest);
}
const shells = new Map();
const hasRebuiltShell = (id) => !!districtFit[id] || id === "e46";
async function vehicleSource(id) {
  if (id === "r33") return source();
  if (!fit[id]) return null;
  const replacement = replacements[id];
  // Hold a full grid plus four recent cars. Long dealership visits should
  // not pin the geometry and textures of the entire collection on a phone.
  if (shells.has(id)) {
    const cached = shells.get(id);
    shells.delete(id);
    shells.set(id, cached);
    return cached;
  }
  if (shells.size >= 10) {
    const oldest = shells.keys().next().value;
    const previous = shells.get(oldest);
    shells.delete(oldest);
    previous.then(meshes => {
      for (const { geo, original } of meshes || []) {
        geo.dispose();
        if (!original) continue;
        for (const map of Object.values(original)) {
          if (map?.isTexture) {
            smallMaps.get(map)?.dispose();
            map.dispose();
          }
        }
        original.dispose();
      }
    }, () => {});
  }
  const pending = new T.GLTFLoader()
    // Old garage and review pages can leave the previous shell in the
    // browser HTTP cache, independently of the service worker cache.
    .loadAsync(
      replacement
        ? "./models/" + id + "-source.glb?v=" + replacement.version
        : "./models/" + id + ".glb" + (hasRebuiltShell(id) ? "?v=15" : ""),
    )
    .then(({ scene }) => {
      const meshes = [];
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        if (!o.isMesh) return;
        // Imported files may instance a single mesh at multiple positions.
        // Bake the world matrix once per instance, keeping the original UVs.
        const slot = replacement
          ? /^district_([a-z_]+)_\d+$/.exec(o.material.name)?.[1]
          : null;
        if (replacement && !slot) throw Error("Unmapped car material");
        if (slot === "omit") return;
        const geo = replacement ? o.geometry.clone() : o.geometry;
        if (!geo.attributes.normal) geo.computeVertexNormals();
        for (const attr of ["position", "normal"]) {
          const a = geo.attributes[attr],
            data = new Float32Array(a.count * 3);
          for (let i = 0; i < a.count; i++) {
            data[3 * i] = a.getX(i);
            data[3 * i + 1] = a.getY(i);
            data[3 * i + 2] = a.getZ(i);
          }
          geo.setAttribute(attr, new T.Float32BufferAttribute(data, 3));
        }
        geo.applyMatrix4(o.matrixWorld);
        geo.computeBoundingSphere();
        if (replacement) {
          if (id === "mustang") separateMustang(geo, slot, meshes);
          let key = slot;
          const panel = trimPanels[id];
          if (panel && panel[0] === o.material.name)
            extractPanel(geo, panel[1], panel.slice(2), meshes, slot === "original" ? o.material : undefined);
          if (id === "m3touring" && o.material.name === "district_original_3")
            extractPanel(geo, "roof", [0, 1.32, 1.455, -1.731, .305, .28], meshes, o.material);
          // The TRX rear group is the tailgate. Its step bumper shares
          // a different material with the cabin, mirrors and exhausts.
          if (id === "trx" && o.material.name === "district_original_3")
            extractPanel(geo, "rear", [0, .59, .842, -2.97, -2.58], meshes, o.material);
          if (slot === "rear" && bumperHeight[id])
            extractPanel(geo, "rear", [0, 0, bumperHeight[id], -Infinity, Infinity], meshes);
          if (slot === "rear" && (bumperHeight[id] || id === "trx")) key = "body";
          if (slot === "mirror" && panel?.[1] === "mirror") key = "body";
          if (slot === "roof" && (roofProfiles[id] || id === "m3touring")) key = "body";
          // Both Ferrari exports store the outer bonnet with the shell.
          // Their nominal hood label includes the nose and inner bracing.
          if (id === "f12" || id === "812") {
            if (slot === "hood") key = "body";
            if (slot === "body") extractPanel(geo, "hood", [0, .575, .9, .5, 2.16], meshes);
          }
          if (slot === "body" && roofProfiles[id]) {
            splitPanel(geo, roofProfiles[id], meshes, id === "rs3" ? 1.26 : 1.16);
            key = "roof";
          }
          if (id === "temerario") {
            // Its exposed roof is part of the untextured dark trim. The
            // source roof slot is actually a pair of rear pillar strips.
            if (slot === "roof") key = "body";
            if (o.material.name === "district_original_21") {
              splitPanel(geo, [[-665,420],[-540,490],[-215,512],[208,495],[302,400]],
                meshes, 1.125, o.material);
              meshes.push({geo, key:"roof", name:"paintable_trim", original:o.material});
              return;
            }
            // Keep the inner headliner below the roof's centre channels.
            if (o.material.name === "district_interior_8") {
              const p = geo.attributes.position;
              for (let i=0; i<p.count; i++)
                if (p.getY(i)>1.13) p.setY(i, p.getY(i)-.008);
            }
          }
          meshes.push({
            geo,
            key,
            name: key,
            original: ["original", "bulb", "tail", "interior", "seat", "trim"].includes(slot)
              ? o.material
              : undefined,
          });
          return;
        }
        if (id === "e46" && o.material.name === "glass") {
          // Separate clear headlamp covers from the dark cabin glazing.
          const light = [],
            cabin = [],
            ix = geo.index.array,
            p = geo.attributes.position;
          for (let i = 0; i < ix.length; i += 3) {
            (p.getZ(ix[i]) > 1.7 ? light : cabin).push(
              ix[i],
              ix[i + 1],
              ix[i + 2],
            );
          }
          meshes.push({
            geo: geo.clone().setIndex(light),
            key: "lens",
            name: "cover",
          });
          geo.setIndex(cabin);
        }
        // The supplied Challenger has a hard normal seam across the
        // roof. Smooth the highlight over the continuous roof skin.
        if (id === "challenger" && o.material.name === "roof")
          geo.computeVertexNormals();
        const profile = panelSeams[id]?.[o.material.name];
        if (profile) splitPanel(geo, profile, meshes);
        meshes.push({ geo, key: o.material.name, name: o.material.name });
      });
      refineArches(id, meshes);
      return meshes;
    })
    .catch((err) => {
      if (shells.get(id) === pending) shells.delete(id);
      if (!replacement && districtFit[id]) return null;
      throw err;
    });
  shells.set(id, pending);
  return pending;
}
// Generate a smaller copy only for low-memory texture mode. Never mutate
// source textures shared with a second view of the same car.
const smallMaps = new WeakMap();
function sampleMap(map) {
  const img = map?.image;
  const span = Math.max(img?.width || 0, img?.height || 0);
  if (graphics.textures !== "low" || span <= 512) return map;
  if (smallMaps.has(map)) return smallMaps.get(map);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((img.width * 512) / span));
  canvas.height = Math.max(1, Math.round((img.height * 512) / span));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const reduced = new T.CanvasTexture(canvas);
  reduced.userData.resized = true;
  for (const key of ["colorSpace", "flipY", "wrapS", "wrapT"])
    reduced[key] = map[key];
  reduced.repeat.copy(map.repeat);
  reduced.offset.copy(map.offset);
  smallMaps.set(map, reduced);
  return reduced;
}

// Locate the outermost illuminated triangles, including textured GLB bulbs.
// A feathered lens glow uses depth testing so the effect never shines through
// the body from behind. Avoid a very large full-screen bloom buffer on mobile.
let flareMap;
function lampGlow(body, cache, L) {
  const lamps = new Map();
  for (const obj of body.children) {
    const m = obj.material;
    const back = m && (m === cache.red || obj.userData.slot === "tail");
    if (
      !m?.emissiveIntensity ||
      !obj.geometry ||
      !(
        back ||
        m === cache.projector ||
        m === cache.lamp ||
        obj.userData.slot === "bulb"
      )
    )
      continue;
    const p = obj.geometry.attributes.position;
    obj.updateMatrix();
    const pos = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      pos.fromBufferAttribute(p, i).applyMatrix4(obj.matrix);
      const reach = back ? -pos.z : pos.z;
      if (Math.abs(pos.x) < 0.36 || reach < L - 0.68 || pos.y < 0.37) continue;
      const key = (back ? "rear" : "head") + Math.sign(pos.x);
      if (!lamps.has(key) || lamps.get(key).reach < reach)
        lamps.set(key, { pos: pos.clone(), reach, m, back });
    }
  }
  if (!flareMap) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const g = canvas.getContext("2d"),
      light = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.16, "#ffffff70");
    light.addColorStop(0.45, "#ffffff23");
    light.addColorStop(1, "#ffffff00");
    g.fillStyle = light;
    g.fillRect(0, 0, 96, 96);
    flareMap = new T.CanvasTexture(canvas);
  }
  for (const { pos, m, back } of lamps.values()) {
    const halo = new T.Mesh(
      new T.PlaneGeometry(0.64, 0.48),
      new T.MeshBasicMaterial({
        color: m.emissive,
        map: flareMap,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: back ? 0.6 : 0.53,
        blending: T.AdditiveBlending,
      }),
    );
    halo.position.copy(pos);
    halo.position.z += back ? -0.025 : 0.025;
    halo.rotation.y =
      (back ? PI : 0) + Math.sign(pos.x) * (back ? -0.24 : 0.24);
    body.add(halo);
  }
}

// Factory-inspired wheel sections. Pattern gives the number of spokes,
// half width at full breadth, angular sweep and optional paired spokes.
// Shape is the radial profile from hub (0) to the bead seat (1).
const factoryCastings = {
  c2: {
    pattern: [5, 0.032, -0.035], metal: "alloy", cap: 0.022,
    shape: [[0, 0.72], [0.12, 1.27], [0.47, 1.15], [0.81, 0.88], [1, 1.32]],
  },
  mustang: {
    pattern: [5, 0.032, 0], metal: "graphite", cap: 0.026,
    dish: 0.018, crown: 0.014,
    shape: [[0, 0.72], [0.11, 1.1], [0.33, 1.25], [0.7, 1.13], [0.9, 0.91], [1, 0.82]],
  },
  camaro: {
    pattern: [10, 0.017, -0.025], metal: "graphite", cap: 0.028, crown: 0.013, dish: 0.01,
    shape: [[0, 0.71], [0.16, 1.12], [0.34, 1.33], [0.70, 0.90], [0.94, 0.87], [1, 1.14]],
  },
  xk8: {
    pattern: [5, 0.043, 0.106], metal: "alloy", cap: 0.024,
    dish: 0.017, crown: 0.009,
    shape: [[0, 0.8], [0.16, 1.08], [0.43, 0.93], [0.71, 0.7], [0.89, 0.76], [1, 1.42]],
  },
  mini: {
    pattern: [8, 0.018, 0.012], metal: "graphite", cap: 0.025, crown: 0.003,
    shape: [[0, 0.83], [0.1, 1.37], [0.35, 1.14], [0.8, 0.91], [0.95, 1.51], [1, 2.29]],
  },
  clk: {
    pattern: [7, 0.033, 0], metal: "alloy", cap: 0.026, crown: 0.002,
    shape: [[0, 0.74], [0.11, 1.12], [0.26, 1.18], [0.6, 0.89], [0.83, 0.94], [1, 1.61]],
  },
  e46: {
    pattern: [5, 0.011, 0, 0.12], metal: "alloy", cap: 0.024, dish: 0.025,
    shape: [[0, 0.84], [0.07, 1.27], [0.24, 1.14], [0.66, 0.89], [0.91, 0.91], [1, 1.43]],
  },
};

// A single imported material can cover the wing mirrors, windows and
// a door. Trim complete connected islands only, never a partial triangle
// group that would leave holes in the pillar. Reuse this index on swaps.
const mirrorTrims = new WeakMap();
const bonnetFields = new WeakMap();
function outsidePanel(geo, [x0, y0, y1, z0, z1, reach], selected) {
  const p=geo.attributes.position, ix=geo.index?.array, count=ix?.length ?? p.count;
  const group=Int32Array.from({length:p.count},(_,i)=>i);
  function root(i) {
    while (i!==group[i]) i=group[i]=group[group[i]];
    return i;
  }
  for (let i=0;i<count;i+=3) {
    const head=root(ix ? ix[i] : i);
    group[root(ix ? ix[i+1] : i+1)]=head;
    group[root(ix ? ix[i+2] : i+2)]=head;
  }
  const keep=new Uint8Array(p.count);
  const forward=reach && new Set();
  for (let i=0;i<p.count;i++) {
    if (Math.abs(p.getX(i))<x0 || p.getY(i)<y0 || p.getY(i)>y1 ||
        p.getZ(i)<z0 || p.getZ(i)>z1) keep[root(i)]=1;
    if (forward && p.getZ(i)>=reach) forward.add(root(i));
  }
  const result=[];
  for (let i=0;i<count;i++) {
    const k=ix?ix[i]:i;
    if (keep[root(k)] || (forward && !forward.has(root(k)))) result.push(k);
    else selected?.push(k);
  }
  return result.length===count?null:result;
}
function withoutMirror(geo, envelope) {
  if (mirrorTrims.has(geo)) return mirrorTrims.get(geo);
  const trimmed=outsidePanel(geo, envelope.slice(1));
  mirrorTrims.set(geo,trimmed);
  return trimmed;
}

function build(config, base) {
  const { id, spec, colors, fin, night } = config;
  const fittedBody = fleetSpecs[id];
  // Preserve these bodies intact. The imported bumpers, outlets and
  // wings take measured extensions in addFittedAero, never generic replacements.
  const m = fittedBody ? { ...config.mods, front: 0, rear: 0, skirts: 0,
    splitter: 0, spoiler: 0, hood: 0, diffuser: 0, fenders: 0, roof: 0, exhaust: 0 } : config.mods;
  const imported = !!replacements[id];
  const meshGrille = id === "xk8" && m.front === 3;
  // Shape the fascia and its fittings with the same profile. The Touring
  // nose has a broad centre, the Endurance nose pushes the ducts forward.
  const frontDrop = ({ c2:.005, alpine:.013, corvette:.013,
    m3:.020, tt:.037, challenger:.045, escort:.048 })[id] || .032;
  const plate = id === "406" || id === "c2" || id === "rcz";
  const frontProjection = x => {
    const offset = plate ? Math.max(0,Math.abs(x)-.28) : Math.abs(x);
    if (m.front === 3) return .015 + .081/(1+(offset/(plate ? .26 : .51))**4);
    if (m.front === 4) return .023 + .076*Math.sin((plate ? 5.1 : 2.86)*offset)**4;
    return m.front === 1 ? .043 - .033*x*x : .048 + .031*Math.sin(3.6*offset)**2;
  };
  const frontStretch = x => id === "e46" || plate ? 0 :
    (m.front===3 ? -.038 : m.front===4 ? .054 : m.front===1 ? -.024 : .042)
    * Math.sin(3.87*x) * clamp((.84-Math.abs(x))*6,0,1);
  const lower = x => frontDrop * (m.front===3 ? 1-.55*x*x : m.front===4
    ? .64+.36*Math.sin(x*2.86)**2 : m.front===1 ? .69 : 1-.14*x*x);
  const rearProjection = (x,n) => {
    if (id!=="r33" && n===3) return .092 - .074*x*x;
    if (id!=="r33" && n===4) return .024 + .077*Math.sin(2.77*x)**4;
    return .026 + .009*n + .034*Math.cos(x*(n+3));
  };
  // On these imports the factory lip shares triangles with the bumper.
  // Recess it into the mounting return of the new part. Retain the
  // brackets, undertray and arch ends, without an exposed second shelf.
  // Upper seam, transition span, setback, lift and new mounting height.
  const chin = m.splitter && ({
    mustang:    [.206,.012,.035,.005,.008],
    camaro:     [.221,.028,.034,.013,.019],
    challenger: [.268,.026,.068,.009,.022],
    mini:       [.226,.025,.027,.005,.013],
    escort:     [.245,.022,.026,.008,.013],
    "350z":     [.237,.028,.042,.008,.010],
    crz:        [.244,.028,.040,.005,.011],
    e46:        [.212,.029,.022,.004,.008],
  })[id];
  const louvres = id === "xk8" && m.hood === 4;
  const spoiler = spoilerKind(id, m.spoiler);
  // Preserve the whole bodyshell at every LOD. Scale small details by distance.
  const low =
    renderer.software || graphics.battery || graphics.quality === "low";
  const coarse = low || config.role !== "garage";
  const coat =
    !low && graphics.reflections === "high" && config.role === "garage";
  const detailed = hasRebuiltShell(id) && !imported;
  const scene = new T.Scene(),
    body = new T.Group(),
    rotors = [],
    cache = {};
  scene.environment = environment;
  scene.environmentIntensity = night ? 0.52 : 1.1;
  scene.add(
    body,
    new T.HemisphereLight(
      night ? 0x98bcff : 0xfffaff,
      0x443f51,
      night ? 0.65 : 1.15,
    ),
  );
  const key = new T.DirectionalLight(
    night ? 0xbddaff : 0xfff4df,
    night ? 1.6 : 2.2,
  );
  key.position.set(4, 6, 3);
  scene.add(key);
  const rim = new T.DirectionalLight(night ? 0xff5379 : 0xc1dcff, 2);
  rim.position.set(-3, 2, -4);
  scene.add(rim);
  // Only these slots have a dark factory swatch. The same colour chosen
  // on a body-matched panel (e.g. an arch) is an explicit paint choice.
  const panelGrade = config.mods?.carbonPanels || 0;
  const structuralPanel = k => (k === "hood" && panelGrade >= 1) ||
    (k === "roof" && panelGrade >= 2) || (k === "fenders" && panelGrade >= 3);
  function customPaint(slot) {
    return fin[slot] || (colors[slot] && !(colors[slot] === "#191f29" &&
      ["splitter", "diffuser", "spoiler", "exhaust"].includes(slot)));
  }
  function material(k) {
    // On the F56 the moulded extensions follow the wheelhouse. The kit
    // replaces the black cladding with painted parts on these same seams.
    if (k === "mini_arch") k = m.fenders ? "fenders" : "rubber";
    if (k === "mini_sill") k = m.skirts ? "skirts" : "rubber";
    if (id === "mini" && k === "mirror" && !m.mirrors && !colors.mirror && !fin.mirror)
      k = "porcelain";
    if (id === "escort" && k === "mirror" && !m.mirrors && !colors.mirror && !fin.mirror) k = "black";
    // Keep the accessory material distinct from both the original panel
    // and the main shell, even when their colours and finishes match.
    const cacheKey = k;
    if (cache[cacheKey]) return cache[cacheKey];
    if (k.startsWith("kit_")) {
      const slot = k.slice(4);
      const weave = usesFittedCarbon(id, slot, config.mods);
      if (!customPaint(slot) && (weave || !["fenders","skirts","hood","roof","front","rear"].includes(slot))) {
        return (cache[cacheKey] = new T.MeshStandardMaterial({
          color: weave ? 0xeaeaea : 0x191f29,
          map: weave ? texture("Woven carbon") : null,
          metalness: weave ? .42 : .2, roughness: weave ? .29 : .48,
          side: T.DoubleSide,
        }));
      }
      k = slot;
    }
    const fixed = {
      stripe: [0xf3f5f6, 0.35, 0.19],
      tailRuby: [0x570510, 0.24, 0.16],
      graphite: [0x58616b, 0.69, 0.27],
      alloy: [0xc9cdd1, 0.75, 0.22],
      badge: [id === "xk8" || id === "vantage" ? 0x164434 : id === "mustang" ? 0x19345f : 0x232832, 0.35, 0.18],
      projector: [0xc6d4e6, 0.44, 0.09],
      reflector: [0x8a99a6, 0.75, 0.125],
      trimCloth: [id === "xk8" ? 0x594532 : 0x22242a, 0.02, 0.78],
      lens: [0xb4c4d4, 0.28, 0.08],
      tread: [0x353638, 0.08, 0.68],
      ceramic: [0x41484e, 0.42, 0.57],
      intakeCarbon: [0xeaeaea,.42,.29],
      bronze: [0xd89446, 0.76, 0.31],
      paper: [0xe6c791, 0, 0.8],
      filter: [0xba1837, 0.08, 0.68],
      porcelain: [0xa99a82, 0.07, 0.65],
      anodised: [0x1758a2, 0.72, 0.22],
      rubber: [0x151619, 0, 0.83],
      black: [0x090a0e, 0.1, 0.54],
      chrome: [0xe3e8ec, 1, 0.15],
      disc: [0x727477, 0.8, 0.33],
      red: [0xb00813, 0.27, 0.22],
      lamp: [0xcbd8e8, 0.75, 0.16],
      amber: [0xff6611, 0.25, 0.3],
    };
    const structuralCarbon = structuralPanel(k);
    const carbon = structuralCarbon ||
      (fittedBody && (k === "hood" || k === "roof") && usesFittedCarbon(id, k, config.mods)) ||
      (k === "roof" && m.roof) ||
      (k === "mirror" && m.mirrors === 2) ||
      (k === "hood" &&
        (id === "crz" ? m.hood === 1 : id === "r33" ? [4, 6, 8].includes(m.hood) : m.hood === 2)) ||
      (id === "r33" &&
        ((k === "spoiler" && [1, 4, 7].includes(m.spoiler)) ||
          (k === "splitter" && m.splitter === 6) ||
          (k === "diffuser" && m.diffuser === 3))) ||
      (k === "splitter" &&
        (["alpine", "m3", "corvette"].includes(id) ||
          (id === "vantage" && m.splitter === 2))) ||
      (k === "skirts" && id === "alpine") ||
      (k === "diffuser" && id === "vantage");
    const f =
      fin[k] ||
      (carbon && !customPaint(k) && (structuralCarbon && panelGrade===3 ? "Forged carbon" : "Woven carbon")) ||
      (k==="splitter" && colors.splitter==="#191f29" && "Satin") ||
      (!colors[k] && fin.body) ||
      "Gloss";
    const [metal, rough] = {
      Gloss: [0.29, 0.24],
      Metallic: [0.72, 0.24],
      Pearl: [0.38, 0.23],
      Matte: [0.03, 0.89],
      Satin: [0.2, 0.48],
      Chrome: [1, 0.065],
      "Brushed metal": [0.92, 0.39],
      Chameleon: [0.68, 0.2],
    }[f] || [0.42, 0.29];
    const [color, metalness, roughness] = fixed[k] || [
      k === "spoiler" && ["ducktail","lip"].includes(spoiler) &&
        colors.spoiler === "#191f29" && !fin.spoiler ? colors.body : colors[k] || colors.body,
      metal,
      rough,
    ];
    const lacquer =
      coat &&
      !fixed[k] &&
      !["Matte", "Satin", "Brushed metal", "Chrome"].includes(f);
    const Surface = lacquer ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const mat = new Surface({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
    if (lacquer) {
      mat.clearcoat = k === "glass" ? 0.45 : f === "Metallic" ? 0.94 : 0.72;
      mat.clearcoatRoughness =
        k === "glass" ? 0.072 : f === "Gloss" ? 0.135 : 0.105;
    }
    if (detailed && !fixed[k] && f === "Gloss" && k !== "glass") {
      mat.metalness = 0.395;
      mat.roughness = 0.175;
    }
    if (k === "lens") {
      mat.transparent = true;
      mat.opacity = detailed ? 0.156 : 0.32;
      mat.depthWrite = false;
    }
    if (k === "glass") {
      mat.metalness = 0.48;
      mat.roughness = 0.115;
      mat.transparent = true;
      mat.opacity = detailed
        ? colors.glass === "#293e53"
          ? 0.645
          : 0.71
        : 0.8;
      if (fittedBody) mat.opacity = colors.glass === "#293e53" ? .48 : .58;
      if (detailed || fittedBody) {
        mat.forceSinglePass = true;
        mat.depthWrite = false;
        mat.metalness = 0.31;
        mat.roughness = 0.13;
      }
    }
    if (k === "projector" || k === "reflector") {
      mat.emissive.set(
        id === "mustang" || id === "camaro" || id === "406" || id === "xk8"
          ? 0xffefd8
          : 0xd6ebff,
      );
      mat.emissiveIntensity = night
        ? k === "projector"
          ? 4.4
          : 1.02
        : k === "projector"
          ? 0.18
          : 0.025;
    }
    if (k === "lamp" || k === "red") {
      mat.emissive.set(color);
      mat.emissiveIntensity = night ? 1.6 : detailed ? 0.066 : 0.12;
    }
    if (k === "intakeCarbon") mat.map = texture("Woven carbon");
    if (!fixed[k] && /carbon|Brushed/.test(f)) {
      mat.map = texture(f);
      if (!f.includes("Brushed")) mat.color.set(0xeaeaea);
    }
    if (!fixed[k] && ["Chameleon", "Pearl"].includes(f)) {
      mat.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.4);
 outgoingLight+=edge*${f === "Pearl" ? "vec3(.32,.31,.4)" : "mix(vec3(.02,.55,.44),vec3(.58,.03,.74),smoothstep(.12,.7,edge))"};
 #include <opaque_fragment>`,
        );
      };
      mat.customProgramCacheKey = () => f;
    }
    return (cache[cacheKey] = mat);
  }
  function add(g, k, x = 0, y = 0, z = 0, parent = body) {
    const obj = new T.Mesh(g, typeof k === "string" ? material(k) : k);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function box(k, x, y, z, w, h, d, r = 0.015, parent) {
    return add(new T.RoundedBoxGeometry(w, h, d, 1, r), k, x, y, z, parent);
  }
  function oval(k, x, y, z, w, h, d) {
    let o = add(
      new T.SphereGeometry(1, coarse ? 14 : 24, coarse ? 9 : 14),
      k,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  function surface(k, nu, nv, point) {
    const xyz = [],
      idx = [],
      uv = [];
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        let p = point(i / nu, j / nv);
        xyz.push(...p);
        uv.push(i / nu, j / nv);
        let a = i * (nv + 1) + j,
          b = a + nv + 1;
        if (i < nu && j < nv) idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return add(g, k);
  }
  const skyline = id === "r33";
  const [length, width, height, wb, over, radius] = skyline
    ? [4.5, 1.78, 1.344, 2.59, 0.958, 0.342]
    : spec.d;
  const L = length / 2,
    W = width / 2,
    axles = fit[id]?.slice(0, 2) || [L - over, L - over - wb],
    R = fit[id]?.[3] || radius;
  // Effective increase in track per side, shared by wheel, folded lip and sill.
  const flare = (a) => skyline
    ? [0, a ? .062 : .047, a ? .087 : .076, a ? .065 : .055][m.fenders] || 0
    : m.fenders === 2 ? (a ? .077 : .061)
    : m.fenders ? (a ? .049 : .037) : 0;
  // Only the player's Career grid configuration carries a service setup.
  // Keep the installed suspension as the datum and respect the clearance
  // limit of each shell. Moving the body leaves the tyres on the road.
  const { raceSetup } = config;
  const heightDelta = Number.isFinite(raceSetup?.height) ? clamp(raceSetup.height, -20, 20) : 0;
  const rearExtra = Number.isFinite(raceSetup?.rear) ? clamp(raceSetup.rear, 0, 40) * .0005 : 0;
  const drop = Math.min(suspensionDrop(id, 6), suspensionDrop(id, m.suspension) - heightDelta) * .001;
  body.position.y = -drop - (skyline ? 0.017 : 0);
  const focus = config.focus,
    tools = { box, add };
  const frame = cameraFor(focus, {
    L,
    W,
    height,
    R,
    axles,
    flare,
    drop,
    skyline,
  });
  if (isBench(focus)) bench(scene, tools, config);
  else {
    // On some artist shells the mirror lens, indicator or arm shares a
    // material with the trim. Retire only triangles inside that car's
    // mirror envelope. Never remove the door or A-pillar with the lens.
    const oldMirror = m.mirrors && ({
      "406": [/^chrome$/, .810, .840, .946, .469, .569],
      challenger: [/^chrome$/, .899, .998, 1.125, .365, .435],
      "350z": [/^body$/, .704, .933, 1.097, .178, .477],
      celica: [/^(chrome|body)$/, .739, .777, .970, .489, .733],
      crz: [/^original$/, .801, .878, 1.011, .425, .514],
      tt: [/^(lamp|body)$/, .768, .900, 1.104, .299, .555],
      laguna: [/^(original|glass)$/, .729, .923, 1.100, .437, .680],
      corvette: [/^chrome$/, .850, .802, .887, -.038, .034],
      m3: [/^(black|body)$/, .713, .911, 1.062, .478, .686],
      rcz: [/^black$/, .901, .899, .944, .538, .650],
    })[id];
    if (base) {
      for (const { geo, key: slot, name, original } of base) {
        if ((slot === "xkr_mesh" && !meshGrille) || (slot === "xk8_bar" && meshGrille)) continue;
        if (slot.startsWith("factory_") && m.spoiler) continue;
        if (slot.startsWith("scoop_") && m.hood) continue;
        const key = slot.replace(/^(?:factory|scoop)_/, "");
        if (key === "spoiler" && m.spoiler) continue;
        if (id === "c2" && key === "skirts" && m.skirts) continue;
        if (key === "wing" && m.spoiler !== 2 && spoiler !== "flap") continue;
        const stripe = key.startsWith("stripe");
        let k = stripe ? key.slice(6) :
          {
            mirrorglass: "reflector",
            xkr_mesh: "alloy", xk8_bar: "chrome",
            mirror_back:"rubber", mirror_arm:"black", mirror_glass:"reflector",
            wing: "spoiler",
            doors: "body",
            trunk: "body",
            trim: "black",
            grille: "black",
            reds: "red",
            redgl: "red",
            gray: "rubber",
          }[key] || key;
        if (
          key === "roof" &&
          (id === "mini" || id === "rcz") &&
          !colors.roof &&
          !fin.roof &&
          !structuralPanel("roof") &&
          !m.roof
        )
          k = id === "mini" ? "porcelain" : "black";
        if (/headlightglass/.test(name)) k = "lamp";
        if (/taillightglass/.test(name)) k = "red";
        if (/mirror/.test(name) && m.mirrors) continue;
        // The source fender and sill groups include triangles well into
        // neighbouring panels. Only the bolt-on geometry takes that paint.
        if (k === "fenders" || k === "skirts" ||
            (m.fenders && k === "mini_arch") || (m.skirts && k === "mini_sill")) k = "body";
        let g = key === "wing" && spoiler === "flap" ? wingFlap(geo) : geo;
        const front = key === "front" || /bumper_F/.test(name),
          rear = key === "rear" || /bumper_R/.test(name);
        if (
          (fit[id] && (m.front || m.rear || m.fenders || chin)) ||
          (front && m.front) ||
          (rear && m.rear) ||
          (m.fenders &&
            ["body", "front", "rear", "fenders", "skirts"].includes(k))
        ) {
          g = geo.clone();
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            let x = p.getX(i),
              y = p.getY(i),
              z = p.getZ(i);
            const a = z < 0 ? 1 : 0,
              dist = Math.abs(z - axles[a]);
            // A single triangle on the inside of a door may bridge
            // the whole arch. Moving it would push the door card through
            // the outer skin. Only shape external panels in that region.
            const doorCard = (id === "laguna" && k === "original") ||
              (id === "350z" && k === "black" && Math.abs(z)<1.06);
            if (m.fenders && !doorCard && y < 0.96)
              x +=
                Math.sign(x) *
                flare(a) *
                clamp((Math.abs(x) - 0.59) * 5, 0, 1) *
                (id === "escort" ? clamp((.709-y)*9,0,1) : clamp((.96-y)*4,0,1)) *
                clamp((0.83 - dist) * 3, 0, 1);
            if (chin && y < chin[0] && z > L - .51) {
              const k = clamp((z - L + .51) / .28,0,1) * clamp((chin[0]-y)/chin[1],0,1);
              z -= k * chin[2];
              y += k * chin[3];
            }
            const atFront = fit[id] ? z > axles[0] : front;
            if (fit[id] ? atFront || z < axles[1] : front || rear) {
              let n = atFront ? (meshGrille ? 0 : m.front) : (skyline && m.rear === 6 ? 0 : m.rear),
                t = clamp((0.62 - y) * 2.6, 0, 1);
              if (n) {
                if (fit[id]) t *= clamp((Math.abs(z) - L + 0.52) * 3, 0, 1);
                if (t && atFront && !skyline) {
                  z += t * frontProjection(x);
                  y -= t * lower(x);
                  x += t * frontStretch(x);
                } else if (t) {
                  if (skyline && atFront) t *= 0.28;
                  z += (atFront ? 1 : -1) * t * rearProjection(x,n);
                  y -= t * (atFront ? 0.047 : 0.016) * (0.8 + n * 0.1);
                }
              }
            }
            p.setXYZ(i, x, y, z);
          }
          if (!fit[id] || (!imported && districtFit[id]))
            g.computeVertexNormals();
          g.computeBoundingSphere();
        }
        if (oldMirror && oldMirror[0].test(slot)) {
          const keep=withoutMirror(geo, oldMirror);
          if (keep) {
            if (!keep.length) {
              if (g!==geo) g.dispose();
              continue;
            }
            if (g===geo) g=geo.clone();
            g.setIndex(keep);
          }
        }
        const paintTrim = name === "paintable_trim" &&
          (customPaint(k) || structuralPanel(k) || (k === "roof" && usesFittedCarbon(id, k, config.mods)));
        let mat = name === "paintable_trim" ? (paintTrim ? material(k) : original) :
          !original ||
          k in colors || structuralPanel(k) ||
          ["red", "lamp", "black", "chrome", "rubber"].includes(k)
            ? material(k)
            : original;
        if (original && ["seat", "trim", "interior"].includes(slot)) mat = original;
        if (stripe && !m.livery && !colors[k] && !fin[k] && !structuralPanel(k) &&
            !(k === "hood" && m.hood) && !(k === "roof" && m.roof)) mat = material("stripe");
        if (stripe && k === "body" && !m.livery) mat = material("stripe");
        if (imported && original && (slot === "bulb" || slot === "tail")) {
          mat = original.clone();
          mat.emissiveMap = id === "vantage" && original.emissiveMap ? original.emissiveMap : original.map;
          mat.emissive.set(slot === "tail" ? 0xff3020 : 0xeff6ff);
          mat.emissiveIntensity = night ? (slot === "tail" ? 3.6 : 2.5) : 0.18;
        }
        if (mat.map && original && graphics.textures === "low") {
          const map = sampleMap(mat.map);
          if (map !== mat.map) {
            if (mat === original) mat = mat.clone();
            if (mat.emissiveMap === mat.map) mat.emissiveMap = map;
            mat.map = map;
          }
        }
        if (mat.map && (!imported || !original || paintTrim)) {
          if (g === geo) g = g.clone();
          const uv = [],
            p = g.attributes.position,
            n = g.attributes.normal;
          for (let i = 0; i < p.count; i++)
            uv.push(
              (Math.abs(n.getX(i)) > 0.65 ? p.getZ(i) : p.getX(i)) * 1.6,
              (Math.abs(n.getY(i)) > 0.65 ? p.getZ(i) : p.getY(i)) * 1.6,
            );
          g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        }
        let obj = add(g, mat);
        obj.userData.shared = g === geo;
        obj.userData.slot = slot;
        obj.userData.original = mat === original;
      }
    } else {
      const bespoke = ["crz", "mini", "mustang"].includes(id);
      const shell = bespoke
        ? sculpt
        : id === "xk8"
          ? british
          : ["camaro", "clk"].includes(id)
            ? sports
            : coachwork;
      shell({
        add,
        material,
        body,
        colors,
        fin,
        spec,
        id,
        m,
        L,
        W,
        height,
        R,
        axles,
        box,
        oval,
        surface,
        drop,
      });
      // Round the nose and tail as a unit so the inlaid lenses and grilles follow the shell.
      const shape = districtFit[id]
        ? shapeShell(id, L, W, height, axles, R)
        : (p, i, x, y, z) => p.setXYZ(i, x, y, z);
      for (const part of body.children) {
        part.updateMatrix();
        const g = part.geometry;
        g.applyMatrix4(part.matrix);
        part.position.set(0, 0, 0);
        part.scale.setScalar(1);
        part.rotation.set(0, 0, 0);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i),
            end = Math.sign(z);
          const edge = clamp((Math.abs(z) - L + 0.61) / 0.61, 0, 1);
          const bow = bespoke ? 0.049 : 0.152;
          const center = end > 0 ? 0.416 : 0.514;
          const depth = bow * ((y - center) / 0.48) ** 2;
          shape(
            p,
            i,
            x * (1 - (bespoke ? 0.019 : 0.065) * edge ** 2),
            y + 0.05 * edge ** 2 * clamp(1 - y / 0.43, 0, 1),
            z - end * edge ** 1.6 * depth,
          );
        }
        g.computeVertexNormals();
      }
    }
    if (id === "e46" && !imported) {
      const dz = m.front ? frontProjection(0) : 0;
      // Front plinth sits above the lower mesh.
      for (const rearPlate of [false, true]) {
        if (!rearPlate && m.front) continue;
        const plinth = new T.Group();
        body.add(plinth);
        if (rearPlate) {
          plinth.rotation.y = Math.PI;
          plinth.position.set(-0.004, 0.299, 0.07);
          plinth.scale.set(0.944, 0.98, 1);
        }
        box("rubber", 0, 0.439, 2.243, 0.519, 0.124, 0.021, 0.011, plinth);
        box(
          rearPlate ? "bronze" : "porcelain",
          0,
          0.439,
          2.255,
          0.504,
          0.106,
          0.012,
          0.009,
          plinth,
        );
        const letters = {
          D: [
            [0, 0, 0, 1],
            [0, 1, 0.66, 1],
            [0.66, 1, 1, 0.77],
            [1, 0.77, 1, 0.23],
            [1, 0.23, 0.66, 0],
            [0.66, 0, 0, 0],
          ],
          3: [
            [0, 1, 0.86, 1],
            [0.86, 1, 1, 0.89],
            [1, 0.89, 1, 0.1],
            [1, 0.1, 0.85, 0],
            [0.85, 0, 0, 0],
            [0.33, 0.5, 1, 0.5],
          ],
          0: [
            [0.13, 0, 0.87, 0],
            [0.13, 1, 0.87, 1],
            [0, 0.06, 0, 0.94],
            [1, 0.06, 1, 0.94],
          ],
          C: [
            [0, 0, 0, 1],
            [0, 1, 1, 1],
            [0, 0, 1, 0],
          ],
          I: [[0.5, 0, 0.5, 1]],
        };
        const strokes = "DD330CI"
          .split("")
          .flatMap((ch, i) => letters[ch].map((line) => [i, ...line]));
        const p = [],
          ix = [];
        for (const [i, x0, y0, x1, y1] of strokes) {
          const x = (i - 3) * 0.052 + (i < 2 ? -0.014 : 0.014);
          const theta = Math.atan2((y1 - y0) * 0.065, (x1 - x0) * 0.031),
            a = p.length / 3;
          for (const [dx, dy, j] of [
            [x0, y0, -1],
            [x0, y0, 1],
            [x1, y1, -1],
            [x1, y1, 1],
          ]) {
            const side = j * 0.005,
              ext = dx === x0 && dy === y0 ? -0.004 : 0.004;
            p.push(
              x +
                (dx - 0.5) * 0.031 +
                ext * Math.cos(theta) -
                side * Math.sin(theta),
              0.439 +
                (dy - 0.5) * 0.065 +
                side * Math.cos(theta) +
                ext * Math.sin(theta),
              2.264,
            );
          }
          ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        const label = new T.BufferGeometry();
        label.setAttribute("position", new T.Float32BufferAttribute(p, 3));
        label.setIndex(ix);
        label.computeVertexNormals();
        add(label, "black", 0, 0, 0, plinth);
      }
      // Recessed boot lock and quartered medallion.
      for (const [key, r, d] of [
        ["chrome", 0.043, 0.006],
        ["black", 0.038, 0.012],
        ["anodised", 0.028, 0.015],
      ]) {
        surface(key, 32, 4, (u, v) => [
          -0.004 + r * v * Math.cos(PI * 2 * u),
          0.902 + r * v * Math.sin(PI * 2 * u),
          -2.149 - d - 0.006 * (1 - v * v),
        ]);
      }
      for (const side of sides) {
        const tail = (u, v, offset) => {
          const x = 0.337 + 0.348 * u,
            y = 0.722 + 0.094 * v + 0.016 * u;
          return [
            side * x - 0.004,
            y,
            -2.19 + 0.323 * x * x + 0.204 * (y - 0.739) - offset,
          ];
        };
        // Inset clear sections at the boot shut line.
        surface("red", 24, 6, (u, v) => tail(u, v, 0.0));
        surface("lamp", 14, 4, (u, v) =>
          tail(0.052 + 0.281 * u, 0.315 + 0.481 * v, 0.008),
        );
        for (let i = 0; i < 3; i++)
          surface("red", 14, 2, (u, v) =>
            tail(0.043 + 0.307 * u, 0.344 + 0.128 * i + 0.028 * v, 0.012),
          );
      }
      // Dark central intake behind five narrow horizontal slats.
      box(
        "black",
        0,
        0.3 - (m.front ? lower(0) : 0),
        2.124 + dz,
        0.658,
        0.203,
        0.028,
        0.013,
      );
      for (let i = 0; i < 5; i++)
        box(
          "rubber",
          0,
          0.231 + 0.033 * i - (m.front ? lower(0) : 0),
          2.143 + dz,
          0.557 + i * 0.017,
          0.011,
          0.021,
          0.005,
        );
      for (const s of sides) {
        // Shadowed kidney inserts with a rolled outer rim and individual fins.
        const kidney = (u, v, offset) => {
          const x = 0.144 + u * (0.113 + 0.014 * v) + 0.015 * v,
            y = 0.616 + v * 0.072;
          return [
            s * x - 0.004,
            y,
            2.171 - 0.484 * x * x - 0.305 * (y - 0.616) + offset,
          ];
        };
        for (const [k, r, inner, d] of [
          ["chrome", 1.04, 0.94, 0],
          ["black", 0.972, 0, 0.002],
        ]) {
          surface(k, 52, 6, (u, v) => {
            const a = u * 2 * PI,
              t = r * (inner + v * (1 - inner)),
              f = (x) => Math.sign(x) * Math.abs(x) ** 0.48;
            return kidney(
              f(Math.cos(a)) * t,
              f(Math.sin(a)) * t,
              d + 0.004 * Math.sin(v * PI),
            );
          });
        }
        for (let i = -4; i <= 4; i++)
          surface("rubber", 5, 8, (u, v) => {
            const x = 0.193 * i + 0.032 * (2 * u - 1);
            return kidney(
              x,
              (2 * v - 1) * 0.953 * (1 - x ** 4) ** 0.25,
              0.003 + 0.005 * Math.sin(PI * u),
            );
          });
        surface("rubber", 38, 8, (u, v) => {
          const x = 0.313 + 0.338 * u;
          const y =
            0.633 +
            (v - 0.5) *
              (0.132 - 0.025 * Math.exp(-(((x - 0.487) / 0.046) ** 2))) *
              Math.max(0, 1 - (2 * u - 1) ** 6) ** 0.24;
          return [
            s * x - 0.004,
            y,
            2.159 - 0.414 * x * x - 0.139 * (y - 0.632),
          ];
        });
        for (const x of [0.405, 0.568]) {
          const z = x < 0.5 ? 2.102 : 2.04;
          for (const [key, r, offset] of [
            ["black", 0.059, 0],
            ["chrome", 0.054, 0.004],
            ["reflector", 0.05, 0.007],
            ["rubber", 0.037, 0.009],
            ["lens", 0.036, 0.018],
            ["projector", 0.027, 0.015],
          ]) {
            surface(key, 36, 5, (u, v) => {
              const a = 2 * PI * u,
                dx = Math.cos(a) * v * r,
                dy = Math.sin(a) * v * r;
              return [
                s * (x + dx) - 0.004,
                0.632 + dy,
                z + offset - 0.398 * dx - 0.139 * dy + 0.006 * (1 - v * v),
              ];
            });
          }
        }
        surface("lens", 34, 7, (u, v) => {
          const x = 0.315 + 0.347 * u,
            y =
              0.632 +
              (v - 0.5) * 0.131 * Math.max(0, 1 - (u * 2 - 1) ** 6) ** 0.26;
          return [s * x - 0.004, y, 2.179 - 0.42 * x * x - 0.158 * (y - 0.632)];
        });
        // Blend the M3 vent opening into a 330Ci wing and carry the protective strip
        // between the arches. The indicator is flush with the leading wing.
        surface("body", 34, 14, (u, v) => {
          const z = 0.738 + 0.423 * u,
            y = 0.629 + 0.133 * v;
          const x =
            0.847 -
            0.184 * (y - 0.645) -
            0.034 * (z - 0.826) +
            0.005 * Math.sin(PI * v);
          return [s * (x + flare(0) * 0.91) - 0.004, y, z];
        });
        for (const [key, w] of [
          ["black", 0.038],
          ["body", 0.029],
        ]) {
          surface(key, 67, 7, (u, v) => {
            const z = -0.889 + 1.956 * u;
            const x =
              0.868 +
              0.006 * Math.cos(3 * z) +
              0.005 * Math.sin(PI * v) +
              (key === "body" ? 0.006 : 0);
            return [
              s *
                (x +
                  flare(z > 0 ? 0 : 1) *
                    clamp((Math.abs(z) - 0.45) * 2, 0, 1)) -
                0.004,
              0.524 - 0.026 * u + w * (v - 0.5),
              z,
            ];
          });
        }
        box(
          "lamp",
          s * (0.857 + flare(0)) - 0.004,
          0.611,
          0.934,
          0.012,
          0.028,
          0.103,
          0.009,
        );
        // Lower lamp pockets follow the swept front bumper.
        const pocket = (x, y, d) => [
          s * x - 0.004,
          y - (m.front ? lower(x) : 0),
          2.257 - 0.557 * x * x + (m.front ? frontProjection(x) : 0) + d,
        ];
        surface("black", 32, 7, (u, v) => {
          const x = 0.444 + 0.233 * u,
            y =
              0.318 +
              0.065 * (2 * v - 1) * Math.max(0, 1 - (2 * u - 1) ** 6) ** 0.32;
          return pocket(x, y, 0.017);
        });
        for (const [key, r, d] of [
          ["rubber", 0.062, 0.024],
          ["chrome", 0.052, 0.032],
          ["disc", 0.043, 0.035],
          ["lamp", 0.028, 0.039],
          ["lens", 0.046, 0.044],
        ])
          surface(key, 34, 6, (u, v) =>
            pocket(
              0.594 + r * v * Math.cos(u * 2 * PI),
              0.318 + r * v * Math.sin(u * 2 * PI),
              d + 0.009 * (1 - v * v),
            ),
          );
      }
      // Roundel centred on the bonnet.
      for (const [key, r, d] of [
        ["chrome", 0.047, 0.006],
        ["black", 0.043, 0.01],
        ["anodised", 0.031, 0.014],
      ]) {
        surface(key, 32, 5, (u, v) => {
          const z = 2.023 + r * v * Math.sin(u * 2 * PI);
          return [
            r * v * Math.cos(u * 2 * PI) - 0.004,
            0.781 - 0.352 * (z - 2.023) + d,
            z,
          ];
        });
      }
    }
    if (detailed && id !== "c2" && id !== "alpine") {
      // Front seat centres, top of dash, screen header and wheel plane (metres).
      const [seat, dash, header, wheelZ] = {
        crz: [-0.25, 0.877, 0.188, 0.347],
        mustang: [-0.267, 0.804, 0.18, 0.331],
        mini: [-0.235, 0.886, 0.277, 0.349],
        e46: [-0.199, 0.834, 0.282, 0.37],
        camaro: [-0.238, 0.795, 0.18, 0.381],
        clk: [-0.21, 0.857, 0.227, 0.387],
        xk8: [-0.336, 0.792, 0.095, 0.26],
        406: [-0.203, 0.817, 0.25, 0.388],
        rcz: [-0.243, 0.862, 0.174, 0.358],
        laguna: [-0.209, 0.866, 0.218, 0.393],
      }[id];
      // Batch curved trim so a row of cars does not multiply the draw calls.
      const buckets = new Map();
      function upholstery(key, nu, nv, point) {
        if (!buckets.has(key)) buckets.set(key, { pos: [], index: [] });
        const { pos, index } = buckets.get(key);
        for (let i = 0; i <= nu; i++)
          for (let j = 0; j <= nv; j++) {
            const a = pos.length / 3,
              b = a + nv + 1;
            pos.push(...point(i / nu, j / nv));
            if (i < nu && j < nv) index.push(a, b, a + 1, b, b + 1, a + 1);
          }
      }
      const pow = (x, e) => Math.sign(x) * Math.abs(x) ** e;
      function pad(key, x, y, z, w, h, d, tilt = 0, e = 0.58) {
        upholstery(key, 16, 10, (u, v) => {
          const b = PI * (v - 0.5),
            r = pow(Math.cos(b), e),
            dy = h * pow(Math.sin(b), e);
          return [
            x + w * r * pow(Math.cos(2 * PI * u), e),
            y + dy,
            z + d * r * pow(Math.sin(2 * PI * u), e) - dy * tilt,
          ];
        });
      }
      const axleX = W * 0.411,
        top = height - (id === "xk8" ? 0.195 : 0.174);
      const leftDrive = id === "camaro" || id === "mustang",
        sx = leftDrive ? axleX : -axleX;
      if (!(m.seats || colors.seat || colors.trim)) for (const s of sides) {
        const x = s * axleX;
        pad("rubber", x, top - 0.465, seat + 0.082, 0.222, 0.275, 0.097, 0.206);
        pad(
          "trimCloth",
          x,
          top - 0.433,
          seat + 0.162,
          0.156,
          0.207,
          0.034,
          0.206,
        );
        for (const j of sides) {
          pad(
            "black",
            x + j * 0.186,
            top - 0.458,
            seat + 0.156,
            0.051,
            0.239,
            0.067,
            0.215,
            0.76,
          );
          pad(
            "disc",
            x + j * 0.067,
            top - 0.202,
            seat + 0.023,
            0.009,
            0.064,
            0.009,
          );
        }
        for (let j = 0; j < 5; j++)
          pad(
            "rubber",
            x,
            top - 0.287 - j * 0.045,
            seat + 0.171 + j * 0.009,
            0.143,
            0.004,
            0.005,
          );
        pad(
          "rubber",
          x,
          top - 0.092,
          seat,
          0.123,
          0.092,
          0.078,
          0.1,
          id === "mini" ? 0.91 : 0.61,
        );
        pad("trimCloth", x, top - 0.1, seat + 0.065, 0.096, 0.071, 0.019, 0.12);
      }
      pad("black", 0, 0.497, 0, 0.589, 0.072, 0.755);
      pad("rubber", 0, dash - 0.104, wheelZ + 0.249, W * 0.759, 0.112, 0.232);
      pad(
        "black",
        sx,
        dash - 0.021,
        wheelZ + 0.148,
        0.214,
        0.113,
        0.126,
        0,
        0.94,
      );
      pad("black", 0, height - 0.187, header, 0.125, 0.036, 0.024);
      pad("black", 0, height - 0.136, header + 0.007, 0.014, 0.049, 0.013);
      upholstery("rubber", 36, 8, (u, v) => {
        const r = 0.163 + 0.015 * Math.cos(v * 2 * PI),
          y = r * Math.sin(2 * PI * u);
        return [
          sx + r * Math.cos(2 * PI * u),
          dash - 0.064 + y,
          wheelZ + y * 0.356 + 0.015 * Math.sin(v * 2 * PI),
        ];
      });
      pad("black", sx, dash - 0.064, wheelZ, 0.073, 0.054, 0.049);
      pad("rubber", sx, dash - 0.074, wheelZ, 0.167, 0.019, 0.013);
      pad(
        "rubber",
        sx,
        dash - 0.153,
        wheelZ - 0.03,
        0.018,
        0.075,
        0.016,
        -0.35,
      );
      for (const [k, { pos, index }] of buckets) {
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setIndex(index);
        g.computeVertexNormals();
        add(g, k);
      }
    }
    const lb = skyline && m.front === 5;
    // Door reveals sampled against the two imported shells.
    if (id === "tt" || id === "350z") {
      const line =
        id === "tt"
          ? [
              [0.7512, 0.948, 0.664],
              [0.8005, 0.9176, 0.675],
              [0.8411, 0.8871, 0.686],
              [0.8622, 0.8567, 0.697],
              [0.878, 0.8263, 0.708],
              [0.8817, 0.7959, 0.719],
              [0.8858, 0.7654, 0.73],
              [0.8899, 0.735, 0.741],
              [0.8934, 0.704, 0.7426],
              [0.8953, 0.673, 0.7443],
              [0.8969, 0.642, 0.7459],
              [0.8978, 0.611, 0.7475],
              [0.8987, 0.58, 0.7492],
              [0.9, 0.549, 0.7508],
              [0.9019, 0.518, 0.7525],
              [0.9038, 0.487, 0.7541],
              [0.9063, 0.456, 0.7557],
              [0.9074, 0.425, 0.7574],
              [0.9086, 0.394, 0.759],
              [0.9086, 0.3673, 0.74],
              [0.9078, 0.3407, 0.721],
              [0.9064, 0.314, 0.702],
              [0.9077, 0.3139, 0.6683],
              [0.909, 0.3138, 0.6346],
              [0.9103, 0.3137, 0.6009],
              [0.9114, 0.3135, 0.5673],
              [0.9109, 0.3134, 0.5336],
              [0.9104, 0.3133, 0.4999],
              [0.91, 0.3132, 0.4662],
              [0.9095, 0.3131, 0.4325],
              [0.909, 0.313, 0.3988],
              [0.9085, 0.3129, 0.3651],
              [0.9081, 0.3127, 0.3315],
              [0.9076, 0.3126, 0.2978],
              [0.9071, 0.3125, 0.2641],
              [0.9066, 0.3124, 0.2304],
              [0.9056, 0.3123, 0.1967],
              [0.9046, 0.3122, 0.163],
              [0.9036, 0.3121, 0.1293],
              [0.9026, 0.3119, 0.0957],
              [0.9022, 0.3118, 0.062],
              [0.9018, 0.3117, 0.0283],
              [0.9014, 0.3116, -0.0054],
              [0.901, 0.3115, -0.0391],
              [0.9006, 0.3114, -0.0728],
              [0.9002, 0.3113, -0.1065],
              [0.8998, 0.3111, -0.1401],
              [0.8994, 0.311, -0.1738],
              [0.899, 0.3109, -0.2075],
              [0.8986, 0.3108, -0.2412],
              [0.8982, 0.3107, -0.2749],
              [0.8978, 0.3106, -0.3086],
              [0.8975, 0.3105, -0.3423],
              [0.8971, 0.3103, -0.3759],
              [0.8967, 0.3102, -0.4096],
              [0.8963, 0.3101, -0.4433],
              [0.8959, 0.31, -0.477],
              [0.898, 0.3212, -0.5022],
              [0.9001, 0.3325, -0.5275],
              [0.9022, 0.3438, -0.5527],
              [0.9044, 0.355, -0.578],
              [0.9089, 0.3869, -0.5861],
              [0.9109, 0.4187, -0.5943],
              [0.9035, 0.4506, -0.6024],
              [0.8917, 0.4824, -0.6106],
              [0.8894, 0.5143, -0.6187],
              [0.8887, 0.5461, -0.6269],
              [0.8877, 0.578, -0.635],
              [0.8868, 0.6114, -0.6379],
              [0.8862, 0.6449, -0.6407],
              [0.8854, 0.6783, -0.6436],
              [0.8841, 0.7117, -0.6464],
              [0.8825, 0.7451, -0.6493],
              [0.8807, 0.7786, -0.6521],
              [0.8773, 0.812, -0.655],
              [0.8743, 0.8415, -0.6497],
              [0.8616, 0.871, -0.6443],
              [0.8358, 0.9005, -0.639],
              [0.8087, 0.93, -0.6337],
              [0.775, 0.9595, -0.6283],
            ]
          : [
              [0.7839, 0.928, 0.554],
              [0.7955, 0.9033, 0.57],
              [0.8062, 0.8786, 0.586],
              [0.8168, 0.8539, 0.602],
              [0.8283, 0.8291, 0.618],
              [0.8389, 0.8044, 0.634],
              [0.8482, 0.7797, 0.65],
              [0.8577, 0.755, 0.666],
              [0.8661, 0.7234, 0.6657],
              [0.8745, 0.6918, 0.6653],
              [0.8763, 0.6603, 0.665],
              [0.8775, 0.6287, 0.6647],
              [0.8781, 0.5971, 0.6643],
              [0.8785, 0.5655, 0.664],
              [0.8779, 0.5339, 0.6637],
              [0.8775, 0.5023, 0.6633],
              [0.876, 0.4708, 0.663],
              [0.8746, 0.4392, 0.6627],
              [0.8708, 0.4076, 0.6623],
              [0.867, 0.376, 0.662],
              [0.8682, 0.3577, 0.6367],
              [0.8667, 0.3393, 0.6113],
              [0.8573, 0.321, 0.586],
              [0.8584, 0.321, 0.5524],
              [0.8592, 0.3211, 0.5187],
              [0.8599, 0.3211, 0.4851],
              [0.8607, 0.3211, 0.4514],
              [0.8613, 0.3212, 0.4178],
              [0.862, 0.3212, 0.3841],
              [0.8627, 0.3212, 0.3505],
              [0.8634, 0.3213, 0.3168],
              [0.864, 0.3213, 0.2832],
              [0.8646, 0.3213, 0.2495],
              [0.8652, 0.3214, 0.2159],
              [0.8656, 0.3214, 0.1823],
              [0.8657, 0.3214, 0.1486],
              [0.8659, 0.3215, 0.115],
              [0.866, 0.3215, 0.0813],
              [0.8664, 0.3215, 0.0477],
              [0.8665, 0.3215, 0.014],
              [0.8666, 0.3216, -0.0196],
              [0.8666, 0.3216, -0.0533],
              [0.8664, 0.3216, -0.0869],
              [0.866, 0.3217, -0.1205],
              [0.8657, 0.3217, -0.1542],
              [0.8654, 0.3217, -0.1878],
              [0.865, 0.3218, -0.2215],
              [0.8644, 0.3218, -0.2551],
              [0.8638, 0.3218, -0.2888],
              [0.8631, 0.3219, -0.3224],
              [0.863, 0.3219, -0.3561],
              [0.8734, 0.3219, -0.3897],
              [0.8729, 0.322, -0.4234],
              [0.8716, 0.322, -0.457],
              [0.8732, 0.336, -0.4837],
              [0.8746, 0.35, -0.5103],
              [0.876, 0.364, -0.537],
              [0.8804, 0.3952, -0.5475],
              [0.8826, 0.4264, -0.5579],
              [0.8848, 0.4575, -0.5684],
              [0.8791, 0.4887, -0.5788],
              [0.8866, 0.5199, -0.5893],
              [0.887, 0.5511, -0.5997],
              [0.8863, 0.5823, -0.6102],
              [0.8857, 0.6135, -0.6206],
              [0.8838, 0.6446, -0.6311],
              [0.8811, 0.6758, -0.6415],
              [0.8776, 0.707, -0.652],
              [0.8307, 0.7409, -0.6513],
              [0.8127, 0.7747, -0.6506],
              [0.7961, 0.8086, -0.6499],
              [0.7832, 0.8424, -0.6491],
              [0.7744, 0.8763, -0.6484],
              [0.7656, 0.9101, -0.6477],
            ];
      for (const sign of sides)
        surface("rubber", line.length - 1, 1, (u, v) => {
          const i = Math.round(u * (line.length - 1)),
            [x, y, z] = line[i];
          const a = line[Math.max(0, i - 1)],
            b = line[Math.min(line.length - 1, i + 1)];
          const dy = b[1] - a[1],
            dz = b[2] - a[2],
            r = ((v - 0.5) * 0.006) / Math.hypot(dy, dz);
          const axle = z < 0 ? 1 : 0;
          const offset =
            flare(axle) *
            clamp((x - 0.59) * 5, 0, 1) *
            clamp((0.96 - y) * 4, 0, 1) *
            clamp((0.83 - Math.abs(z - axles[axle])) * 3, 0, 1);
          return [sign * (x + 0.004 + offset), y + dz * r, z - dy * r];
        });
    }
    if (id === "tt") {
      for (const sign of sides) {
        surface("glass", 20, 8, (u, v) => {
          const h = (1 - u ** 1.4) * 0.244;
          return [
            sign * (0.761 - 0.061 * u - 0.073 * v * (1 - u)),
            1.002 + h * v + 0.033 * u,
            -0.493 - u * 0.622 - v * 0.08 * (1 - u),
          ];
        });
        surface("black", 2, 8, (u, v) => [
          sign * (0.762 - 0.073 * v),
          1.002 + 0.245 * v,
          -0.493 - v * 0.08 + u * 0.046,
        ]);
      }
    }
    if (skyline) {
      // Fair the lower fascia into the existing bumper. Each profile specifies
      // the intercooler mouth, corner duct and taper rather than scaling a box.
      const n = m.front || 0;
      const [opening, duct, bottom, top, slant, lights, fins] = [
        [0.397, 0.117, 0.269, 0.491, 0.015, 1, 0],
        [0.416, 0.125, 0.246, 0.493, 0.033, 1, 1],
        [0.466, 0.083, 0.239, 0.499, -0.028, 0, 3],
        [0.392, 0.144, 0.251, 0.488, 0.074, 0, 2],
        [0.457, 0.095, 0.235, 0.483, 0.044, 0, 0],
        [0.437, 0.112, 0.234, 0.502, 0.049, 0, 2],
        [0.434, 0.109, 0.245, 0.496, 0.015, 0, 3],
        [0.385, 0.121, 0.264, 0.477, -0.022, 1, 1],
        [0.437, 0.096, 0.25, 0.496, 0.063, 0, 0],
        [0.388, 0.127, 0.238, 0.472, 0.012, 1, 2],
        [0.412, 0.121, 0.263, 0.484, 0.031, 1, 1],
      ][n];
      const half = 0.867 + flare(0) * 0.835;
      const lip = n ? 0.179 : 0.206;
      const depth = (x, y) => {
        const q = Math.abs(x) / half;
        return (
          2.262 +
          (n ? 0.021 : 0) -
          0.037 * q * q -
          0.233 * q ** 9 -
          0.07 * clamp((y - 0.455) / 0.102, 0, 1) ** 1.42 -
          0.021 * clamp((lip + 0.033 - y) / 0.054, 0, 1) ** 2
        );
      };
      surface("front", 88, 21, (u, v) => {
        const q = u * 2 - 1,
          x = half * q,
          y = lip - 0.026 + v * (0.56 - lip) + 0.029 * q ** 6;
        return [x, y, depth(x, y)];
      });
      const mouth = (k, xc, w, low, high, taper, offset, curve = 0.22) => {
        surface(k, xc ? 24 : 38, 6, (u, v) => {
          const q = u * 2 - 1;
          const y =
            (high + low) * 0.5 +
            (v - 0.5) * (high - low) * (1 - q ** 8) ** curve;
          const x = xc + q * (w + taper * (0.5 - v));
          return [x, y, depth(x, y) + offset];
        });
      };
      mouth(
        "rubber",
        0,
        opening + 0.012,
        bottom - 0.012,
        top + 0.012,
        slant,
        0.005,
      );
      mouth("black", 0, opening, bottom, top, slant, 0.009);
      const radWidth = opening - 0.063;
      const radH = top - bottom - 0.036;
      const radY = (top + bottom) * 0.5;
      mouth(
        n === 7 ? "black" : "disc",
        0,
        radWidth,
        bottom + 0.021,
        top - 0.018,
        slant * 0.56,
        0.013,
        0.055,
      );
      for (let i = -4; i <= 4; i++) {
        const y = radY + i * radH * 0.102;
        mouth(
          "black",
          0,
          radWidth - 0.015 - i * slant * 0.027,
          y - 0.0028,
          y + 0.0028,
          0,
          0.016,
          0.076,
        );
      }
      for (const s of sides) {
        const x = s * (0.659 + flare(0) * 0.68);
        const lo = lb ? 0.237 : 0.286,
          hi = lb ? 0.465 : 0.432;
        mouth(
          "rubber",
          x,
          duct + 0.009,
          lo - 0.008,
          hi + 0.008,
          -slant,
          0.006,
          0.293,
        );
        mouth("black", x, duct, lo, hi, -slant, 0.011, 0.293);
        if (lights) {
          const xx = x + s * 0.047;
          oval(
            "chrome",
            xx,
            0.36,
            depth(xx, 0.36) + 0.011,
            0.047,
            0.047,
            0.014,
          );
          oval("lamp", xx, 0.36, depth(xx, 0.36) + 0.021, 0.039, 0.039, 0.011);
        }
        for (let j = 0; j < fins; j++) {
          const y = lo + ((hi - lo) * (j + 1)) / (fins + 1);
          mouth(
            "disc",
            x + (lights ? -s * 0.039 : 0),
            duct * (lights ? 0.43 : 0.81),
            y - 0.005,
            y + 0.005,
            0,
            0.017,
          );
        }
        surface("front", 12, 8, (u, v) => {
          const y = lip + v * (0.565 - lip);
          return [
            s * half * (1 + 0.018 * Math.sin(PI * u)),
            y,
            depth(half, y) - 0.298 * u,
          ];
        });
        if (lb || n === 6) {
          for (let j = 0; j < (lb ? 2 : 1); j++)
            surface("black", 18, 3, (u, v) => {
              const x = s * (0.719 + u * (half - 0.72)),
                y = 0.224 + 0.097 * j + 0.082 * u * u;
              return [x + s*.033*u*v, y+.009*v, depth(x, y) + .077*v - .008];
            });
        }
      }
    }
    // Form a clearance band around each wheel opening, including the
    // inboard lip of the liner. Lowering moves the body, not the hubs.
    // Keep the clearance continuous through seams shared by separate panels.
    // A soft knee preserves the rolled edge instead of flattening it.
    const tilt = Math.sin(camberAngle(m.camber, raceSetup));
    const hubHeight = R - body.position.y;
    // A cambered tyre moves its shoulder inwards at the crown. The rear
    // grows inboard as well, keeping the wheel face flush with the arch.
    const reach = raceSetup ? tilt * R : 0;
    // The Camaro has a deep moulded rear liner even on standard tyres.
    const liner = [reach, reach + Math.max(id === "camaro" && raceSetup ? .040 : 0, rearExtra * 2)];
    // The wider shoulder reaches a few long triangles which span the
    // standard liner. Subdivide only the affected material on this car.
    const innerTrim = {
      "350z":["black"], r33:["koja33"], golfr:["interior","original"], camaro:["rubber"],
      alpine:["black"], vantage:["original"], xk8:["black"], v12vantage:["original"],
      temerario:["original"],
    }[id];
    for (const part of body.children) {
      if (!part.isMesh || part.position.lengthSq() || part.scale.x !== 1) continue;
      if (raceSetup && innerTrim?.includes(part.userData.slot)) {
        if (part.userData.shared) {
          part.geometry = part.geometry.clone();
          part.userData.shared = false;
        }
        splitEdges(part.geometry, [...axles, (fit[id]?.[2] ?? W-.133) - liner[1], R], .060);
      }
      const src = part.geometry.attributes.position;
      let dst;
      for (let i = 0; i < src.count; i++) {
        const x = Math.abs(src.getX(i)), y = src.getY(i);
        const z = src.getZ(i), a = z < 0 ? 1 : 0;
        if (x < W - (fittedBody ? .435 : .345) - liner[a] || y > hubHeight + R + .08) continue;
        const dz = z - axles[a], dy = y - hubHeight;
        if (Math.abs(dz) > R + .08) continue;
        const r = Math.sqrt(dz * dz + dy * dy);
        // Pull undertrays and recessed liner walls inboard. Only roll the
        // upper arch outwards, leaving the lower lip and sill in place.
        const track = fit[id]?.[2] ?? W-.133;
        const floor = dy < (id === "alpine" ? -.21 : -.35)*R && (x < track+.023 || Math.abs(dz) < .55*R);
        const inside = track - .232 - liner[a];
        const inset = (r < R-.083 || (floor && Math.abs(dz) < R+.033)) && x > inside;
        const camberLift = tilt * clamp(W + flare(a) + .066 - x, 0, .33);
        const clearance = (id === "xk8" ? .021 : .015) + (a ? .20 * rearExtra : 0);
        const delta = R + clearance + .15 * Math.max(0, drop) + camberLift - r;
        if (delta <= -.01 && !inset) continue;
        if (!dst) {
          if (part.userData.shared) {
            part.geometry = part.geometry.clone();
            part.userData.shared = false;
          }
          dst = part.geometry.attributes.position;
        }
        if (inset) dst.setX(i, Math.sign(src.getX(i))*inside);
        const wrapLiner = id === "lc500" || id === "temerario" || (a && rearExtra);
        if (delta <= -.01 || r < .081 || (dy < 0 && (x <= inside || (inset && (!wrapLiner || Math.abs(dz) < .55*R))))) continue;
        const lift = .99 * (delta >= .01 ? delta : 25 * (delta + .01) ** 2);
        dst.setY(i, y + lift * dy / r);
        dst.setZ(i, z + lift * dz / r);
      }
      if (dst) part.geometry.computeBoundingSphere();
    }
    // Clamp fittings to the painted shell, including its modifications. The same
    // anchors are used by the studio, the dealer cards and the race projection.
    const rearShell = m.spoiler && spoiler !== "factory" && spoiler !== "flap" ?
      body.children.filter(o => o.geometry && (o.userData.slot ||
        [cache.body,cache.roof,cache.glass,cache.rear,cache.fenders].includes(o.material))) : [];
    const hull = body.children.filter(
      (o) =>
        o.geometry &&
        ["body", "hood", "front", "rear", "glass", "fenders"].some(
          (k) => o.material === cache[k],
        ),
    );
    function panelHeight(x, z, fallback, panels = hull) {
      let highest = -Infinity;
      for (const { geometry: g } of panels) {
        const p = g.attributes.position,
          ix = g.index?.array;
        const count = ix?.length ?? p.count;
        for (let i = 0; i < count; i += 3) {
          const a = ix ? ix[i] : i,
            b = ix ? ix[i + 1] : i + 1,
            c = ix ? ix[i + 2] : i + 2;
          const x0 = p.getX(a),
            x1 = p.getX(b),
            x2 = p.getX(c);
          if (x < Math.min(x0, x1, x2) || x > Math.max(x0, x1, x2)) continue;
          const z0 = p.getZ(a),
            z1 = p.getZ(b),
            z2 = p.getZ(c);
          if (z < Math.min(z0, z1, z2) || z > Math.max(z0, z1, z2)) continue;
          const det = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0);
          if (Math.abs(det) < 1e-9) continue;
          const bWeight = ((x - x0) * (z2 - z0) - (x2 - x0) * (z - z0)) / det;
          const cWeight = ((x1 - x0) * (z - z0) - (x - x0) * (z1 - z0)) / det;
          if (bWeight < 0 || cWeight < 0 || bWeight + cWeight > 1) continue;
          highest = Math.max(
            highest,
            p.getY(a) * (1 - bWeight - cWeight) +
              p.getY(b) * bWeight +
              p.getY(c) * cWeight,
          );
        }
      }
      return highest > 0.46 ? highest : fallback;
    }
    const is = (...ids) => ids.includes(id);
    const lerp = (a, b, t) => a + (b - a) * t;
    // Close the cut ends too, especially small wing uprights and end plates.
    // Ear clipping preserves the negative space under swan-neck brackets.
    function sweepPart(key, count, outline, fn) {
      const n = outline.length;
      const mesh = surface(key, count, n, (u, v) =>
        fn(u, ...outline[Math.round(v * n) % n]),
      );
      const g = mesh.geometry,
        idx = Array.from(g.index.array);
      // Keep terminal faces hard-edged independently from the rounded flanks.
      const positions = Array.from(g.attributes.position.array);
      const uvs = Array.from(g.attributes.uv.array);
      const left = positions.length / 3;
      const right = left + n;
      for (const end of [0, 1]) {
        for (const q of outline) {
          positions.push(...fn(end, ...q));
          uvs.push(...q);
        }
      }
      const area = (a, b, c) =>
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const root = [0, 0],
        order = outline.map((p, i) => i);
      const sign = Math.sign(
        outline.reduce(
          (sum, p, i) => sum + area(root, p, outline[(i + 1) % n]),
          0,
        ),
      );
      while (order.length > 2) {
        const len = order.length;
        let found = false;
        for (let j = 0; j < len; j++) {
          const a = order[(j + len - 1) % len],
            b = order[j],
            c = order[(j + 1) % len];
          const A = outline[a],
            B = outline[b],
            C = outline[c];
          if (sign * area(A, B, C) <= 0) continue;
          if (
            order.some(
              (i) =>
                i !== a &&
                i !== b &&
                i !== c &&
                sign * area(A, B, outline[i]) >= 0 &&
                sign * area(B, C, outline[i]) >= 0 &&
                sign * area(C, A, outline[i]) >= 0,
            )
          )
            continue;
          idx.push(
            left + a,
            left + b,
            left + c,
            right + a,
            right + c,
            right + b,
          );
          order.splice(j, 1);
          found = true;
          break;
        }
        if (!found) break;
      }
      g.setIndex(idx);
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
      g.deleteAttribute("normal");
      g.computeVertexNormals();
      return mesh;
    }
    // Curved sections use local chord and thickness, with closed leading and trailing edges.
    const blade = [
      [0, 0],
      [0.018, 0.62],
      [0.15, 1],
      [0.83, 0.93],
      [1, 0.36],
      [1, 0],
      [0.92, -0.31],
      [0.05, -0.32],
    ];
    // Centre of the mirror and the projected point on each door skin
    // 34 mm forward of it, measured on the same shell used on track.
    // Values are longitudinal centre, height, arm drop and mount half-width.
    const [mirrorZ, mirrorY, armDrop, padX] = {
      mustang: [.288,.916,.090,.817],
      escort: [.533,.932,.110,.745],
      mini: [.370,1.011,.110,.781],
      camaro: [.460,.988,.090,.870],
      c2: [.391,1.010,.130,.769],
      r33: [.428,.997,.051,.764],
      "350z": [.235,.996,.090,.800],
      m3: [.567,.990,.110,.806],
      e46: [.540,.964,.110,.797],
      celica: [.575,.910,.130,.820],
      challenger: [.440,1.024,.090,.909],
      corvette: [.063,.807,.070,.827],
      tt: [.466,1.029,.101,.800],
      mgb: [.879,.889,.090,.709],
      "406": [.550,.916,.110,.808],
      crz: [.490,.967,.087,.862],
      clk: [.709,.975,.090,.798],
      rcz: [.593,.959,.090,.874],
      laguna: [.587,1.017,.059,.753],
      xk8: [.635,.894,.090,.828],
      alpine: [.401,.970,.110,.767],
      vantage: [.185,.951,.131,.836],
    }[id] || [.36, height*.715, .10, W-.082];
    if (frame && isMirror(focus)) {
      frame[0] = W + 0.033;
      frame[1] = mirrorY + body.position.y;
      frame[2] = mirrorZ;
      frame[3] = 0.474;
    }
    function isMirror(k) {
      return k === "mirror" || k === "mirrors";
    }
    if (id === "vantage") addVantagePanels(m, sweepPart);
    if (louvres) {
      // Fit each louvre to a small height map of the actual production bonnet.
      // The boundary is rounded in plan. The lower side of each blade exposes
      // a black slot even when the player has selected a pale paint colour.
      for (const sign of sides) {
        const zAt = u => 1.236 + u * 0.397;
        const xAt = (u, v) => sign * (0.36 + (v - 0.5) * (0.147 - 0.025 * u)
          * Math.sqrt(Math.min(1, u * 19, (1 - u) * 19)));
        const rows = Array.from({ length: 7 }, (_, i) => {
          const u = i / 6;
          return [0, 0.5, 1].map(v => panelHeight(xAt(u, v), zAt(u), 0.76));
        });
        function vent(u, v, lift) {
          const i = Math.min(5, Math.floor(u * 6)), f = u * 6 - i;
          const y = ([l, c, r]) => c + (v - .5) * (r - l) + 2 * (v - .5) ** 2 * (r + l - 2 * c);
          return [xAt(u, v), (1 - f) * y(rows[i]) + f * y(rows[i + 1]) + lift, zAt(u)];
        }
        surface("black", 32, 6, (u,v) => vent(u, v, 0.004));
        for (let j = 0; j < 9; j++)
          surface("hood", 4, 7, (u, v) => vent(0.039 + (j + u * .83) * .104,
            .025 + .95 * v, .005 + (1 - u ** 1.4) * .012 * Math.sin(PI * v) ** .4));
      }
    } else if (m.hood && (skyline ? m.hood !== 6 : m.hood !== (id === "crz" ? 1 : 2))) {
      // Sample each side independently. The original hood, stripes and
      // inserts stay on their shared seams. No global bulge across trims.
      const bonnet = body.children.filter(o => o.geometry &&
        (o.material === cache.hood || o.userData.slot === "stripehood"));
      // Decks sit inside the immutable central skin, away from adjustable
      // arches and bumpers. Reuse their local height fields on part swaps.
      if(base && !bonnetFields.has(base)) bonnetFields.set(base, new Map());
      const fields=base && bonnetFields.get(base);
      const scoop = skyline ? [1,3,4].includes(m.hood) : m.hood===(id==="crz"?2:1);
      function footprint(xc, zc, span, length) {
        const nu=10, nv=12, stride=nv+1;
        const key=[xc,zc,span,length].join(",");
        let heights=fields?.get(key);
        if(!heights) {
          heights=new Float32Array((nu+1)*stride);
          const centre=panelHeight(xc,zc,height*.635,bonnet);
          for (let j=0;j<=nv;j++) {
            const z=zc+length*(j/nv-.5);
            // The Challenger's stripe replaces the hood either side of
            // the spine. Recover the crown from the centre seam.
            const spine=id==="challenger" ? panelHeight(.012,z,centre,bonnet) : 0;
            for (let i=0;i<=nu;i++) {
              const x=xc+span*(i/nu-.5);
              // Bridge existing openings to keep the new lip out of the duct.
              const y=id==="mini" && scoop && z>1.65 ? panelHeight(x,1.65,centre,bonnet)-(z-1.65)*.40 :
                id==="350z" && scoop && z>1.58 ? panelHeight(x,1.58,centre,bonnet)-(z-1.58)*.32 :
                spine ? spine-x*x*.075 : panelHeight(x,z,NaN,bonnet);
              heights[i*stride+j]=Number.isFinite(y) ? y : panelHeight(x,z,centre-(z-zc)*.17);
            }
          }
          fields?.set(key,heights);
        }
        return (u,v,lift) => {
          const a=u*nu, b=v*nv;
          const i=clamp(Math.floor(a),0,nu-1), j=clamp(Math.floor(b),0,nv-1);
          const read=k=>lerp(heights[k],heights[k+1],b-j);
          const p=i*stride+j;
          return [xc+(u-.5)*span,lerp(read(p),read(p+stride),a-i)+lift,zc+(v-.5)*length];
        };
      }
      if (scoop) {
        // The Z/28 has a centre extractor. Keep the two inlets either
        // side of it. The classic GT instead has one broad, low mouth.
        // Offset, centre, width, length, height, all in shell metres.
        const [offset,centre,span,len,rise] = {
          mustang: [0,1.515,.532,.592,.072],
          vantage: [0,1.391,.513,.655,.078],
          crz: [0,1.41,.382,.312,.048],
          camaro: [.327,1.626,.228,.431,.052],
          challenger: [0,1.623,.454,.491,.064],
          celica: [0,1.524,.413,.371,.057],
          mini: [0,1.492,.505,.434,.059],
          m3: [0,1.508,.472,.526,.052],
          "350z": [0,1.418,.417,.476,.057],
          e46: [0,1.599,.534,.476,.059],
          corvette: [0,1.245,.476,.561,.059],
          r33: m.hood===1 ? [0,1.35,.640,.497,.065] : [.196,1.323,.287,.415,.054],
          c2: [0,1.26,.365,.352,.044],
          alpine: [0,1.391,.366,.382,.044],
        }[id] || [0,L*.669,.49,.46,.055];
        for (const x of offset ? [-offset,offset] : [0]) {
          const deck=footprint(x,centre,span,len);
          // Continuous shoulder radius around the lip and down to the panel.
          const arch=u=>Math.sqrt(Math.max(0,1-u**6));
          const at=(u,t,h)=>deck(.5+.5*u*(.76+.24*t),t-.039*u*u*t,
            h-((id==="mini" || id==="350z") ? .014*t**7 : 0));
          const edge=u=>rise*arch(u)-.005;
          surface("hood",24,14,(u,v)=>{
            const a=2*u-1;
            return at(a,v,rise*arch(a)*v*v*(3-2*v)-.005);
          });
          surface("hood",24,3,(u,v)=>{
            const a=2*u-1;
            return at(a,1-.021*v,edge(a)-.009*v);
          });
          surface("black",24,3,(u,v)=>{
            const a=2*u-1;
            return at(a,.979,lerp(id==="350z" && Math.abs(a)<.82 ? -.038 : -.005,edge(a)-.009,v));
          });
          // Shaded intake grille recessed under the front return.
          for (const h of [.26,.49])
            surface("graphite",16,1,(u,v)=>at((2*u-1)*.835,.982,h*rise+.003*v));
        }
      } else {
        // Avoid the M3 and Camaro's factory extractors and the MINI's scoop.
        // The three distinct Skyline patterns retain their actual blade counts.
        const [offset,centre,span,len,blades] = skyline
          ? ({2:[.224,1.333,.236,.442,4],5:[.263,1.345,.172,.525,5]})[m.hood] ||
            [.241,1.378,.223,.343,3]
          : ({
            mustang:[.326,1.521,.186,.406,5],
            crz:[.255,1.389,.141,.273,4],
            m3:[.318,1.732,.185,.309,4],
            camaro:[.329,1.66,.204,.463,5],
            mini:[.306,1.373,.161,.327,4],
            challenger:[.183,1.697,.136,.381,5],
            "350z":[.333,1.185,.127,.284,4],
            c2:[.251,1.257,.156,.313,4],
            alpine:[.26,1.367,.154,.316,4],
            corvette:[.353,1.316,.217,.427,5],
            vantage:[.417,1.524,.169,.426,6],
          })[id] || [.313,L*.684,.204,.391,4];
        for (const s of sides) {
          const deck=footprint(s*offset,centre,span,len);
          const point=(u,v,h)=>deck(.5+(u-.5)*(1-.121*v),v,h);
          // Recessed black slots between the curved body-colour louvres.
          surface("black",12,18,(u,v)=>point(u,v,
            .004-.010*Math.max(0,1-Math.min(u,1-u,v,1-v)*16)));
          for(let j=0;j<blades;j++) {
            const blade=(u,v)=>point(.025+.95*u,.04+.92*(j+(id==="vantage"?.60:.84)*v)/blades,
              .002+.02*(1-v**1.7)*(1-(2*u-1)**6));
            surface("hood",12,4,blade);
            surface("rubber",12,1,(u,v)=>{
              const p=blade(u,0);
              p[1]-=.0035*v;
              return p;
            });
          }
        }
      }
    }
    for (const s of sides) {
      if (m.mirrors || !base || (!imported && districtFit[id] && id !== "c2" && id !== "alpine")) {
        const slim=m.mirrors===2, factory=!m.mirrors;
        const round=m.mirrors===3, race=m.mirrors===4;
        const w=round?.064:race?.098:slim?.089:factory?.111:.105;
        const h=round?.064:race?.035:slim?.042:factory?.064:.053;
        const mx=W+(round?.051:race?.10:slim?.068:.076), my=mirrorY, mz=mirrorZ;
        // These shells have a cut-out behind the stock mirror base.
        // A moulded gasket seats on the sloping door skin around the hole.
        const gasket = {
          r33:[.034,.046,.29],
          tt:[.028,.063,1.38],
          laguna:[.043,.073,.39],
        }[id];
        if (gasket) {
          const [ry,rz,slope]=gasket;
          surface("rubber",coarse?18:28,5,(u,v)=>{
            const a=2*PI*u, r=Math.sin(.5*PI*v);
            const dy=ry*r*Math.cos(a), dz=rz*r*Math.sin(a);
            const x=padX-slope*dy-.05*dz+.014-.022*v**5;
            return [s*x,my-armDrop+dy,mz+.034+dz];
          });
        }
        // The flared foot beds into the door, then tapers into an airfoil
        // stalk that finishes inside the underside of the housing.
        const footX=padX-.013, armEnd=mx-w*.56;
        surface("black", 12, coarse?10:18, (u,v)=>{
          const a=2*PI*v, foot=Math.max(0,1-u*4)**2;
          return [
            s*lerp(footX,armEnd,u),
            my-lerp(armDrop,.016,u**1.25)+Math.cos(a)*(.012+.015*foot+.006*u*u),
            mz+lerp(.034,.012,u)+Math.sin(a)*(.023+.022*foot),
          ];
        });
        // One continuous section from the painted nose through the rubber
        // bezel to the recessed glass. A solid ellipsoid would cover the lens.
        const power = round?1:race?.51:slim?.79:factory?.58:.70;
        const curve = a=>Math.sign(a)*Math.abs(a)**power;
        const shell = (key,sections) => surface(key,coarse?20:36,sections.length-1,(u,v)=>{
          const [r,z]=sections[Math.round(v*(sections.length-1))], a=2*PI*u;
          const dx=r*curve(Math.cos(a)), dy=r*curve(Math.sin(a));
          return [
            s*(mx+w*dx),
            my+h*(round ? dy : dy*(1-.09*dx)+.065*dx),
            mz+z-(slim?.031:.023)*dx,
          ];
        });
        const depth=round?.109:race?.070:slim?.077:.092;
        shell("mirror",[[0,depth],[.38,depth*.95],[.69,depth*.78],
          [.90,depth*.48],[.99,.013],[1,-.008],[.98,-.026],[.95,-.032]]);
        shell("black",[[.95,-.032],[.935,-.038],[.88,-.042],[.817,-.042],[.81,-.037]]);
        shell("reflector",[[.81,-.037],[.46,-.038],[0,-.039]]);
      }
      if (m.skirts) {
        // Measured rear, centre and front sill stations, lower edge and
        // attachment height in mm. The door bottom sits much higher on
        // the Escort and Mustang than it does on the mid-engined cars.
        const [back, mid, nose, foot, shoulder] = {
          mustang: [814, 808, 815, 183, 284],
          camaro: [928, 929, 918, 125, 237],
          challenger: [867, 859, 872, 170, 282],
          celica: [839, 819, 828, 169, 265],
          "350z": [919, 867, 866, 143, 251],
          e46: [821, 806, 792, 118, 218],
          tt: [892, 898, 903, 135, 243],
          mini: [827, 820, 830, 138, 230],
          escort: [798, 769, 789, 188, 291],
          r33: [875, 867, 868, 136, 233],
          m3: [870, 887, 864, 125, 223],
          corvette: [861, 854, 870, 88, 188],
          alpine: [812, 780, 827, 114, 207],
          vantage: [887, 896, 872, 110, 225],
          c2: [813, 800, 813, 96, 183],
          rcz: [929, 943, 930, 143, 240],
          xk8: [845, 826, 850, 127, 222],
          crz: [870, 864, 856, 147, 243],
          clk: [803, 781, 812, 112, 202],
          "406": [842, 834, 843, 118, 204],
          laguna: [881, 866, 864, 137, 226],
          mgb: [704, 704, 709, 166, 266],
        }[id] || [W*950, W*930, W*950, 130, 234];
        const n = m.skirts;
        const sculpted = !skyline && n === 3;
        const flared = !skyline && n === 4;
        const fins = skyline ? [4, 5, 6, 9].includes(n) : n === 2;
        const bladeOnly = !skyline && n === 1 && is("rcz", "laguna");
        const step = fins || bladeOnly || (skyline ? [2, 8, 10].includes(n) :
          n === 1 && is("alpine", "camaro", "crz", "350z"));
        const recess = (id === "tt" && n === 1) || (skyline && [3, 7, 8].includes(n));
        const lip = skyline
          ? [0, 18, 28, 31, 39, 51, 32, 25, 34, 22, 40, 35][n]
          : fins ? 33 : bladeOnly ? 21 : 25;
        const baseY = Math.max((foot + (bladeOnly ? 14 : 0)) / 1000, -body.position.y + .048);
        const start = axles[1] + R + .043, end = axles[0] - R - .043;
        // On short wheelbases a long triangle can carry the flare well
        // past the wheel opening. Taper over the full rocker in that case.
        const reach = is("tt", "crz") ? 1.075 : .96;
        const span = (u) => {
          const t = 2*u-1, z = lerp(start, end, u);
          const offset = Math.max(
            flare(0) * clamp((reach - (axles[0]-z))*2.45, 0, 1),
            flare(1) * clamp((reach - (z-axles[1]))*2.45, 0, 1),
          );
          return (mid + (t < 0 ? back-mid : nose-mid)*t*t + lip) / 1000 + offset;
        };
        const rise = u => (shoulder / 1000 - baseY) * (bladeOnly ? .69 : 1)
          + (skyline ? .012 + n%4*.008 : .023) * (1-u)**8 + .012 * u**8;
        // Close the back of the rocker at the sill seam. Both lips turn
        // into the shell, so there is no daylight under a higher door.
        const face = u => (recess ? .019 : .008) * (1 - u**3);
        // The pressed crease climbs into the rear arch. Keep its ends
        // below the door and the inner return on the original sill.
        const section = sculpted ? [
          [-.127, 0], [-.122, .98], [-.044, 1], [-.011, .94],
          [.004, .84], [-.011, .62], [-.014, .39], [.021, .21],
          [.023, .15], [.011, .03], [-.013, 0],
        ] : [
          [-.127, 0], [-.122, .98], [-.044, 1], [-.014, .94],
          [0, .81], [-.003, .72], [-.003, .34], [.008, .17],
          [.009, .05], [.003, 0],
        ];
        sweepPart("skirts", 34, section, (u, dx, v) => [
          s*(span(u)+dx-(v===.72 || v===.34 ? face(u) : 0)),
          baseY + rise(u)*(sculpted ? v + .28*Math.sin(PI*v)*(1-u)**3 : v), lerp(start,end,u),
        ]);
        if (recess) {
          surface("black", 24, 1, (u,v) => {
            const t = .05 + .65*u;
            return [s*(span(t)-face(t)-.001), baseY+rise(t)*(.39+.29*v*(1-u**2)), lerp(start,end,t)];
          });
        }
        if (flared) {
          // A single folded blade. Only the outboard edge rolls upwards,
          // leaving the full inner flange buried in the rocker.
          sweepPart("skirts", 34, blade, (u, t, v) => {
            const tail = (1-u)**4;
            const width = .029 + .035*tail + .012*u**6;
            const upturn = .060*tail*clamp(1-.148*t/width,0,1)**2;
            return [s*(span(u)+width-.148*t), baseY+.008+.019*v+upturn, lerp(start,end,u)];
          });
        } else if (step) {
          const width = (fins ? .044 : .034) + (skyline && n===5 ? .014 : 0);
          const board = u => baseY + .006 + .013*(1-u)**6;
          sweepPart(fins ? "black" : "skirts", 34, blade, (u, t, v) => [
            s*(span(u)+width-.129*t), board(u)+.014*v, lerp(start,end,u),
          ]);
          if (fins) {
            // The fences share the board's folded edge and have thickness.
            for (const front of [false,true]) {
              const length = skyline && n===5 ? .159 : front ? .071 : .105;
              const height = front ? .057 : skyline && n===5 ? .103 : .077;
              sweepPart("black", 9, [[-.006,0],[.001,0],[.001,1],[-.004,1]],
                (u, dx, v) => {
                  const t = front ? 1-length*u : length*u;
                  const h = .003 + v*(.011 + height*(1-u)**1.45);
                  return [s*(span(t)+width-.006+dx+.047*h), board(t)+h, lerp(start,end,t)];
                });
            }
          }
        }
      }
      for (const [a, z] of axles.entries()) {
        const wide = flare(a);
        const extra = a ? rearExtra : 0;
        const stockHalf = fittedBody?.tyre[a] || {
          mgb: .086, c2: .095, mini: .102, camaro: .148, mustang: .105,
          escort: .081, e46: a ? .125 : .112, clk: a ? .112 : .102,
          xk8: .122, crz: .098, 406: .103, corvette: a ? .140 : .120,
          m3: a ? .130 : .120, vantage: a ? .135 : .1225,
        }[id] || .112;
        const half = stockHalf + .003 * (m.tyres || 0) + extra;
        // Space narrow classic wheels out to meet their new wings. Most
        // of the extra section width at the rear fits inside the arch.
        const spacing = wide ? clamp(.114 - stockHalf, 0, .024) : 0;
        const track = (fit[id]?.[2] ?? W - .133)
          + (fittedBody ? fittedFlare(id, config.mods, a) : wide + spacing)
          - Math.max(0, stockHalf - .12) * .55;
        const cx = s * (track - .0024 * (m.tyres || 0) - .35 * extra);
        if (wide) {
          const bolted = skyline ? m.fenders === 1 : m.fenders === 2;
          // Fold low coupé arches under the bonnet. The C6 has only
          // 44 mm between the lowered wheel aperture and its front clamshell.
          const crown = a ? (id === "tt" ? .812 : Infinity) : ({
            vantage:.733, corvette:.753, r33:.851, xk8:.767,
            "350z":.767, m3:.781,
          }[id] || Infinity);
          // Read the modified metal at the wheel opening. Imported shells
          // are asymmetric around both axles, especially at the bumper seam.
          const samples = new Float32Array(25);
          // Allow for the widest service tyres even when previewing stock
          // rubber, so changing tyre width never reshapes the painted kit.
          const lip = track + stockHalf + (a ? .021 : .008);
          for (const part of hull) {
            const p = part.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) {
              const x = s*p.getX(i), y = p.getY(i)-hubHeight, dz = p.getZ(i)-z;
              if (x < W-.17 || y < -.16 || Math.abs(dz) > R+.15) continue;
              const d2 = y*y + dz*dz;
              if (d2 < (R-.03)**2 || d2 > (R+.145)**2) continue;
              const j = Math.round(24*clamp((Math.atan2(y,dz)+.32)/(PI+.64),0,1));
              samples[j] = Math.max(samples[j],x);
            }
          }
          const rim = Array.from(samples, (x,i) => {
            const left = samples[i-1] || x, right = samples[i+1] || x;
            const shell = Math.max(x, left-.014, right-.014);
            return Math.max(shell + (bolted ? .015 : .010), lip);
          });
          // Smooth isolated mesh peaks over the adjacent stations. A second
          // pass leaves the shoulder tangent continuous across the panel gaps.
          const smooth = (x,i,values) => .5*x+.25*((values[i-1]??x)+(values[i+1]??x));
          const edge = rim.map(smooth).map(smooth);
          const archWidth = skyline && m.fenders===2 ? .114 : bolted ? .095 : .086;
          // Allow for the N400’s rolled liner when the bonnet sits low.
          const lowNose = !a && id === "vantage";
          const gap = .017 + (lowNose ? .004*clamp(drop/.054,0,1) : 0);
          const top = clamp(crown - hubHeight - R - gap, .019, .075);
          // Interpolate the sampled shoulder with continuous tangents so
          // the highlights follow the curved panel across bumper joints.
          const shoulder = u => {
            const j = Math.min(23, Math.floor(u*24)), f = u*24-j;
            const p = edge[j], q = edge[j+1];
            const left = (q - (edge[j-1] ?? p)) * .5;
            const right = ((edge[j+2] ?? q) - p) * .5;
            return lerp(p,q,f*f*(3-2*f)) + f*(1-f)*((1-f)*left-f*right);
          };
          const arc = (u, v) => {
            const t = (PI+.64)*u-.32;
            // Ease both ends into their adjacent panels. The bumper rolls
            // away faster than the sill, particularly on short overhangs.
            const end = a ? u : 1-u;
            const fadeEnd = q => q*q*(3-2*q);
            const bumper = fadeEnd(clamp((end-.82)/.18,0,1));
            const sill = fadeEnd(clamp((.15-end)/.15,0,1));
            const crownBlend = lowNose ? Math.abs(Math.sin(t)) : Math.sin(t)**2;
            const width = lerp(archWidth, Math.min(top,archWidth), crownBlend);
            // At the bottom the factory aperture opens out into a sill
            // or a bumper. Roll the inner edge outwards to meet the cut-out.
            const r = R+gap + .045*bumper + .028*sill +
              v*width*(1-.54*bumper-.36*sill);
            const fold = lowNose ? .49 : bolted ? .36 : .24;
            const fade = clamp((v-fold)/(1-fold),0,1);
            // A low bonnet falls away from the wheel well before the
            // centre of the tyre. Fold the return further beneath it.
            const tuck = id === "vantage" && !a ? .045 : id === "escort" ? .024 : 0;
            const x = shoulder(u) + .004*Math.sin(PI*v)
              - fade*fade*(2-fade)*(.080+wide+tuck*crownBlend)
              - (.045+wide*.29)*bumper - (.027+wide*.19)*sill;
            return [s*x, hubHeight+Math.sin(t)*r, z+Math.cos(t)*r];
          };
          // Turn both cut ends into the wing in the same mesh. The first
          // point of each end meets the inside of the rubber liner exactly.
          const turn = (p,t,depth,rise=depth) => {
            // Keep the rubber return behind the paint on low bonnets.
            // A shallower fold at the tapered ends avoids twisting the cap.
            const lower = clamp(-Math.sin(t)/.31,0,1);
            const r = (.026-.016*lower*lower-Math.max(0,.032-top)*Math.sin(t)**4)*rise;
            return [p[0]-s*depth*.087, p[1]+Math.sin(t)*r, p[2]+Math.cos(t)*r];
          };
          surface("fenders", 50, 8, (u,v) => {
            const t = clamp((u*50-1)/48,0,1), p = arc(t,v);
            return u===0 || u===1 ? turn(p,(PI+.64)*t-.32,1,(1-v)**2) : p;
          });
          // A folded inner edge returns into the wheel well. Give the
          // inboard liner more clearance for the tilted tyre shoulder.
          surface("rubber", 48, 2, (u, v) => {
            const t=(PI+.64)*u-.32, p=arc(u,0);
            return turn(p,t,v);
          });
          if (bolted) {
            // Seat the fasteners at actual vertices. One draw per arch.
            const points=[],indices=[];
            for (let j=4;j<=44;j+=4) {
              const u=j/48, [x,y,d]=arc(u,.25), first=points.length/3;
              // Follow both tangents of the flare under each rivet, even
              // where the arch flattens against a low bonnet.
              const [bx,by,bz] = arc(u,.375);
              const dv=.006*.125/Math.hypot(bx-x,by-y,bz-d);
              const du=.006/((PI+.64)*Math.hypot(y-hubHeight,d-z));
              points.push(x+s*.003,y,d);
              for (let k=0;k<=8;k++) {
                const angle=k*PI/4;
                const [px,py,pz] = arc(u+du*Math.sin(angle),.25+dv*Math.cos(angle));
                points.push(px-s*.0006,py,pz);
                if (k) indices.push(first,first+k,first+k+1);
              }
            }
            const g=new T.BufferGeometry();
            g.setAttribute("position",new T.Float32BufferAttribute(points,3));
            g.setIndex(indices);
            g.computeVertexNormals();
            add(g,"disc");
          }
        }
        // Construct the tyre and barrel from their actual cross sections. A solid
        // cylinder here would conceal the rotor or push the caliper through the spokes.
        const wheel = new T.Group(),
          close = s === 1 && a === 0 && exposed(focus);
        const detail =
          a === 0 &&
          s === 1 &&
          ["wheels", "profile", "rimSize", "rim", "tyres", "fenders"].includes(focus);
        const size = (m.rimSize || 0) + ([0, -0.6, 0.6, 1.1][m.profile] || 0),
          design = m.wheels || 0;
        const factory = fittedBody?.rim[a] ||
          {
            mgb: 14,
            c2: 15,
            camaro: 19,
            mustang: 15,
            escort: 14,
            mini: 17,
            406: 16,
            crz: 16,
            celica: 17,
            "350z": 18,
            e46: 17,
            tt: 17,
            challenger: 17,
            clk: 16,
            rcz: 18,
            laguna: 18,
            xk8: 17,
            m3: 18,
            corvette: a ? 19 : 18,
            alpine: 18,
            vantage: 19,
            r33: 17,
          }[id] || 17;
        const rr = Math.min(R - 0.034, (factory + size) * 0.0127);
        const face = half - 0.004;
        // Keep the camber axis fixed while the car drives into a meet.
        wheel.rotation.order = "ZYX";
        wheel.position.set(cx, R, z);
        scene.add(wheel);
        rotors.push(wheel);
        const carrier = new T.Group();
        wheel.userData.carrier = carrier;
        wheel.userData.front = a === 0;
        wheel.userData.halfWidth = half;
        carrier.position.set(
          cx + s * (close ? face + 0.014 : face - 0.096),
          R,
          z,
        );
        carrier.rotation.y = s < 0 ? PI : 0;
        scene.add(carrier);
        const bolts = ["mgb", "406", "c2", "escort"].includes(id) ? 4 : 5;
        brakeAssembly(carrier, tools, m, rr, close, focus === "pads", bolts);
        wheel.visible = !close;
        if (focus === "tyres") {
          body.visible = false;
          wheel.visible = a === 0 && s === 1;
          carrier.visible = wheel.visible;
        }
        if (close) {
          frame[0] = cx + face + 0.022;
          // An exposed hub still needs its upright and suspension load path.
          const mount = (k, x, y, z, r, length, angle) => {
            const obj = add(
              new T.CylinderGeometry(r, r, length, 24),
              k,
              x,
              y,
              z,
              carrier,
            );
            obj.rotation.z = angle;
            return obj;
          };
          mount("black", -0.183, 0.206, -0.038, 0.043, 0.513, 0.142);
          mount("chrome", -0.225, 0.456, -0.038, 0.025, 0.231, 0.142);
          mount("disc", -0.098, -0.012, 0, 0.052, 0.182, PI / 2);
          mount("rubber", -0.248, -0.111, 0, 0.038, 0.331, PI / 2 + 0.151);
          // The fitted spring must match the suspension bench. A single
          // helix (or air bellows) bridges both seats in a brake close-up.
          const stage = m.suspension || 0, air = stage === 6;
          const span = .254 - .55 * drop;
          for (const y of [.15, .15 + span])
            mount("disc", -.183 - .143 * (y - .206), y, -.038, .099, .016, .142);
          const spring = surface(
            air ? "rubber" : stage > 2 ? "anodised" : stage ? "red" : "black",
            air ? 32 : 112, air ? 32 : 8, (u, v) => {
              const a = 2 * PI * (air ? v : u * (5 + stage * .43));
              const r = air ? .078 + .018 * Math.sin(4 * PI * u) ** 2
                : .086 + .009 * Math.cos(2 * PI * v);
              return [r * Math.cos(a), span * u + (air ? 0 : .009 * Math.sin(2 * PI * v)), r * Math.sin(a)];
            });
          carrier.add(spring);
          spring.position.set(-.175, .15, -.038);
          spring.rotation.z = .142;
        }
        if (!wheel.visible) continue;
        const steps = detail ? (low ? 56 : 80) : low ? 26 : coarse ? 34 : 54;
        // All profiles are axial offset, radial distance in metres. Revolve
        // around the axle with one indexed draw per material.
        function lathe(k, profile) {
          const obj = surface(k, steps, profile.length - 1, (u, v) => {
            const [d, r] = profile[Math.round(v * (profile.length - 1))];
            return [d * s, r * Math.cos(2 * PI * u), r * Math.sin(2 * PI * u)];
          });
          wheel.add(obj);
          return obj;
        }
        const sidewall = R - rr;
        const shoulder = [
          [-half + 0.01, rr - 0.003],
          [-half, rr + Math.min(.025, sidewall * .48)],
          [-half + 0.003, R - Math.min(.021, sidewall * .42)],
          [-half + 0.012, R - 0.005],
          [-half + 0.021, R],
        ];
        const tread = [...shoulder];
        if (!detail && m.tyres < 4) {
          for (let j = -1; j <= 1; j++) {
            const at = j * half * 0.4;
            tread.push(
              [at - 0.005, R],
              [at - 0.003, R - 0.009],
              [at + 0.003, R - 0.009],
              [at + 0.005, R],
            );
          }
        }
        if (focus === "tyres")
          tread.push([-half * 0.75, R - 0.008], [half * 0.75, R - 0.008]);
        tread.push(
          ...shoulder
            .slice()
            .reverse()
            .map(([x, r]) => [-x, r]),
        );
        lathe("rubber", tread);
        if (detail && focus === "tyres")
          tyreTread(wheel, tools, m.tyres || 0, R, 2 * half);
        if (detail || !coarse)
          lathe("tread", [
            [half - 0.001, rr + 0.014],
            [half + 0.001, rr + 0.016],
            [half - 0.001, rr + 0.019],
          ]);
        // Model-specific castings use the same tyre and brake geometry as
        // purchased wheels. Keep the polished rim independent of spoke paint.
        const casting = !design && factoryCastings[id];
        const castMetal = casting && colors.rim === "#a4adba" && !fin.rim
          ? casting.metal : "rim";
        const deep = [2, 3, 4, 7, 11].includes(design) || (casting && id === "mustang");
        lathe("black", [
          [-half, rr],
          [-half + 0.004, 0],
          [face - 0.136, 0],
          [face - 0.136, rr - 0.013],
          [face - 0.04, rr - 0.013],
        ]);
        lathe(casting && id === "mustang" ? "alloy" : castMetal, [
          [face - 0.044, rr - 0.012],
          [face - 0.007, rr - 0.012],
          [face + 0.002, rr - 0.006],
          [face + 0.003, rr + 0.004],
          [face - 0.008, rr + 0.011],
          [face - 0.034, rr + 0.008],
        ]);
        if (deep)
          lathe("chrome", [
            [face - 0.033, rr - 0.013],
            [face - 0.005, rr - 0.0125],
            [face + 0.004, rr - 0.005],
            [face + 0.004, rr + 0.001],
          ]);
        const hub = face - (casting?.dish || (deep ? 0.021 : 0.012));
        wheel.userData.hub = hub;
        lathe(castMetal, [
          [hub - 0.058, 0],
          [hub - 0.058, 0.037],
          [hub - 0.029, 0.057],
          [hub - 0.011, 0.058],
          [hub + 0.008, 0.048],
          [hub + 0.009, 0],
        ]);
        const cap = casting?.cap || 0.024;
        lathe(casting ? "badge" : "black", [
          [hub + 0.009, cap],
          [hub + 0.011, cap - 0.002],
          [hub + 0.012, 0],
        ]);
        if ((detail || !coarse) && casting) {
          lathe("chrome", [[hub + 0.008, cap + 0.001],
            [hub + 0.012, cap], [hub + 0.012, cap - 0.002],
            [hub + 0.010, cap - 0.0025]]);
        }
        // Taper, sweep, dish and fork of each painted spoke vary by design.
        const wire = !design && id === "mgb";
        // Stock wheel patterns: count, spoke half-width, sweep and optional fork.
        const stock = casting?.pattern || (!design &&
          {
            escort: [7, 0.028, 0.02],
            vantage: [5, .036, 0],
            v12vantage: [10, .017, .013],
            f12: [5, .026, .015, .145],
            "812": [5, .020, .074, .189],
            rs4: [5, .022, .055, .172],
            rs3: [5, .017, .039, .147],
            golfr: [5, .026, .112, .188],
            m3touring: [10, .011, .032, .154],
            trackhawk: [5, .032, -.014, .175],
            trx: [6, .032, .012, .13],
            gt3rs: [10, .015, .015],
            temerario: [5, .021, -.073, .155],
            lc500: [5, .018, .083, .18],
            challenger: [5, 0.028, 0, 0.113],
            crz: [5, 0.018, 0.069, 0.167],
            celica: [6, 0.021, 0.032],
            "350z": [6, 0.025, 0.015],
            m3: [5, 0.014, 0.004, 0.175],
            tt: [9, 0.015, 0.023],
            rcz: [5, 0.014, 0.16, 0.249],
            laguna: [10, 0.016, 0.13],
            406: [6, 0.028, 0.003],
            alpine: [8, 0.009, 0.097, 0.14],
            corvette: [5, 0.024, -0.07],
          }[id]);
        const n =
          [
            skyline ? 5 : wire ? 28 : stock?.[0] || spec.sp,
            6,
            5,
            5,
            10,
            6,
            6,
            12,
            5,
            10,
            7,
            8,
            15,
          ][design] || 5;
        const split = [3, 4, 6, 7, 10].includes(design) || wire || stock?.[3];
        const w = wire
          ? 0.0025
          : [
              stock?.[1] || (n > 7 ? 0.011 : 0.021),
              0.024,
              0.032,
              0.012,
              0.007,
              0.016,
              0.009,
              0.006,
              0.026,
              0.01,
              0.009,
              0.019,
              0.008,
            ][design];
        const slant = [
          stock?.[2] || 0,
          0.03,
          0,
          0,
          0,
          0.14,
          0,
          0,
          0.065,
          0.038,
          0,
          0.07,
          0,
        ][design];
        const coords = [],
          indices = [],
          uvs = [];
        const profile = casting?.shape || [
          [0, 0.6],
          [0.035, 1.26],
          [0.24, 1],
          [0.78, 0.77],
          [0.95, 1.07],
          [1, 1.36],
        ];
        for (let j = 0; j < n; j++)
          for (const t of split ? sides : [0]) {
            const start = coords.length / 3;
            const cross = [
              [1, -1],
              [1, -0.26],
              [0.77, 0],
              [-0.77, 0],
              [-1, -0.26],
              [-1, -1],
            ];
            for (const [v, breadth] of profile) {
              const r = 0.041 + v * (rr - 0.046);
              const angle =
                (2 * PI * j) / n +
                slant * v +
                t *
                  (wire
                    ? 0.28 * (2 * v - 1)
                    : stock?.[3]
                      ? id === "e46"
                        ? 0.0118 / r + 0.066 * (1 - v) ** 2 + 0.06 * v ** 4
                        : 0.024 + stock[3] * v ** 1.35
                      : design === 6
                        ? 0.015 / r
                        : design === 7 || design === 4
                          ? 0.18 * (v - 0.18)
                          : 0.025 + 0.175 * v);
              const d =
                hub +
                0.005 +
                (face - hub - 0.005 - (deep ? 0.029 : 0)) * Math.sin(v * 1.5) +
                (casting?.crown || 0) * Math.sin(v * PI);
              for (let q = 0; q < cross.length; q++) {
                const [side, depth] = cross[q],
                  offset =
                    side *
                    w *
                    breadth *
                    (stock && id === "406" ? 0.73 + 0.72 * v
                      : stock && (id === "crz" || id === "rcz")
                        ? 1.09 + 0.4 * Math.sin(v * PI) : 1);
                const index = coords.length / 3,
                  next =
                    index + (q === cross.length - 1 ? 1 - cross.length : 1);
                coords.push(
                  s * (d + depth * (wire ? 0.004 : 0.016)),
                  r * Math.cos(angle) - offset * Math.sin(angle),
                  r * Math.sin(angle) + offset * Math.cos(angle),
                );
                uvs.push((q + 1) / cross.length, v);
                if (index >= start + cross.length)
                  indices.push(
                    index,
                    next,
                    index - cross.length,
                    next,
                    next - cross.length,
                    index - cross.length,
                  );
              }
            }
          }
        const geom = new T.BufferGeometry();
        geom.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
        geom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
        geom.setIndex(indices);
        geom.computeVertexNormals();
        add(geom, castMetal, 0, 0, 0, wheel).userData.spoke = true;
        if (detail) {
          for (let j = 0; j < bolts; j++) {
            const angle = (2 * PI * (j + 0.5)) / bolts;
            for (const inset of [true, false]) {
              const r = inset ? 0.009 : 0.006;
              add(
                new T.CylinderGeometry(r, r, 0.005, inset ? 16 : 6),
                inset ? "black" : "chrome",
                s * (hub + (inset ? 0.01 : 0.014)),
                0.036 * Math.cos(angle),
                0.036 * Math.sin(angle),
                wheel,
              ).rotation.z = PI / 2;
            }
          }
        }
      }
    }
    if (!skyline && (m.front === 4 || m.rear === 4)) {
      // Endurance ducts follow the measured sweep of the modified shell.
      // Front and rear, in mm. Centre x / y, half span / height and
      // setbacks at the inner shoulder, throat and outside shoulder.
      const ducts = {
        406:        [[530,395,100,37,84,92,130], [525,432,120,34,47,52,81]],
        mustang:    [[525,382,104,36,44,60,80], [532,508,126,33,6,11,25]],
        camaro:     [[542,281,122,64,51,63,119], [541,467,118,32,22,47,93]],
        challenger: [[475,319,100,39,118,105,115], [543,453,116,34,25,26,45]],
        celica:     [[508,382,113,42,22,49,106], [525,432,120,34,11,26,72]],
        "350z":     [[606,285,101,71,44,55,139], [525,432,120,34,-12,-10,38]],
        c2:         [[525,349,92,33,14,-7,-13], [540,334,114,26,-20,-27,-9]],
        crz:        [[509,258,113,40,-34,-1,65], [525,432,120,34,31,41,89]],
        e46:        [[512,363,116,39,-4,7,58], [525,432,120,34,-7,-1,38]],
        tt:         [[547,295,118,53,-33,-14,61], [525,432,120,34,29,64,113]],
        clk:        [[528,333,116,47,23,42,102], [525,432,120,34,-3,33,114]],
        rcz:        [[551,292,104,47,-41,-46,24], [525,432,120,34,0,5,45]],
        laguna:     [[534,413,104,40,80,106,158], [525,432,120,34,79,101,169]],
        mini:       [[552,311,108,50,-13,-25,64], [544,491,104,27,-4,3,46]],
        escort:     [[507,261,94,36,79,79,94], [531,423,100,29,-8,-6,-3]],
        xk8:        [[549,249,116,40,-4,5,83], [497,357,117,32,-28,-21,23]],
        mgb:        [[503,309,78,27,-1,2,21], [485,425,101,26,25,32,34]],
        corvette:   [[540,330,101,38,42,56,98], [525,432,120,34,14,26,53]],
        m3:         [[550,318,122,73,-27,25,96], [525,432,120,34,15,34,74]],
        alpine:     [[527,279,109,50,20,28,86], [525,432,120,34,21,44,104]],
        vantage:    [[570,296,108,54,-5,18,94], [501,476,129,30,18,36,80]],
      }[id];
      for (const [a,key] of ["front","rear"].entries()) {
        if (m[key]!==4 || !ducts) continue;
        const [xc,yc,w,h,inside,centre,outside] = ducts[a];
        const seat = !a && is("350z","laguna","m3","camaro") ? -166 : -75;
        for (const s of sides) {
          const duct = (q,depth,v) => {
            const setback = centre + .5*q*(outside-inside+q*(inside+outside-2*centre));
            const arch = Math.sqrt(1-.96*q**8);
            return [s*(xc+w*q)*.001, (yc+h*arch*v)*.001,
              (a ? -1 : 1)*(L+(depth-setback)*.001)];
          };
          // Fold the bezel back into the bumper. Its lower and upper lips
          // shelter a recessed dark throat with a horizontal turning vane.
          sweepPart(key,24,[[seat,-.91],[0,-1],[15,-.96],[22,-.80],[9,-.65],
            [9,.65],[22,.80],[15,.96],[0,1],[seat,.91]],
            (u,k,v)=>duct(2*u-1,k,v));
          sweepPart("black",24,[[1,-.72],[14,-.69],[14,-.13],[21,-.03],
            [20,.06],[14,.10],[14,.69],[1,.72]],
            (u,k,v)=>duct((2*u-1)*.943,k,v*Math.sqrt(1-.98*(2*u-1)**8)));
        }
      }
    }
    if (m.splitter) fitSplitter(m.splitter);
    function fitSplitter(n) {
      // Measurements from the lower seam of each actual shell, in mm.
      // Half-span, centre/shoulder height, then longitudinal setback at
      // 0, 20, 40, 60, 75, 86, 94 and 100% of the front valance width.
      const [half, centre, cornerY, ...stations] = {
        mustang:   [767, 195, 193, 96, 103, 118, 128, 139, 157, 186, 258],
        camaro:    [873, 193, 177,  2,  25,  55,  84, 111, 134, 163, 256],
        challenger:[865, 227, 236, 94, 101, 124, 159, 193, 227, 258, 345],
        escort:    [718, 222, 214,156, 161, 167, 180, 195, 206, 229, 283],
        mini:      [794, 189, 190,  1,   4,  11,  40, 104, 165, 219, 281],
        "350z":    [802, 213, 191,  0,   7,  18,  53,  96, 127, 152, 179],
        celica:    [781, 193, 188, 80,  90, 118, 165, 226, 294, 364, 465],
        r33:       [854, 180, 206,  9,  10,  15,  24,  45,  84, 149, 237],
        e46:       [764, 178, 159,  8,  14,  34,  75, 148, 205, 268, 336],
        tt:        [830, 220, 192, 11,  11,  18,  68, 157, 224, 281, 380],
        m3:        [805, 193, 175, 19,  30,  61, 123, 193, 254, 309, 364],
        corvette:  [876, 131, 131,  0,  20,  54, 106, 166, 235, 321, 425],
        alpine:    [774, 133, 132, 19,  32,  68, 111, 189, 283, 387, 471],
        vantage:   [810, 138, 138, 13,  23,  53, 113, 189, 262, 331, 393],
        c2:        [747, 105, 113, 24,  27,  34,  52,  78, 116, 160, 232],
        crz:       [783, 194, 186, 14,  24,  45,  97, 174, 253, 330, 400],
        clk:       [766, 176, 154,106, 111, 131, 171, 232, 300, 376, 420],
        406:       [801, 201, 193,109, 120, 135, 176, 224, 277, 384, 512],
        rcz:       [857, 211, 194,-39, -32,  -2,  31, 102, 192, 288, 399],
        laguna:    [784, 211, 210,158, 165, 196, 244, 307, 369, 456, 500],
        xk8:       [802, 182, 166,108, 113, 126, 184, 249, 322, 407, 501],
        mgb:       [682, 295, 317, 88,  91,  98, 105, 117, 134, 162, 201],
      }[id];
      const b = m.front || 0;
      const bumper = !skyline && !meshGrille ? b : 0;
      const corners = id === "m3" && n === 1;
      const vented = id === "tt" && n === 1;
      const dam = id === "mgb";
      const scalloped = !skyline && n === 3;
      const winglet = !skyline && n === 4;
      const track = skyline ? [3, 4, 5, 6, 8].includes(n) : n === 2 && !dam;
      // Unlike its factory corner pieces, a full-width lip on the M3
      // reaches past the deep intake recess to the factory mounting rail.
      const deepMount = track || winglet || (id === "m3" && scalloped);
      const stationsX = [0, .2, .4, .6, .75, .86, .94, 1];
      const wheelStop = axles[0] + R + .043;
      const extension = skyline
        ? [0, .031, .056, .092, .104, .125, .111, .049, .077, .035][n]
        : (track || winglet ? .092 : deepMount || id === "camaro" ? .059 : dam ? .04 : .044);
      function seam(q) {
        const u = Math.abs(q);
        let i=1;
        while (i<7 && u>stationsX[i]) i++;
        const step=stationsX[i]-stationsX[i-1], t=(u-stationsX[i-1])/step;
        const lo=Math.max(0,i-2), hi=Math.min(7,i+1);
        const left=i===1 ? 0 : (stations[i]-stations[lo])/(stationsX[i]-stationsX[lo]);
        const right=(stations[hi]-stations[i-1])/(stationsX[hi]-stationsX[i-1]);
        const inset=lerp(stations[i-1],stations[i],t*t*(3-2*t))+
          step*t*(1-t)*(left*(1-t)-right*t);
        let x = half*u*.001, y=lerp(centre,cornerY,u*u)*.001, z=L-.001*inset;
        if (skyline) {
          const a = .867 + flare(0)*.835;
          x = a*.985*u;
          y = (b ? .153 : .18) + .029*(x/a)**6;
          z = 2.241 + (b ? .021 : 0) - .037*(x/a)**2 - .233*(x/a)**9;
        } else {
          // Match the displacement of the underlying panel, including arches.
          if (base) x += flare(0)*clamp((x-.59)*5,0,1)*clamp((.83-z+axles[0])*3,0,1);
          if (bumper && base) {
            const k = clamp((.52-(L-z))*3,0,1) * clamp((.62-y)*2.6,0,1);
            z += k * frontProjection(x);
            y -= k * lower(x);
            x += k * frontStretch(x);
          }
        }
        return {x:Math.sign(q)*x, y, z};
      }
      // On imports with a moulded chin, bury the mounting return and
      // taper to a single thin edge. A thick, glossy second tier here
      // reads as a second splitter even with the factory shelf recessed.
      const tucked = is("mustang","camaro");
      const profile = tucked
        ? [[1,.08],[1,.47],[.98,.57],[.73,.65],[.46,1],[.31,1.38],[.12,1.61],[0,1.33],[0,.14],[.11,0],[.967,0]]
        : deepMount
        ? [[1,.10],[1,.78],[.971,.98],[.51,1],[.39,1.67],[.08,1.75],[0,1.34],[0,.12],[.13,0],[.963,0]]
        : [[1,.21],[1,.65],[.958,.81],[.74,1],[.57,1.55],[.14,1.58],[0,1.23],[0,.18],[.23,0],[.94,0]];
      const mount = corners && b===4 ? .006 : chin ? chin[4] : id==="laguna" ? .014 : is("xk8","clk","406") ? .011 :
        id==="tt" ? .016 : is("rcz","r33") ? .008 : is("alpine","vantage") ? .006 : 0;
      const thickness = dam ? (n===1 || scalloped ? .119 : .143) : vented ? .054 :
        track || winglet ? .019 : skyline && n===9 ? .049 : .031;
      const bladeAt = (q,t,v) => {
        const p=seam(q), u=Math.abs(q);
        const scallop = skyline && (n===7 || n===6) ? .027 * Math.sin(PI*u)**2 : 0;
        const reach=extension*(1-.25*u**4)+(track ? .021*Math.sin(PI*u)**2 : 0)+scallop;
        const seat = corners ? clamp((.8-u)*7,0,1) : 0;
        const fore=p.z+reach, back=Math.max(wheelStop,p.z-(deepMount ? .144 : .105)-seat*.055);
        const kick=skyline && n===2 ? .012*u**4 : 0;
        const bottom=Math.max(.099+(skyline ? .017 : 0),p.y-thickness+kick);
        const h=Math.max(.013,p.y-bottom)+mount;
        // The inner return terminates behind the lower grille. Keep it
        // out of view on cars with a stock undertray or a recessed valance.
        const upstand = seat*.035 + (is("tt","rcz") ? .016*Math.sin(PI*u)**2 : 0);
        const contact=v<=1 ? v*h : h+(v-1)*(.043+upstand);
        const trim = tucked ? u**14 : 0;
        // Shape only the exposed lip. The measured inner return stays
        // seated on the valance, including with a lowered front bumper.
        const edge = clamp((t-.6)*2.5,0,1);
        const lobe = scalloped ? .055*Math.sin(PI*u**1.5)**2*edge : 0;
        const curl = winglet ? clamp((u-.72)/.28,0,1)**3 * edge : 0;
        return [p.x,bottom+contact*(1-.32*trim)+.006*trim+.052*curl,
          lerp(back,fore-.046*trim,t)+lobe+.026*curl];
      };
      if(corners) {
        for (const s of sides)
          sweepPart("splitter",24,profile,(u,t,v)=>bladeAt(s*lerp(.56,1,u),t,v));
      } else sweepPart("splitter",72,profile,(u,t,v)=>bladeAt(2*u-1,t,v));
      for (const s of sides) {
        if (vented || (dam && n===2)) {
          for (const row of [0,1])
            surface("black",18,2,(u,v)=>{
              const [x,y,z]=bladeAt(s*(.385+.27*u),1,.16+row*.24+.15*v);
              return [x,y,z+.003];
            });
        }
        if (track && !is("m3","vantage","rcz","alpine")) {
          // A vertical end fence with its complete foot inside the blade.
          sweepPart("splitter",2,[[.23,0],[.24,.75],[.70,1],[.92,.14],[.92,0]],(u,t,v)=>{
            const [x,y,z]=bladeAt(s*(.992+.006*u),t,.5);
            return [x,y+v*(skyline && n===5 ? .085 : .049),z];
          });
        }
        if (skyline && [3,5,6].includes(n)) {
          const span = n===6 ? .325 : n===3 ? .405 : .46;
          const [x,y,z]=bladeAt(s*span,.92,.80);
          const end=new T.Vector3(x,y+.15,seam(span).z+.015);
          const delta=end.clone().sub(new T.Vector3(x,y,z));
          const rod=add(new T.CylinderGeometry(.004,.004,delta.length(),10),"chrome",
            x,y+delta.y/2,z+delta.z/2);
          rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
        }
      }
    }
    // One valance carries the diffuser and outlets. Measure the lower edge
    // and its rearward depth on each shell rather than scaling a straight bar.
    if (!fittedBody) {
      const b = m.rear || 0, d = m.diffuser || 0, n = m.exhaust || 0;
      const guards = skyline && b === 6;
      const apron = guards ? 0 : b;
      const race = d >= 2 || (skyline && d === 1);
      const channels = !skyline && d === 3;
      const multiFin = !skyline && d === 4;
      const corners = id === "rcz" && d === 1;
      const centre = id === "laguna" && d === 1;
      const system = systemFor(id, n ? 0 : m.system);
      const layout = system.shape;
      // Millimetres. Lower seam, usable half width, outlet axis, original
      // exit positions, then depth at 0 / 240 / 450 / 580 mm and outer edge.
      const [seam, span, axis, sockets, stations] = {
        mustang:    [298, 744, 369, [518,-518], [147,157,169,182,231]],
        camaro:     [211, 793, 313, [493,595,-493,-595], [84,99,146,196,327]],
        challenger: [251, 803, 312, [575,-575], [143,145,153,160,218]],
        celica:     [218, 709, 253, [459], [71,81,112,158,260]],
        "350z":     [182, 760, 273, [396,-396], [42,46,55,61,234]],
        crz:        [188, 722, 248, [428,522], [105,106,138,171,223]],
        e46:        [205, 711, 266, [304,401], [60,70,88,104,190]],
        tt:         [196, 737, 269, [543,-543], [70,110,167,212,278]],
        clk:        [157, 703, 233, [428,522], [65,77,105,165,233]],
        rcz:        [185, 766, 279, [321,434], [61,73,82,95,178]],
        406:        [209, 720, 239, [526], [86,89,103,120,194]],
        laguna:     [216, 687, 287, [500,-500], [143,148,172,219,305]],
        c2:         [133, 733, 216, [400], [42,46,52,67,95]],
        mini:       [180, 747, 286, [49,-49], [30,40,53,69,138]],
        escort:     [206, 712, 238, [439], [140,147,155,161,204]],
        xk8:        [157, 735, 231, [555,-555], [43,49,75,119,227]],
        mgb:        [227, 648, 253, [306], [177,192,216,226,260]],
        corvette:   [215, 786, 273, [58,173,-58,-173], [138,146,174,194,235]],
        r33:        [243, 762, 319, [422,523], [105,106,109,119,246]],
        m3:         [215, 729, 285, [240,337,-240,-337], [62,74,104,151,245]],
        alpine:     [144, 712, 245, [0], [0,19,60,121,230]],
        vantage:    [208, 724, 343, [617,-617], [135,146,181,198,286]],
      }[id] || [190, 690, 250, [450], [55,72,106,159,240]];
      const points = [0,240,450,580,span];
      const contour = x => {
        const mm = Math.min(span, Math.abs(x)*1000);
        const i = mm < 240 ? 0 : mm < 450 ? 1 : mm < 580 ? 2 : 3;
        return lerp(stations[i],stations[i+1],(mm-points[i])/(points[i+1]-points[i]))/1000;
      };
      const positions = sockets.map(x => x/1000);
      const n400 = id === "vantage";
      const middle = is("mini","alpine","corvette");
      const first = middle ? 0 : positions.length > 1 && positions[1]>0
        ? (positions[0]+positions[1])/2 : positions[0];
      const pair = (x, pitch) => [x-pitch/2,x+pitch/2];
      const two = (x) => [x,-x];
      const quadCentre = id === "mini" ? .367 : middle ? .125 : Math.min(first,.553);
      const quad = (x,pitch) => [...pair(x,pitch), ...pair(x,pitch).map(t=>-t)];
      const factory = layout === "single" ? [first]
        : layout === "twin" ? pair(first,.103)
        : layout === "quad" && positions.length !== 4 ? quad(quadCentre,.112)
        : positions;
      // Cosmetic tips replace the complete outlet set. A single conversion
      // stays single even on a quad-equipped Z/28 or a four-tip cat-back.
      const tips = !n ? factory
        : n === 1 ? (positions.length === 4 ? quad(quadCentre,.118)
          : middle ? two(.06) : positions[1]<0 ? two(first) : pair(first,.12))
        : n === 4 ? two(middle ? .076 : Math.max(.36,first))
        : n === 5 ? (n400 ? quad(first-.055,.110) : quad(quadCentre,.124))
        : [first];
      const gap = tips.length > 1
        ? Math.min(...tips.flatMap((x,i)=>tips.slice(i+1).map(v=>Math.abs(v-x)))) : 1;
      const radius = system.mm ? system.mm / 2000
        : n ? [0,.052,.061,.064,.056,.052,.067][n]
        : id === "vantage" ? .044 : id === "alpine" ? .046 : id === "e46" ? .036 : id === "mini" ? .037 : .043;
      const r = Math.min(radius,(gap-.006)/2,n400 ? .050 : Infinity);
      const ry = layout === "oval" ? r*.72 : r;
      const y = Math.max(axis/1000 - (apron ? .011 : 0) + (d && !n400 ? .009 : 0),ry+.149);
      // These two baked shells include chrome outlets. Retire only their
      // tailpipe faces on the local instance so other views keep their trim.
      if (id === "m3" || (id === "alpine" && (b || d || n || system.mm))) {
        for (const o of body.children) {
          const slot = o.userData.slot;
          if (slot !== "chrome" && !(id === "m3" && slot === "black")) continue;
          const g = o.geometry, p = g.attributes.position;
          const old = g.index?.array, count = old?.length ?? p.count;
          const kept = [];
          const outlet = v => {
            const a = Math.abs(p.getX(v)), h = p.getY(v), depth = p.getZ(v)+L;
            return id === "m3"
              ? a>.177 && a<.405 && h<.347 && depth<(slot==="chrome" ? .213 : .16)
              : a<.126 && h<.332 && depth<.025;
          };
          for (let i=0; i<count; i+=3) {
            const a=old ? old[i] : i, q=old ? old[i+1] : i+1, c=old ? old[i+2] : i+2;
            if (!(outlet(a) && outlet(q) && outlet(c))) kept.push(a,q,c);
          }
          if (kept.length!==count) {
            if (o.userData.shared) {
              o.geometry = g.clone();
              o.userData.shared = false;
            }
            o.geometry.setIndex(kept);
          }
        }
      }
      const fast = apron>1;
      const width = span/1000;
      const widthAtArch = width+flare(1)*.38;
      const half = centre ? .408 : widthAtArch * (apron ? 1 : race ? .974 : .919);
      const roll = x => clamp(Math.abs(x)/half,0,1)**5;
      const rearShift = x => apron
        ? rearProjection(x,b) * clamp((.62-y)*2.6,0,1)
        : 0;
      const reach = d ? (multiFin ? .076 : race ? .057 : .033) + (skyline ? .01*(d-1) : 0)
        : apron ? fast ? .043 : .024 : 0;
      const face = x => -L + contour(x) - rearShift(x) - reach;
      const depth = x => Math.min(.34,
        // Steer the undertray clear of the tyre and suspension travel.
        Math.max(.045,axles[1]-R-.043-face(x)) + .24*clamp((.58-Math.abs(x))*8,0,1));
      const floor = x => Math.max(.119, seam/1000 + (fast ? -.025 : 0)
        - (race ? .014 : 0) + (corners ? .007 : .026)*roll(x));
      const clearance = x => {
        let nearest = Infinity;
        for (const tip of tips) nearest = Math.min(nearest,Math.abs(x-tip));
        return nearest;
      };
      const lip = x => {
        const distance = clearance(x);
        const limit = y-ry*Math.sqrt(Math.max(0,1-(distance/(r+.029))**2))-.016;
        const top = floor(x) + (is("406","escort","mgb","celica") ? .128 : d ? .079 : .091);
        const upper = lerp(Math.min(limit,top),top,clamp((distance-r-.022)/.031,0,1));
        return [Math.min(floor(x),upper-.018),upper];
      };
      if (guards) {
        // JUN-style spats sit immediately aft of the two rear wheels.
        for (const s of sides) {
          const z = axles[1]-R-.065;
          sweepPart("rear",8,[[0,0],[.016,.17],[.043,.195],[.099,.175],[.056,0]],
            (u,k,h)=>[s*(W+flare(1)-.159+.148*u),.134+.027*u+h,z-k+.025*u]);
        }
      }
      if (d || apron) {
        const trim = d ? "diffuser" : "rear";
        // Only one perimeter edge. Both the central section and fins
        // reference this seat, even with a kit and individual upgrades.
        const section = !skyline && !d && apron===3
          ? [[.105,0],[.025,.10],[0,.31],[0,.67],[.026,.88],[.103,.98],
            [.38,1],[1,.82],[1,.14],[.79,0]]
          : [[0,.20],[.004,.76],[.052,.96],[.48,1],[1,.86],
          [1,.13],[.75,0],[.081,0]];
        const run = (left,right,steps) => {
          const row = Array.from({length:steps+1}, (_,i)=>{
            const x = lerp(left,right,i/steps);
            return [x,...lip(x),face(x),depth(x)];
          });
          sweepPart(trim,steps,section,(u,k,h)=>{
            const [x,lo,hi,z,t] = row[Math.round(u*steps)];
            // Two contoured tunnels open towards the tail. Preserve the
            // exhaust cut-outs and attachment seam, even on centre exits.
            if (channels) {
              const arch = Math.sin(PI*clamp(Math.abs(x)/(.89*half),0,1))**2;
              const rise = Math.min(.045, hi-lo-.014)*arch - .018*(1-arch);
              const mouth = Math.max(drop+.037, lo+rise*(1-k)**2);
              return [x,lerp(mouth,hi,h),z+k*t];
            }
            return [x,lerp(lo,hi,h),z+k*t];
          });
        };
        if (corners) {
          run(-half,-.56*half,20);
          run(.56*half,half,20);
        } else run(-half,half,104);
        if (d && !channels && !corners && !centre && (race || !is("clk","crz"))) {
          const count = multiFin ? 5 : race ? 3 + (skyline && d===3 ? 1 : 0) : 2;
          const height = multiFin ? .086 : race ? .071 : .043;
          for (const s of sides) {
            for (let i=0;i<count;i++) {
              const x = s*half*((i+.5)*.87/count);
              if (Math.min(clearance(x),clearance(-x))<r+.039) continue;
              const start = floor(x);
              const deep = Math.min(height,start-drop-.037);
              sweepPart("diffuser",2,[[0,.002],[.06,.019],[.92,.014],
                [.98,-.005],[.38,-deep],[.08,-deep],[0,-deep*.59]],
                (u,k,h)=>[x+s*((u-.5)*.011+(1-k)*.014),start+h,face(x)+k*depth(x)-.014]);
            }
          }
        }
      }
      // Every active outlet drives the inspection camera and flame emitter.
      body.userData.tips = [];
      const paintedTip = customPaint("exhaust");
      const flareTip = !paintedTip && (n === 3 || system.finish === "titanium");
      const metal = system.finish === "dark" || n===4 || n===5 ? "graphite" :
        id === "alpine" && !n && !system.mm && !apron && !d ? "black" : "chrome";
      const inset = is("laguna","tt") ? .049 : id==="m3" ? .068 :
        is("rcz","mustang","challenger","r33") ? .060 :
        is("camaro","xk8") ? .04 :
        is("corvette","celica","406","escort","c2") ? .022 : .036;
      // The N400's outlets pass through the bumper above the diffuser.
      // Keep the sleeves seated in those sockets even with a deeper tray.
      if (n400 && tips.length === 1) {
        const blank = add(new T.CylinderGeometry(.054,.054,.01,28),
          "rubber",-first,y,-2.004-rearShift(first));
        blank.rotation.x = PI/2;
      }
      for (const x of tips) {
        const offset = Math.max(.018, inset - Math.min(.022,reach*.6));
        const socket = n400 ? -2.089 - rearShift(x) - (first-Math.abs(x))*.38 : face(x)-offset;
        const end = socket - (n===6 ? .054 : 0);
        body.userData.tips.push({x,y,z:end,radius:r});
        const sleeve = (k,rad,len,from,open) => {
          const tip = add(new T.CylinderGeometry(rad,rad,len,28,1,open),
            k,x,y,end+from+len*.5);
          tip.rotation.x = PI/2;
          tip.scale.z = ry/r;
          return tip;
        };
        const length = Math.min(.318,Math.max(.105,axles[1]-R-.033-end));
        sleeve("disc",Math.min(r*1.17,(gap-.006)/2),length*.54,length*.46,false);
        // The GT has just one factory pipe. Twin and quad conversions
        // need hangers to reach the boot floor above the opposite outlets.
        if (id === "mgb" && !apron && !d && (n === 4 || n === 5)) {
          box("disc", x, .342, -1.50, .014, .084, .028, .003);
        }
        sleeve(paintedTip ? "exhaust" : n===6 ? "ceramic" : metal,r,length*.66,0,true);
        sleeve("black",r*.905,length*.41,.006,false);
        const roll = n===1 ? .005 : n===4 || n===6 ? .002 : .003;
        const edge = add(new T.TorusGeometry(r-roll,roll,6,32),
          paintedTip ? "exhaust" : flareTip ? "anodised" : n===4 || n===5 ? "chrome" : metal,x,y,end);
        edge.scale.y = ry/r;
        if (flareTip) sleeve("anodised",r+.001,.024,.003,true);
      }
      if (focus==="exhaust" && frame) {
        const left = Math.min(...tips), right = Math.max(...tips);
        frame[0] = (left+right)*.5;
        frame[1] = y+body.position.y;
        frame[2] = Math.min(...body.userData.tips.map(t=>t.z));
        frame[3] = Math.max(.473,(right-left+.18)*.81);
        frame[4] = left<0 ? 2.945 : 2.73;
      }
    }
    if (fittedBody) {
      addFittedAero({config, L, W, height, body, axles, R, drop, frame, focus,
        sweepPart, surface, add, material, T});
      if (id === "lc500" && raceSetup && tilt && config.mods.fenders) {
        // Leave room at the crown of the LC's low bolt-on arch extension.
        for (const part of body.children)
          if (part.userData.fleetPiece === "fenders") part.position.y += .060 * tilt;
      }
    } else fitSpoiler({
      id, n:m.spoiler, W, L, flare, shell:rearShell, sweepPart, blade,
      frame:focus==="spoiler" ? frame : null, drop:-body.position.y,
    });
    applyCustom({
      T,
      config,
      scene,
      body,
      rotors,
      cache,
      add,
      material,
      box,
      L,
      W,
      height,
      R,
      axles,
      flare,
      drop,
      frame,
      focus,
      panelHeight,
    });
    applyCabin({config, body, add, box, W, L, height, axles, cache, coarse});
    if (night && graphics.bloom && !renderer.software) lampGlow(body, cache, L);
    if (graphics.shadows !== "off") {
      const shadow = add(
        new T.PlaneGeometry(
          focus === "tyres" ? 0.71 : width * 1.65,
          focus === "tyres" ? 1.1 : length * 1.38,
        ),
        new T.MeshBasicMaterial({
          map: texture("shadow"),
          transparent: true,
          depthWrite: false,
        }),
        0,
        0.001,
        0,
        scene,
      );
      shadow.rotation.x = -PI / 2;
      shadow.userData.shadow = true;
      if (graphics.shadows === "high" && !renderer.software) {
        // Contact patches lock the tyres to the ground without extra depth maps.
        for (const wheel of rotors) {
          if (!wheel.visible) continue;
          const contact = add(
            new T.PlaneGeometry(0.53, 0.59),
            shadow.material,
            wheel.position.x,
            0.002,
            wheel.position.z,
            scene,
          );
          contact.rotation.x = -PI / 2;
          contact.userData.shadow = true;
        }
      }
      if (focus === "tyres") {
        const front = rotors.find((r) => r.visible);
        shadow.position.x = front.position.x;
        shadow.position.z = front.position.z;
      }
    }
  }
  return {
    scene,
    rotors,
    tools,
    frame,
    focus,
    body,
    length,
    height,
    width,
    R,
    dispose() {
      const materials = new Set();
      scene.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.userData.shared) o.geometry.dispose();
        if (!o.userData.original) materials.add(o.material);
      });
      materials.forEach((m) => m.dispose());
    },
  };
}
function sizeRenderer(w, h) {
  // Three.js resets both drawing-buffer dimensions on every setSize, even
  // at identical sizes. Keep the WebGL buffer between camera and car-park frames.
  if (renderer.software || renderer.domElement.width !== w || renderer.domElement.height !== h)
    renderer.setSize(w, h, false);
}

// Let a race preview request just its six shells. The garage and grid then
// share both completed imports and any requests still in flight.
export function warmStreetModels(configs) {
  return Promise.allSettled(configs.map(({ id }) => vehicleSource(id)));
}

// The street compositor supplies the ground position and camera heading.
// Keep the fitted model in its own lit scene and borrow the existing studio
// renderer, including its CPU path, instead of opening six WebGL contexts.
export async function streetModel(config) {
  const base = await vehicleSource(config.id);
  setup();
  const model = build({ ...config, focus: null, night: false }, base);
  // The overhead camera catches the garage's white ceiling. Reduce its
  // reflection for the outdoor lighting while preserving the paint finish.
  model.scene.environmentIntensity = .84;
  model.scene.traverse(o => {
    if (o.userData.shadow) o.visible = false;
  });
  const distance = 36, span = 7;
  const cam = new T.PerspectiveCamera(360 / PI * Math.atan(span / (2 * distance)), 1, .1, 60);
  return {
    length: model.length, width: model.width, height: model.height, radius: model.R, span,
    // The returned buffer belongs to the studio. Copy it before rendering
    // another driver, or before control returns to the garage.
    render(angle, tilt, size, rotation = 0, steer = 0) {
      const orbit = angle - PI / 2;
      const radius = distance * Math.sqrt(1 - tilt * tilt);
      cam.position.set(radius * Math.sin(orbit), distance * tilt, radius * Math.cos(orbit));
      cam.lookAt(0, 0, 0);
      for (const wheel of model.rotors) {
        wheel.rotation.x = rotation;
        if (!wheel.userData.front) continue;
        // The race camera's clockwise screen angle is the inverse of the
        // model's Y rotation. Countersteer only the actual front wheels.
        const turn=-steer;
        wheel.rotation.y=turn;
        const carrier=wheel.userData.carrier;
        if(carrier){
          const base=carrier.userData.steeringBase ??= {
            offset:carrier.position.x-wheel.position.x, yaw:carrier.rotation.y,
          };
          carrier.position.x=wheel.position.x+base.offset*Math.cos(turn);
          carrier.position.z=wheel.position.z-base.offset*Math.sin(turn);
          carrier.rotation.y=base.yaw+turn;
        }
      }
      sizeRenderer(size, size);
      renderer.render(model.scene, cam);
      return renderer.domElement;
    },
    dispose: model.dispose,
  };
}

function draw(view) {
  const { canvas, model, role } = view;
  if (!model || !canvas.isConnected) return;
  const racing = role === "player" || role === "rival";
  const scale =
      graphics.resolution *
      Math.min(
        devicePixelRatio,
        racing
          ? 1.5
          : renderer.software
            ? 1.4
            : graphics.quality === "ultra"
              ? 2.3
              : 2,
      ),
    w = Math.round(canvas.clientWidth * scale),
    h = Math.round(canvas.clientHeight * scale);
  if (!w || !h) return;
  const resized = canvas.width !== w || canvas.height !== h;
  if (resized) {
    canvas.width = w;
    canvas.height = h;
  }
  const { angle, elevation, zoom } = model.frame
    ? view.inspection
    : racing
      ? { angle: -1.57, elevation: 0.064, zoom: 1 }
      : role === "card"
        ? { angle: 0.817, elevation: 0.183, zoom: 1.033 }
        : mainOrbit;
  const { length, height, width, scene } = model;
  camera.aspect = w / h;
  // Keep a consistent horizontal field of view in tall portrait canvases.
  // A fixed vertical angle here made the expanded view look almost orthographic.
  camera.fov = racing ? 12 : model.frame ? 26 :
    360 / PI * Math.atan(Math.tan(PI / 12) / Math.max(0.51, camera.aspect));
  const span =
    length * Math.abs(Math.sin(angle)) + width * Math.abs(Math.cos(angle));
  const depth =
    length * Math.abs(Math.cos(angle)) + width * Math.abs(Math.sin(angle));
  let distance =
    (Math.max(
      span / camera.aspect,
      height * Math.cos(elevation) + depth * Math.sin(elevation),
    ) *
      (racing ? 0.56 : 0.55)) /
      Math.tan((camera.fov * PI) / 360) +
    depth * (0.235 + 0.24 * Math.pow(Math.abs(Math.cos(angle)), 12));
  const [tx, ty, tz, spanY] = model.frame || [0, height * 0.49, 0];
  if (model.frame)
    distance =
      (spanY * Math.max(1, 1.54 / camera.aspect)) /
      (2 * Math.tan((camera.fov * PI) / 360));
  // Interpolate around the actual part pivot, preserving wheel height and
  // giving the shortest yaw path when returning from a rear inspection.
  let pose = [tx, ty, tz, distance / zoom, angle, elevation, camera.fov];
  if (view.travel) {
    const { from, start } = view.travel;
    const t = clamp((performance.now() - start) / 280, 0, 1);
    if (t < 1) {
      const ease = t * t * (3 - 2 * t);
      pose = pose.map((n, i) => {
        const d = n - from[i];
        return (
          from[i] + (i === 4 ? Math.atan2(Math.sin(d), Math.cos(d)) : d) * ease
        );
      });
      if (!view.step)
        view.step = requestAnimationFrame(() => {
          view.step = 0;
          if (view.travel) draw(view);
        });
    } else view.travel = null;
  }
  // Menu refreshes move the same canvas into new controls. Its 2D copy
  // already has these exact pixels unless the camera, size or renderer changed.
  if (!racing && !resized && !view.travel && view.paintedBy === renderer.domElement &&
      view.pose?.every((value, i) => value === pose[i])) return;
  view.pose = pose;
  const [x, y, z, r, a, e, fov] = pose;
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.set(
    x + r * Math.sin(a) * Math.cos(e),
    y + r * Math.sin(e),
    z + r * Math.cos(a) * Math.cos(e),
  );
  camera.lookAt(x, y, z);
  sizeRenderer(w, h);
  const ctx = canvas.getContext("2d");
  if (!racing) {
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(renderer.domElement, 0, 0);
    view.paintedBy = renderer.domElement;
    return;
  }
  // The track camera is fixed. Cache the actual build and project its visible alloys
  // once per resize. Only spokes move. Calipers remain fixed behind them.
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const still = layer(),
    spokes = layer();
  for (const wheel of model.rotors)
    for (const child of wheel.children) {
      if (child.userData.spoke && wheel.position.x < 0) child.layers.set(1);
    }
  renderer.render(scene, camera);
  still.getContext("2d").drawImage(renderer.domElement, 0, 0);
  camera.layers.set(1);
  try {
    renderer.render(scene, camera);
    spokes.getContext("2d").drawImage(renderer.domElement, 0, 0);
  } finally {
    camera.layers.set(0);
  }
  const hubs = model.rotors
    .filter((w) => w.position.x < 0)
    .map((wheel) => {
      // Centre the cached race spokes on the actual tilted wheel face.
      const center = new T.Vector3(-wheel.userData.hub, 0, 0)
        .applyQuaternion(wheel.quaternion).add(wheel.position);
      const outer = center.clone();
      outer.y += model.R * 0.88;
      center.project(camera);
      outer.project(camera);
      return [
        ((center.x + 1) * w) / 2,
        ((1 - center.y) * h) / 2,
        Math.ceil((Math.abs(outer.y - center.y) * h) / 2),
      ];
    });
  // Project the near-side outlet once with the same camera as the cached
  // car. Only a brief glow needs painting during a timed ignition event.
  const outlets = (model.body.userData.tips || []).filter(tip=>tip.x<=.06)
    .map(({x,y,z})=>new T.Vector3(x,y+model.body.position.y,z).project(camera));
  view.spin = (angle) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(still, 0, 0);
    const fire=graphics.particles && exhaustFlash(role,performance.now());
    if(fire) for(const tip of outlets) {
      ctx.save();
      ctx.translate((tip.x+1)*w*.5,(1-tip.y)*h*.5);
      ctx.scale(Math.max(.002,fire)*w*.109,fire*h*.067);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,"#dcf4ff");
      g.addColorStop(.23,"#fff592d8");
      g.addColorStop(.47,"#ff7423ac");
      g.addColorStop(1,"#ff4a0f00");
      ctx.fillStyle=g;
      ctx.fillRect(-1,-1,1.11,2);
      ctx.restore();
    }
    for (const [x, y, r] of hubs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(spokes, x - r, y - r, 2 * r, 2 * r, -r, -r, 2 * r, 2 * r);
      ctx.restore();
    }
  };
  view.spin(0);
}
function controls(view) {
  const orbit = view.inspection || mainOrbit;
  const el = view.canvas,
    points = new Map();
  let gap = 0;
  function distance() {
    let [a, b] = points.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  el.onpointerdown = (e) => {
    view.travel = null;
    view.dragged = false;
    el.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
    if (points.size === 2) gap = distance();
  };
  el.onlostpointercapture = (e) => points.delete(e.pointerId);
  el.onpointermove = (e) => {
    let prev = points.get(e.pointerId);
    if (!prev) return;
    if (!view.inspection && points.size === 1 && !view.dragged) {
      showAngle(null);
      view.dragged = true;
    }
    points.set(e.pointerId, e);
    if (points.size === 2) {
      let next = distance();
      orbit.zoom = clamp((orbit.zoom * next) / Math.max(1, gap), 0.7, 2.8);
      gap = next;
    } else {
      orbit.angle -= (e.clientX - prev.clientX) * 0.011;
      if (view.inspection && !isBench(view.model.focus)) {
        const home = view.model.frame[4];
        orbit.angle = clamp(orbit.angle, home - 0.75, home + 0.75);
      }
      orbit.elevation = clamp(
        orbit.elevation + (e.clientY - prev.clientY) * 0.008,
        view.inspection ? -0.15 : 0.01,
        view.inspection && !isBench(view.model.focus)
          ? Math.min(1.56, view.model.frame[5] + 0.54)
          : 1.56,
      );
    }
    schedule();
  };
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      draw(view);
    });
  };
  el.onpointercancel = el.onpointerup = (e) => points.delete(e.pointerId);
  el.onwheel = (e) => {
    e.preventDefault();
    orbit.zoom = clamp(orbit.zoom - e.deltaY * 0.001, 0.7, 2.8);
    schedule();
  };
}
export function preset(key) {
  const orbit = mainOrbit;
  if (!Object.hasOwn(angles, key)) return;
  [orbit.angle, orbit.elevation] = angles[key];
  showAngle(key);
  orbit.zoom = 1;
  views.forEach((v) => {
    v.travel = null;
    draw(v);
  });
}
// A canvas buffer resize can itself trigger layout in WebKit. Defer that
// write until the next frame and ignore views unmounted in the meantime.
const resize = new ResizeObserver(entries => {
  for (const { target } of entries) {
    const view = views.find(v => v.canvas === target);
    if (!view || view.resizeFrame ||
        (target.clientWidth === view.size[0] && target.clientHeight === view.size[1])) continue;
    view.resizeFrame = requestAnimationFrame(() => {
      view.resizeFrame = null;
      if (!target.isConnected || !views.includes(view)) return;
      view.size = [target.clientWidth, target.clientHeight];
      draw(view);
    });
  }
});
// Stock dealer photos are baked from the exact same full-detail game meshes.
export async function mount(configs) {
  const ticket = ++generation;
  resize.disconnect();
  const old = views;
  views = [];
  try {
    if (configs.some((c) => !useCard(c))) setup();
    const jobs = configs.map(async (config) => {
      let { host, role, id } = config;
      // Body paint and kits both show the whole car. Switching those tabs
      // alone doesn't require rebuilding the model or animating a close-up.
      if (config.focus === "body") config = { ...config, focus: null };
      if (useCard(config)) {
        if ((await drawStockCard(host, id, () => ticket === generation)) || ticket !== generation)
          return;
        setup();
      }
      let signature = JSON.stringify({
        ...config,
        graphics,
        host: null,
        spec: null,
      });
      let cached = old.find((v) => v.model && v.signature === signature);
      let view = cached || {
        role,
        signature,
        canvas: document.createElement("canvas"),
      };
      views.push(view);
      if (!cached) {
        host.append("Loading " + id.toUpperCase() + "…");
        const base = !isBench(config.focus) ? await vehicleSource(id) : null;
        if (ticket !== generation) return;
        view.model = build(config, base);
        if (view.model.frame) {
          const oldView = old.find((v) => v.model?.focus === config.focus);
          const [, , , , angle, elevation] = view.model.frame;
          view.inspection = oldView?.inspection || {
            angle,
            elevation,
            zoom: 1,
          };
        }
        if (role === "garage") {
          view.id = id;
          controls(view);
          const last = old.find((v) => v.id === id && v.pose);
          if (
            last &&
            last.model.focus !== config.focus &&
            !renderer.software &&
            !graphics.battery &&
            !isBench(config.focus) &&
            !isBench(last.model.focus) &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          )
            view.travel = { from: last.pose, start: performance.now() };
        }
      }
      host.replaceChildren(view.canvas);
      if (role === "garage" && !view.inspection)
        showAngle(Object.keys(angles).find((k) =>
          angles[k][0] === mainOrbit.angle && angles[k][1] === mainOrbit.elevation));
      draw(view);
      view.size = [view.canvas.clientWidth, view.canvas.clientHeight];
      resize.observe(view.canvas);
    });
    old.forEach((v) => {
      if (!views.includes(v)) {
        if (v.step) cancelAnimationFrame(v.step);
        v.model?.dispose();
      }
    });
    const results = await Promise.allSettled(jobs);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
    return ticket === generation;
  } catch (e) {
    console.error(e);
    if (ticket === generation)
      for (let { host } of configs)
        if (!host.querySelector("canvas")) {
          host.textContent = "3D unavailable. Check WebGL and connection. ";
          let retry = document.createElement("button");
          retry.textContent = "Retry";
          retry.onclick = () => location.reload();
          host.append(retry);
        }
    return false;
  }
}
let lastDraw = 0;
export function roll(time, player, ai) {
  if (time - lastDraw < 0.96 / graphics.fps && time >= lastDraw) return;
  lastDraw = time;
  for (let v of views)
    if (v.model) {
      v.spin?.((v.role === "player" ? player : ai) * 29);
    }
}

// A shared C2 bay with two independent rev inputs. Inspection turns the
// selected model in place so the camera never passes through a garage wall.
export async function friendStage(canvas, builds, carpark) {
  await mount([]);
  setup();
  const sources = await Promise.all(builds.map(c=>vehicleSource(c.id)));
  const cars = builds.map((c,i)=>build({...c,night:true},sources[i]));
  const scene = cars[0].scene, park = new T.Group();
  const jets = cars.map(c=>tailFX(c.body,c.body.userData.tips));
  const rigs = cars.map(car=>{
    const rig = new T.Group();
    for(const o of [...car.scene.children]) if(o.isMesh || o.isGroup) rig.add(o);
    scene.add(rig);
    return rig;
  });
  scene.add(park);
  carpark(park);
  scene.environmentIntensity=.79;
  for(const [x,color] of [[-5,0x28bfff],[5,0xff326a],[0,0xf0edff]]){
    const light=new T.DirectionalLight(color,x?1.52:.83);
    light.position.set(x,x?1.9:4,2);
    scene.add(light);
  }
  const cam = new T.PerspectiveCamera(34,1,.08,52);
  const ctx=canvas.getContext("2d");
  let last=-1;
  return {
    draw(t, view, revs, sparks) {
      if (t-last < (renderer.software ? .1 : .96/graphics.fps)) return;
      last=t;
      const cw=canvas.clientWidth,ch=canvas.clientHeight;
      if(!cw || !ch)return;
      const scale=Math.min(devicePixelRatio,1.65)*graphics.resolution;
      const w=Math.round(Math.min(cw*scale, renderer.software?520:1200));
      const h=Math.round(w*ch/cw);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const {focus,angle,elevation,zoom}=view, both=focus<0;
      for(const [i,rig] of rigs.entries()) {
        rig.visible=both || i===focus;
        rig.position.x=both?(i?1.39:-1.39):0;
        rig.rotation.y=both?(i?-.17:.17)+angle:angle;
        cars[i].body.rotation.z=.005*revs[i]*Math.sin((59+7*i)*t);
        jets[i](t,sparks[i],false,cam);
      }
      const distance=8.8;
      const span=both ? 7.4 : 5.75;
      cam.aspect=w/h;
      const frame=Math.max(span/cam.aspect, both?3.35:2.68)/zoom;
      cam.fov=360/PI*Math.atan(frame/(2*distance));
      cam.position.set(0,.78+distance*Math.sin(elevation),distance*Math.cos(elevation));
      cam.lookAt(0,.73,0);
      cam.updateProjectionMatrix();
      sizeRenderer(w,h);
      renderer.render(scene,cam);
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(renderer.domElement,0,0);
    },
    dispose(){
      const maps=new Set();
      park.traverse(o=>{if(o.material?.map)maps.add(o.material.map);});
      maps.forEach(m=>m.dispose());
      // Both sets of meshes are now owned by the first scene.
      cars[0].dispose();
    }
  };
}
// Use the garage's renderer and exact fitted meshes, with independent scene ownership.
export async function meetStage(canvas, builds, carpark, addCrowd, policeBuild, reduced) {
  await mount([]);
  setup();
  const [driver, ...parked] = await Promise.all(
    builds.map(async (c) =>
      build({ ...c, night: true }, await vehicleSource(c.id)),
    ),
  );
  const exhaust = tailFX(driver.body, driver.body.userData.tips, reduced);
  const scene = driver.scene;
  const rig = new T.Group();
  // The rig carries the fitted body, wheels and their ground shadows together.
  for (const child of [...scene.children])
    if (child.isMesh || child.isGroup) rig.add(child);
  scene.add(rig);
  const park = new T.Group();
  scene.add(park);
  carpark(park);
  // The usual camera ends at the lane. Close the other side of the set for
  // the reverse angle and continue the floor reflections up to the far wall.
  const lane = new T.Mesh(
    new T.PlaneGeometry(32, 12),
    new T.MeshBasicMaterial({color: 0x151625, side: T.DoubleSide}),
  );
  lane.position.set(0, 1.9, 14.1);
  park.add(lane);
  const pavement = new T.PlaneGeometry(20, 5, 10, 3);
  const uv = pavement.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (2 + uv.getX(i)*20)/24, (3 + 5*(1-uv.getY(i)))/24);
  const extension = new T.Mesh(pavement, park.children[0].material);
  extension.position.set(0, 0, 11.5);
  extension.rotation.x = -PI/2;
  park.add(extension);
  let response, shell, prepared=false;
  const prepare = () => {
    if (prepared) return;
    prepared = true;
    // Loading the police model must never hold up the driver's arrival.
    vehicleSource(policeBuild.id).then(result => { shell = result; }).catch(()=>{});
  };
  const update = addCrowd(park);
  parked.forEach((model, i) => {
    const root = new T.Group();
    for (const child of [...model.scene.children])
      if (child.isMesh || child.isGroup) root.add(child);
    root.position.set(...(i ? [2.68, 0, -0.16] : [-2.68, 0, -0.16]));
    root.rotation.y = i ? -0.176 : 0.176;
    scene.add(root);
  });
  const cam = new T.PerspectiveCamera(34, 1, 0.08, 52);
  const c = canvas.getContext("2d");
  scene.environmentIntensity = 0.56;
  // Cool fill on the front panels. The two side tubes catch opposite edges
  // of the paint without washing out the centre bay.
  const fill = new T.DirectionalLight(0xa6bfff, 0.42);
  fill.position.set(3, 4, 1);
  scene.add(fill);
  for (const side of [-1, 1]) {
    const light = new T.DirectionalLight(side < 0 ? 0x00aeff : 0xff1767, 1.45);
    light.position.set(side * 5, 1.6, 0.7);
    scene.add(light);
  }
  const glows = parked.map(car => car.body.children.filter(
    o => o.material?.map === flareMap && flareMap && o.position.z > 0));
  let last = -1,
    lastRear = false,
    lastFlash = 0,
    entryOffset = 0;
  return {
    prepare,
    draw(t, count, rev, flash = 0, rear = false, leftRev = 0, rightRev = 0, playerRev = 0, raid = -1, skipEntry = false) {
      if ((reduced || rear || raid >= 0 || skipEntry) && t + entryOffset < 3.6)
        entryOffset = 3.6 - t;
      t = entryOffset ? Math.max(3.6, t + entryOffset) : t;
      const approaching = t < 2;
      lane.visible = extension.visible = approaching;
      // A quiet patrol may arrive before its mesh has downloaded.
      if (raid>=0 && !response && shell) {
        const model=build({...policeBuild,night:true,colors:{...policeBuild.colors,body:"#f4f7ff"}},shell);
        response=patrol(park,model,reduced);
        last=-1;
      }
      if (
        rear === lastRear &&
        approaching === (last < 2) && (t < 3.6) === (last < 3.6) &&
        flash <= lastFlash &&
        t - last < (renderer.software ? 0.105 : 0.96 / graphics.fps)
      )
        return;
      lastRear = rear;
      lastFlash = flash;
      last = t;
      const w = Math.round(
          Math.min(
            canvas.clientWidth *
              Math.min(devicePixelRatio, 1.5) *
              graphics.resolution,
            renderer.software ? 445 : 960 * graphics.resolution,
          ),
        ),
        h = Math.round((w * canvas.clientHeight) / canvas.clientWidth);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // Approach at 2.2 m/s, then brake uniformly over the final 1.76 m.
      // Taper the steering into the parked angle as the car enters the bay.
      const braking = Math.max(0, Math.min(1, (t - 2) / 1.6));
      const gap = approaching ? 6.16 - 2.2*t : 1.76 * (1 - braking)**2;
      const turn = Math.exp(-gap/1.5);
      rig.position.set(.219 * (turn - 1), 0, gap);
      rig.rotation.y = PI - .145 * turn;
      for (const wheel of driver.rotors) wheel.rotation.x = (6.16 - gap) / driver.R;
      driver.body.rotation.x = .009 * Math.sin(PI * braking)**2;
      driver.body.rotation.z = reduced ? 0 : 0.004 * rev * Math.sin(72 * t);
      for (let i = 0; i < parked.length; i++) {
        const pull = i ? rightRev : leftRev;
        parked[i].body.rotation.z = pull * (0.005 * Math.sin((54 + i * 8) * t) - 0.007);
        for (const lamp of glows[i]) lamp.material.opacity = 0.4 + pull * 0.4;
      }
      // In inspection the nearest spectators stand between the lens and
      // the driver's exhaust. Keep their arrival times when returning wide.
      update(t, rear ? 0 : raid < 0 ? count : Math.max(0,count-Math.ceil(raid*12)), rev);
      cam.aspect = w / h;
      if (approaching) {
        // Track backwards more slowly than the car, letting its nose fill the frame.
        cam.fov = (360 / PI) * Math.atan(.456 / Math.min(1.87, cam.aspect));
        cam.position.set(.6 - .67*t, 1.14 - .13*t, gap - 7.95 + 1.22*t);
        const nose = driver.length * .43;
        cam.lookAt(rig.position.x + .145 * turn * nose, .78, gap - nose);
        fill.position.set(1, 3, -4);
        fill.intensity = .88 + .21 * Math.cos(gap * 1.85);
      } else {
        cam.fov = (360 / PI) * Math.atan(0.557 / Math.min(1.87, cam.aspect));
        cam.position.set(0, 1.39, 9.65);
        cam.lookAt(0, 1.42, 0);
        fill.position.set(3, 4, 1);
        fill.intensity = .42;
      }
      exhaust(t, flash, rear, cam);
      if (rear) {
        // The inspection lens is positioned relative to the fitted outlets.
        cam.position.applyQuaternion(rig.quaternion);
        cam.quaternion.premultiply(rig.quaternion);
      }
      response?.move(raid,cam);
      cam.updateProjectionMatrix();
      sizeRenderer(w, h);
      renderer.render(scene, cam);
      c.clearRect(0, 0, w, h);
      c.drawImage(renderer.domElement, 0, 0);
      // Mini level displays sit above the matching bays and follow the
      // engine speed through the lift, even when the sound is muted.
      if (response) response.glow(c,w,h,cam);
      else if (!rear && t >= 3.6) {
        const unit = w / 390;
        for (const [i, level] of [leftRev, playerRev, rightRev].entries()) {
          if (level < 0.12) continue;
          const center = w * (0.5 + (i - 1) * 0.247);
          const base = h * 0.5 - 0.042 * w;
          c.fillStyle = "#0a0a18be";
          c.beginPath();
          if (c.roundRect) c.roundRect(center - 16*unit, base - 16*unit, 32*unit, 19*unit, 5*unit);
          else c.rect(center - 16*unit, base - 16*unit, 32*unit, 19*unit);
          c.fill();
          c.fillStyle = ["#50d7ff", "#ff5267", "#ff85ce"][i];
          for (let j = -3; j <= 3; j++) {
            const pulse = 0.74 + 0.26 * Math.sin(19*t + j*1.72 + i);
            const bar = (2 + level * pulse * (12 - 2*Math.abs(j))) * unit;
            c.fillRect(center + (j * 3.7 - 1.2) * unit, base - bar, 2.4 * unit, bar);
          }
        }
      }
    },
    dispose() {
      const maps = new Set();
      park.traverse((o) => {
        if (o.material?.map) maps.add(o.material.map);
      });
      maps.forEach((m) => m.dispose());
      driver.dispose();
    },
  };
}
