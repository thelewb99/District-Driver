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
      fill(g, "#191e2e", 0, 0, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.scale(64, 64);
      for (let z = -10; z <= 10; z += 2.5)
        fill(g, "#11151865", -12, z - 0.31, 24, 0.014);
      for (let x = -10; x <= 10; x += 4)
        fill(g, "#19191852", x, -12, 0.016, 24);
      fill(g, "#25243e", -12, 2.98, 24, 1.27);
      for (let z of [2.98, 4.25]) fill(g, "#747393", -12, z, 24, 0.064);
      for (let x = -11.925; x < 12; x += 2.65) {
        fill(g, "#7d819c", x - 0.045, -4.8, 0.09, 7.51);
        fill(g, "#959bb0", x - 0.225, 2.65, 0.45, 0.078);
      }
      // Long broken streaks across the scuffed concrete, aligned with the
      // blue and pink luminaires. Painted into the map once for mobile.
      for (const x of [-6, -3, 0, 3, 6]) {
        const colour = x < 0 ? "#00aaff" : x > 0 ? "#ff176f" : "#9d91ff";
        for (const z of [-3.8, -0.8, 2.5, 6]) {
          glow(g, x, z, 3.2, 4.4, colour + "47");
          glow(g, x, z, 1.32, 1.8, colour + "4c");
          glow(g, x, z, 1.6, 0.29, colour + "50");
        }
        for (let i = 0; i < 550; i++) {
          const u = (noise() + noise() - 1) * 1.57;
          fill(g, colour + "30", x + u, noise() * 13 - 5, noise() * 0.24, 0.023);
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
        fill(g, "#272939", 0, 0, w, h);
        fill(g, "#111321", 0, 248, w, 72);
        fill(g, "#615067", 0, 239, w, 9);
        for (let x = 0; x < w; x += 148) {
          fill(g, "#131a2066", x, 0, 2, h);
          fill(g, "#ffffff44", x + 2, 0, 1, h);
          for (const y of [40, 141, 201])
            for (const dx of [18, 130]) fill(g, "#30333793", x + dx, y, 4, 4);
        }
        for (let x = 78; x < w; x += 230) {
          const hue = x < 700 ? "#0085ff" : x > 840 ? "#ff126c" : "#a75fff";
          glow(g, x, 112, 198, 245, hue + "9a");
          fill(g, "#0b0b18", x - 85, 92, 170, 12);
          glow(g, x, 103, 154, 60, hue + "ff");
          glow(g, x, 103, 120, 13, hue + "fc");
          fill(g, hue, x - 83, 99, 166, 8);
          fill(g, "#ffffff", x - 81, 101, 162, 4);
        }
        grime(g, w, h);
        const fade = g.createLinearGradient(0, 0, 0, h);
        fade.addColorStop(0, "#070815c0");
        fade.addColorStop(0.31, "#14133114");
        fade.addColorStop(0.79, "#17133377");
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
      fill(g, "#333447", 0, 0, w, h);
      fill(g, "#1a376c", 0, 155, w, 245);
      fill(g, "#989fc1", 0, 401, w, 6);
      fill(g, "#1a1924", 0, 693, w, 75);
      for (const x of [0, 121]) {
        fill(g, "#161a1e", x, 438, 23, 249);
        for (let y = 447; y < 678; y += 56) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 23, y + 21);
          g.lineWidth = 22;
          g.strokeStyle = "#966055";
          g.stroke();
        }
      }
      label(g, "C", 8, 312, 104, "#f2f7fa");
      label(g, "2", 86, 322, 79, "#f2f7fa");
      grime(g, w, h);
      glow(g, 0, 212, 134, 318, "#748fff50");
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
      grad.addColorStop(0, "#0b0c14");
      grad.addColorStop(0.76, "#25293c");
      grad.addColorStop(0.95, "#373956");
      grad.addColorStop(1, "#131523");
      fill(g, grad, 0, 0, w, h);
      glow(g, 142, 62, 108, 97, "#986cff29");
    },
    9,
  );
  const beam = drawMap(
    512,
    64,
    (g, w, h) => {
      fill(g, "#161827", 0, 0, w, h);
      for (let i = 0; i < 7; i++) glow(g, 26 + i * 77, 68, 42, 66, "#817dba43");
    },
    14,
  );
  const cement = flat(0x33354a),
    dark = flat(0x121422),
    steel = flat(0x34374d),
    red = flat(0x55213b);
  const silver = flat(0x404368);
  const tubes = [
    ["#008fff", 0x9cf4ff], ["#884cff", 0xe2dbff], ["#ff117b", 0xffcade],
  ].map(([colour, core]) => {
    const halo = drawMap(256, 64, (g) => {
      glow(g, 128, 32, 128, 32, colour + "82");
      glow(g, 128, 32, 114, 14, colour + "ec");
      glow(g, 128, 32, 110, 6, colour + "ff");
    });
    halo.transparent = true;
    halo.depthWrite = false;
    halo.blending = T.AdditiveBlending;
    return { core: flat(core), edge: flat(colour), halo };
  });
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
    -12, -4.8, -4, -3.6, -3.2, -2.8, -2.35, -1.6, -0.5, 1, 1.7, 2.3, 2.8, 3.2, 3.6, 4, 4.4, 5, 7, 9,
  ];
  for (let j = 1; j < cuts.length; j++) {
    const z = cuts[j],
      back = cuts[j - 1],
      v = (12 - z) / 24,
      w = (12 - back) / 24;
    const width = z > 1.6 && z <= 4.4 ? .5 : 2;
    for (let x = -12; x < 12; x += width) {
      const u = (x + 12) / 24,
        r = u + width / 24;
      face(floor, [x, 0, z], [x + width, 0, z], [x + width, 0, back], [x, 0, back]);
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
      const { core, edge, halo } = tubes[1 + Math.sign(x)];
      face(halo, [x-1.65,2.57,z+0.15], [x+1.65,2.57,z+0.15],
        [x+1.65,3.33,z+0.15], [x-1.65,3.33,z+0.15]);
      for (const off of [-0.058, 0.058]) {
        block(edge, x, 2.975, z + off, 2.2, 0.052, 0.052);
        block(core, x, 2.968, z + off, 2.15, 0.049, 0.056);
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

// One shared flame texture for all fitted outlets. Short blue cores burn into
// a warmer turbulent plume. Crossed faces keep the plume visible off-axis.
let plumeMap, shineMap;
function exhaustMaps() {
  if (plumeMap) return;
  const sheet = document.createElement("canvas");
  sheet.width = 192;
  sheet.height = 96;
  const g = sheet.getContext("2d");
  const heat = g.createLinearGradient(0, 0, sheet.width, 0);
  heat.addColorStop(0, "#75aeff");
  heat.addColorStop(0.14, "#fffbec");
  heat.addColorStop(0.33, "#ffde6c");
  heat.addColorStop(0.62, "#ff7518");
  heat.addColorStop(1, "#ff3805");
  g.fillStyle = heat;
  g.fillRect(0, 0, sheet.width, sheet.height);
  const pixels = g.getImageData(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < sheet.width; i++) {
    const u = i / (sheet.width - 1);
    const width = 13 + Math.sin(Math.PI * u) * 13 - u * 10;
    const centre = 48 + u * (Math.sin(u * 29) * 4 + Math.sin(u * 16) * 6);
    for (let j = 0; j < sheet.height; j++) {
      const fringe = 1 + u * (.23 * Math.sin(.54 * j + .21 * i) + .17 * Math.sin(.92 * j - .33 * i));
      const r = (j - centre) / (width * fringe);
      pixels.data[4 * (i + sheet.width * j) + 3] = 255 * (1 - u ** 2) * Math.exp(-1.65 * r * r);
    }
  }
  g.putImageData(pixels, 0, 0);
  plumeMap = new T.CanvasTexture(sheet);
  const glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const light = glow.getContext("2d");
  const halo = light.createRadialGradient(48, 48, 0, 48, 48, 48);
  halo.addColorStop(0, "#fffee8ff");
  halo.addColorStop(.13, "#ffb535dd");
  halo.addColorStop(.36, "#ff5e1666");
  halo.addColorStop(1, "#fc400000");
  light.fillStyle = halo;
  light.fillRect(0, 0, 96, 96);
  shineMap = new T.CanvasTexture(glow);
  plumeMap.colorSpace = shineMap.colorSpace = T.SRGBColorSpace;
}

// Exhaust pulses follow the actual tips and move with the sprung body.
// A soft reflection on the concrete lights up under each pipe.
export function tailFX(body, tips = [], reduced = false) {
  exhaustMaps();
  function face(map) {
    const panel = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
      map, side: T.DoubleSide, transparent: true, toneMapped: false,
      depthWrite: false, blending: T.AdditiveBlending,
    }));
    panel.material.forceSinglePass = true;
    return panel;
  }
  const rearZ = Math.min(-1.8, ...tips.map(t => t.z));
  const effects = tips.map(({ x, y, z, radius = .043 }, i) => {
    const jet = new T.Group();
    jet.position.set(x, y, z - .006);
    const sheets = [face(plumeMap), face(plumeMap)];
    for (const [j, plume] of sheets.entries()) {
      plume.position.z = -.5;
      plume.rotation.set(0, Math.PI / 2, j * Math.PI / 2, "ZYX");
      jet.add(plume);
    }
    const mouth = face(shineMap), wash = face(shineMap);
    mouth.position.set(x, y, z - .026);
    wash.position.set(x, .012 - body.position.y, z - .26);
    wash.rotation.x = -Math.PI / 2;
    wash.scale.set(1.1, 1.44, 1);
    jet.visible = mouth.visible = wash.visible = false;
    body.add(wash, mouth, jet);
    return { i, radius, jet, sheets, mouth, wash };
  });
  return (time, flash, rear, camera) => {
    if (rear) {
      camera.fov = 360 / Math.PI * Math.atan(.437 / Math.min(1.85, camera.aspect));
      camera.position.set(1.68, .71, rearZ - 2.05);
      camera.lookAt(.1, .48, rearZ);
    }
    // Ordinary exhaust flashes stay 0–1. C2's paid kit alone sends a
    // stronger 1–2 pulse, stretching and broadening the same fitted plume.
    const level = Math.sqrt(Math.max(0, Math.min(1, flash)));
    const kit = Math.max(0, Math.min(1, flash - 1));
    for (const { i, radius, jet, sheets, mouth, wash } of effects) {
      jet.visible = mouth.visible = wash.visible = level > .08;
      if (!jet.visible) continue;
      const phase = reduced ? 0 : 43 * time + 2.2 * i;
      const width = radius * (5.6 + 2 * level) * (1 + .45 * kit);
      const length = (.1 + level * .63) * (1 + 1.5 * kit) * (1 + .12 * Math.sin(phase));
      jet.scale.set(width, width, length);
      jet.rotation.x = reduced ? .05 : .055 + .048 * Math.cos(phase * 1.3);
      jet.rotation.z = reduced ? 0 : .3 * Math.sin(phase * 1.73);
      const gain = level * (reduced ? .55 : 1);
      for (const plume of sheets) plume.material.opacity = gain;
      mouth.scale.setScalar(width * (rear ? 1.1 : 1.65));
      mouth.material.opacity = gain;
      wash.scale.set(1.1 * (1 + .4 * kit), 1.44 * (1 + .7 * kit), 1);
      wash.material.opacity = .73 * gain;
    }
  };
}

// A marked response car pulls across the exit lane. Reuse the garage shell,
// wheels and lights. The light bar and graphics are local to this visit.
export function patrol(park, model, reduced) {
  const unit = new T.Group();
  park.add(unit);
  unit.visible=false;
  const {tools,body,height,width,rotors,R}=model;
  for (const child of [...model.scene.children])
    if(child.isGroup || child.isMesh) unit.add(child);
  const block=(k,x,y,z,w,h,d,r=.009)=>tools.box(k,x,y,z,w,h,d,r,body);
  const blue = new T.MeshBasicMaterial({color:0x0047dc,toneMapped:false});
  const yellow = new T.MeshBasicMaterial({color:0xeaff25,toneMapped:false});
  const light = new T.MeshBasicMaterial({color:0xd9faff,toneMapped:false});
  const sign=document.createElement("canvas");
  sign.width=768;sign.height=192;
  const ctx=sign.getContext("2d");
  ctx.fillStyle="#092d89";ctx.fillRect(0,0,768,192);
  ctx.fillStyle="white";ctx.font="900 171px Arial";ctx.textAlign="center";
  ctx.fillText("POLICE",384,157,719);
  const map=new T.CanvasTexture(sign);
  map.colorSpace=T.SRGBColorSpace;
  const label=new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide});
  const barY=height+.103;
  block("black",0,barY-.045,-.17,1.22,.056,.2);
  block("graphite",0,barY,-.17,1.25,.078,.22);
  const lamps=[];
  for(const s of [-1,1]){
    block("black",s*.412,height+.012,-.17,.064,.149,.113);
    const lens=new T.MeshBasicMaterial({color:0x128cff,toneMapped:false});
    block(lens,s*.43,barY+.028,-.17,.39,.073,.224);
    const beacon=block(light,s*.43,barY+.031,-.17,.239,.05,.231);
    lamps.push({lens,beacon,side:s,point:new T.Vector3()});
    const x=s*(width/2+.007);
    for(let i=0;i<6;i++){
      for(let j=0;j<2;j++){
        block((i+j)%2 ? blue:yellow,x,.395+.2*j,(i-2.5)*.305,.015,.198,.304,.002);
      }
    }
    tools.add(new T.PlaneGeometry(1.045,.232),label,x+s*.013,.767,0,body).rotation.y=s*Math.PI/2;
    block(blue,s*.489,.405,2.24,.147,.046,.043);
  }
  tools.add(new T.PlaneGeometry(.427,.108),label,0,barY+.015,-.049,body);
  const wash=new T.DirectionalLight(0x087dff,0);
  wash.position.set(-3,2,5);
  park.add(wash);
  return {
    move(time,cam) {
      unit.visible=true;
      const t=reduced ? 3.6 : time;
      const roll=Math.max(0,1-t/2.68)**2;
      const back=1-Math.min(1,Math.max(0,(t-2.7)/1.63));
      unit.position.set(-.16-7.6*roll,0,5.74-.71*roll);
      unit.rotation.y=1.12+.41*roll;
      body.rotation.x=.023*Math.sin(Math.max(0,t-2.06)*6)*Math.max(0,1-Math.max(0,t-2.47));
      for (const wheel of rotors) wheel.rotation.x=unit.position.x/R;
      const phase=reduced?0:Math.sin(t*10);
      for(const {lens,beacon,side} of lamps) {
        lens.color.set(phase*side>=0 ? 0x1a94ff : 0x0734df);
        beacon.visible=phase*side>=0;
      }
      wash.intensity=1.6+1.5*phase;
      // Hold the parked cars in the establishing shot, then cut to the
      // roadblock at bonnet height. Keep the horizon steady.
      const wide=t<2.65;
      cam.position.set(wide ? -1.71+2.44*(1-roll) : 2.2-.47*back,wide?1.38:1.02,wide?11.54:10.32);
      const x=wide?-2.36*roll:.13;
      cam.lookAt(x,wide?1.03:.887,5.48);
      const span=wide ? Math.min(9.68,7.18*cam.aspect) : 5.37+.64*back;
      const d=cam.position.distanceTo(new T.Vector3(x,1,5.48));
      cam.fov=2*Math.atan(Math.max(span/cam.aspect,2.13)/(2*d))*180/Math.PI;
    },
    glow(c,w,h,cam) {
      c.save();
      c.globalCompositeOperation="screen";
      for (const {beacon,point} of lamps) {
        if (!beacon.visible) continue;
        point.setFromMatrixPosition(beacon.matrixWorld).project(cam);
        if (Math.abs(point.x)>1.38) continue;
        const x=w*(1+point.x)/2,y=h*(1-point.y)/2;
        const glow=(cx,cy,rx,ry,base)=>{
          c.save();
          c.translate(cx,cy);
          c.scale(rx,ry);
          const g=c.createRadialGradient(0,0,0,0,0,1);
          g.addColorStop(0,base);
          g.addColorStop(.31,"#067fff67");
          g.addColorStop(1,"#0047ff00");
          c.fillStyle=g;
          c.fillRect(-1,-1,2,2);
          c.restore();
        };
        glow(x,y,w*.157,w*.146,"#b4f7ffdc");
        glow(x,y,w*.302,w*.02,"#eefffff3");
        glow(x,h*.5+.24*w,w*.13,w*.165,"#339eff88");
      }
      c.restore();
    },
  };
}
