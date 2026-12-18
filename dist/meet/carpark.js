import * as T from "./three.js";

// A static basement set. The concrete, paint wear and pools of light are baked
// once per visit. Every face with the same finish shares a single draw call.
export function carpark(scene) {
  let seed = 1997;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const batches = new Map();
  function drawMap(w, h, paint, grain = 0) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    paint(g, w, h);
    if (grain) {
      const pixels = g.getImageData(0, 0, w, h),
        d = pixels.data;
      for (let j = 0; j < d.length; j += 4) {
        const r = (noise() - 0.5) * grain + (noise() < 0.024 ? -grain : 0);
        d[j] += r;
        d[j + 1] += r;
        d[j + 2] += r;
      }
      g.putImageData(pixels, 0, 0);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({
      map: tex,
      side: T.DoubleSide,
      toneMapped: false,
    });
  }
  const fill = (g, color, x, y, w, h) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  function glow(g, x, y, w, h, color) {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  function label(g, msg, x, y, size, color) {
    g.font = "900 " + size + "px Arial, sans-serif";
    g.fillStyle = color;
    g.fillText(msg, x, y);
  }
  function grime(g, w, h) {
    for (let i = 0; i < 1400; i++) {
      const x = noise() * w;
      fill(
        g,
        noise() > 0.5 ? "#01081618" : "#ccdcff0c",
        x,
        noise() * h,
        1 + noise() * 4,
        noise() * 112,
      );
    }
  }
  const floor = drawMap(
    1536,
    1536,
    (g, w, h) => {
      fill(g, "#56585d", 0, 0, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.scale(64, 64);
      for (let z = -10; z <= 10; z += 2.5)
        fill(g, "#11151865", -12, z - 0.31, 24, 0.014);
      for (let x = -10; x <= 10; x += 4)
        fill(g, "#19191852", x, -12, 0.016, 24);
      fill(g, "#356758", -12, 2.98, 24, 1.27);
      for (let z of [2.98, 4.25]) fill(g, "#cfd5c9", -12, z, 24, 0.064);
      for (let x = -11.925; x < 12; x += 2.65) {
        fill(g, "#dfded8", x - 0.045, -4.8, 0.09, 7.51);
        fill(g, "#d8d6d0", x - 0.225, 2.65, 0.45, 0.078);
      }
      for (let z of [-3.8, 2.14, 5.6]) {
        for (let x of [-6, 0, 6]) {
          glow(g, x, z, 5, 3.5, "#e2f1f864");
          glow(g, x, z, 2, 0.48, "#d7ecff2b");
        }
      }
      for (let x of [-4.33, 4.33]) glow(g, x, -0.6, 1.26, 1.83, "#12151ceb");
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.strokeStyle = "#1a1c201f";
        g.lineWidth = 0.157;
        g.arc(-4 + noise(), 2 + noise(), 3 + noise() * 3, -1.84, 0.77);
        g.stroke();
      }
      g.restore();
      for (let i = 0; i < 11000; i++)
        fill(
          g,
          "#090f1d46",
          w * noise(),
          h * noise(),
          noise() * 9,
          noise() * 2,
        );
    },
    16,
  );
  function panels() {
    return drawMap(
      1536,
      320,
      (g, w, h) => {
        fill(g, "#838684", 0, 0, w, h);
        fill(g, "#363a40", 0, 248, w, 72);
        fill(g, "#b59846", 0, 239, w, 9);
        for (let x = 0; x < w; x += 148) {
          fill(g, "#131a2066", x, 0, 2, h);
          fill(g, "#ffffff44", x + 2, 0, 1, h);
          for (const y of [40, 141, 201])
            for (const dx of [18, 130]) fill(g, "#30333793", x + dx, y, 4, 4);
        }
        for (let x = 66; x < w; x += 234) {
          glow(g, x, 80, 159, 220, "#f2ffffa8");
          fill(g, "#1d2025", x - 69, 45, 138, 9);
          fill(g, "#ffffff", x - 68, 53, 136, 5);
          glow(g, x, 54, 108, 32, "#ffffff98");
        }
        grime(g, w, h);
        const fade = g.createLinearGradient(0, 0, 0, h);
        fade.addColorStop(0, "#0b0a08e6");
        fade.addColorStop(0.49, "#3127203d");
        fade.addColorStop(0.79, "#3127205b");
        fade.addColorStop(1, "#151315ce");
        fill(g, fade, 0, 0, w, h);
      },
      20,
    );
  }
  const column = drawMap(
    144,
    768,
    (g, w, h) => {
      fill(g, "#8b8d8c", 0, 0, w, h);
      fill(g, "#1f559f", 0, 155, w, 245);
      fill(g, "#e8e7d9", 0, 401, w, 6);
      fill(g, "#3e4140", 0, 693, w, 75);
      for (const x of [0, 121]) {
        fill(g, "#161a1e", x, 438, 23, 249);
        for (let y = 447; y < 678; y += 56) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 23, y + 21);
          g.lineWidth = 22;
          g.strokeStyle = "#e2ae42";
          g.stroke();
        }
      }
      label(g, "C", 8, 312, 104, "#f2f7fa");
      label(g, "2", 86, 322, 79, "#f2f7fa");
      grime(g, w, h);
      glow(g, 0, 212, 134, 318, "#edffff39");
      fill(g, "#eaefff44", 0, 0, 6, h);
      fill(g, "#00030b77", w - 10, 0, 10, h);
    },
    20,
  );
  const flat = (color) =>
    new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false });
  const duct = drawMap(
    256,
    128,
    (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#161719");
      grad.addColorStop(0.76, "#494948");
      grad.addColorStop(0.95, "#5b5b59");
      grad.addColorStop(1, "#262729");
      fill(g, grad, 0, 0, w, h);
      glow(g, 142, 62, 108, 97, "#e5eef533");
    },
    9,
  );
  const beam = drawMap(
    512,
    64,
    (g, w, h) => {
      fill(g, "#373737", 0, 0, w, h);
      for (let i = 0; i < 7; i++) glow(g, 26 + i * 77, 68, 42, 66, "#d9dedb50");
    },
    14,
  );
  const cement = flat(0x656461),
    dark = flat(0x282929),
    steel = flat(0x54595b),
    red = flat(0x6c312c);
  const white = flat(0xffffff),
    bright = flat(0xcbd4d8),
    silver = flat(0x696e70);
  function face(mat, a, b, c, d) {
    if (!batches.has(mat)) batches.set(mat, { p: [], uv: [], ix: [] });
    const { p, uv, ix } = batches.get(mat);
    const i = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function block(mat, x, y, z, w, h, d) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      f = z + d / 2,
      k = z - d / 2;
    face(mat, [l, b, f], [r, b, f], [r, t, f], [l, t, f]);
    face(mat, [r, b, k], [l, b, k], [l, t, k], [r, t, k]);
    face(mat, [r, b, f], [r, b, k], [r, t, k], [r, t, f]);
    face(mat, [l, b, k], [l, b, f], [l, t, f], [l, t, k]);
    face(mat, [l, t, f], [r, t, f], [r, t, k], [l, t, k]);
    face(mat, [l, b, k], [r, b, k], [r, b, f], [l, b, f]);
  }
  // Subdivide the ground close to the exhaust camera. The CPU fallback
  // discards each triangle crossing the near plane, even on a wide floor.
  const cuts = [
    -12, -4.8, -4, -3.6, -3.2, -2.8, -2.35, -1.6, -0.5, 1, 3, 5, 7, 9,
  ];
  for (let j = 1; j < cuts.length; j++) {
    const z = cuts[j],
      back = cuts[j - 1],
      v = (12 - z) / 24,
      w = (12 - back) / 24;
    for (let x = -12; x < 12; x += 2) {
      const u = (x + 12) / 24,
        r = u + 2 / 24;
      face(floor, [x, 0, z], [x + 2, 0, z], [x + 2, 0, back], [x, 0, back]);
      batches.get(floor).uv.splice(-8, 8, u, v, r, v, r, w, u, w);
    }
  }
  const wall = panels();
  face(wall, [10, 0, 14], [-10, 0, 14], [-10, 3.9, 14], [10, 3.9, 14]);
  face(wall, [-10, 0, -4.8], [10, 0, -4.8], [10, 3.9, -4.8], [-10, 3.9, -4.8]);
  face(
    wall,
    [-9.9, 0, 10],
    [-9.9, 0, -4.8],
    [-9.9, 3.9, -4.8],
    [-9.9, 3.9, 10],
  );
  face(wall, [9.9, 0, -4.8], [9.9, 0, 10], [9.9, 3.9, 10], [9.9, 3.9, -4.8]);
  for (let x = -10; x < 10; x += 2) {
    for (let z = -5; z < 9; z += 2) {
      face(
        dark,
        [x, 3.8, z],
        [x + 2, 3.8, z],
        [x + 2, 3.8, z + 2],
        [x, 3.8, z + 2],
      );
    }
  }
  for (const z of [-4, -0.8, 2.5, 6]) {
    block(beam, 0, 3.55, z, 20, 0.5, 0.57);
    block(cement, 0, 3.3, z, 20, 0.04, 0.574);
    for (const x of [-8.66, -4.33, 4.33, 8.66]) {
      if (z !== -0.8) continue;
      block(column, x, 1.695, z, 0.614, 3.39, 0.614);
      block(cement, x, 3.245, z, 0.83, 0.21, 0.76);
      block(dark, x, 0.061, z, 0.715, 0.122, 0.715);
    }
    for (const x of [-6, -3, 0, 3, 6]) {
      block(dark, x, 3.025, z, 2.222, 0.089, 0.255);
      for (const s of [-1, 1])
        block(steel, x + s * 0.811, 3.19, z, 0.031, 0.292, 0.029);
      for (const off of [-0.058, 0.058]) {
        block(bright, x, 2.975, z + off, 2.2, 0.052, 0.052);
        block(white, x, 2.968, z + off, 2.15, 0.049, 0.056);
      }
    }
  }
  // Folded sheet ventilation trunks, collars, support rails and sprinkler pipes.
  for (const x of [-3.57, 2.33]) {
    block(duct, x, 3.312, 0.35, 0.931, 0.531, 10.3);
    block(beam, x, 3.047, 0.35, 0.94, 0.023, 10.3);
    for (let z = -4.6; z < 5; z += 1.63) {
      block(dark, x, 3.235, z, 0.969, 0.413, 0.051);
      block(silver, x, 3.229, z + 0.033, 0.963, 0.411, 0.023);
    }
  }
  for (const [j, y] of [2.77, 2.88, 3.121].entries()) {
    const z = -3.28 + j * 0.22;
    block(j === 1 ? red : steel, 0, y, z, 20, 0.069, 0.078);
    for (let x = -8; x < 9; x += 1.93)
      block(dark, x, y, z, 0.054, 0.088, 0.099);
  }
  for (const x of [-1.85, -1.66, 0.92, 1.19]) {
    block(x < 0 ? red : steel, x, 3.206, 1, 0.091, 0.087, 11.5);
    for (let z = -4; z <= 6; z += 2)
      block(dark, x, 3.206, z, 0.112, 0.119, 0.08);
  }
  for (const [material, { p, uv, ix }] of batches) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(ix);
    geometry.computeVertexNormals();
    scene.add(new T.Mesh(geometry, material));
  }
}

// Exhaust pulses share the actual tip centres after aftermarket fitment.
// Keep the rear lens just inside the wall, clear of both side bays.
export function tailFX(body, tips = []) {
  const rearZ = Math.min(-1.8, ...tips.map((t) => t.z));
  const effects = tips.map(({ x, y, z }, i) => {
    const jet = new T.Group();
    jet.position.set(x, y, z - 0.007);
    jet.visible = false;
    body.add(jet);
    // Two tapered shells and a white-hot core. All meshes are owned by
    // the vehicle, and are released with the stage.
    for (const [h, r, tint, alpha] of [
      [0.42, 0.063, 0xff5b13, 0.52],
      [0.269, 0.042, 0xffca54, 0.9],
      [0.14, 0.031, 0xfff5e1, 0.99],
    ]) {
      const mat = new T.MeshBasicMaterial({
        color: tint,
        toneMapped: false,
        transparent: true,
        opacity: alpha,
        depthWrite: false,
      });
      const layer = new T.Mesh(
        new T.CylinderGeometry(0.001, r, h, 9, 1, false),
        mat,
      );
      layer.position.z = -h / 2;
      layer.rotation.x = -Math.PI / 2;
      jet.add(layer);
    }
    const wash = new T.Mesh(
      new T.SphereGeometry(1, 14, 6),
      new T.MeshBasicMaterial({
        color: 0xff8f2e,
        transparent: true,
        opacity: 0.25,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    wash.position.set(x, 0.012 - body.position.y, z - 0.16);
    wash.scale.set(0.35, 0.007, 0.44);
    wash.visible = false;
    body.add(wash);
    return { jet, wash, i };
  });
  return (time, flash, rear, camera) => {
    if (rear) {
      camera.fov =
        (2 * Math.atan(0.52 / Math.min(1.6, camera.aspect)) * 180) / Math.PI;
      camera.position.set(1.39, 0.76, -4.58);
      camera.lookAt(0.02, 0.62, rearZ + 0.23);
    }
    for (const { jet, wash, i } of effects) {
      jet.visible = wash.visible = flash > 0.018;
      if (!jet.visible) continue;
      const flutter = 1 + 0.21 * Math.sin(119 * time + 2.2 * i);
      jet.scale.set(
        0.69 + flash * 0.45,
        0.69 + flash * 0.45,
        flash * flutter * 1.28,
      );
      jet.rotation.x = 0.11 + Math.cos(87 * time + i) * 0.11;
      wash.material.opacity = 0.36 * flash;
    }
  };
}
