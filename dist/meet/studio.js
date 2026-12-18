import { exhaustFlash } from "./engine.js";
import { systemFor } from "./exhaust.js";
import { drawStockCard, useCard } from "./showroom.js";
import { settings } from "./settings.js";
import { applyCustom } from "./custom.js";
import { tailFX, patrol } from "./carpark.js";
import { sculpt } from "./sculpt.js";
import { softwareRenderer } from "./software.js";
import { coachwork, sample } from "./coachwork.js";
import { coachwork as british } from "./british.js";
import { coachwork as sports } from "./sport.js";
import { vantage } from "./vantage.js";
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
          ? ((x + y) % 4 < 2 ? 38 : 18) + random() * 6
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
  const t = new T.CanvasTexture(canvas);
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
        return meshes;
      })
      .catch((e) => {
        skyline = null;
        throw e;
      });
  return skyline;
}
const shells = new Map();
const hasRebuiltShell = (id) => !!districtFit[id] || id === "e46";
async function vehicleSource(id) {
  if (id === "r33") return source();
  if (!fit[id]) return null;
  const replacement = replacements[id];
  if (!shells.has(id))
    shells.set(
      id,
      new T.GLTFLoader()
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
              meshes.push({
                geo,
                key: slot,
                name: slot,
                original: ["original", "bulb", "tail"].includes(slot)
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
            meshes.push({ geo, key: o.material.name, name: o.material.name });
          });
          return meshes;
        })
        .catch((err) => {
          shells.delete(id);
          if (!replacement && districtFit[id]) return null;
          throw err;
        }),
    );
  return shells.get(id);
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

function build(config, base) {
  const { id, spec, mods: m, colors, fin, night } = config;
  const imported = !!replacements[id];
  const meshGrille = id === "xk8" && m.front === 3;
  const louvres = id === "xk8" && m.hood === 4;
  const bootLip = id === "xk8" && m.spoiler === 4;
  // Preserve the whole bodyshell at every LOD. Scale small details by distance.
  const low =
    renderer.software || graphics.battery || graphics.quality === "low";
  const coarse = low || config.role !== "garage";
  const coat =
    !low && graphics.reflections === "high" && config.role === "garage";
  const detailed = (hasRebuiltShell(id) || id === "vantage") && !imported;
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
  function material(k) {
    // On the F56 the moulded extensions follow the wheelhouse. The kit
    // replaces the black cladding with painted parts on these same seams.
    if (k === "mini_arch") k = m.fenders ? "fenders" : "rubber";
    if (k === "mini_sill") k = m.skirts ? "skirts" : "rubber";
    if (id === "mini" && k === "mirror" && !m.mirrors && !colors.mirror && !fin.mirror)
      k = !colors.roof && !fin.roof && !m.roof ? "porcelain" : "roof";
    if (id === "escort" && k === "mirror" && !m.mirrors && !colors.mirror && !fin.mirror) k = "black";
    if (cache[k]) return cache[k];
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
    const carbon =
      (k === "roof" && m.roof) ||
      (k === "mirror" && m.mirrors === 2) ||
      (k === "hood" &&
        ((id === "crz" && m.hood) ||
          (id === "r33" ? [4, 6, 8].includes(m.hood) : m.hood === 2))) ||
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
      (carbon && "Woven carbon") ||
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
      colors[k] || colors.body,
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
      if (detailed) {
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
    return (cache[k] = mat);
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
  const flare = (a) =>
    skyline
      ? [0, a ? 0.09 : 0.065, 0.125, 0.09][m.fenders] || 0
      : m.fenders
        ? m.fenders === 2
          ? a
            ? 0.115
            : 0.091
          : a
            ? 0.072
            : 0.052
        : 0;
  const drop =
    [0, 0.025, 0.036, 0.048, 0.057, 0.064, 0.08, 0.042][m.suspension] || 0;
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
    if (base) {
      for (const { geo, key: slot, name, original } of base) {
        if ((slot === "xkr_mesh" && !meshGrille) || (slot === "xk8_bar" && meshGrille)) continue;
        if (slot.startsWith("factory_") && m.spoiler) continue;
        if (slot.startsWith("scoop_") && m.hood) continue;
        const key = slot.replace(/^(?:factory|scoop)_/, "");
        if (key === "spoiler" && m.spoiler) continue;
        if (id === "c2" && key === "skirts" && m.skirts) continue;
        if (key === "mini_sill" && m.skirts) continue;
        if (key === "wing" && m.spoiler !== 2) continue;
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
          !m.roof
        )
          k = id === "mini" ? "porcelain" : "black";
        if (/headlightglass/.test(name)) k = "lamp";
        if (/taillightglass/.test(name)) k = "red";
        if (/mirror/.test(name) && m.mirrors) continue;
        let g = geo;
        const front = key === "front" || /bumper_F/.test(name),
          rear = key === "rear" || /bumper_R/.test(name);
        if (
          (fit[id] && (m.front || m.rear || m.fenders)) ||
          (front && m.front) ||
          (rear && m.rear) ||
          (m.fenders &&
            ["body", "front", "rear", "fenders", "skirts"].includes(k)) ||
          (m.hood && k === "hood")
        ) {
          g = geo.clone();
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            let x = p.getX(i),
              y = p.getY(i),
              z = p.getZ(i);
            const a = z < 0 ? 1 : 0,
              dist = Math.abs(z - axles[a]);
            if (m.fenders && y < 0.96)
              x +=
                Math.sign(x) *
                flare(a) *
                clamp((Math.abs(x) - 0.59) * 5, 0, 1) *
                clamp((0.96 - y) * 4, 0, 1) *
                clamp((0.83 - dist) * 3, 0, 1);
            const atFront = fit[id] ? z > axles[0] : front;
            if (fit[id] ? atFront || z < axles[1] : front || rear) {
              let n = atFront ? (meshGrille ? 0 : m.front) : m.rear,
                t = clamp((0.62 - y) * 2.6, 0, 1);
              if (n) {
                if (fit[id]) t *= clamp((Math.abs(z) - L + 0.52) * 3, 0, 1);
                if (skyline && atFront) t *= 0.28;
                z +=
                  (atFront ? 1 : -1) *
                  t *
                  (0.026 + 0.009 * n + 0.034 * Math.cos(x * (n + 3)));
                y -= t * (atFront ? 0.047 : 0.016) * (0.8 + n * 0.1);
              }
            }
            if (k === "hood" && m.hood && !louvres)
              y +=
                0.035 *
                Math.sin(clamp((z - 0.8) / 1.3, 0, 1) * PI) *
                clamp((0.56 - Math.abs(x)) * 5, 0, 1);
            p.setXYZ(i, x, y, z);
          }
          if (!fit[id] || (!imported && districtFit[id]))
            g.computeVertexNormals();
          g.computeBoundingSphere();
        }
        let mat =
          !original ||
          k in colors ||
          ["red", "lamp", "black", "chrome", "rubber"].includes(k)
            ? material(k)
            : original;
        if (stripe && !m.livery && !colors[k] && !fin[k] &&
            !(k === "hood" && m.hood) && !(k === "roof" && m.roof)) mat = material("stripe");
        if (stripe && k === "body" && !m.livery) mat = material("stripe");
        if (imported && original && (slot === "bulb" || slot === "tail")) {
          mat = original.clone();
          mat.emissiveMap = original.map;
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
        if (mat.map && (!imported || !original)) {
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
        : id === "vantage"
          ? vantage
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
          // The Vantage module already turns the valances and wings in.
          const edge =
            id === "vantage" ? 0 : clamp((Math.abs(z) - L + 0.61) / 0.61, 0, 1);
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
      const dz = m.front ? 0.042 + 0.009 * m.front : 0;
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
        0.3 - 0.023 * (m.front ? 1 : 0),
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
          0.231 + 0.033 * i - 0.023 * (m.front ? 1 : 0),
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
          y - 0.024 * (m.front ? 1 : 0),
          2.257 - 0.557 * x * x + dz + d,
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
        vantage: [-0.367, 0.777, 0.129, 0.234],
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
      for (const s of sides) {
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
            surface("splitter", 18, 3, (u, v) => {
              const x = s * (0.719 + u * (half - 0.697) + 0.042 * v),
                y = 0.224 + 0.097 * j + 0.082 * u * u;
              return [x, y, depth(x, y) + 0.069 * v - 0.014];
            });
        }
      }
    }
    // Clamp fittings to the painted shell, including its modifications. The same
    // anchors are used by the studio, the dealer cards and the race projection.
    const hull = body.children.filter(
      (o) =>
        o.geometry &&
        ["body", "hood", "front", "rear", "glass", "fenders"].some(
          (k) => o.material === cache[k],
        ),
    );
    function panelHeight(x, z, fallback) {
      let highest = -Infinity;
      for (const { geometry: g } of hull) {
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
    const [mirrorZ, mirrorY] = {
      mustang: [0.288, 0.916],
      escort: [0.533, 0.932],
      mini: [0.387, 1.055],
      camaro: [0.447, 0.962],
      c2: [0.391,1.01],
      r33: [0.425, 0.997],
      "350z": [0.235, 0.996],
      m3: [0.567, 0.99],
      e46: [0.54, 0.964],
      celica: [0.575, 0.91],
      challenger: [0.44, 1.024],
      corvette: [0.063, 0.807],
      tt: [0.399, 1.029],
      mgb: [0.879, 0.889],
    }[id] || [
      L *
        (1 -
          2 *
            ({
              mustang: 0.364,
              camaro: 0.262,
              crz: 0.325,
              clk: 0.304,
              rcz: 0.272,
              406: 0.296,
              laguna: 0.308,
              mini: 0.359,
              xk8: 0.339,
              alpine: 0.291,
              vantage: 0.342,
            }[id] || spec.w[0])) -
        0.131,
      height * (id === "mini" ? 0.76 : id === "crz" ? 0.726 : 0.69),
    ];
    if (frame && isMirror(focus)) {
      frame[0] = W + 0.033;
      frame[1] = mirrorY + body.position.y;
      frame[2] = mirrorZ;
      frame[3] = 0.474;
    }
    function isMirror(k) {
      return k === "mirror" || k === "mirrors";
    }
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
    } else if (m.hood && (skyline ? m.hood !== 6 : m.hood !== 2 && id !== "crz")) {
      const scoop =
        id === "mustang" ||
        (skyline && [1, 3, 4].includes(m.hood)) ||
        (!skyline && m.hood === 1);
      const n = scoop ? 1 : skyline ? [0, 1, 4, 1, 1, 5, 0, 3, 3][m.hood] : 4;
      const midZ =
        L * (is("crz", "mini", "camaro") ? 0.745 : skyline ? 0.592 : 0.68);
      const x = scoop ? 0.169 : skyline && m.hood === 5 ? 0.346 : 0.287;
      const width = scoop ? 0.303 : 0.223;
      const frontY = panelHeight(x, midZ + 0.225, 0.822);
      const backY = panelHeight(x, midZ - 0.225, frontY + 0.052);
      const midY = panelHeight(x, midZ, (backY + frontY) * 0.5);
      const lift =
        panelHeight(x - width * 0.45, midZ, midY) -
        panelHeight(x + width * 0.45, midZ, midY);
      const deck = (z, u) => {
        const a = (z - midZ) / 0.225;
        return (
          midY +
          (frontY - backY) * a * 0.5 +
          ((frontY + backY) * 0.5 - midY) * a * a -
          lift * (u - 0.5)
        );
      };
      for (const s of sides)
        for (let j = 0; j < n; j++) {
          const z1 =
            midZ + (j - (n - 1) * 0.5) * 0.102 + (scoop ? 0.16 : 0.039);
          const len = scoop ? 0.382 : 0.083,
            h = scoop ? 0.061 : 0.029;
          const profile = [
            [0, -0.024],
            [0, 0.7],
            [0.08, 0.95],
            [0.28, 0.86],
            [0.75, 0.22],
            [1, -0.019 / h],
          ];
          sweepPart(scoop ? "hood" : "black", 12, profile, (u, t, r) => {
            const z = z1 - len * t;
            return [
              s * (x + (u - 0.5) * width * (1 - 0.19 * t)),
              deck(z, u) + r * h * (1 - (2 * u - 1) ** 6),
              z,
            ];
          });
          if (scoop)
            surface("black", 10, 2, (u, v) => [
              s * (x + (u - 0.5) * width * 0.94),
              deck(z1, u) + (0.006 + 0.032 * v) * (1 - (2 * u - 1) ** 6),
              z1 + 0.003,
            ]);
        }
    }
    for (const s of sides) {
      if (m.mirrors || !base || (!imported && districtFit[id] && id !== "c2" && id !== "alpine")) {
        const slim = m.mirrors === 2;
        const mx = W + (slim ? 0.064 : 0.085),
          my = mirrorY,
          mz = mirrorZ;
        const w = slim ? 0.102 : m.mirrors ? 0.13 : 0.117,
          h = slim ? 0.042 : m.mirrors ? 0.052 : 0.065;
        const len = slim ? 0.11 : m.mirrors ? 0.103 : 0.078;
        box(
          "black",
          s * (W - 0.057),
          my - 0.048,
          mz,
          0.294,
          0.035,
          0.053,
        ).rotation.z = s * 0.37;
        if (
          !m.mirrors &&
          is("mustang", "crz", "clk", "camaro", "laguna", "406")
        ) {
          surface(
            id === "mustang" || id === "camaro" ? "black" : "mirror",
            28,
            16,
            (u, v) => {
              const a = u * 2 * PI,
                b = PI * (v - 0.5),
                f = (x) => Math.sign(x) * Math.abs(x) ** 0.67;
              const dx = f(Math.cos(a) * Math.cos(b));
              return [
                s * (mx + w * dx),
                my + h * f(Math.sin(b)) * (0.94 + 0.12 * dx),
                mz + len * f(Math.sin(a) * Math.cos(b)) - 0.032 * dx,
              ];
            },
          );
        } else oval("mirror", s * mx, my, mz, w, h, len).rotation.y = -s * 0.14;
        oval(
          "black",
          s * mx,
          my,
          mz - len * 0.57,
          w * 0.89,
          h * 0.84,
          0.022,
        ).rotation.y = -s * 0.14;
        oval(
          "chrome",
          s * mx,
          my,
          mz - len * 0.69,
          w * 0.833,
          h * 0.756,
          0.016,
        ).rotation.y = -s * 0.14;
        if (!m.mirrors && is("clk", "rcz", "laguna"))
          box(
            "lamp",
            s * (mx + 0.043),
            my,
            mz + 0.064,
            0.126,
            0.009,
            0.016,
          ).rotation.y = s * 0.28;
      }
      if (m.skirts) {
        const clearance = id === "c2" ? 0.05 : 0.035;
        const start = axles[1] + R + clearance,
          end = axles[0] - R - clearance;
        const [half, baseY] = {
          c2: [0.781, 0.112],
          "350z": [0.879, 0.147],
          celica: [0.825, 0.153],
          challenger: [0.855, 0.175],
          e46: [0.806, 0.117],
          m3: [0.879, 0.123],
          tt: [0.883, 0.135],
          corvette: [0.861, 0.107],
          mgb: [0.707, 0.173],
          r33: [0.863, 0.129],
        }[id] || [W * 0.902, 0.119];
        const n = m.skirts;
        const race = skyline
          ? [2, 4, 5, 6, 9, 10].includes(n)
          : n === 2 ||
            is("rcz", "alpine", "laguna") ||
            (id === "350z" && n === 2);
        const inset = id === "tt" || (skyline && [3, 7, 8].includes(n));
        const lip = skyline
          ? [
              0, 0.015, 0.029, 0.021, 0.042, 0.062, 0.051, 0.026, 0.034, 0.025,
              0.046, 0.038,
            ][n]
          : race
            ? 0.044
            : 0.026;
        const span = (u) =>
          half +
          lip +
          0.025 * (2 * u - 1) ** 2 +
          lerp(flare(1), flare(0), u) * (0.25 + 0.63 * (2 * u - 1) ** 4);
        const ridge = (u) =>
          baseY +
          (race ? 0.087 : 0.136) +
          (0.04 + 0.012 * (n % 3)) * Math.max(0, 1 - u * 5) ** 2 +
          0.026 * u ** 9;
        sweepPart(
          "skirts",
          26,
          [
            [-0.131, 0],
            [-0.064, 1],
            [-0.026, 1.04],
            [-0.005, 0.82],
            [-0.012, 0.36],
            [0.012, 0.12],
            [0.009, 0],
          ],
          (u, dx, v) => [
            s * (span(u) + dx),
            lerp(baseY, ridge(u), v),
            lerp(start, end, u),
          ],
        );
        if (inset)
          surface("black", 20, 3, (u, v) => {
            const t = 0.027 + 0.51 * u;
            return [
              s * (span(t) - 0.003),
              baseY + 0.051 + 0.048 * v * (1 - u),
              lerp(start, end, t),
            ];
          });
        if (race) {
          sweepPart("splitter", 26, blade, (u, t, v) => [
            s * (span(u) + 0.038 - 0.144 * t),
            baseY + 0.021 * v + 0.037 * Math.exp(-u * 17),
            lerp(start, end, u),
          ]);
          for (const endOffset of [0, 0.918]) {
            if (endOffset && !skyline && n === 1) continue;
            surface("splitter", 8, 3, (u, v) => {
              const t = endOffset + 0.082 * u;
              return [
                s * (span(t) + 0.026),
                baseY + 0.01 + v * 0.08 * (endOffset ? u : 1 - u),
                lerp(start, end, t),
              ];
            });
          }
        }
      }
      for (const [a, z] of axles.entries()) {
        const wide = flare(a);
        // The C2 and R58 have folded lips, straight arch legs and
        // continuous liners. The deformation above moves them together.
        // A second, circular extension would cut through the stamped lip.
        const formedArch = base && is("c2", "mini");
        if (formedArch && m.fenders === 2) {
          // Seat the rivets on the actual deformed folded lip. Its trailing
          // edge differs from the front edge. Batch one draw per wheel well.
          const seats = Array(9);
          for (const part of body.children) {
            if (part.userData.slot !== (id === "mini" ? "mini_arch" : "fenders")) continue;
            const p = part.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) {
              const x = s * p.getX(i), y = p.getY(i) - R, dz = p.getZ(i) - z;
              if (x < W || y < 0 || Math.abs(dz) > 0.378) continue;
              const angle = Math.atan2(y, dz), j = Math.floor(9 * angle / PI);
              if (j >= seats.length) continue;
              const error = Math.abs(Math.hypot(y, dz) - (id === "mini" ? 0.36 : 0.352))
                + 0.35 * Math.abs(angle - (j + 0.5) * PI / 9);
              if (error < 0.025 && (!seats[j] || seats[j].error > error))
                seats[j] = { x, y: y + R, z: dz + z, error };
            }
          }
          const points = [], indices = [];
          for (const seat of seats) {
            if (!seat) continue;
            const first = points.length / 3;
            points.push(s * (seat.x + 0.005), seat.y, seat.z);
            for (let j = 0; j <= 8; j++) {
              const angle = j * PI / 4;
              points.push(s * (seat.x + 0.0004),
                seat.y + 0.007 * Math.cos(angle), seat.z + 0.007 * Math.sin(angle));
              if (j) indices.push(first, first + j, first + j + 1);
            }
          }
          if (indices.length) {
            const g = new T.BufferGeometry();
            g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
            g.setIndex(indices);
            g.computeVertexNormals();
            add(g, "disc");
          }
        }
        if (wide && !formedArch) {
          const bolted = skyline ? m.fenders === 1 : m.fenders === 2;
          const archWidth = lb ? 0.157 : bolted ? 0.092 : 0.121;
          const overhang = Math.min(0.12, (L - Math.abs(z) - R - 0.037) * 0.5);
          const arc = (u, v) => {
            const t = PI * (u * 1.245 - 0.1225),
              r = R + 0.021 + v * archWidth;
            const fade = clamp(1 - (Math.abs(2 * u - 1) - 0.57) * 1.3, 0.33, 1);
            const outer = W + wide + 0.012 - (1 - fade) * 0.052;
            return [
              s * (outer - v * v * (wide + 0.092) + Math.sin(v * PI) * 0.011),
              R + 0.008 + Math.sin(t) * r,
              z + Math.cos(t) * Math.min(r, R + 0.055 + overhang),
            ];
          };
          surface("fenders", 46, 7, arc);
          surface("rubber", 46, 1, (u, v) => {
            const p = arc(u, 0);
            p[0] -= s * v * 0.076;
            return p;
          });
          if (bolted)
            for (let i = 0; i < 11; i++) {
              const p = arc(0.036 + i * 0.092, 0.31);
              oval("disc", p[0], p[1], p[2], 0.007, 0.008, 0.008);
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
        const factory =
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
        const rr = Math.min(R - 0.045, (factory + size) * 0.0127);
        const half =
          ({
            mgb: 0.086,
            c2: 0.095,
            mini: 0.102,
            camaro: 0.148,
            mustang: 0.105,
            escort: 0.081,
            e46: a ? 0.125 : 0.112,
            clk: a ? 0.112 : 0.102,
            xk8: 0.122,
            crz: 0.098,
            406: 0.103,
            corvette: a ? 0.14 : 0.12,
            m3: a ? 0.13 : 0.12,
          }[id] || 0.112) +
          0.003 * (m.tyres || 0);
        const cx =
          s *
          ((fit[id]?.[2] ?? W - 0.133) +
            wide -
            Math.max(0, half - 0.12) * 0.55);
        const face = half - 0.004;
        wheel.position.set(cx, R, z);
        scene.add(wheel);
        rotors.push(wheel);
        const carrier = new T.Group();
        wheel.userData.carrier = carrier;
        carrier.position.set(
          cx + s * (close ? face + 0.014 : face - 0.074),
          R,
          z,
        );
        carrier.rotation.y = s < 0 ? PI : 0;
        scene.add(carrier);
        brakeAssembly(carrier, tools, m, rr, close, focus === "pads");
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
          for (let j = 0; j < 5; j++) {
            const coil = add(
              new T.TorusGeometry(0.087, 0.009, 6, 28),
              m.suspension > 2 ? "anodised" : m.suspension ? "red" : "black",
              -0.18 - j * 0.007,
              0.179 + j * 0.051,
              -0.036,
              carrier,
            );
            coil.rotation.x = PI / 2;
          }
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
        const shoulder = [
          [-half + 0.01, rr - 0.003],
          [-half, rr + 0.025],
          [-half + 0.003, R - 0.021],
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
          [face - 0.097, 0],
          [face - 0.097, rr - 0.013],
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
        lathe(castMetal, [
          [hub - 0.032, 0],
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
            vantage: [7, 0.011, 0.02, 0.126],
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
          const bolts = ["mgb", "406", "c2", "escort"].includes(id) ? 4 : 5;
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
    if (m.splitter || (m.front && !skyline && !meshGrille)) {
      const n = m.splitter || 0,
        b = m.front || 0;
      const wrap = is("rcz", "laguna");
      const corner = id === "m3" && n === 1;
      const street = !n || n === 1;
      // Air dams meet the shell at different depths, especially the recessed
      // Celica and MGB valances. The inward return always overlaps the floor.
      const [inset, bow, baseY, half] = {
        c2: [0.075, 0.214, 0.141, 0.768],
        r33: [0.014, 0.232, 0.154, 0.872],
        rcz: [0.05, 0.44, 0.152, 0.764],
        laguna: [0.06, 0.452, 0.151, 0.741],
        "350z": [0, 0.228, 0.182, 0.85],
        celica: [0.081, 0.291, 0.177, 0.8],
        challenger: [0.085, 0.228, 0.203, 0.928],
        e46: [0.016, 0.261, 0.165, 0.835],
        tt: [0.02, 0.338, 0.195, 0.863],
        m3: [0.021, 0.262, 0.146, 0.868],
        corvette: [0.012, 0.39, 0.117, 0.875],
        mgb: [0.114, 0.207, 0.168, 0.698],
        vantage: [0.139, 0.308, 0.149, 0.806],
      }[id] || [0.033, is("mustang", "mini") ? 0.246 : 0.352, 0.148, W * 0.91];
      const y =
        baseY -
        (b && fit[id] ? 0.024 : 0) -
        (base && !districtFit[id] ? 0 : 0.02);
      const lip = skyline
        ? [0, 0.031, 0.068, 0.091, 0.104, 0.135, 0.114, 0.058, 0.081, 0.042][n]
        : street
          ? 0.052
          : 0.102;
      const reach =
        L -
        inset +
        lip +
        (b ? (districtFit[id] ? 0.024 : 0.061) : 0) +
        (base && !districtFit[id]
          ? 0
          : districtFit[id]
            ? -0.009 + 0.012 * b
            : 0.036 + 0.027 * b);
      const span = half + flare(0) + (street ? 0 : 0.019);
      const height =
        id === "mgb" ? 0.142 : id === "tt" ? 0.083 : n === 1 ? 0.051 : 0.031;
      const apron = n ? "splitter" : "front";
      const nose = (x) =>
        reach -
        bow * (0.31 * x * x + 0.69 * x ** 4) +
        (b || n) * 0.0025 * Math.cos(x * PI * ((b % 3) + 1));
      for (const s of sides) {
        const start = corner ? 0.482 : 0;
        sweepPart(apron, 30, blade, (u, t, v) => {
          const x = lerp(start, 1, u),
            tip = x ** 7;
          return [
            s * span * x,
            y +
              height * v +
              (wrap ? 0.006 * tip : 0.026 * tip + (0.02 + 0.028 * t) * t),
            nose(x) -
              (wrap || id === "c2"
                ? Math.min(wrap ? 0.42 : 0.28, nose(x) - axles[0] - R - 0.052)
                : 0.308) *
                t,
          ];
        });
        if (wrap) {
          // Continue the outer valance to the arch without crossing the wheel.
          surface("front", 56, 9, (u, v) => {
            const a = Math.min(1, u / 0.68);
            const x = 0.45 + 0.55 * Math.sin((a * PI) / 2);
            const z = lerp(
              nose(x) - 0.062,
              axles[0] + R + 0.062,
              clamp((u - 0.68) / 0.32, 0, 1),
            );
            return [
              s * (span * x - 0.009 + 0.051 * v * (2 - v)),
              y + 0.011 + 0.164 * v,
              z - 0.056 * v * v,
            ];
          });
        }
        if (!wrap && districtFit[id]) {
          // Attach the blade behind the painted bumper, including at the corners.
          surface(b ? "front" : apron, 36, 6, (u, v) => {
            const x = lerp(start, 0.985, u);
            return [
              s * span * x * (1 - 0.048 * v),
              y + 0.012 + v * (0.108 + 0.032 * x ** 4) + 0.024 * x ** 7,
              nose(x) - 0.068 - 0.124 * v * v,
            ];
          });
        } else if (!wrap && (id === "mgb" || id === "tt" || b)) {
          const cap = id === "mgb" ? 0.18 : id === "tt" ? 0.09 : 0.075;
          surface(b ? "front" : apron, 26, 3, (u, v) => {
            const x = lerp(start, 0.972, u);
            return [
              s * span * x,
              y + 0.01 + v * cap + 0.026 * x ** 7,
              nose(x) - 0.12 + v * 0.018,
            ];
          });
        }
        if (id === "tt" || (id === "mgb" && n === 2)) {
          for (let j = 0; j < 2; j++)
            box(
              "black",
              s * 0.425,
              y + 0.04 + j * 0.026,
              nose(0.5) - 0.085,
              0.19,
              0.013,
              0.081,
              0.004,
            ).rotation.y = s * 0.26;
        }
        if (
          (skyline && [3, 4, 5, 6, 8].includes(n)) ||
          (!skyline && !street && !is("mgb", "m3"))
        ) {
          surface(apron, 12, 3, (u, v) => [
            s * (span - 0.014 + 0.01 * v),
            y + 0.019 + v * (0.083 + 0.014 * (n % 3)) * Math.sin(PI * u * 0.9),
            nose(0.994) - (id === "c2" ? 0.21 : 0.31) * u,
          ]);
        }
        if (skyline && [3, 5, 6].includes(n)) {
          const strut = add(
            new T.CylinderGeometry(0.006, 0.006, 0.191, 10),
            "chrome",
            s * 0.348,
            y + 0.107,
            reach - 0.099,
          );
          strut.rotation.x = -0.622;
        }
      }
    }
    const [rearInset, baseY, rearSweep] = {
      mustang: [0.097, 0.265, 0.122],
      escort: [0.084, 0.215, 0.105],
      mini: [0.064, 0.181, 0.155],
      camaro: [0.121, 0.205, 0.125],
      challenger: [0.198, 0.274, 0.124],
      celica: [0.102, 0.239, 0.223],
      "350z": [0.065, 0.193, 0.162],
      tt: [0.104, 0.211, 0.23],
      m3: [0.063, 0.22, 0.21],
      e46: [0.099, 0.22, 0.178],
      rcz: [0.046, 0.204, 0.168],
      laguna: [0.046, 0.195, 0.168],
      c2: [0.032, 0.143, 0.095],
      crz: [0.046, 0.184, 0.168],
      corvette: [0.157, 0.243, 0.149],
      mgb: [0.173, 0.292, 0.155],
      vantage: [0.113, 0.151, 0.222],
      r33: [0.085, 0.215, 0.188],
    }[id] || [-0.007, 0.139, 0.168];
    const valanceZ = (x) =>
      -L +
      (id === "laguna"
        ? 0.156
        : id === "crz"
          ? 0.112
          : districtFit[id]
            ? 0.046
            : rearInset) +
      rearSweep * (Math.abs(x) / W) ** 3 -
      (base ? 0.013 : 0.036) * Math.min(m.rear || 0, 2);
    if (m.diffuser || m.rear) {
      const n = m.diffuser || 0,
        b = m.rear || 0;
      const race = n >= 2 || (skyline && n === 1);
      const corners = (id === "rcz" && n === 1) || (skyline && b === 6);
      const half = W * (b ? 0.873 : n === 1 ? 0.772 : 0.871) + flare(1) * 0.69;
      const reach = skyline
        ? 0.018 + 0.019 * n + 0.007 * b
        : race
          ? 0.055
          : 0.029;
      const colour = n ? "diffuser" : "rear";
      for (const s of sides) {
        sweepPart(
          colour,
          26,
          [
            [0, 0],
            [0, 0.06],
            [0.035, 0.083],
            [0.128, 0.087],
            [0.332, 0.068],
            [0.343, -0.054],
            [0.09, -0.022],
          ],
          (u, d, h) => {
            const x = lerp(corners ? 0.58 : 0, 1, u) * half;
            return [
              s * x,
              baseY + h + (x / half) ** 6 * 0.045,
              // Keep the short C2 rear overhang clear of the wheelhouse.
              valanceZ(x) - reach + (id === "c2" ? 0.31 * d : d),
            ];
          },
        );
        if (!corners && (n || b > 1)) {
          const count = race ? 3 + (n % 2) : 2;
          for (let j = 0; j < count; j++) {
            const x = ((j + 0.5) * 0.82 * half) / count;
            sweepPart(
              "diffuser",
              6,
              [
                [0, 0.01],
                [0.01, 0.026],
                [0.25, 0.008],
                [0.31, -0.078],
                [0.04, -0.078],
                [0, -0.026],
              ],
              (u, d, h) => [
                s * (x + u * 0.012 + (1 - d / 0.31) * x * 0.057),
                baseY + h + 0.024 * (x / half) ** 6,
                valanceZ(x) - reach + (id === "c2" ? 0.46 * d : d) - 0.015,
              ],
            );
          }
        }
      }
    }
    {
      // Exhaust exits follow each bumper, with a silencer and inner return
      // extending forward so no loose tips float behind the car.
      const n = m.exhaust || 0;
      // A body-kit tip is an explicit cosmetic override. Keep the pipe,
      // sound and tune when a player changes just the rear trim.
      const system=systemFor(id,n ? 0 : m.system);
      const [locations, stockY] = {
        challenger: [[0.575, -0.575], 0.312],
        celica: [[0.459], 0.277],
        corvette: [[0.058, 0.173, -0.058, -0.173], 0.273],
        m3: [[0.24, 0.337, -0.24, -0.337], 0.285],
        e46: [[0.304, 0.401], 0.266],
        tt: [[0.543, -0.543], 0.269],
        "350z": [[0.396, -0.396], 0.273],
        mgb: [[0.306], 0.259],
        vantage: [[0.575, -0.575], 0.24],
        alpine: [[0], 0.245],
        c2: [[0.4], 0.22],
        mini: [[0.049, -0.049], 0.29],
        escort: [[0.439], 0.238],
        r33: [[0.422, 0.523], 0.319],
        mustang: [[0.518, -0.518], 0.37],
        camaro: [[0.493, 0.595, -0.493, -0.595], 0.313],
        xk8: [[0.555, -0.555], 0.231],
        406: [[0.526], 0.237],
        laguna: [[0.5, -0.5], 0.287],
        rcz: [[0.321, 0.434], 0.285],
      }[id] || [[0.428, 0.522], 0.233];
      // The Coupé's valance has a centre cut-out even with a sports pipe.
      const layout = system.shape;
      const outlets = layout === "single" ? [id === "r33" ? .472 : locations[0]] :
         layout === "twin" ? [locations[0]-.051,locations[0]+.051] :
         layout === "quad" && id !== "camaro" ? [.414,.514,-.414,-.514] : locations;
      const tips = id === "camaro" && n
        ? ([1, 5].includes(n) ? locations : [0.544, -0.544])
        : !n ? outlets
        : id === "mini"
          ? [
              null,
              [0.059, -0.059],
              [0],
              [0],
              [0.071, -0.071],
              [0.334, 0.459, -0.334, -0.459],
              [0],
            ][n]
          : [
              null,
              [0.414, 0.527],
              [0.458],
              [0.451],
              [0.53, -0.53],
              [0.42, 0.544, -0.42, -0.544],
              [0.442],
            ][n];
      const y =
        stockY -
        (m.rear ? 0.016 : 0) +
        (m.diffuser ? 0.018 : 0) +
        (base ? 0 : 0.009);
      const stockInset = {
        escort: 0.015,
        tt: 0.072,
        xk8: 0.08,
        vantage: 0.007,
        rcz: 0.057,
        laguna: 0.13,
        406: 0.105,
      };
      const extension =
        !n && !m.diffuser && !m.rear && is("mustang", "clk", "camaro")
          ? -0.054
          : id === "crz" && !n && !m.diffuser && !m.rear
            ? -0.052
            : is("crz", "mustang") && !m.diffuser && !m.rear
              ? -0.015
              : is("mini", "crz", "mustang")
                ? 0.028
                : !n && !m.diffuser && !m.rear && stockInset[id]
                  ? -stockInset[id]
                  : base
                    ? id === "350z"
                      ? -0.026
                      : id === "challenger"
                        ? 0.043
                        : id === "mgb"
                          ? 0.038
                          : 0
                    : m.diffuser || m.rear
                      ? -0.006
                      : -0.037;
      const gap = tips.length > 1 ? Math.min(...tips.flatMap((x,i)=>tips.slice(i+1).map(v=>Math.abs(v-x)))) : 1;
      const r = system.mm ? Math.min(system.mm / 2000, gap*.48) : n
        ? [0, 0.052, 0.064, 0.066, 0.056, 0.051, 0.065][n]
        : id === "alpine"
          ? 0.046
          : id === "e46" ? 0.036 : id === "mini" ? 0.037 : 0.043;
      if (focus === "exhaust" && frame) {
        frame[0] =
          tips.length === 1
            ? tips[0]
            : tips.at(-1) < 0
              ? 0
              : (tips[0] + tips[1]) * 0.5;
        frame[1] = y + body.position.y;
        frame[2] = valanceZ(tips[0]);
        frame[3] =
          tips.at(-1) < 0 ? Math.max(0.51, Math.max(...tips) * 1.7) : 0.473;
        frame[4] = tips.at(-1) < 0 ? 2.945 : 2.73;
      }
      body.userData.tips = [];
      for (const x of tips) {
        // The LS7 has staggered quad outlets set into the rear valance.
        const end = id === "mustang" && !m.rear && !m.diffuser && !n ? -2.236
          : id === "camaro" && !m.diffuser && !m.rear && !n
          ? (Math.abs(x) < .54 ? -2.35 : -2.32)
          : valanceZ(x) -
          extension -
          (m.diffuser ? 0.092 : m.rear ? 0.071 : 0.055) -
          (n === 6 ? 0.039 : 0);
        body.userData.tips.push({ x, y, z: end });
        const sleeve = (k, rad, len, from, open) => {
          const tip = add(
            new T.CylinderGeometry(rad, rad, len, 28, 1, open),
            k,
            x,
            y,
            end + from + len * 0.5,
          );
          tip.rotation.x = PI / 2;
          if (layout === "oval") tip.scale.z = 0.72;
          return tip;
        };
        sleeve("disc", r * 1.2, 0.298, 0.133, false);
        const metal = system.finish === "dark" ? "graphite" :
          id === "alpine" && !n && !system.mm ? "black" : "chrome";
        sleeve(n === 6 ? "ceramic" : metal, r, 0.225, 0, true);
        sleeve("black", r * 0.881, 0.094, 0.007, false);
        const lip=add(
          new T.TorusGeometry(r - 0.003, 0.004, 6, 32),
          n === 3 || system.finish === "titanium" ? "anodised" : metal,
          x,
          y,
          end,
        );
        if (layout === "oval") lip.scale.y = .72;
        if (n === 3 || system.finish === "titanium") sleeve("anodised", r + 0.001, 0.022, 0.003, true);
      }
    }
    if (bootLip) {
      const ridge = (u) => -L + 0.148 + 0.137 * u * u;
      const heights = Array.from({length: 10}, (_,i) =>
        panelHeight(0.67 * i / 9, ridge(i / 9), 0.82));
      sweepPart("spoiler", 42, [[0.085,-0.014],[0.081,0.008],
        [0.04,0.029],[-0.02,0.047],[-0.036,0.043],[-0.036,-0.035]],
        (u, d, lift) => {
          const t = u * 2 - 1, n = Math.abs(t) * 9, i = Math.min(8, Math.floor(n));
          const y = heights[i] + (heights[i + 1] - heights[i]) * (n - i);
          return [0.67 * t, y + lift * (1 - t ** 6), ridge(t) + d];
        });
    } else if (m.spoiler && !(skyline && m.spoiler === 2)) {
      const n = m.spoiler || 0;
      const low = skyline
        ? [6, 7].includes(n)
        : n === 1 && !is("350z", "mustang", "crz", "mini");
      const swan = !skyline && (n === 3 || (id === "mini" && n === 1));
      const tall = swan || (skyline && n === 5) || (id === "350z" && n === 2);
      const seatZ =
        -L +
        ({
          c2: 0.214,
          mgb: 0.36,
          challenger: 0.263,
          celica: 0.32,
          crz: 0.25,
          mini: 0.493,
          escort: 0.225,
          camaro: 0.223,
          "350z": 0.334,
        }[id] || 0.297);
      const half =
        (W + flare(1) * 0.32) *
        (low
          ? 0.734
          : tall
            ? id === "mini" && n === 1
              ? 0.915
              : 1.03
            : !n
              ? 0.684
              : n === 2
                ? 0.948
                : 0.862);
      const post = half * (tall ? 0.53 : 0.679);
      const h = panelHeight(post, seatZ, height * (id === "mini" ? 0.934 : 0.716));
      const center = panelHeight(0, seatZ, h);
      const rise = low
        ? 0.052
        : skyline
          ? [0, 0.149, 0, 0.195, 0.195, 0.334, 0.058, 0.058][n]
          : tall
            ? id === "mini" && n === 1
              ? 0.231
              : 0.273
            : !n
              ? 0.072
              : n === 2
                ? 0.195
                : is("350z", "crz")
                  ? 0.169
                  : 0.142;
      const chord = low ? 0.164 : tall ? 0.302 : 0.22;
      const y = Math.max(center, h) + rise;
      const z = seatZ - (low ? 0.024 : tall ? 0.177 : 0.117);
      const camber = (x) => 0.035 * x * x;
      sweepPart("spoiler", 38, blade, (u, t, v) => {
        const x = u * 2 - 1;
        const edge = low ? 1 - x ** 8 : 1 - 0.05 * x ** 8;
        return [
          x * half,
          y + 0.033 * v * edge + (t - 0.5) * 0.04 + camber(x) * (low ? -1 : 1),
          z + (0.5 - t) * chord + 0.066 * x * x,
        ];
      });
      if (low) {
        sweepPart(
          "spoiler",
          28,
          [
            [0, 0],
            [0.09, 0.013],
            [0.13, -0.093],
            [0, -0.079],
          ],
          (u, d, h1) => {
            const x = u * 2 - 1;
            return [
              x * half,
              y + h1 - camber(x),
              z + 0.088 - d + 0.066 * x * x,
            ];
          },
        );
      } else
        for (const s of sides) {
          const top = y + camber(post / half) + 0.016;
          const target = z + 0.066 * (post / half) ** 2;
          const thick = tall ? 0.03 : 0.047;
          box(
            tall ? "black" : "spoiler",
            s * post,
            h - 0.004,
            seatZ,
            0.104,
            0.045,
            0.147,
            0.016,
          );
          const outline = swan
            ? [
                [0.064, 0],
                [0.07, 0.13],
                [0.046, 1.06],
                [-0.048, 1.21],
                [-0.11, 1.21],
                [-0.115, 0.964],
                [-0.072, 0.942],
                [-0.068, 1.087],
                [-0.013, 1.023],
                [-0.058, 0.022],
              ]
            : [
                [0.085, -0.07],
                [0.061, 0.16],
                [0.074, 0.96],
                [-0.043, 1.03],
                [-0.027, 0.74],
                [-0.064, -0.06],
              ];
          sweepPart(tall ? "black" : "spoiler", 3, outline, (u, d, v) => [
            s * (post + thick * (u - 0.5)),
            lerp(h - 0.023, top, v),
            lerp(seatZ, swan ? target + 0.093 : target, Math.min(1, v)) + d,
          ]);
          if (
            tall ||
            (skyline && [3, 4].includes(n)) ||
            (!skyline && n === 2)
          ) {
            sweepPart(
              "spoiler",
              3,
              [
                [0.52, -0.041],
                [0.491, 0.061],
                [0.247, 0.095],
                [-0.554, 0.135],
                [-0.55, -0.049],
                [-0.329, -0.077],
              ],
              (u, q, d) => [
                s * (half + 0.018 * (u - 0.5)),
                y + camber(1) + d,
                z + 0.066 + chord * q,
              ],
            );
          }
        }
    }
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
      const center = wheel.position.clone();
      center.x -= 0.132;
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
const resize = new ResizeObserver((entries) =>
  entries.forEach(({ target }) => {
    const v = views.find((x) => x.canvas === target);
    if (
      v &&
      (target.clientWidth !== v.size[0] || target.clientHeight !== v.size[1])
    ) {
      v.size = [target.clientWidth, target.clientHeight];
      draw(v);
    }
  }),
);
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

// Use the garage's renderer and exact fitted meshes, with independent scene ownership.
export async function meetStage(canvas, builds, carpark, addCrowd, makeCutscene, policeBuild, reduced) {
  await mount([]);
  setup();
  const [driver, ...parked] = await Promise.all(
    builds.map(async (c) =>
      build({ ...c, night: true }, await vehicleSource(c.id)),
    ),
  );
  const exhaust = tailFX(driver.body, driver.body.userData.tips);
  const scene = driver.scene;
  const rig = new T.Group();
  for (const child of [...scene.children])
    if (child.isMesh || child.isGroup) rig.add(child);
  scene.add(rig);
  const park = new T.Group();
  scene.add(park);
  carpark(park);
  let response, shell, prepared=false;
  const prepare = () => {
    if (prepared) return;
    prepared = true;
    // Loading the police model must never hold up the driver's arrival.
    vehicleSource(policeBuild.id).then(result => { shell = result; }).catch(()=>{});
  };
  const update = addCrowd(park);
  const cinematic = makeCutscene?.(park, builds[0], driver.tools, addCrowd);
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
    lastCut = false,
    lastRear = false,
    lastFlash = 0;
  return {
    prepare,
    draw(t, count, rev, flash = 0, rear = false, leftRev = 0, rightRev = 0, playerRev = 0, cut = -1, raid = -1) {
      if (raid>=0 && !response) {
        const model=build({...policeBuild,night:true,colors:{...policeBuild.colors,body:"#f4f7ff"}},shell);
        response=patrol(park,model,reduced);
        last=-1;
      }
      if (
        lastCut === (cut >= 0) && rear === lastRear &&
        flash <= lastFlash &&
        t - last < (renderer.software ? 0.105 : 0.96 / graphics.fps)
      )
        return;
      lastCut = cut >= 0;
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
      const a = Math.min(t / 3.6, 1),
        left = (1 - a) ** 2;
      rig.position.z = 5.2 * left;
      rig.position.x = -1.45 * left ** 2;
      rig.rotation.y = -0.355 * left;
      rig.rotation.x = -0.009 * Math.sin(PI * a);
      driver.body.rotation.z = 0.004 * rev * Math.sin(72 * t);
      for (const wheel of driver.rotors)
        wheel.rotation.x = rig.position.z / driver.R;
      for (let i = 0; i < parked.length; i++) {
        const pull = i ? rightRev : leftRev;
        parked[i].body.rotation.z = pull * (0.005 * Math.sin((54 + i * 8) * t) - 0.007);
        for (const lamp of glows[i]) lamp.material.opacity = 0.4 + pull * 0.4;
      }
      update(t, lastCut ? 0 : raid < 0 ? count : Math.max(0,count-Math.ceil(raid*12)), rev);
      cam.aspect = w / h;
      cam.fov = (360 / PI) * Math.atan(0.557 / Math.min(1.87, cam.aspect));
      cam.position.set(-0.94 * left, 1.24 + 0.26 * left, 9.65 + 3.3 * left);
      cam.lookAt(rig.position.x * 0.8, 1.42 - 0.25 * left, rig.position.z);
      exhaust(t, flash, rear, cam);
      cinematic?.(cut, cam);
      response?.move(raid,cam);
      cam.updateProjectionMatrix();
      sizeRenderer(w, h);
      renderer.render(scene, cam);
      c.clearRect(0, 0, w, h);
      c.drawImage(renderer.domElement, 0, 0);
      // Mini level displays sit above the matching bays and follow the
      // engine speed through the lift, even when the sound is muted.
      if (response) response.glow(c,w,h,cam);
      else if (!rear && !lastCut && t >= 3.6) {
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
