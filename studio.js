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
const mainOrbit = { angle: 0.83, elevation: 0.18, zoom: 1 };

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
function setup() {
  if (renderer) return;
  renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const room = new T.RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer);
  environment = pm.fromScene(room, 0.025).texture;
  room.dispose();
  pm.dispose();
  renderer.domElement.addEventListener("webglcontextrestored", () =>
    location.reload(),
  );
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
function build(config, base) {
  const { id, spec, mods: m, colors, fin, night } = config;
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
    if (cache[k]) return cache[k];
    const fixed = {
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
    const f = fin[k] || (!colors[k] && fin.body) || "Gloss";
    const [metal, rough] = {
      Gloss: [0.22, 0.18],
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
    let mat = new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
    if (k === "glass") {
      mat.metalness = 0.48;
      mat.roughness = 0.115;
      mat.transparent = true;
      mat.opacity = 0.8;
    }
    if (k === "lamp" || k === "red") {
      mat.emissive.set(color);
      mat.emissiveIntensity = night ? 1.6 : 0.12;
    }
    if (
      !fixed[k] &&
      (/carbon|Brushed/.test(f) || (m.roof && k === "roof" && !fin.roof))
    ) {
      mat.map = texture(/carbon|Brushed/.test(f) ? f : "Woven carbon");
      if (!f.includes("Brushed")) mat.color.set(0xffffff);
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
    let o = add(new T.SphereGeometry(1, 24, 14), k, x, y, z);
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
  const [length, width, height, wb, over, R] = skyline
    ? [4.5, 1.78, 1.344, 2.59, 0.958, 0.342]
    : spec.d;
  const L = length / 2,
    W = width / 2,
    axles = [L - over, L - over - wb];
  const flare = (a) =>
    skyline
      ? [0, a ? 0.09 : 0.065, 0.125, 0.09][m.fenders] || 0
      : m.fenders
        ? 0.075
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
    if (skyline) {
      for (const { geo, key, name, original } of base) {
        if (key === "wing" && m.spoiler !== 2) continue;
        let k =
          {
            wing: "spoiler",
            doors: "body",
            trunk: "body",
            trim: "black",
            grille: "black",
            reds: "red",
            redgl: "red",
            gray: "rubber",
          }[key] || key;
        if (/headlightglass/.test(name)) k = "lamp";
        if (/taillightglass/.test(name)) k = "red";
        if (/mirror/.test(name) && m.mirrors) continue;
        let g = geo;
        const front = /bumper_F/.test(name),
          rear = /bumper_R/.test(name);
        if (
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
            if (front || rear) {
              let n = front ? m.front : m.rear,
                t = clamp((0.62 - y) * 2.6, 0, 1);
              if (n) {
                z +=
                  (front ? 1 : -1) *
                  t *
                  (0.026 + 0.009 * n + 0.034 * Math.cos(x * (n + 3)));
                y -= t * (front ? 0.047 : 0.016) * (0.8 + n * 0.1);
              }
            }
            if (k === "hood" && m.hood)
              y +=
                0.035 *
                Math.sin(clamp((z - 0.8) / 1.3, 0, 1) * PI) *
                clamp((0.56 - Math.abs(x)) * 5, 0, 1);
            p.setXYZ(i, x, y, z);
          }
          g.computeVertexNormals();
        }
        let mat =
          !original ||
          k in colors ||
          ["red", "lamp", "black", "chrome", "rubber"].includes(k)
            ? material(k)
            : original;
        if (mat.map) {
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
        obj.userData.original = mat === original;
      }
    } else
      coachwork({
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
    const lb = skyline && m.front === 5;
    if (skyline) {
      box("front", 0, lb ? 0.202 : 0.235, 2.164, 1.52, 0.091, 0.168, 0.043);
      box("black", 0, 0.392, 2.218, 0.798, 0.251, 0.065, 0.045);
      box("disc", 0, 0.374, 2.26, 0.627, 0.153, 0.025);
      for (let i = -3; i <= 3; i++)
        box("black", 0, 0.374 + i * 0.019, 2.275, 0.616, 0.008, 0.007);
      for (const s of sides) {
        box(
          "front",
          s * 0.49,
          0.37,
          2.158,
          0.116,
          0.294,
          0.148,
          0.04,
        ).rotation.z = s * 0.21;
        box(
          "front",
          s * 0.702,
          0.239,
          2.033,
          0.283,
          0.105,
          0.372,
          0.049,
        ).rotation.y = s * 0.33;
      }
    }
    for (const s of sides) {
      if (m.mirrors || !skyline) {
        const z = skyline
          ? 0.43
          : L *
              (1 -
                2 *
                  ({
                    mgb: 0.32,
                    xk8: 0.345,
                    corvette: 0.325,
                    crz: 0.223,
                    mini: 0.23,
                  }[id] || spec.w[0])) -
            0.13;
        box(
          "black",
          s * W * 0.97,
          height * 0.707,
          z,
          0.17,
          0.036,
          0.06,
        ).rotation.z = s * 0.28;
        oval(
          "mirror",
          s * (W + 0.08),
          height * 0.74,
          z,
          0.123,
          0.068 - 0.009 * (m.mirrors || 0),
          0.075 + 0.02 * (m.mirrors || 0),
        );
        oval(
          "chrome",
          s * (W + 0.08),
          height * 0.74,
          z - 0.05,
          0.091,
          0.043,
          0.024,
        );
      }
      if (m.skirts) {
        const start = axles[1] + R,
          end = axles[0] - R;
        box(
          "skirts",
          s * (W - 0.02 + flare(0) * 0.52),
          0.202,
          (end + start) / 2,
          0.105 + flare(0),
          0.116 + 0.005 * m.skirts,
          end - start,
          0.032,
        );
        box(
          "splitter",
          s * (W + 0.012 + flare(0)),
          0.141,
          (end + start) / 2,
          0.083,
          0.028,
          end - start + 0.04,
        );
      }
      if (m.hood) {
        const n = 2 + (m.hood % 4);
        for (let i = 0; i < n; i++) {
          let z = skyline ? 1.18 + i * 0.108 : L * 0.56 + i * 0.09;
          let y = skyline
            ? 0.971 - (z - 1.14) * 0.147
            : sample(spec.b, (L - z) / length, 1) + 0.035;
          box(
            "black",
            s * (0.28 + 0.018 * m.hood),
            y,
            z,
            0.22,
            0.024,
            0.067,
            0.01,
          ).rotation.x = 0.23;
        }
      }
      if (lb) {
        box("front", s * 0.711, 0.324, 2.108, 0.33, 0.285, 0.29, 0.071);
        box("black", s * 0.709, 0.32, 2.252, 0.14, 0.19, 0.036);
        for (let j = 0; j < 2; j++)
          box(
            "splitter",
            s * 0.853,
            0.25 + j * 0.087,
            2.19,
            0.14,
            0.022,
            0.31,
          ).rotation.x = 0.18;
      }
      for (const [a, z] of axles.entries()) {
        const wide = flare(a);
        if (wide) {
          surface("fenders", 48, 7, (u, v) => {
            const t = PI * (u * 1.24 - 0.12),
              r = R + 0.02 + v * (lb ? 0.165 : 0.103);
            return [
              s * (W + wide + 0.019 - v * v * (wide + 0.072)),
              0.352 + Math.sin(t) * r,
              z + r * Math.cos(t),
            ];
          });
        }
        const wheel = new T.Group(),
          cx = s * (W - 0.134 + wide),
          face = s * 0.118;
        scene.add(wheel);
        wheel.position.set(cx, R, z);
        rotors.push(wheel);
        function disc(k, r, w, x, parent = wheel) {
          let o = add(new T.CylinderGeometry(r, r, w, 48), k, x, 0, 0, parent);
          o.rotation.z = PI / 2;
          return o;
        }
        const size = m.rimSize || 0,
          rr = R * (0.656 + size * 0.041),
          rub = R - rr;
        const tireWidth = 0.218 + 0.007 * m.tyres;
        disc("rubber", R - 0.013, tireWidth - 0.026, 0);
        for (const d of sides) {
          let ring = add(
            new T.TorusGeometry(R - rub * 0.54, rub * 0.54, 12, 52),
            "rubber",
            d * (tireWidth / 2 - rub * 0.43),
            0,
            0,
            wheel,
          );
          ring.rotation.y = PI / 2;
          ring.scale.z = 0.88;
        }
        if (focus === "tyres" && a === 0 && s === 1)
          tyreTread(wheel, tools, m.tyres, R, tireWidth);
        else if (m.tyres < 4)
          for (let j = 0; j < 3; j++)
            disc("black", R + 0.001, 0.005, (j - 1) * 0.043);
        disc("black", rr + 0.008, 0.012, face * 0.89);
        const close = s === 1 && a === 0 && exposed(focus);
        const carrier = new T.Group();
        carrier.position.set(cx + face * 0.96, R, z);
        carrier.rotation.y = s < 0 ? PI : 0;
        scene.add(carrier);
        brakeAssembly(carrier, tools, m, rr, close, focus === "pads");
        wheel.visible = !close;
        if (focus === "tyres") {
          body.visible = false;
          wheel.visible = a === 0 && s === 1;
          carrier.visible = wheel.visible;
        }
        const ring = add(
          new T.TorusGeometry(rr, 0.014, 9, 52),
          "rim",
          face,
          0,
          0,
          wheel,
        );
        ring.rotation.y = PI / 2;
        disc("rim", 0.052, 0.052, face);
        disc("black", 0.024, 0.056, face);
        const n =
          [
            skyline ? 5 : Math.min(20, spec.sp),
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
          ][m.wheels] || 5;
        const twin = [3, 4, 6, 7, 10].includes(m.wheels);
        for (let j = 0; j < n; j++)
          for (let t of twin ? sides : [0]) {
            let angle = (j * PI * 2) / n + t * 0.105,
              slant = t * 0.12 + (m.wheels === 5 ? 0.18 : 0);
            let spoke = box(
              "rim",
              face * 1.12,
              rr * 0.55 * Math.cos(angle),
              rr * 0.55 * Math.sin(angle),
              0.027,
              rr * 0.94,
              twin ? 0.014 : m.wheels === 2 ? 0.063 : 0.038,
              0.006,
              wheel,
            );
            spoke.rotation.x = angle + slant;
            spoke.userData.spoke = true;
          }
      }
    }
    if (m.splitter || m.front) {
      const n = m.splitter || 0;
      surface(n ? "splitter" : "front", 36, 8, (u, v) => {
        let x = (2 * u - 1) * (W + flare(0) + 0.012);
        return [
          x,
          0.164 +
            0.023 * Math.sin(v * PI * 2) +
            0.057 * u ** 10 +
            0.057 * (1 - u) ** 10,
          L +
            0.023 +
            n * 0.017 -
            0.16 * (2 * u - 1) ** 4 -
            0.32 * Math.max(0, Math.cos(2 * PI * v)),
        ];
      });
    }
    if (m.diffuser || m.rear) {
      box("diffuser", 0, 0.259, -L + 0.191, W * 1.56, 0.151, 0.389, 0.048);
      for (let i = -2; i <= 2; i++)
        box(
          "diffuser",
          i * 0.157,
          0.189,
          -L + 0.181,
          0.02,
          0.143,
          0.26 + 0.034 * (m.diffuser || 0),
        ).rotation.x = 0.18;
    }
    for (
      let i = 0;
      i < (m.exhaust === 5 ? 4 : [2, 3, 6].includes(m.exhaust) ? 1 : 2);
      i++
    ) {
      const x = (i < 2 ? 1 : -1) * (0.416 + (i % 2) * 0.11),
        radius = 0.044 + (m.exhaust || 0) * 0.003;
      for (const inner of [false, true]) {
        const tip = add(
          new T.CylinderGeometry(
            radius - (inner ? 0.008 : 0),
            radius,
            0.21,
            28,
          ),
          inner ? "black" : "chrome",
          x,
          0.336,
          -L + (skyline ? 0.089 : 0.013) - (inner ? 0.003 : 0),
        );
        tip.rotation.x = PI / 2;
      }
    }
    if (
      (m.spoiler && !(skyline && m.spoiler === 2)) ||
      ["celica", "mustang", "camaro"].includes(id)
    ) {
      const h = skyline
          ? 0.996
          : { celica: 0.983, mustang: 0.941, camaro: 0.874, mini: 1.019 }[id] ||
            sample(spec.b, 0.94, 1),
        t =
          id === "mini"
            ? 0.298
            : m.spoiler === 5
              ? 0.352
              : skyline && m.spoiler === 2
                ? 0.186
                : 0.073 + m.spoiler * 0.036;
      const span = W * (0.77 + m.spoiler * 0.048);
      for (const s of sides) {
        box(
          "spoiler",
          s * span * (m.spoiler === 5 ? 0.735 : 0.67),
          h + t * 0.44,
          -L + 0.24,
          0.049,
          t + 0.09,
          0.203,
          0.023,
        ).rotation.x = -0.38;
        if (t > 0.18 && m.spoiler !== 2)
          box(
            "spoiler",
            s * span,
            h + t,
            -L + 0.126,
            0.026,
            0.166,
            0.347,
            0.013,
          ).rotation.x = 0.14;
      }
      box(
        "spoiler",
        0,
        h + t,
        -L + 0.131,
        span * 2,
        0.046,
        0.253,
        0.021,
      ).rotation.x = 0.11;
    }
    let shadow = add(
      new T.PlaneGeometry(width * 1.65, length * 1.38),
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
  }
  return {
    scene,
    rotors,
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
function draw(view) {
  const { canvas, model, role } = view;
  if (!model || !canvas.isConnected) return;
  const racing = role === "player" || role === "rival";
  const scale = Math.min(devicePixelRatio, racing ? 1.5 : 2),
    w = Math.round(canvas.clientWidth * scale),
    h = Math.round(canvas.clientHeight * scale);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const { angle, elevation, zoom } = model.frame
    ? view.inspection
    : racing
      ? { angle: -1.57, elevation: 0.064, zoom: 1 }
      : role === "card"
        ? { angle: 0.9, elevation: 0.17, zoom: 1 }
        : mainOrbit;
  const { length, height, width, scene } = model;
  camera.aspect = w / h;
  camera.fov = racing ? 12 : 26;
  camera.updateProjectionMatrix();
  const span =
    length * Math.abs(Math.sin(angle)) + width * Math.abs(Math.cos(angle));
  const depth =
    length * Math.abs(Math.cos(angle)) + width * Math.abs(Math.sin(angle));
  let distance =
    (Math.max(
      span / camera.aspect,
      height * Math.cos(elevation) + depth * Math.sin(elevation),
    ) *
      (racing ? 0.51 : 0.55)) /
      Math.tan((camera.fov * PI) / 360) +
    depth * 0.24;
  const [tx, ty, tz, spanY] = model.frame || [0, height * 0.49, 0];
  if (model.frame)
    distance =
      (spanY * Math.max(1, 1.54 / camera.aspect)) /
      (2 * Math.tan((camera.fov * PI) / 360));
  camera.position
    .set(
      Math.sin(angle) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(angle) * Math.cos(elevation),
    )
    .multiplyScalar(distance / zoom);
  camera.position.add(new T.Vector3(tx, ty, tz));
  camera.lookAt(tx, ty, tz);
  renderer.setSize(w, h, false);
  const ctx = canvas.getContext("2d");
  if (!racing) {
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(renderer.domElement, 0, 0);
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
  view.spin = (angle) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(still, 0, 0);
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
    el.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
    if (points.size === 2) gap = distance();
  };
  el.onlostpointercapture = (e) => points.delete(e.pointerId);
  el.onpointermove = (e) => {
    let prev = points.get(e.pointerId);
    if (!prev) return;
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
    draw(view);
  };
  el.onwheel = (e) => {
    e.preventDefault();
    orbit.zoom = clamp(orbit.zoom - e.deltaY * 0.001, 0.7, 2.8);
    draw(view);
  };
}
export function preset(key) {
  const orbit = mainOrbit;
  [orbit.angle, orbit.elevation] = {
    front: [0.88, 0.22],
    rear: [2.35, 0.174],
    top: [1.57, 1.55],
    side: [1.57, 0.08],
  }[key];
  orbit.zoom = 1;
  views.forEach(draw);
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
export async function mount(configs) {
  const ticket = ++generation;
  resize.disconnect();
  const old = views;
  views = [];
  try {
    if (configs.length) setup();
    const jobs = configs.map(async (config) => {
      let { host, role, id } = config;
      let signature = JSON.stringify({ ...config, host: null, spec: null });
      let cached = old.find((v) => v.model && v.signature === signature);
      let view = cached || {
        role,
        signature,
        canvas: document.createElement("canvas"),
      };
      views.push(view);
      if (!cached) {
        host.append("Loading " + id.toUpperCase() + "…");
        const base =
          id === "r33" && !isBench(config.focus) ? await source() : null;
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
        if (role === "garage") controls(view);
      }
      host.replaceChildren(view.canvas);
      draw(view);
      view.size = [view.canvas.clientWidth, view.canvas.clientHeight];
      resize.observe(view.canvas);
    });
    old.forEach((v) => {
      if (!views.includes(v)) v.model?.dispose();
    });
    await Promise.all(jobs);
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
  if (time - lastDraw < 1 / 32 && time >= lastDraw) return;
  lastDraw = time;
  for (let v of views)
    if (v.model) {
      v.spin?.((v.role === "player" ? player : ai) * 29);
    }
}
// Hermite lofts through each car's measured stations. t runs from nose to tail.
function sample(points, t, k) {
  let i = points.findIndex((p) => p[0] >= t);
  if (i <= 0) return points[i === 0 ? 0 : points.length - 1][k];
  let a = points[i - 1],
    b = points[i],
    prev = points[Math.max(0, i - 2)],
    next = points[Math.min(points.length - 1, i + 1)];
  let dt = b[0] - a[0],
    u = (t - a[0]) / dt;
  return (
    a[k] +
    (b[k] - a[k]) * u * u * (3 - 2 * u) +
    dt *
      u *
      (1 - u) *
      (((1 - u) * (b[k] - prev[k])) / (b[0] - prev[0]) -
        (u * (next[k] - a[k])) / (next[0] - a[0]))
  );
}
function coachwork({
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
}) {
  const { lamp, tail, grille } = spec;
  // Nose, deck, rear shoulder, windscreen foot, A pillar, rear roof, quarter, rear screen foot.
  const [nose, deck, shoulder, foot, aPillar, roofEnd, last, rearFoot] = {
    mustang: [0.79, 0.929, 0.93, 0.305, 0.453, 0.598, 0.704, 0.811],
    camaro: [0.65, 0.865, 0.904, 0.221, 0.438, 0.549, 0.688, 0.897],
    challenger: [0.924, 1.036, 1.04, 0.325, 0.456, 0.621, 0.714, 0.817],
    celica: [0.727, 0.975, 1.005, 0.241, 0.448, 0.572, 0.744, 0.889],
    "350z": [0.671, 0.883, 1.01, 0.318, 0.458, 0.551, 0.698, 0.885],
    crz: [0.771, 1.09, 1.073, 0.218, 0.432, 0.546, 0.79, 0.966],
    e46: [0.799, 0.957, 0.952, 0.305, 0.427, 0.616, 0.744, 0.831],
    tt: [0.704, 0.874, 0.966, 0.264, 0.446, 0.574, 0.733, 0.907],
    clk: [0.796, 0.939, 0.962, 0.323, 0.466, 0.614, 0.768, 0.839],
    rcz: [0.663, 0.904, 0.986, 0.268, 0.43, 0.572, 0.731, 0.861],
    406: [0.771, 0.932, 0.932, 0.294, 0.456, 0.624, 0.749, 0.819],
    laguna: [0.754, 0.936, 1.024, 0.309, 0.471, 0.605, 0.762, 0.874],
    mini: [0.831, 0.985, 1.009, 0.231, 0.346, 0.634, 0.723, 0.831],
    xk8: [0.65, 0.816, 0.872, 0.344, 0.479, 0.601, 0.73, 0.804],
    mgb: [0.748, 0.802, 0.846, 0.319, 0.393, 0.623, 0.737, 0.874],
    corvette: [0.615, 0.893, 0.902, 0.319, 0.464, 0.578, 0.673, 0.852],
    m3: [0.808, 0.962, 1.012, 0.31, 0.439, 0.597, 0.74, 0.817],
    alpine: [0.674, 0.861, 0.894, 0.293, 0.442, 0.587, 0.708, 0.869],
    vantage: [0.683, 0.896, 0.957, 0.333, 0.459, 0.582, 0.727, 0.847],
  }[id];
  const b = spec.b.map(([t, h, x]) => [
    t,
    t < 0.3
      ? h + (nose - spec.b[0][1]) * (1 - t / 0.3)
      : t < 0.52
        ? h
        : sample(
            [
              [0.52, sample(spec.b, 0.52, 1)],
              [0.82, shoulder],
              [0.951, deck + 0.03],
              [1, deck],
            ],
            t,
            1,
          ),
    Math.max(x, t < 0.5 ? 0.81 : 0.851),
  ]);
  const peak = (aPillar + roofEnd) / 2,
    roofStart = aPillar;
  const c = [
    [foot, sample(b, foot, 1), 0.84],
    [aPillar, height - 0.082, 0.679],
    [peak, height - 0.039, 0.66],
    [roofEnd, height - 0.074, 0.68],
    [rearFoot, sample(b, rearFoot, 1), 0.87],
  ];
  const first = foot;
  const z = (t) => L * (1 - 2 * t),
    belt = (t) => sample(b, t, 1),
    width = (t) => W * sample(b, t, 2);
  const vintage = id === "mgb",
    muscle = id === "challenger";
  function side(t, v, s) {
    const delta = Math.min(...axles.map((a) => Math.abs(z(t) - a)));
    const arch = R + 0.039,
      base = 0.155 - (m.skirts ? 0.036 : 0);
    let bottom =
      delta < arch ? R + drop + Math.sqrt(arch ** 2 - delta ** 2) : base;
    if (delta >= arch && delta < arch + 0.04)
      bottom += (R + drop - base) * (1 - (delta - arch) / 0.04);
    let x =
      width(t) *
        (1 - 0.058 * v ** 5 - 0.086 * (1 - v) ** 8 + 0.024 * Math.sin(v * PI)) +
      (m.fenders ? 0.076 : 0) * clamp(1 - delta, 0, 1);
    return [s * x, bottom + (belt(t) - bottom) * v, z(t)];
  }
  for (let s of sides) {
    for (let [lo, hi, k] of [
      [0, 0.105, "front"],
      [0.105, 0.87, "body"],
      [0.87, 1, "rear"],
    ]) {
      surface(k, Math.ceil(180 * (hi - lo)), 12, (u, v) =>
        side(lo + (hi - lo) * u, v, s),
      );
    }
    // Side glazing tapers at the windscreen base and rear pillar.
    const glassPoint = (t, v) => {
      let top = Math.max(belt(t), sample(c, t, 1)),
        h = top - belt(t);
      return [
        s *
          (width(t) * 0.942 * (1 - v) +
            W * sample(c, t, 2) * v +
            0.019 * Math.sin(PI * v)),
        belt(t) + h * v,
        z(t),
      ];
    };
    surface("body", 54, 12, (u, v) =>
      glassPoint(foot + (rearFoot - foot) * u, v),
    );
    const edge = (u, v) => {
      const from = foot + 0.014 + (roofStart - foot) * v * 0.92,
        to = last - (last - roofEnd) * v * 0.88;
      const t = from + u * (to - from);
      const p = glassPoint(t, 0.077 + 0.804 * v);
      p[0] += s * 0.009;
      return p;
    };
    surface("glass", 48, 14, edge);
    for (const y of [0, 0.98])
      surface(vintage || id === "clk" ? "chrome" : "black", 42, 2, (u, v) => {
        let p = edge(u, y + 0.02 * v);
        p[0] += s * 0.004;
        return p;
      });
    if (id !== "clk")
      surface("black", 3, 10, (u, v) => {
        const t = roofEnd - 0.021 + 0.011 * u - v * 0.024;
        let p = glassPoint(t, 0.08 + v * 0.834);
        p[0] += 0.014 * s;
        return p;
      });
    for (let t of [first + 0.024, roofEnd - 0.013]) {
      surface("black", 2, 12, (u, v) => {
        let p = side(t + u * 0.0014, 0.06 + v * 0.94, s);
        p[0] += 0.002 * s;
        return p;
      });
    }
    box(
      "chrome",
      s * width(roofEnd - 0.052) * 1.015,
      belt(roofEnd - 0.052) - 0.103,
      z(roofEnd - 0.052),
      0.022,
      0.03,
      0.142,
    );
    if (["e46", "mgb", "406", "mustang"].includes(id))
      surface(vintage ? "chrome" : "black", 50, 2, (u, v) => {
        let p = side(0.04 + u * 0.92, 0.82 + v * 0.027, s);
        p[0] += 0.006 * s;
        return p;
      });
    if (
      ["350z", "mustang", "corvette", "alpine", "vantage", "m3"].includes(id)
    ) {
      const t = id === "mustang" ? 0.66 : 0.33;
      oval(
        "black",
        s * width(t) * 1.01,
        belt(t) - 0.201,
        z(t),
        0.013,
        0.045,
        0.146,
      );
    }
  }
  for (const [a, d, k] of [
    [0, first, "hood"],
    [first, 1, "body"],
  ]) {
    surface(k, 64, 24, (u, v) => {
      let t = a + (d - a) * u,
        x = v * 2 - 1;
      return [
        x * width(t) * 0.942,
        belt(t) + (1 - x * x) * (0.036 + (m.hood ? 0.046 : 0)),
        z(t),
      ];
    });
  }
  for (const [a, d, k] of [
    [c[0][0], roofStart, "glass"],
    [roofStart, roofEnd, "roof"],
    [roofEnd, c[c.length - 1][0], "glass"],
  ]) {
    surface(k, 28, 26, (u, v) => {
      let t = a + u * (d - a),
        x = 2 * v - 1;
      let h = sample(c, t, 1) + 0.039 * (1 - x * x);
      if (id === "rcz") h -= 0.036 * Math.exp(-20 * x * x);
      return [W * sample(c, t, 2) * x, h, z(t)];
    });
  }
  for (let end of [0, 1]) {
    let s = end ? -1 : 1,
      n = end ? m.rear : m.front;
    surface(end ? "rear" : "front", 32, 14, (u, v) => {
      let p = side(end, v, 1),
        x = 2 * u - 1;
      const lip = 0.05 * Math.sin(v * PI * 2) * Math.abs(x) ** 2 * (1 - x * x);
      return [
        p[0] * x,
        p[1] + (1 - x * x) * 0.036 * v,
        s * (L + (0.047 + n * 0.063) * (1 - x * x) * (1 - v ** 5) + lip),
      ];
    });
    box(
      "black",
      0,
      0.263,
      s * (L + 0.029 + n * 0.066),
      width(end) * 1.38,
      0.126,
      0.052,
      0.048,
    );
    if (vintage)
      box("chrome", 0, 0.353, s * (L + 0.071), 1.41, 0.081, 0.097, 0.034);
  }
  for (const sign of sides) {
    for (const [from, to] of [
      [foot, roofStart],
      [roofEnd, rearFoot],
    ]) {
      surface(id === "rcz" ? "chrome" : "body", 20, 3, (u, v) => {
        let t = from + (to - from) * u,
          x = sign * (0.91 + 0.09 * v);
        return [
          W * sample(c, t, 2) * x,
          sample(c, t, 1) + 0.039 * (1 - x * x) + 0.006,
          z(t),
        ];
      });
    }
    box(
      "black",
      sign * width(0) * 0.73,
      0.31,
      L + 0.027,
      0.236,
      0.115,
      0.055,
      0.027,
    );
    oval("lamp", sign * width(0) * 0.72, 0.31, L + 0.061, 0.046, 0.044, 0.021);
  }
  if (["camaro", "350z", "celica", "corvette", "alpine"].includes(id)) {
    box("black", 0, 0.347, L + 0.044, 0.922, 0.201, 0.089, 0.052);
    for (let i = -2; i <= 2; i++)
      box("disc", 0, 0.348 + i * 0.035, L + 0.089, 0.831, 0.009, 0.009);
  }
  if (id === "crz") {
    box("glass", 0, deck - 0.083, -L - 0.053, 1.12, 0.212, 0.034, 0.016);
    box("black", 0, deck + 0.012, -L - 0.053, 1.42, 0.038, 0.093);
  }
  if (id === "mustang" || id === "camaro" || muscle) {
    box(
      "black",
      0,
      deck - 0.088,
      -L - 0.027,
      width(1) * 1.79,
      0.214,
      0.039,
      0.018,
    );
  }
  if (id === "mini") {
    box("roof", 0, height - 0.059, -0.26, 1.188, 0.073, 0.978, 0.036);
  }
  const y = belt(0) - 0.113;
  const [gw, gh, gy] = {
    kidney: [0.233, 0.133, y],
    singleframe: [0.727, 0.436, 0.48],
    wide: [1.34, 0.19, y],
    shield: [0.77, 0.332, 0.43],
    merc: [0.582, 0.232, y - 0.044],
    classic: [0.812, 0.204, y],
    oval: [0.599, 0.162, 0.434],
    mini: [0.599, 0.232, y - 0.068],
    aston: [0.872, 0.26, 0.446],
    peugeot: [0.944, 0.225, 0.416],
    low: [0.786, 0.156, 0.354],
    slot: [0.566, 0.131, y],
  }[grille];
  for (let pos of grille === "kidney" ? [-0.132, 0.132] : [0]) {
    box("chrome", pos, gy, L + 0.045, gw + 0.025, gh + 0.024, 0.044, 0.059);
    box("black", pos, gy, L + 0.068, gw, gh, 0.046, 0.058);
    if (grille === "kidney")
      for (let i = -3; i <= 3; i++)
        box("disc", pos + i * 0.025, gy, L + 0.092, 0.009, gh * 0.8, 0.008);
    else if (!muscle)
      for (let i = -1; i <= 1; i++)
        box(
          "disc",
          pos,
          gy + i * gh * 0.214,
          L + 0.093,
          gw * 0.88,
          0.008,
          0.009,
        );
  }
  if (grille === "merc") {
    const circle = oval("chrome", 0, gy, L + 0.11, 0.079, 0.079, 0.017);
    oval("black", 0, gy, L + 0.123, 0.068, 0.068, 0.011);
    for (let i = 0; i < 3; i++) {
      let a = (i * PI * 2) / 3;
      box(
        "chrome",
        0.034 * Math.sin(a),
        gy + 0.034 * Math.cos(a),
        L + 0.139,
        0.013,
        0.071,
        0.009,
      ).rotation.z = -a;
    }
  }
  for (let s of sides) {
    const four = ["four", "twinoval"].includes(lamp),
      round = four || ["round", "oval"].includes(lamp);
    if (round) {
      for (let j = 0; j < (four ? 2 : 1); j++) {
        const x = s * (width(0) * 0.83 - j * 0.195),
          hy =
            y +
            (vintage ? 0.074 : 0) +
            (id === "alpine" ? 0.058 - j * 0.105 : 0);
        const rx = lamp === "oval" ? 0.16 : 0.095,
          ry = lamp === "twinoval" ? 0.111 : 0.083;
        oval("chrome", x, hy, L + 0.051, rx + 0.011, ry + 0.011, 0.044);
        oval("lamp", x, hy, L + 0.077, rx, ry, 0.038);
      }
    } else {
      let stretch =
        lamp === "vertical"
          ? 0.59
          : lamp === "sweep"
            ? 0.34
            : lamp === "needle"
              ? 0.27
              : 0.154;
      for (let k of ["black", "lamp"]) {
        surface(k, 20, 8, (u, v) => {
          const t = (u * stretch) / (2 * L),
            f = (k === "black" ? 1 : 0.79) * (1 - 0.3 * u);
          let x =
            width(t) * (0.676 + u * 0.142 + (v - 0.5) * (0.512 - 0.4 * u) * f);
          return [
            s * x,
            belt(t) -
              0.105 +
              0.139 * Math.sin(PI * 0.5 * u ** 0.39) +
              0.029 * (1 - v) +
              (k === "lamp" ? 0.008 : 0),
            L - u * stretch + (k === "lamp" ? 0.01 : 0) + 0.042 * (1 - v),
          ];
        });
      }
      if (["vertical", "sweep", "needle"].includes(lamp)) {
        const xx = width(0) * 0.733;
        const lens = oval(
          "black",
          s * xx,
          y + 0.052,
          L + 0.014,
          0.177,
          0.066,
          0.049,
        );
        lens.rotation.z = s * 0.29;
        for (const j of [-1, 1])
          oval(
            "lamp",
            s * (xx + 0.068 * j),
            y + 0.052 + j * 0.018,
            L + 0.049,
            0.062,
            0.037,
            0.017,
          );
      }
    }
    if (
      !round &&
      ["bmwold", "bmwnew", "edge", "camaro", "slim"].includes(lamp)
    ) {
      const center = width(0) * 0.703;
      box(
        "black",
        s * center,
        y + 0.02,
        L + 0.033,
        width(0) * 0.492,
        0.13,
        0.051,
        0.036,
      );
      for (let j of [-1, 1]) {
        oval(
          "chrome",
          s * (center + 0.079 * j),
          y + 0.026,
          L + 0.055,
          0.075,
          0.052,
          0.027,
        );
        oval(
          "lamp",
          s * (center + 0.079 * j),
          y + 0.026,
          L + 0.072,
          0.056,
          0.042,
          0.021,
        );
      }
    }
    const hy = belt(1) - 0.104;
    if (tail !== "four" && tail !== "triple") {
      const len = tail === "tall" ? 0.043 : tail === "needle" ? 0.126 : 0.085;
      surface("red", 14, 7, (u, v) => {
        let t = 1 - u * len,
          p = side(t, 0.76 + v * 0.17, s);
        p[0] += 0.008 * s;
        p[1] =
          hy +
          (v - 0.5) * (tail === "tall" ? 0.243 : 0.115) * (1 - u) +
          u * 0.079;
        return p;
      });
    }
    if (tail === "four" || tail === "triple")
      for (let j = 0; j < (tail === "four" ? 2 : 3); j++) {
        const four = tail === "four";
        oval(
          "red",
          s * (width(1) * 0.84 - j * (four ? 0.2 : 0.092)),
          hy,
          -L - 0.035,
          four ? 0.089 : 0.034,
          0.086,
          0.032,
        );
      }
    else {
      const tall = tail === "tall",
        bar = tail === "bar";
      box(
        "red",
        s * width(1) * (bar ? 0.46 : tall ? 0.85 : 0.665),
        hy,
        -L - 0.033,
        width(1) * (bar ? 0.93 : tall ? 0.199 : 0.495),
        tall ? 0.263 : tail === "needle" ? 0.065 : 0.133,
        0.073,
        0.031,
      );
      if (tail === "l" || tail === "triangle")
        box(
          "red",
          s * width(1) * 0.82,
          hy - 0.053,
          -L - 0.017,
          0.138,
          0.145,
          0.063,
        );
    }
  }
  box("black", 0, belt(1) - 0.268, -L - 0.055, 0.449, 0.109, 0.03);
  box("rubber", 0, 0.185, 0, W * 1.58, 0.076, L * 1.86);
}
