// Previously cached garage documents still import their labels here.
export { labels } from "./showroom.js";
import * as T from "./three.js";
import { cabinBench } from "./cabin.js";
import { engineSpec } from "./engine.js";
import { headerFor } from "./headers.js";
const tau = Math.PI * 2;
const internal = new Set([
  "interior",
  "intake",
  "engine",
  "rods", "crank", "block", "valvetrain",
  "turbo",
  "gearbox",
  "weight",
  "suspension",
  "clutch",
  "differential",
  "intercooler",
  "manifold",
  "fuel",
  "ecu",
  "nitrous",
  "launch",
  "finalDrive",
  "compressor",
]);
export function isBench(part) {
  return internal.has(part);
}

export const exposed = (k) => ["brakes", "pads", "caliper"].includes(k);
export function cameraFor(k, { L, W, height, R, axles, flare, drop, skyline }) {
  const x = W + flare(0),
    front = axles[0],
    top = height - drop;
  // Each frame describes a look-at point, visible vertical span, yaw and pitch.
  if (exposed(k))
    return [
      x,
      R,
      front + (k === "pads" ? 0.07 : 0),
      k === "pads" ? 0.48 : 0.456,
      1.32,
      0.1,
    ];
  if (internal.has(k))
    return {
      interior: [0, .315, 0, 1.50, .42, .285],
      clutch: [0, 0, 0, 0.431, 0.48, 0.23],
      differential: [0, 0, 0, 0.47, 0.57, 0.32],
      finalDrive: [0, 0, 0, 0.469, 0.73, 0.27],
      intercooler: [0, 0, 0, 0.54, 0.34, 0.15],
      manifold: [0, 0, 0, 0.497, 0.29, 0.217],
      fuel: [-0.022, 0, 0, 0.476, 0.31, 0.33],
      ecu: [0, 0, 0, 0.315, 0.51, 0.24],
      launch: [0, 0, 0, 0.322, 0.47, 0.28],
      nitrous: [0, 0, 0, 0.68, 0.42, 0.28],
      compressor: [0.315, 0.248, -0.183, 0.61, 0.32, 1.035],
      intake: [0.329, 0.251, 0.16, 0.621, 0.25, 1.04],
      engine: [0, 0.2, 0, 1.18, 0.48, 0.91],
      rods: [0, 0.2, 0, 1.18, 0.48, 0.91],
      crank: [0, 0.2, 0, 1.18, 0.48, 0.91],
      block: [0, 0.2, 0, 1.18, 0.48, 0.91],
      valvetrain: [0, 0.2, 0, 1.18, 0.48, 0.91],
      turbo: [0.32, 0.251, -0.176, 0.582, 0.33, 1.02],
      suspension: [0, 0, 0, 0.98, 0.39, 0.18],
      gearbox: [0, 0, 0, 0.77, 0.35, 0.55],
      weight: [0, 0.13, 0, 1.62, 0.62, 0.5],
    }[k];
  if (k === "tyres") return [x - 0.134, R, front, 2.56 * R, 0.58, 0.28];
  if (["wheels", "profile", "rimSize", "rim", "fenders"].includes(k))
    return [
      x - 0.05,
      R + (k === "fenders" ? 0.28 * R : 0),
      front,
      R * (k === "fenders" ? 2.92 : 2.65),
      1.39,
      0.14,
    ];
  return {
    camber: [W - 0.085, R + 0.075, front, 0.985, 0.346, 0.025],
    fitment: [W - 0.124, R + 0.051, front, 1.12, 0.56, 0.16],
    tint: [0, top - 0.221, 0, 1.84, 1.05, 0.29],
    underglow: [0, 0.395, 0, L * 1.34, 1.295, 0.118],
    headlights: [0, 0.503, L - 0.211, W * 1.51, 0.22, 0.135],
    front: [0, 0.46, L - 0.14, 1.19, 0.35, 0.15],
    splitter: [0, 0.26, L - 0.15, 0.99, 0.47, 0.12],
    rear: [0, 0.5, -L + 0.15, 1.24, 2.84, 0.18],
    diffuser: [0, 0.26, -L + 0.14, 1.04, 2.84, 0.11],
    exhaust: [0.39, 0.3, -L + 0.06, 0.56, 2.73, 0.13],
    skirts: [W, 0.26, 0, 1.37, 1.27, 0.12],
    spoiler: [0, top - 0.27, -L + 0.27, 1.23, 2.48, 0.28],
    carbonPanels: [0, top - 0.25, L * 0.3, 2.68, 0.42, 0.87],
    hood: [0, 0.79, L * 0.65, 1.45, 0.32, 0.87],
    roof: [0, top, 0, 1.67, 1.47, 1.14],
    glass: [0, top - 0.19, 0, 1.98, 1.02, 0.44],
    mirrors: [W, top * 0.73, skyline ? 0.43 : L * 0.4, 0.56, 1.93, 0.22],
    mirror: [W, top * 0.73, skyline ? 0.43 : L * 0.4, 0.56, 1.93, 0.22],
  }[k];
}
function toolkit(parent, { add, box }) {
  const block = (mat, x, y, z, w, h, d, r = 0.012) =>
    box(mat, x, y, z, w, h, d, r, parent);
  const cylinder = (mat, x, y, z, r, d, axis = "y", r2 = r, n = 48) => {
    const o = add(new T.CylinderGeometry(r, r2, d, n), mat, x, y, z, parent);
    if (axis === "x") o.rotation.z = -Math.PI / 2;
    if (axis === "z") o.rotation.x = Math.PI / 2;
    return o;
  };
  const loop = (mat, x, y, z, r, t, axis = "x") => {
    const o = add(new T.TorusGeometry(r, t, 8, 56), mat, x, y, z, parent);
    if (axis === "x") o.rotation.y = Math.PI / 2;
    if (axis === "y") o.rotation.x = Math.PI / 2;
    return o;
  };
  return { block, cylinder, loop };
}
export function brakeAssembly(parent, tools, m, rr, detail, showPads, bolts = 5) {
  // Scale the whole braking envelope to the clear bore, including the outer
  // caliper corners. Shrinking only the disc clips smaller rims and makes
  // every rotor upgrade on a 14-inch wheel look the same size.
  const assembly = new T.Group();
  const scale = Math.min(1, (rr - .017) / .218);
  assembly.scale.set(1, scale, scale);
  parent.add(assembly);
  const { block, cylinder, loop } = toolkit(assembly, tools);
  const stage = m.brakes || 0,
    pad = m.brakes || 0;
  const r = [0.141, 0.146, 0.151, 0.159, 0.168, 0.181, 0.179, 0.185][stage];
  const rotor = (k, x, r, d, n) => cylinder(k, x, 0, 0, r, d, "x", r, n);
  rotor("black", -0.023, r * 0.98, 0.026);
  rotor(stage === 7 ? "ceramic" : "disc", 0, r, 0.018, 80);
  rotor("black", 0.009, r * 0.46, 0.018);
  rotor("disc", 0.021, 0.039, 0.022);
  rotor("chrome", 0.035, 0.018, 0.014);
  const count = [1, 1, 1, 2, 3, 3, 3, 4][stage],
    reach = r * 0.88;
  const span = 0.119 + count * 0.018;
  block("caliper", 0.016, 0, reach, 0.046, span, 0.065, 0.021);
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * 0.041;
    cylinder(
      "caliper",
      0.035,
      y,
      reach - (y * y * 0.46) / r,
      0.025,
      0.023,
      "x",
    );
  }
  if (!detail) return;
  loop("chrome", 0.009, 0, 0, r - 0.002, 0.0016);
  for (let i = 0; i < count; i++) {
    const y = (i - (count - 1) / 2) * 0.041;
    cylinder("black", 0.047, y, reach, 0.017, 0.003, "x");
    cylinder("caliper", 0.049, y, reach, 0.014, 0.003, "x");
  }
  for (let i = 0; i < 6; i++)
    loop("disc", 0.009, 0, 0, r * (0.52 + i * 0.074), 0.00044);
  for (let i = 0; i < bolts; i++) {
    let y = Math.sin((i * tau) / bolts) * 0.048,
      z = Math.cos((i * tau) / bolts) * 0.048;
    cylinder("chrome", 0.03, y, z, 0.0075, 0.021, "x", 0.0075, 6);
    cylinder("black", 0.041, y, z, 0.004, 0.002, "x", 0.004, 6);
  }
  if ([1, 3, 5, 7].includes(stage)) {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 22; i++) {
        let a = (tau * i) / 22 + j * 0.073,
          rad = r * (0.62 + 0.144 * j);
        cylinder(
          "black",
          0.0093,
          Math.cos(a) * rad,
          Math.sin(a) * rad,
          0.0034,
          0.001,
          "x",
          0.0034,
          10,
        );
      }
  }
  if ([2, 4, 5, 6].includes(stage)) {
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      block(
        "black",
        0.0093,
        r * 0.756 * Math.cos(a),
        r * 0.756 * Math.sin(a),
        0.0012,
        r * 0.37,
        0.004,
        0.0006,
      ).rotation.x = a + 0.38;
    }
  }
  if (stage >= 6) {
    loop("chrome", 0.012, 0, 0, 0.08, 0.003);
    for (let i = 0; i < 12; i++)
      cylinder(
        "bronze",
        0.014,
        0.078 * Math.cos((i * tau) / 12),
        0.078 * Math.sin((i * tau) / 12),
        0.006,
        0.008,
        "x",
        0.006,
        6,
      );
  }
  for (let sign of [-1, 1]) {
    cylinder(
      "chrome",
      0.04,
      sign * (span / 2 - 0.017),
      reach,
      0.006,
      0.009,
      "x",
      0.006,
      6,
    );
    block(
      "black",
      0.042,
      sign * 0.015,
      reach + 0.023,
      0.004,
      0.007,
      0.009,
      0.001,
    );
  }
  if (showPads) {
    const friction = [
      "rubber",
      "porcelain",
      "bronze",
      "ceramic",
      "rubber",
      "bronze",
      "ceramic",
      "black",
    ][pad];
    for (const s of [-1, 1]) {
      const group = new T.Group();
      group.position.set(0.121, s * 0.072, -0.053);
      group.rotation.y = -0.26;
      parent.add(group);
      const { block: panel } = toolkit(group, tools);
      panel("black", 0, 0, 0, 0.018, 0.094, 0.189);
      panel("disc", 0.001, 0, 0, 0.014, 0.051, 0.224);
      const sections = 1 + (pad % 4);
      for (let i = 0; i < sections; i++)
        panel(
          friction,
          0.019,
          0,
          ((i - (sections - 1) / 2) * 0.172) / sections,
          0.024 + pad * 0.001,
          0.081,
          0.172 / sections - 0.005,
          0.006,
        );
    }
  }
}
// Header previews use millimetres. A parallel-transport frame keeps the round
// section continuous when a runner turns past a vertical tangent.
function runnerCurve(a, b, c, d, count = 40) {
  const points = [];
  for (let j = 0; j <= count; j++) {
    const t = j/count, u = 1-t;
    points.push(a.clone().multiplyScalar(u**3)
      .addScaledVector(b, 3*u*u*t).addScaledVector(c, 3*u*t*t)
      .addScaledVector(d, t**3));
  }
  return points;
}

function runnerLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += points[i].distanceTo(points[i-1]);
  return length;
}

function headerBench(stand, tools, id, mods) {
  const engine = engineSpec({ id, mods });
  const { shape, turbo, grade, index, source } = headerFor(id, mods.manifold, mods);
  const banks = /^[VF]/.test(engine.layout) ? 2 : 1;
  const cylinders = Number(engine.layout.slice(1)) || 4;
  const count = cylinders / banks;
  const pitch = Math.min(109, Math.max(82, 65 + 55*engine.litres/cylinders));
  const original = !mods.swap && !mods.compressor;
  const outsideDiameter = source && (
    ((id === "trx" || id === "trackhawk") && 1.875) ||
    (id === "350z" && shape === "short" && 1.75) ||
    (id === "mustang" && 1.5)
  );
  const r = outsideDiameter ? outsideDiameter*12.7 : 15.8 + (pitch-82)*.125 + grade*1.12;
  const twins = shape === "twin";
  const paired = shape === "paired" || (twins && index === 4);
  const stock = shape === "stock" || (twins && !index && mods.system !== 5);
  const cast = (stock && !(original && ["812","gt3rs"].includes(id))) ||
    shape === "cast" || (shape === "turbo" && grade <= 1);
  const modular = shape === "modular";
  const stepped = shape === "stepped";
  const long = shape === "long" || stepped || modular;
  const triple = stepped && id === "m3" && original;
  const split = banks === 1 && count === 6 && (engine.twins || (source && id === "e46"));
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const steel = (color,metalness,roughness,vertexColors = false) =>
    new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,vertexColors});
  const iron = steel(0x3e3937,.65,.54);
  const face = steel(0xabb1b8,.74,.31);
  const tube = steel(stepped ? 0xd1baa8 : !index ? 0x9d9e9f : long ? 0xd3cdc8 : 0xbfc8d4,
    long && !source ? .54 : .79,long && !source ? .34 : .22,true);
  const fittings = cast ? iron : face;
  const weld = new T.Color(0x96816e);
  const gold = new T.Color(0xd99548);
  const blue = new T.Color(0x7060a8);
  const white = new T.Color(0xffffff);

  // The weld crowns, heat tint and stepped changes in bore are part of the
  // same surface. Their positions follow distance along the centreline.
  function sweep(group, points, radius, mat, step = false) {
    const xyz = [], indices = [], colours = [];
    const total = runnerLength(points), segments = 20;
    const seams = !step ? [14,total-14] : triple ?
      [14,total*.43,total*.74,total-14] : [14,total*.57,total-14];
    let right = V(0,1,0), run = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i) run += p.distanceTo(points[i-1]);
      const direction = points[Math.min(i+1,points.length-1)].clone()
        .sub(points[Math.max(0,i-1)]).normalize();
      if (Math.abs(direction.dot(right)) > .9999) right.set(1,0,0);
      right.addScaledVector(direction,-direction.dot(right)).normalize();
      const up = direction.clone().cross(right);
      const gap = Math.min(...seams.map(d => Math.abs(run-d)));
      const base = typeof radius === "number" ? radius : radius(i/(points.length-1));
      const size = base + (step && run>seams[1] ? 2 : 0) + (step && triple && run>seams[2] ? 2 : 0);
      const colour = white.clone();
      if (mat === tube) {
        const shade = long || grade === 3 ? .9 : .48;
        colour.lerp(gold,shade*Math.max(0,1-gap/26));
        colour.lerp(blue,shade*Math.max(0,1-Math.abs(gap-6)/9));
        colour.lerp(weld,.88*Math.max(0,1-gap/3.5));
      }
      for (let j = 0; j < segments; j++) {
        const angle = j*tau/segments;
        const radiusHere = size + (mat === tube ? 1.5*Math.max(0,1-gap/5) : 0);
        const pt = p.clone().addScaledVector(right,Math.cos(angle)*radiusHere)
          .addScaledVector(up,Math.sin(angle)*radiusHere);
        xyz.push(pt.x,pt.y,pt.z);
        colours.push(colour.r,colour.g,colour.b);
        if (i) {
          const a = i*segments+j, b = i*segments+(j+1)%segments;
          indices.push(a-segments,b-segments,a, b-segments,b,a);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    if (mat === tube) geometry.setAttribute("color",new T.Float32BufferAttribute(colours,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return tools.add(geometry,mat,0,0,0,group);
  }

  function makeBank(bank) {
    const group = new T.Group();
    stand.add(group);
    const {block,cylinder,loop} = toolkit(group,tools);
    const side = banks === 1 || bank === 0 ? 1 : -1;
    const span = (count-1)*pitch;
    const xs = Array.from({length:count},(_,i) => i*pitch-span/2);
    const bolt = (x,y,z,stud = false) => {
      cylinder("black",x,y,z,8,2,"z",8,16);
      cylinder("chrome",x,y,z+2,7,2.2,"z",7,16);
      cylinder(stud ? "bronze" : "disc",x,y,z+6,6,6.5,"z",6,6);
      cylinder(stud ? "chrome" : "black",x,y,z+(stud ? 10 : 9),3,stud ? 6 : 1,"z",3,10);
    };
    // A common web joins each machined port boss and the two rows of studs.
    block(fittings,0,0,-7,span+46,48,14,5);
    for (const [i,x] of xs.entries()) {
      const boss = cylinder(fittings,x,0,-6,35,19,"z");
      boss.userData.headerPort = i+bank*count;
      cylinder("black",x,0,-16,r+1,2,"z");
      loop("chrome",x,0,-16,r+3,1.4,"z");
      if (shape !== "integrated") {
        cylinder(cast ? iron : "disc",x,0,4,r+5,9,"z");
        loop(cast ? iron : "bronze",x,0,9,r+1,2.1,"z");
      }
    }
    for (let i = 0; i <= count; i++) {
      const x = (i-count/2)*(span+60)/count;
      block(fittings,x,0,-6,26,76,17,6);
      for (const sign of [-1,1]) bolt(x,sign*26,3);
    }

    // The manifold ends at the turbine mounting face. Split-scroll outlets
    // retain the dividing wall all the way through this flange.
    function turbinePlate(x,y,z,divided = false) {
      const bore = 26 + grade*2.25;
      block(iron,x,y,z-10,117,92,22,9);
      block(face,x,y,z+1,113,88,6,3);
      for (const s of [-1,1]) for (const t of [-1,1]) bolt(x+s*43,y+t*31,z+4,true);
      if (divided) {
        for (const s of [-1,1]) {
          block("black",x+s*18,y,z+4,30,bore*1.6,5,2);
          block("rubber",x+s*18,y,z+6,24,bore*1.37,3,1);
        }
      } else {
        const throat = cylinder("black",x,y,z+4,bore,3,"z");
        const inner = loop(index ? "chrome" : iron,x,y,z+6,bore,2.4,"z");
        const outer = loop("disc",x,y,z+4,bore+5,1.3,"z");
        if (shape === "integrated") {
          const oval = [1,.99,1.07,1.13,1.23][index];
          throat.scale.x = inner.scale.x = outer.scale.x = oval;
          if (index >= 2) loop("ceramic",x,y,z+6,bore-2.6,1.2,"z").scale.x = oval;
        }
      }
    }

    if (shape === "integrated") {
      // One cast head outlet per bank. The roots are inside the head, so
      // porting changes the machined throat, without external primary pipes.
      block("ceramic",0,0,-29,span+99,137,62,12);
      block(face,0,58,-25,span+108,12,75,4);
      for (const y of [-53,-42,40,51]) block("disc",0,y,3,span+86,5,14,2);
      for (const x of xs) {
        block(face,x,0,4,51,109,22,9);
        for (const sign of [-1,1]) bolt(x,sign*42,15);
      }
      const radius = 53+grade*2;
      const casting = cylinder("disc",0,0,37,radius,64,"z",113,56);
      casting.scale.z = .57;
      for (const sign of [-1,1]) {
        const brace = block(face,sign*66,0,30,86,14,16,3);
        brace.rotation.y = sign*.68;
      }
      cylinder(iron,0,0,71,radius*.84,23,"z");
      turbinePlate(0,0,97);
      return;
    }

    function merge(x,y,z,mouth,out,depth) {
      // Radius at the entry covers the complete primary bundle.
      cylinder(fittings,x,y-depth/2,z,mouth,depth,"y",out);
      loop(cast ? iron : "bronze",x,y-1,z,mouth,2.4,"y");
      loop("disc",x,y-depth+1,z,out,2.5,"y");
    }

    function outlet(x,y,z,bore,divided) {
      if (turbo) {
        const elbow = runnerCurve(V(x,y+3,z),V(x,y-52,z),V(x,y-58,z+30),V(x,y-58,z+77),21);
        sweep(group,elbow,bore,cast ? iron : tube);
        turbinePlate(x,y-58,z+90,divided);
      } else {
        const length = modular ? 164 : long ? 106 : 57;
        cylinder(face,x,y-length/2,z,bore,length,"y",bore);
        if (modular) {
          // The HJS section unclips at both ends. The primaries retain a
          // constant bore through the merge, independent of the V-bands.
          loop(face,x,y-9,z,bore+3,4,"y");
          block("disc",x-bore-4,y-9,z,12,17,24,3);
          cylinder("chrome",x-bore-4,y-9,z+6,4,23,"z",4,6);
          cylinder("disc",x,y-32,z,bore,30,"y",53);
          cylinder(face,x,y-78,z,53,64);
          cylinder("disc",x,y-125,z,53,30,"y",bore);
          for (const y0 of [46,111]) loop("chrome",x,y-y0,z,53,2,"y");
        }
        for (const end of [8,length-6]) loop("chrome",x,y-end,z,bore+1,2.6,"y");
        cylinder("black",x,y-length-1,z,bore-2,2,"y");
        // Weld-on sensor boss and a blanking plug.
        const boss = z+(modular ? 53 : bore);
        cylinder("bronze",x,y-length*.41,boss+2,9.5,14,"z",9.5,16);
        cylinder("disc",x,y-length*.41,boss+11,9,6,"z",9,6);
        loop(face,x,y-length+6,z,bore+3,4,"y");
        block("disc",x+bore+4,y-length+5,z,12,17,24,3);
      }
    }

    function primary(path,radius,number) {
      const mesh = sweep(group,path,radius,cast ? iron : tube,stepped);
      mesh.userData.headerRunner = {
        port:number+bank*count, lengthMm:runnerLength(path), shape,
      };
    }

    // Each bank of a twin-turbo vee feeds its own turbo. An inline-six
    // with two turbines splits at the head into two three-port manifolds.
    for (let root = 0; root < count; root += split ? count/2 : count) {
      const ports = xs.slice(root,root+(split ? count/2 : count));
      const centre = (ports[0]+ports.at(-1))/2;
      if (id === "v12vantage" && stock && original) {
        // The production Aston uses three paired branches, then two
        // secondaries and a single outlet on each bank.
        for (let i = 0; i < 6; i++) {
          const x = ports[i], j = Math.floor(i/2)-1;
          const socket = j*131 + (i%2 ? 24 : -24);
          primary(runnerCurve(V(x,0,4),V(x,0,114),V(socket,-48,118),V(socket,-123,118)),r+3,i);
        }
        for (const x of [-131,0,131]) merge(x,-123,118,47,25,38);
        for (const [start,end] of [[-131,-88],[0,-32]]) {
          sweep(group,runnerCurve(V(start,-160,118),V(start,-192,118),
            V(end,-192,118),V(end,-234,118)),25,iron);
        }
        merge(-60,-234,118,54,29,41);
        for (const [start,y,end] of [[-60,-274,-33],[131,-160,33]]) {
          sweep(group,runnerCurve(V(start,y,118),V(start,y-58,118),
            V(end,-266,118),V(end,-344,118)),start>0 ? 25 : 29,iron);
        }
        merge(0,-344,118,64,37,52);
        outlet(0,-396,118,37,false);
        continue;
      }
      if ((stock && cast) || shape === "cast") {
        for (const [i,x] of ports.entries()) {
          primary(runnerCurve(V(x,0,4),V(x,0,61),V(x,-27,71),V(x,-58,71),19),r+4,root+i);
        }
        cylinder(iron,centre,-55,71,31,ports.at(-1)-ports[0],"x");
        for (const x of [ports[0],ports.at(-1)]) {
          tools.add(new T.SphereGeometry(31,24,16),iron,x,-55,71,group);
          loop(iron,x,-55,71,31,2.5,"x");
        }
        for (const x of ports) {
          const gusset = block(iron,x,-12,53,10,22,77,4);
          gusset.rotation.x = .35;
        }
        for (const sign of [-1,1]) {
          const x = centre + sign*(ports.length-1)*pitch*.36;
          cylinder(iron,x,-55,101,11,11,"z");
          cylinder("disc",x,-55,110,7,8,"z",7,6);
        }
        if (shape === "cast") {
          // A cast-in turbine is shown as a volute and wheel, not a loose
          // turbo adapter. The flow area changes with the machined outlet.
          const wheel = 29+grade*2;
          const cy = -106;
          const scroll = Array.from({length:58},(_,j) => {
            const t = j/57, a = (1.14*t+.19)*tau;
            const radius = wheel+26-t*23;
            return V(centre+radius*Math.cos(a),cy+radius*Math.sin(a),93+t*7);
          });
          sweep(group,scroll,t => 29-14*t,iron);
          cylinder(iron,centre,cy,99,wheel+16,51,"z");
          cylinder(face,centre,cy,126,wheel+12,9,"z");
          cylinder("black",centre,cy,131,wheel,3,"z");
          loop(index ? "chrome" : "disc",centre,cy,132,wheel+3,2.4,"z");
          // Swept turbine vanes recede from the hub into the throat.
          for (let i=0;i<11;i++) {
            const a = i*tau/11;
            const vane = block(index ? face : "ceramic",centre+wheel*.52*Math.cos(a),
              cy+wheel*.52*Math.sin(a),135,wheel*.81,6,7,1.5);
            vane.rotation.z = a+.29;
            vane.rotateX(.53);
          }
          cylinder("bronze",centre,cy,137,8,10,"z",8,6);
        } else outlet(centre,-65,71,32,false);
        continue;
      }

      const equal = shape === "equal" || (twins && index === 2);
      const depth = long ? 355 : paired ? 171 : equal ? 185+grade*27 :
        cast ? count>=5 ? 178 : 127 : turbo ? 103+grade*52 : 151;
      const cx = centre + (split || paired ? 0 : side*(long ? 74 : equal ? 0 : 27));
      const cz = long ? 181 : paired ? 141 : equal ? 152 : cast ? 91 : turbo ? 122 : 108;

      // Group the outer and inner four-cylinder primaries separately. Other
      // divided arrangements group consecutive ports on the same bank.
      const divided = paired && !split;
      const jobs = ports.map((x,i) => ({x,number:root+i}));
      const groups = divided ? [0,1].map(g => jobs.filter((_,i) =>
        (jobs.length === 4 ? +(i===1 || i===2) : +(i>=Math.ceil(jobs.length/2))) === g)) : [jobs];
      for (const [g,entries] of groups.entries()) {
        if (!entries.length) continue;
        const pair = g ? 1 : -1;
        const across = divided && ports.length !== 4;
        const x = cx + (across ? pair*84 : 0);
        const z = cz + (divided && !across ? pair*64 : 0);
        const n = entries.length;
        const endRadius = r+(triple ? 4 : stepped ? 2 : 0);
        const orbit = n === 1 ? 0 : (endRadius + (n>=5 ? 8 : 3.5))/Math.sin(Math.PI/n);
        // Sort the sockets across the cone so the branches can fan in
        // without crossing, keeping one bore per cylinder up to the merge.
        const sockets = Array.from({length:n},(_,i) => {
          const theta = tau*i/n+(n%2 ? Math.PI/2 : 0)+(n===5 && equal ? Math.PI/5 : 0);
          return V(x+orbit*Math.cos(theta),-depth,z+orbit*Math.sin(theta));
        }).sort((a,b) => {
          if (Math.abs(a.x-b.x)>.01) return a.x-b.x;
          return n === 6 && equal && a.x < cx ? b.z-a.z : a.z-b.z;
        });
        const curves = entries.map(({x},i) => {
          const end = sockets[i];
          const front = equal && n===6 ? z*1.42 : Math.max(end.z+32,z*1.35);
          return extra => runnerCurve(V(x,0,4),V(x,0,front+extra),
            V(end.x,end.y*.38,end.z+.25*extra),end,48);
        });
        // Solve against actual swept arc length. Inner branches take a
        // wider forward bend to match the longest centreline in this bank.
        const target = equal ? Math.max(...curves.map(fn => runnerLength(fn(0)))) : 0;
        for (const [i,curve] of curves.entries()) {
          let lo = 0, hi = 290;
          if (equal) for (let j=0;j<14;j++) {
            const m = (lo+hi)/2;
            if (runnerLength(curve(m)) < target) lo = m;
            else hi = m;
          }
          primary(curve(lo),r,entries[i].number);
        }
        const throat = divided ? 25 : 33+grade*1.3;
        const taper = divided ? 45 : 58+orbit*.45;
        merge(x,-depth,z,orbit+endRadius+2,throat,taper);
        if (divided) {
          const y = -depth-taper;
          const x1 = cx + (across ? pair*26 : 0);
          const z1 = cz + (across ? 0 : pair*26);
          sweep(group,runnerCurve(V(x,y+2,z),V(x,y-52,z),V(x1,y-49,z1),
            V(x1,y-98,z1),21),throat,tube);
        } else outlet(x,-depth-taper,z,throat,false);
      }
      if (divided) {
        merge(cx,-depth-143,cz,53,36,48);
        outlet(cx,-depth-191,cz,36,true);
      }
    }
  }

  for (let i=0;i<banks;i++) makeBank(i);
  // Centre each assembly after building it, including long collector tails.
  // This keeps the whole matched pair visible on a portrait phone.
  const bounds = group => {
    group.updateMatrixWorld(true);
    const min = V(Infinity,Infinity,Infinity), max = V(-Infinity,-Infinity,-Infinity);
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      min.min(box.min);
      max.max(box.max);
    });
    return {min,max};
  };
  if (banks === 2) {
    const left = stand.children[0], right = stand.children[1];
    left.position.x = -bounds(left).max.x-23;
    right.position.x = 23-bounds(right).min.x;
  }
  const {min,max} = bounds(stand);
  const size = max.clone().sub(min);
  const scale = Math.min(.623/size.x,.375/size.y,.478/size.z);
  stand.scale.setScalar(scale);
  stand.position.copy(min.add(max)).multiplyScalar(-.5*scale);
}

// Standalone workshop views, with a shared metric scale and keyed stages.
// Distances are in metres. Only the selected component is built.
function extraBench(stand, tools, k, n, id, mods) {
  const { block, cylinder, loop } = toolkit(stand, tools);
  const accent = ["disc", "anodised", "red", "bronze"][n];
  const arc = (count, fn) => {
    for (let i = 0; i < count; i++) {
      const angle = (tau * i) / count;
      fn(Math.cos(angle), Math.sin(angle), angle, i);
    }
  };
  if (k === "clutch") {
    const count = Math.max(1, n);
    cylinder("disc", 0, 0, -0.095, 0.171, 0.035, "z");
    arc(
      46,
      (x, y, a) =>
        (block(
          "disc",
          x * 0.174,
          y * 0.174,
          -0.095,
          0.009,
          0.012,
          0.032,
          0.001,
        ).rotation.z = a),
    );
    for (let i = 0; i < count; i++) {
      const z = -0.054 + i * 0.043;
      cylinder(i % 2 ? "disc" : "black", 0, 0, z, 0.14, 0.018, "z");
      arc(n === 1 ? 6 : 10, (x, y, a) => {
        block(
          n === 3 ? "ceramic" : n ? "bronze" : "rubber",
          x * 0.107,
          y * 0.107,
          z + 0.013,
          0.047,
          0.053,
          0.01,
          0.003,
        ).rotation.z = a;
      });
    }
    const z = -0.054 + count * 0.043;
    loop(accent, 0, 0, z, 0.131, 0.022, "z");
    arc(16, (x, y, a, i) => {
      const plate = block(
        "disc",
        x * 0.07,
        y * 0.07,
        z + 0.012,
        0.09,
        0.014,
        0.007,
        0.002,
      );
      plate.rotation.order = "ZYX";
      plate.rotation.z = a;
      plate.rotation.y = 0.24;
      if (i % 2 === 0)
        cylinder(
          "chrome",
          x * 0.132,
          y * 0.132,
          z + 0.021,
          0.007,
          0.012,
          "z",
          0.007,
          6,
        );
    });
    cylinder("bronze", 0, 0, z + 0.016, 0.034, 0.064, "z");
    cylinder("black", 0, 0, z + 0.049, 0.022, 0.004, "z");
    return true;
  }
  if (k === "differential" || k === "finalDrive") {
    const ratio = k === "finalDrive" ? [1, 0.94, 1.06, 1.12][n] : 1;
    const teeth = Math.round(36 * ratio);
    const radius = 0.121 * ratio;
    cylinder("chrome", 0, 0, 0, 0.026, 0.64, "x");
    cylinder("black", -0.08, 0, 0, radius, 0.046, "x");
    arc(teeth, (y, z, a) => {
      const tooth = block(
        "disc",
        -0.08,
        y * radius,
        z * radius,
        0.048,
        0.026,
        0.011,
        0.002,
      );
      tooth.rotation.order = "XYZ";
      tooth.rotation.x = a;
      tooth.rotation.y = 0.32;
    });
    const count = k === "differential" ? 2 + n : 2;
    for (const sign of [-1, 1]) {
      cylinder(accent, sign * 0.146, 0, 0, 0.072, 0.095, "x", 0.05);
      loop("disc", sign * 0.191, 0, 0, 0.048, 0.008);
      cylinder("chrome", sign * 0.206, 0, 0, 0.042, 0.02, "x");
      arc(6, (y, z) =>
        cylinder(
          "black",
          sign * 0.183,
          y * 0.052,
          z * 0.052,
          0.006,
          0.025,
          "x",
          0.006,
          6,
        ),
      );
    }
    cylinder("disc", 0.035, 0, 0, 0.048, 0.138, "x");
    arc(count * 2, (y, z, a) => {
      cylinder(
        "bronze",
        0.025,
        y * 0.062,
        z * 0.062,
        0.017,
        0.117,
        "x",
        0.021,
        8,
      );
      if (n > 1)
        block(
          accent,
          0.025,
          y * 0.086,
          z * 0.086,
          0.123,
          0.013,
          0.014,
          0.002,
        ).rotation.x = a;
    });
    return true;
  }
  if (k === "intercooler") {
    const w = 0.36 + n * 0.065,
      h = 0.156 + n * 0.037;
    block("black", 0, 0, 0, w, h, 0.077);
    for (let i = 0; i < 16 + 4 * n; i++)
      block(
        "disc",
        0,
        h * ((i + 0.5) / (16 + 4 * n) - 0.5),
        0.042,
        w,
        0.0045,
        0.01,
        0.001,
      );
    for (let i = -4; i <= 4; i++)
      block("chrome", (w * i) / 9, 0, 0.047, 0.003, h, 0.003, 0.001);
    for (const s of [-1, 1]) {
      block(accent, s * (w / 2 + 0.023), 0, 0, 0.064, h, 0.091, 0.021);
      cylinder("disc", s * (w / 2 + 0.081), -h * 0.23, 0, 0.039, 0.087, "x");
      cylinder(
        n ? "anodised" : "rubber",
        s * (w / 2 + 0.117),
        -h * 0.23,
        0,
        0.042,
        0.049,
        "x",
      );
      cylinder("black", s * (w / 2 + 0.142), -h * 0.23, 0, 0.031, 0.002, "x");
      for (const a of [0.104, 0.134])
        loop("chrome", s * (w / 2 + a), -h * 0.23, 0, 0.043, 0.003);
      if (n === 3)
        cylinder("bronze", s * (w / 2 + 0.024), h / 2, 0, 0.015, 0.058);
    }
    return true;
  }
  if (k === "manifold") {
    headerBench(stand, tools, id, mods);
    return true;
  }
  if (k === "fuel") {
    const { layout } = engineSpec({ id, mods });
    const count = Number(layout.slice(1)) / (/^[VF]/.test(layout) ? 2 : 1);
    const pitch = 0.514 / count;
    cylinder(accent, 0, 0.076, 0, 0.027, 0.568, "x", 0.027, 8);
    for (let i = 0; i < count; i++) {
      const x = pitch * (i - (count - 1) / 2);
      cylinder("black", x, 0.038, 0, 0.021, 0.05);
      cylinder("disc", x, -0.024, 0, 0.016 + 0.002 * n, 0.104);
      cylinder("bronze", x, -0.083, 0, 0.008, 0.037);
      block(accent, x, -0.008, 0.021, 0.032, 0.047, 0.053, 0.007);
      loop("rubber", x, -0.055, 0, 0.018 + n * 0.002, 0.003, "y");
    }
    if (n === 3) {
      cylinder("chrome", -0.33, 0, 0, 0.037, 0.164);
      cylinder("black", -0.33, 0.069, 0, 0.039, 0.04);
      cylinder("bronze", -0.303, 0.076, 0, 0.016, 0.047, "x", 0.016, 6);
    }
    return true;
  }
  if (k === "ecu" || k === "launch") {
    const w = k === "ecu" ? 0.36 : 0.225;
    block("black", 0, 0, -0.022, w, 0.237, 0.061, 0.017);
    block(accent, 0, 0, 0.007, w - 0.008, 0.228, 0.019, 0.008);
    for (let i = 0; i < 12; i++)
      block(
        "disc",
        -0.44 * w + i * 0.08 * w,
        0.043,
        0.02,
        0.006,
        0.108,
        0.014,
        0.002,
      );
    const sockets = 2 + n;
    for (let i = 0; i < sockets; i++) {
      const x = ((i + 0.5 - sockets / 2) * w) / sockets;
      block(
        "rubber",
        x,
        -0.065,
        0.038,
        (w / sockets) * 0.88,
        0.051,
        0.047,
        0.005,
      );
      for (let j = -2; j <= 2; j++)
        cylinder(
          "bronze",
          x + j * 0.009,
          -0.065,
          0.066,
          0.0028,
          0.012,
          "z",
          0.0028,
          6,
        );
    }
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        cylinder(
          "chrome",
          x * (w / 2 - 0.013),
          y * 0.104,
          0.02,
          0.006,
          0.009,
          "z",
          0.006,
          6,
        );
    return true;
  }
  if (k === "nitrous") {
    block("black", 0, -0.26, 0, 0.57, 0.03, 0.32);
    for (const x of [-0.198, 0.198])
      block("disc", x, -0.239, 0, 0.037, 0.024, 0.25);
    if (!n) {
      for (const y of [-0.08, 0.08])
        block("disc", 0, -0.227, y, 0.437, 0.016, 0.03);
      return true;
    }
    for (const x of n === 3 ? [-0.123, 0.123] : [0]) {
      const r = n === 1 ? 0.082 : 0.099;
      cylinder("anodised", x, -0.057, 0, r, 0.362);
      cylinder("anodised", x, 0.154, 0, 0.049, 0.063, "y", r);
      for (const y of [-0.167, 0.065]) loop("chrome", x, y, 0, r, 0.008, "y");
      cylinder("porcelain", x, -0.047, 0, r + 0.001, 0.118);
      for (const y of [-0.111, 0.017])
        loop("red", x, y, 0, r + 0.002, 0.004, "y");
      cylinder("bronze", x, 0.196, 0, 0.022, 0.061, "y", 0.022, 6);
      cylinder("red", x, 0.239, 0, 0.042, 0.018, "y", 0.042, 10);
      cylinder("chrome", x, 0.202, 0.043, 0.034, 0.041, "z");
      cylinder("porcelain", x, 0.202, 0.065, 0.028, 0.002, "z");
      block(
        "red",
        x + 0.005,
        0.21,
        0.067,
        0.002,
        0.021,
        0.003,
        0.001,
      ).rotation.z = -0.63;
    }
    return true;
  }
  return false;
}

export function bench(scene, tools, config) {
  if (config.focus === "interior") return cabinBench(scene, tools, config);
  const { focus: k, mods: m, id } = config;
  const stand = new T.Group();
  scene.add(stand);
  const { block, cylinder, loop } = toolkit(stand, tools);
  const n = m[k] || 0;
  if (extraBench(stand, tools, k, n, id, m)) return;
  if (k === "suspension") {
    cylinder("disc", 0, -0.166, 0, 0.046, 0.422);
    cylinder("chrome", 0, 0.143, 0, 0.022, 0.449);
    for (const y of [-0.355, -0.129, 0.303 - n * 0.009, 0.355])
      cylinder("black", 0, y, 0, 0.113, 0.033);
    loop("disc", 0, -0.39, 0, 0.049, 0.017, "z");
    if (n === 6)
      for (let j = 0; j < 4; j++)
        cylinder("rubber", 0, -0.066 + j * 0.083, 0, 0.114, 0.074, "y", 0.101);
    else {
      const turns = 6 + n * 0.59;
      const points = Array.from({ length: 160 }, (_, i) => {
        const t = i / 159,
          a = t * turns * tau;
        return new T.Vector3(
          0.091 * Math.sin(a),
          -0.113 + t * (0.401 - 0.009 * n),
          0.091 * Math.cos(a),
        );
      });
      // One continuous helical surface keeps the spring to one draw call.
      const xyz = [],
        indices = [];
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        for (let j = 0; j < 10; j++) {
          const q = (j * tau) / 10;
          const radial = 1 + (0.011 * Math.cos(q)) / 0.091;
          xyz.push(p.x * radial, p.y + 0.011 * Math.sin(q), p.z * radial);
          const a = i * 10 + j,
            b = i * 10 + ((j + 1) % 10);
          if (i > 0) indices.push(a, b, a - 10, b, b - 10, a - 10);
        }
      }
      const helix = new T.BufferGeometry();
      helix.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      helix.setIndex(indices);
      helix.computeVertexNormals();
      tools.add(
        helix,
        n > 2 ? "anodised" : n ? "red" : "black",
        0,
        0,
        0,
        stand,
      );
    }
    if (n > 2)
      for (let i = 0; i < 3; i++)
        cylinder("bronze", 0, -0.164 - i * 0.023, 0, 0.074, 0.018);
    return;
  }
  if (k === "gearbox") {
    for (const y of [-0.094, 0.097])
      cylinder("chrome", 0, y, 0, 0.042, 1.18, "x");
    for (let i = 0; i < 5 + (n >= 3); i++) {
      let x = -0.43 + i * 0.167;
      for (const s of [-1, 1]) {
        const radius = 0.088 + s * (i - 2) * (0.012 - n * 0.0013),
          teeth = 12 + i * 2 + n;
        cylinder(
          i === n ? "bronze" : "disc",
          x,
          s * 0.095,
          0,
          radius,
          0.093,
          "x",
        );
        cylinder("bronze", x + 0.055, s * 0.095, 0, 0.062, 0.018, "x");
        for (let j = 0; j < teeth; j++) {
          let a = (tau * j) / teeth + (s < 0 ? Math.PI / teeth : 0);
          block(
            "disc",
            x,
            s * 0.095 + radius * Math.cos(a),
            radius * Math.sin(a),
            0.091,
            0.014,
            0.016,
            0.002,
          ).rotation.x = a;
        }
      }
    }
    return;
  }
  if (k === "weight") {
    block("body", 0, -0.26, 0, 1.44, 0.12, 1.09);
    for (const s of [-1, 1]) {
      const x = s * 0.335;
      if (!n || s === 1) {
        block("rubber", x, -0.1, 0, 0.5, 0.18, 0.55, 0.065);
        block(
          n ? "black" : "rubber",
          x,
          0.23,
          -0.22,
          0.49,
          0.812,
          0.148,
          0.072,
        ).rotation.x = -0.13;
        if (n)
          for (const a of [-1, 1])
            block(
              "red",
              x + a * 0.117,
              0.294,
              -0.12,
              0.043,
              0.53,
              0.027,
            ).rotation.x = -0.13;
      }
      if (n > 1)
        block("disc", s * 0.62, 0.178, -0.33, 0.052, 0.95, 0.052).rotation.z =
          s * 0.14;
      if (n === 3)
        block("disc", 0, 0.22, -0.46, 0.056, 1.39, 0.056).rotation.z = s * 0.96;
    }
    return;
  }
  // Raised bonnet and stamped inner frame for all engine inspections.
  const bonnet = new T.Group();
  bonnet.position.set(0, 0.269, -0.55);
  bonnet.rotation.x = -1.28;
  stand.add(bonnet);
  const lid = toolkit(bonnet, tools).block;
  lid("hood", 0, 0.022, 0.51, 1.49, 0.025, 1.035, 0.012);
  lid("rubber", 0, 0, 0.51, 1.31, 0.024, 0.862);
  for (const sign of [-1, 1]) {
    lid("body", sign * 0.342, -0.027, 0.51, 0.047, 0.024, 0.981).rotation.y =
      sign * 0.602;
    lid("body", sign * 0.676, -0.012, 0.51, 0.044, 0.032, 0.966);
    cylinder("chrome", sign * 0.688, 0.464, -0.341, 0.007, 0.62).rotation.x =
      -0.41;
  }
  lid("body", 0, -0.019, 0.93, 1.357, 0.032, 0.046);
  // Open engine bay study. The filter remains visible with its airbox cover removed.
  block("black", 0, 0, 0, 1.61, 0.12, 1.08, 0.045);
  for (let s of [-1, 1]) {
    block("body", s * 0.744, 0.121, 0, 0.15, 0.29, 1.1, 0.043);
    cylinder("body", s * 0.615, 0.189, -0.28, 0.139, 0.23);
    cylinder("disc", s * 0.615, 0.319, -0.28, 0.076, 0.034);
    for (let j = 0; j < 3; j++)
      cylinder(
        "chrome",
        s * 0.615 + 0.055 * Math.sin((tau * j) / 3),
        0.343,
        -0.28 + 0.055 * Math.cos((tau * j) / 3),
        0.011,
        0.023,
        "y",
        0.011,
        6,
      );
    block("body", 0, 0.128, s * 0.52, 1.51, 0.17, 0.046);
  }
  block("black", 0, 0.235, 0.459, 1.21, 0.106, 0.092);
  for (let j = 0; j < 35; j++)
    block("disc", -0.56 + j * 0.033, 0.289, 0.459, 0.012, 0.008, 0.07, 0.002);
  // These are mechanical cutaways, not factory engine scans. Bank count,
  // cylinder count, placement and induction follow the selected car.
  const engine = m.engine || 0,
    turbo = m.turbo || 0;
  const is = (...ids) => ids.includes(id);
  const { layout, blower: supercharger, turbo: boosted, twins } = engineSpec({ id, mods: m });
  const flat = layout.startsWith("F");
  const vee = layout.startsWith("V") || flat;
  const cylinders = Number(layout.slice(1));
  const transverse = (layout === "I4" && id !== "mgb") || layout === "I5" || id === "406";
  const core = new T.Group();
  stand.add(core);
  core.position.set(-0.179, 0.195, -0.006);
  if (transverse) core.rotation.y = Math.PI / 2;
  const { block: part, cylinder: bore, loop: bead } = toolkit(core, tools);
  const len = layout === "I6" || cylinders >= 10 ? 0.747 : cylinders === 8 || layout === "I5" ? 0.656 : 0.551;
  const wide = vee ? 0.562 : 0.391;
  const count = vee ? cylinders / 2 : cylinders;
  const colour =
    engine >= 5
      ? "bronze"
      : engine >= 2
        ? "anodised"
        : is("r33", "corvette")
          ? "filter"
          : is("mgb", "350z", "e46", "tt")
            ? "disc"
            : "black";
  part("disc", 0, -0.033, 0, wide, 0.242, len, 0.043);
  part("ceramic", 0, -0.119, 0, wide + 0.022, 0.074, len + 0.025, 0.03);
  const pos = (j) => ((j + 0.5) / count - 0.5) * (len - 0.052);
  const span = flat ? 0.249 : vee ? 0.208 : 0.103;
  for (const side of [-1, 1]) {
    const x = span * side;
    if (flat) {
      part("rubber", x, 0, 0, 0.052, 0.21, len - 0.016, 0.019);
      part(colour, x + side * 0.046, 0, 0, 0.039, 0.19, len - 0.029, 0.016);
      for (let j = 0; j < count; j++) {
        const z = pos(j);
        bore("chrome", side * 0.164, 0.131, z, 0.032, 0.173, "x");
        bore("black", side * 0.251, 0.108, z, 0.032, 0.053, "y");
        bore("chrome", side * 0.254, 0.138, z, 0.011, 0.011, "y", 0.011, 6);
      }
      continue;
    }
    part("rubber", x, 0.086, 0, 0.201, 0.063, len - 0.016, 0.023).rotation.z =
      vee ? -side * 0.36 : 0;
    part(colour, x, 0.139, 0, 0.185, 0.113, len - 0.029, 0.036).rotation.z = vee
      ? -side * 0.36
      : 0;
    for (let j = 0; j < count; j++) {
      const z = pos(j);
      bore(
        "chrome",
        x + side * 0.047,
        0.195 - (vee ? 0.018 : 0),
        z,
        0.009,
        0.012,
        "y",
        0.009,
        6,
      );
      if (vee) {
        part("rubber", x - side * 0.047, 0.214, z, 0.048, 0.033, 0.051, 0.012);
        bore("chrome", side * 0.102, 0.173, z, 0.033, 0.122, "x");
      }
    }
    part(
      engine > 1 ? "chrome" : "ceramic",
      x,
      0.196,
      0,
      0.012,
      0.009,
      len - 0.118,
      0.004,
    );
  }
  if (vee) {
    part(
      engine > 2 ? "chrome" : "ceramic",
      0,
      0.188,
      0,
      0.148,
      0.121,
      len - 0.103,
      0.052,
    );
    for (let j = 0; j < count; j++) {
      part(
        engine > 3 ? "anodised" : "disc",
        0,
        0.246,
        pos(j),
        0.166,
        0.018,
        0.023,
        0.007,
      );
    }
  } else {
    part("rubber", 0, 0.174, 0, 0.078, 0.042, len - 0.081);
    for (let j = 0; j < count; j++)
      part("ceramic", 0, 0.197, pos(j), 0.054, 0.022, 0.041, 0.007);
    if (id === "mgb") {
      bore("chrome", 0, 0.222, -0.096, 0.081, 0.036);
      bore("black", 0, 0.247, -0.096, 0.023, 0.021);
    }
  }
  bore("black", -span, 0.212, -len * 0.326, 0.036, 0.039);
  bead("chrome", -span, 0.231, -len * 0.326, 0.029, 0.002, "y");
  part("amber", -span, 0.233, -len * 0.326, 0.035, 0.006, 0.008, 0.002);
  for (const x of [-0.093, 0.087]) {
    bore("black", x, 0.012, len * 0.5, 0.078, 0.043, "z");
    bead("disc", x, 0.012, len * 0.5 + 0.024, 0.054, 0.008, "z");
    bore("chrome", x, 0.012, len * 0.5 + 0.024, 0.013, 0.014, "z", 0.013, 6);
  }
  if (engine) {
    const rail = engine >= 4 ? "bronze" : "disc";
    part(rail, 0, 0.087, -len * 0.5 - 0.017, wide * 0.89, 0.073, 0.058, 0.013);
    for (let j = 0; j < engine; j++) {
      const dx = (j - 0.5 * (engine - 1)) * 0.052;
      part(
        engine === 1 ? "amber" : "anodised",
        dx,
        0.131,
        -len * 0.5 - 0.017,
        0.025,
        0.032,
        0.041,
        0.004,
      );
    }
    if (engine >= 3) {
      bore("disc", 0, 0.27, 0.128, 0.014, 0.78, "x");
      for (const s of [-1, 1]) {
        bore("bronze", s * 0.345, 0.27, 0.128, 0.021, 0.051, "x");
        bore("rubber", s * 0.371, 0.159, 0.128, 0.022, 0.242);
      }
    }
  }
  // Extra long-block hardware displays visibly in this illustrative bench.
  if (m.block) {
    part(m.block===3?"bronze":"anodised",0,-.064,0,wide+.048,.088,len*.91,.022);
    for (const s of [-1,1]) for (let j=0;j<count;j++)
      bore("chrome",s*wide*.47,.06,pos(j),.011,.11,"y",.011,6);
  }
  if (m.valvetrain) for (const s of vee ? [-1,1] : [1]) for (let j=0;j<count;j++) {
    const x=s*span;
    bore(m.valvetrain===3?"bronze":"chrome",x,.227,pos(j),.024,.026,"y",.024,12);
  }
  if (m.rods || m.crank) {
    bore(m.crank===3?"bronze":"chrome",0,-.115,0,.023,len*.9,"z");
    for (let j=0;j<count;j++) {
      const z=pos(j);
      bore(m.crank>=2?"anodised":"disc",0,-.115,z,.038,.037,"z");
      if(m.rods) part(m.rods===3?"bronze":"chrome",wide*.41,-.054,z,.025,.129,.027,.006).rotation.z=.22;
    }
  }
  // Coolant reservoir and wiring occupy the free corner of the cutaway.
  block("ceramic", -0.581, 0.154, 0.27, 0.159, 0.174, 0.23, 0.025);
  block("black", -0.581, 0.246, 0.27, 0.17, 0.038, 0.241, 0.012);
  for (const s of [-1, 1]) {
    cylinder(
      s < 0 ? "filter" : "disc",
      -0.581,
      0.277,
      0.27 + s * 0.081,
      0.022,
      0.031,
    );
    cylinder(
      "chrome",
      -0.581,
      0.294,
      0.27 + s * 0.081,
      0.011,
      0.01,
      "y",
      0.011,
      6,
    );
  }
  block("porcelain", 0.579, 0.148, 0.256, 0.103, 0.161, 0.161, 0.026);
  cylinder("anodised", 0.579, 0.24, 0.256, 0.041, 0.029);
  cylinder("disc", 0.189, 0.183, -0.243, 0.05, 0.419, "x");
  if (supercharger) {
    block("disc", 0.321, 0.213, -0.211, 0.298, 0.15, 0.323, 0.038);
    for (let j = 0; j < 2; j++) {
      const x = 0.26 + j * 0.116;
      cylinder("chrome", x, 0.27, -0.22, 0.078, 0.312, "z");
      const pulley = 0.056 - turbo * 0.0026;
      cylinder(turbo ? "anodised" : "black", x, 0.27, -0.048, pulley, 0.032, "z");
      loop(turbo >= 5 ? "chrome" : "bronze", x, 0.27, -0.031, pulley - 0.015, 0.006, "z");
      cylinder("chrome", x, 0.27, -0.023, 0.012, 0.023, "z", 0.012, 6);
    }
    for (let j = 0; j < 7; j++)
      block(
        "disc",
        0.317,
        0.343,
        -0.351 + j * 0.043,
        0.201,
        0.018,
        0.02,
        0.007,
      );
  } else if (boosted) {
    for (let i = 0; i < (twins ? 2 : 1); i++) {
      const x = twins ? 0.227 + i * 0.222 : 0.337;
      const r = twins ? 0.071 + turbo * 0.0012 :
        (m.compressor === 1 ? 0.112 : 0.098) + turbo * 0.005;
      const z = -0.228;
      cylinder("ceramic", x, 0.179, z, r + 0.016, 0.121);
      loop(
        turbo === 6 ? "bronze" : m.compressor === 1 ? "anodised" : "disc",
        x,
        0.251,
        z,
        r,
        0.032,
        "y",
      );
      loop("chrome", x, 0.271, z, r - 0.023, 0.007, "y");
      cylinder("black", x, 0.248, z, r * 0.802, 0.043);
      for (let j = 0; j < 10 + turbo; j++) {
        const a = (tau * j) / (10 + turbo);
        block(
          "chrome",
          x + Math.cos(a) * r * 0.398,
          0.274,
          z + Math.sin(a) * r * 0.398,
          r * 0.655,
          0.021,
          0.008,
          0.003,
        ).rotation.y = -a + 0.49;
      }
      cylinder("chrome", x, 0.291, z, 0.018, 0.028);
      cylinder("bronze", x, 0.308, z, 0.009, 0.014, "y", 0.009, 6);
      cylinder("disc", x - 0.6 * r, 0.232, z + 0.093, r * 0.365, 0.195, "z");
      cylinder(
        turbo >= 2 ? "anodised" : "rubber",
        x - 0.6 * r,
        0.232,
        z + 0.185,
        r * 0.391,
        0.046,
        "z",
      );
    }
  } else {
    const n = vee ? count : Math.min(6, cylinders);
    for (let i = 0; i < n; i++) {
      const x = 0.169 + 0.306 * ((i + 0.5) / n);
      const r = Math.min(0.045, 0.138 / n) + turbo * 0.003;
      cylinder(
        turbo === 2 ? "bronze" : "disc",
        x,
        0.223,
        -0.242,
        r,
        0.239,
        "z",
      );
      loop("chrome", x, 0.223, -0.116, r, 0.006, "z");
    }
    cylinder(
      turbo === 1 ? "anodised" : "black",
      0.314,
      0.218,
      -0.128,
      0.052,
      0.361,
      "x",
    );
    if (turbo === 3) {
      cylinder("anodised", 0.314, 0.304, -0.214, 0.018, 0.353, "x");
      for (let i = 0; i < n; i++)
        cylinder(
          "bronze",
          0.169 + 0.306 * ((i + 0.5) / n),
          0.27,
          -0.214,
          0.015,
          0.074,
        );
    }
  }
  cylinder(
    turbo > 4 ? "anodised" : "rubber",
    0.343,
    0.259,
    -0.025,
    0.057,
    0.246,
    "z",
  );
  for (let i = 0; i < 5; i++)
    cylinder("chrome", 0.343, 0.259, -0.072 + i * 0.031, 0.061, 0.009, "z");
  const f = m.intake || 0;
  if (f === 2 || f === 4) {
    cylinder("anodised", 0.343, 0.259, 0.116, 0.092, 0.066, "z");
    cylinder("red", 0.343, 0.259, 0.234, 0.132, 0.192, "z", 0.081);
    for (let j = 0; j < 48; j++) {
      let a = (tau * j) / 48;
      let rib = cylinder(
        "red",
        0.343 + 0.109 * Math.cos(a),
        0.259 + 0.109 * Math.sin(a),
        0.234,
        0.0065,
        0.199,
        "z",
        0.0065,
        6,
      );
      rib.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(
          0.051 * Math.cos(a),
          0.051 * Math.sin(a),
          0.192,
        ).normalize(),
      );
    }
    cylinder("chrome", 0.343, 0.259, 0.338, 0.139, 0.018, "z");
    cylinder("black", 0.343, 0.259, 0.35, 0.102, 0.013, "z");
    loop("chrome", 0.343, 0.259, 0.152, 0.088, 0.006, "z");
    if (f===4) {
      block("intakeCarbon", .343,.256,.02,.205,.167,.127,.026);
      for (let side of [-1,1]) cylinder("chrome", .343+side*.067,.259,-.01,.041,.065,"z");
    }
  } else if (f>=3) {
    block("intakeCarbon", .343,.222,.22,.397,.215,.32,.041);
    block("intakeCarbon",.343,.336,.223,.386,.029,.312,.02);
    cylinder("chrome",.343,.257,.369,.081,.055,"z");
    cylinder("black",.343,.257,.398,.062,.029,"z");
    for (const s of [-1,1]) for (const t of [-1,1])
      block("chrome",.343+s*.174,.345,.22+t*.13,.019,.012,.019,.005);
    if (f===5) {
      block("intakeCarbon",.343,.24,.427,.33,.12,.115,.018);
      block("black",.343,.24,.491,.29,.076,.012,.008);
    }
  } else {
    block("black", 0.343, 0.214, 0.237, 0.425, 0.172, 0.348, 0.026);
    block(f ? "red" : "rubber", 0.343, 0.303, 0.237, 0.413, 0.041, 0.338);
    for (let i = 0; i < 27; i++)
      block(
        f ? "filter" : "paper",
        0.161 + i * 0.014,
        0.324,
        0.237,
        0.011,
        0.031,
        0.286,
        0.003,
      ).rotation.z = 0.21;
    for (let s of [-1, 1])
      for (let t of [-1, 1])
        block(
          "chrome",
          0.343 + s * 0.201,
          0.302,
          0.237 + t * 0.093,
          0.022,
          0.052,
          0.042,
        );
    if (f)
      for (let i = 0; i < 10; i++)
        block("disc", 0.343, 0.342, 0.108 + i * 0.028, 0.375, 0.003, 0.003);
  }
}

// A single indexed tread mesh keeps the repeating grooves out of the draw loop.
export function tyreTread(wheel, tools, stage, R, width) {
  // The tread backing is a band. Solid end caps hid deep-dish spokes.
  const backing = new T.CylinderGeometry(R - .001, R - .001, width * .86, 96, 1, true);
  tools.add(backing, "black", 0, 0, 0, wheel).rotation.z = -Math.PI / 2;
  const xyz = [],
    indices = [];
  const rows = [5, 4, 3, 2, 1, 3][stage],
    count = [52, 42, 38, 24, 1, 16][stage];
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < count; i++) {
      const slope =
        (row - (rows - 1) / 2) * [0.018, 0.043, 0.071, 0.105, 0, 0.009][stage];
      const segments = stage === 4 ? 96 : 4,
        start = xyz.length / 3;
      for (let j = 0; j <= segments; j++)
        for (let edge = 0; edge < 2; edge++) {
          const gap = stage === 4 ? 0 : 0.014;
          const u = (row + edge + (edge ? -gap : gap) * rows) / rows - 0.5;
          const angle =
            ((i + j / segments) * tau) / count +
            slope * (edge - 0.5) +
            (stage === 4 ? 0 : 0.012 * (0.5 - j / segments));
          const r = R + 0.003;
          xyz.push(u * width * 0.84, Math.cos(angle) * r, Math.sin(angle) * r);
          if (j < segments) {
            const v = start + j * 2 + edge;
            if (edge === 0) indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
          }
        }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  tools.add(g, "tread", 0, 0, 0, wheel);
}
