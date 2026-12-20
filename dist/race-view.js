import { simulation } from "./modes.js";
import { raceAudio } from "./engine.js";

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const pct = (x) => Math.round(100 * x) + "%";
const escape = (x) => String(x).replace(/[&<>"']/g, (key) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[key]);
const parts = { engine: "Engine", clutch: "Clutch", shaft: "Shafts", tyres: "Tyres", cooling: "Cooling" };
const events = {
  drag: "Drag", sprint: "Sprint", roll: "Rolling start", trap: "Speed trap",
  mile: "Standing mile", time: "Time attack", endurance: "Endurance",
  drift: "Drift", hill: "Hill climb", circuit: "Circuit", bracket: "Bracket", pink: "Pink slip",
};
const weather = {
  dry: "Dry", rain: "Rain", heavy: "Heavy rain", snow: "Snow",
  cold: "Cold", heat: "Heatwave", street: "Street", strip: "Strip",
};

// Bake texture, lights and car paint once per race. No network/model loading
// and no full-resolution shadows or pixel loops on the animation thread.
function layer(width, height, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  return ctx;
}
function glow(c, x, y, size, colour) {
  const g = c.createRadialGradient(x, y, 0, x, y, size);
  g.addColorStop(0, colour);
  g.addColorStop(1, colour.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}
function metal(c, x, width, colours) {
  const g = c.createLinearGradient(x, 0, x + width, 0);
  colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
  return g;
}

const block = 1080;
function road(e) {
  const c = layer(720, block, 1.5);
  const rect = (x, y, w, h, colour) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  let seed = (e.district || 0) + 9;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const colour = ["#ad74ff", "#ffa343", "#40e5ef", "#ff52ba",
    "#84bfff", "#ffc16d", "#fa637e", "#44efda"][e.district] || "#ad74ff";
  c.translate(360, 0);
  rect(-360, 0, 720, block, "#10121e");
  // Service roads, junctions and rooftops lit from the street.
  rect(-360, 465, 720, 150, "#373849");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    rect(90, 0, 52, block, "#424352");
    rect(90, 465, 100, 150, "#373849");
    for (let y = 0; y < block; y += 18) {
      if (y < 465 || y > 615) rect(90, y, 51, 1, "#1517257d");
      else rect(145, y, 22, 9, "#bbbace77");
    }
    for (let x = 180; x < 360; x += 32) rect(x, 539, 13, 2, "#f9d08390");
    for (const y of [8, 240, 628, 860]) {
      rect(134, y + 4, 222, 218, "#05070f");
      rect(141, y, 210, 208, "#303548");
      rect(146, y + 4, 204, 200, "#181c2d");
      for (let x = 152; x < 338; x += 13) rect(x, y + 6, 1, 195, "#515c7226");
      for (let j = 0; j < 19; j++) {
        rect(137, y + 4 + j * 10, 3, 7, random() < .4 ? "#ffe5a7" : "#494f6a");
      }
      for (let j = 0; j < 4; j++) {
        rect(156, y + 24 + 41 * j, 48, 32, "#0a0c17");
        rect(161, y + 19 + 41 * j, 48, 32, "#343948");
        for (let k = 0; k < 10; k++) rect(164 + k * 4.3, y + 22 + 41 * j, 2, 26, "#16172a");
      }
      rect(118, y + 36, 3, 50, colour);
      glow(c, 119, y + 60, 80, colour + "75");
    }
    c.restore();
  }
  rect(-100, 0, 200, block, metal(c, -100, 200,
    ["#1a1a26", "#383945", "#30313e", "#383945", "#1a1a26"]));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    for (let y = 0; y < block; y += 54) {
      if (y > 460 && y < 620) continue;
      rect(100, y, 5, 51, "#93909e");
      rect(105, y, 3, 51, "#1c1d2e");
      rect(90, y, 2, 54, "#f6bd53bd");
      rect(94, y, 1, 54, "#f6bd53aa");
      if (y % 108 === 0) rect(84, y, 3, 4, "#ffe7ad");
    }
    for (let i = 0; i < 180; i++) {
      const x = (i % 2 ? 34 : 65) + random() * 6;
      rect(x, block * random(), 3, 100 * random(), "#06091b14");
    }
    for (let i = 0; i < 4800; i++)
      rect(random() * 110, block * random(), random() * 2, 2, i % 2 ? "#f7f6ff12" : "#0000001c");
    for (const y of [150, 690]) {
      c.fillStyle = "#eeeef666";
      c.fill(new Path2D(`M50 ${y}l12 19 -9 -4 0 20 -6 0 0 -20 -9 4Z`));
    }
    c.restore();
  }
  for (let y = 0; y < block; y += 60) rect(-1.5, y, 3, 28, "#f5f0dfaa");
  for (const y of [445, 620]) {
    for (let x = -82; x < 90; x += 14) rect(x, y, 8, 13, "#d6d6de88");
  }
  c.globalCompositeOperation = "lighter";
  for (let y = 90; y < block; y += 180) {
    const side = y % 360 === 90 ? 1 : -1;
    const light = side === 1 ? "#ffb970" : colour;
    glow(c, 83 * side, y, 118, light + "38");
    glow(c, 99 * side, y, 40, light + "75");
    rect(92 * side, y, 9 * side, 3, "#fffbed");
  }
  return c.canvas;
}

function coupe(id, paint, spoiler) {
  const c = layer(156, 252, 2);
  const classic = ["mustang", "camaro", "challenger", "escort", "r33"].includes(id);
  const compact = ["mini", "escort", "tt", "c2", "crz"].includes(id);
  const colour = paint.body || "#ff3448";
  const body = new Path2D(classic
    ? "M-20 -29Q-19 -43 -15 -44H15Q19 -43 20 -29L19 38Q19 43 15 43H-15Q-19 43 -19 38Z"
    : "M-20 -25Q-19 -43 0 -44Q19 -43 20 -25L18 11Q23 38 16 40Q0 45 -16 40Q-23 38 -18 11Z");
  function fill(path, col) {
    c.fillStyle = col;
    c.fill(typeof path === "string" ? new Path2D(path) : path);
  }
  c.translate(78, 165);
  c.scale(compact ? .95 : 1, compact ? .88 : 1);
  for (const sign of [-1, 1]) {
    const beam = c.createLinearGradient(0, -40, 0, -155);
    beam.addColorStop(0, "#d2eeff99");
    beam.addColorStop(.24, "#bcddff3d");
    beam.addColorStop(1, "#bddeff00");
    c.save();
    c.scale(sign, 1);
    fill("M8 -40L-22 -156H57L17 -40Z", beam);
    glow(c, 12, -42, 24, "#def6ff99");
    glow(c, 12, 43, 23, "#ff1231ad");
    c.restore();
  }
  c.shadowColor = "#01020c";
  c.shadowBlur = 13;
  c.shadowOffsetY = 5;
  fill(body, "#050511");
  c.shadowColor = "transparent";
  fill(body, colour);
  const gloss = metal(c, -20, 40,
    ["#00071a9e", "#ffffff66", "#ffffff00", "#ffffff22", "#ffffff66", "#040414a5"]);
  fill(body, gloss);
  c.strokeStyle = "#d4eeffa1";
  c.lineWidth = .55;
  c.stroke(body);
  c.translate(0, classic && !compact ? 3 : 0);
  const hood = "M-14 -36Q0 -41 14 -36L11 -20Q0 -23 -11 -20Z";
  fill(hood, paint.hood || colour);
  fill(hood, gloss);
  const glass = metal(c, -17, 34, ["#030713", "#425774", "#101825", "#05091a"]);
  fill("M-17 -12Q-17 -20 0 -19Q17 -20 17 -12L16 25Q0 36 -16 25Z", glass);
  fill("M-15 -14Q-11 -19 11 -17L-11 -6Z", "#ffffff26");
  const roof = "M-13 -6Q0 -9 13 -6L13 16Q0 19 -13 16Z";
  fill(roof, paint.roof || colour);
  fill(roof, gloss);
  c.stroke(new Path2D(roof));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    fill("M13 -7L16 -15L14 -4L14 13L16 25L13 16Z", "#b8cee4");
    fill("M18 -12Q25 -13 23 -8L18 -9Z", paint.mirror || colour);
    fill("M18 -12L23 -11L23 -10L18 -10Z", "#ffffff7b");
    fill("M16 4L18 4L18 12L16 12Z", "#00000084");
    fill("M7 -33L9 -32L7 -24L5 -25Z", "#05081381");
    c.restore();
  }
  c.translate(0, classic && !compact ? -3 : 0);
  if (spoiler) {
    c.fillStyle = paint.spoiler || "#090b18";
    c.fillRect(-19, 33, 38, spoiler === 1 ? 2 : 4);
    c.fillStyle = "#abbfd8";
    c.fillRect(-19, 33, 38, .8);
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.shadowColor = "#a9ecff";
    c.shadowBlur = 8;
    fill(classic ? "M7 -44H16L17 -41H8Z" : "M8 -41L17 -36L17 -33L9 -38Z", "#f1feff");
    c.shadowColor = "#ff183a";
    fill("M6 39L17 38L16 41L7 42Z", "#ff2540");
    fill("M7 39L16 39L15 40L7 40Z", "#ffb3a8");
    c.restore();
  }
  return c.canvas;
}

function overhead(canvas, S, e, sim) {
  const c = canvas.getContext("2d", { alpha: false });
  const asphalt = road(e);
  const own = coupe(S.carId, S.paint || {}, S.parts?.spoiler);
  const other = coupe(e.carId, { body: "#48c2ff" }, e.boss ? 2 : 0);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wet = ["rain", "heavy", "snow"].includes(e.weather);
  let w, h, scale, scroll = 300, kerb = 0, clock = 0, lastDistance = 0;
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    // Frame the two cars at all aspect ratios. Limit view width so a wide
    // desktop race still has a street filling most of the scene.
    scale = Math.max(canvas.width / 550, Math.min(canvas.width / 370, canvas.height / 315));
    w = canvas.width / scale;
    h = canvas.height / scale;
    draw(0);
  }
  function flag(y, finish) {
    c.fillStyle = "#f5f2ebba";
    c.fillRect(-98, y, 196, 3);
    if (!finish) return;
    for (let x = -96; x < 96; x += 12) {
      c.fillRect(x, y - 12, 6, 6);
      c.fillRect(x + 6, y - 6, 6, 6);
    }
  }
  function draw(dt) {
    if (!w) return;
    clock += dt;
    kerb += ((sim.stop > 0 ? 1 : 0) - kerb) * Math.min(1, dt * 7);
    const distance = sim.total * sim.progress;
    // Match road stripes to metres travelled. Bound scrolling on compressed
    // endurance runs, and keep the asphalt stationary during repair stops.
    if (!still) scroll = (scroll + Math.min(640 * dt, 17 * (distance - lastDistance))) % block;
    lastDistance = distance;
    const turn = still ? 0 : sim.turn * .24;
    // Keep both cars in the camera even several seconds apart. The paired
    // progress bars use uncompressed distances and the delta is exact.
    const lead = (sim.progress - sim.rival) * sim.total;
    const space = Math.max(30, h * .31);
    const dy = space * Math.tanh(lead * 15 / space) * .5;
    const playerY = -dy, rivalY = dy, playerX = -48 - 23 * kerb;
    const slide = e.mode === "drift" ? .34 : .025;
    c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * .49);
    c.fillStyle = "#10121e";
    c.fillRect(-w, -h, w * 2, h * 2);
    c.save();
    c.rotate(turn);
    for (let y = scroll - block * 2; y < h * .6 + 90; y += block) {
      if (y + block < -h * .6 - 90) continue;
      c.drawImage(asphalt, -360, y, 720, block + .6);
    }
    const start = playerY + distance * 17 + 62;
    const end = playerY - (sim.total - distance) * 17;
    if (start < h) flag(start, false);
    if (end > -h) flag(end, true);
    function car(img, x, y, angle, colour) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      glow(c, 0, 5, 55, colour);
      c.globalCompositeOperation = "lighter";
      if (!still && (wet || e.mode === "drift")) {
        c.fillStyle = "#cbddff23";
        for (let i = 0; i < 18; i++) {
          const t = (clock * 3 + i / 9) % 1;
          c.beginPath();
          c.arc((i % 2 ? -1 : 1) * (16 + 14 * t), 24 + t * 52, t * 7, 0, Math.PI * 2);
          c.fill();
        }
      }
      if (img === own && sim.spraying) glow(c, 0, 45, 40, "#68dfffda");
      c.globalCompositeOperation = "source-over";
      c.drawImage(img, -78, -165, 156, 252);
      c.restore();
    }
    car(other, 48, rivalY, sim.rivalTurn * slide, "#4ea8ff73");
    car(own, playerX, playerY, sim.turn * slide, "#ff274960");
    c.restore();
    if (wet && !still) {
      const snow = e.weather === "snow";
      c.fillStyle = "#f1f7ff55";
      for (let i = 0; i < (e.weather === "heavy" ? 180 : 90); i++) {
        const x = ((i * 89 + clock * 9) % w) - w / 2;
        const y = ((i * 199 + clock * (snow ? 130 : 740)) % h) - h / 2;
        c.fillRect(x, y, snow ? 2 : .7, snow ? 2 : 12);
      }
    }
    function tag(text, x, y, colour) {
      c.save();
      c.translate(x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn) + 53);
      c.font = "bold 12px system-ui,sans-serif";
      c.textAlign = "center";
      const width = clamp(c.measureText(text).width + 20, 49, 84);
      c.fillStyle = "#070813ed";
      c.fillRect(-width / 2, 1, width, 20);
      c.fillStyle = colour;
      c.fillRect(-width / 2, 0, width, 2);
      c.fill(new Path2D("M-5 1L0 -4L5 1Z"));
      c.fillStyle = "#fff";
      c.fillText(text, 0, 15.5, width - 9);
      c.restore();
    }
    tag(sim.rival >= 1 ? "FINISHED" : e.opponent.toUpperCase(), 48, rivalY, "#52caff");
    tag(sim.stop > 0 ? "PIT" : "YOU", playerX, playerY, "#ff3453");
  }
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  resize();
  return { draw, close: () => watch.disconnect() };
}

const icons = {
  pause: "M9 5v14M15 5v14",
  safe: "M12 3l8 3v5q0 7 -8 10q-8 -3 -8 -10V6Z M8 11l3 3 5 -5",
  full: "M3 18l8 -6 -8 -6m9 12 8 -6 -8 -6",
  repair: "M14 5a6 6 0 0 0 -2 6l-8 7a2 2 0 0 0 3 3l7 -8a6 6 0 0 0 7 -7l-4 4 -3 -3 4 -4q-2 -1 -4 2Z",
  retire: "M5 21V5q4 -3 8 -1t7 0v9q-3 2 -7 0t-8 1",
  alert: "M12 3L2 20h20L12 3Zm0 6v4m0 3v.1",
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${name === "pause" ? 3 : 2}" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
const read = (key) => `<b data-read="${key}"></b>`;
function cockpit(e, sim) {
  const unit = sim.unit;
  const name = e.name.split(" · ").at(-1);
  const distance = sim.total >= 1000 ? +(sim.total / 1000).toFixed(2) + " km" : Math.round(sim.total) + " m";
  return `<header>
    <button data-md="pause" aria-label="Pause race">${icon("pause")}</button>
    <div><small>${events[e.mode]} · ${distance} · ${weather[e.weather]}</small>
    <h2 title="${escape(e.name)}">${escape(name)}</h2></div>
    <div class="md-time"><small>${read("rate")}</small>${read("time")}</div>
  </header>
  <div class="md-scene">
    <canvas aria-label="Overhead race. You are in the left lane."></canvas>
    <div class="md-track">
      <div><span>You</span><i></i><b data-read="progress"></b></div>
      <div><span>${escape(e.opponent)}</span><i></i><b data-read="rival"></b></div>
    </div>
    <div class="md-toast" role="status" hidden></div>
  </div>
  <div class="md-panel">
    <div class="md-line">
      <div><small>Speed</small>${read("speed")}</div>
      <div><small>${unit === "s" ? "Position" : unit === "mph" ? "Trap" : "Drift"}</small>${read("place")}</div>
      <div><small>${unit === "s" ? "Gap" : "Target"}</small>${read("gap")}</div>
    </div>
    <div class="md-status"><small>Condition</small><span>Failure risk ${read("risk")}</span></div>
    <div class="md-health">${Object.entries(parts).map(([part, label]) =>
      `<div><span>${label}</span>${read(part)}<i></i></div>`).join("")}</div>
    <div class="md-controls">
      <button data-md="safe">${icon("safe")}<span>${sim.boosted ? "Low boost" : "Ease off"}</span></button>
      <button data-md="full">${icon("full")}${read("fullLabel")}</button>
      <button data-md="retire">${icon("retire")}<span>Retire</span></button>
    </div>
  </div>
  <dialog class="md-modal" aria-labelledby="md-dialog-title" aria-describedby="md-description"></dialog>`;
}

function radio(mode, e, sim) {
  const pink = e.mode === "pink";
  const quit = `<button data-md="retire">${icon("retire")}${pink ? "Forfeit car…" : "Retire…"}</button>`;
  if (mode === "retire") return `
    <small>Confirm retirement</small><h2 id="md-dialog-title">${pink ? "Give up your car?" : "Retire from the race?"}</h2>
    <p id="md-description">${pink ? "You will lose your car to " + escape(e.opponent) + "." : "This counts as a loss. Wear so far stays on the car."}</p>
    <button data-md="cancel">Keep racing</button>
    <button data-md="confirm" class="md-danger">${pink ? "Forfeit my car" : "Retire now"}</button>`;
  if (mode === "pause") return `
    <small>Race paused</small><h2 id="md-dialog-title">${escape(e.name)}</h2>
    <p id="md-description">The car drives itself. ${sim.boosted ? "Low boost" : "Easing off"} reduces the risk of a failure but costs speed. ${pink ? "Retiring forfeits your car." : ""}</p>
    <button data-md="resume">Resume race</button>${quit}`;
  const issue = sim.issue;
  const choices = issue.choices.filter(({ id }) => id !== "retire").map(({ id, label, hint, risk }) =>
    `<button data-md="resolve" data-choice="${escape(id)}" class="${risk ? "md-risk" : ""}">
      ${icon(({ push: "full", ease: "safe", repair: "repair" })[id] || "alert")}
      <span>${escape(label)}<em>${escape(hint || "")}</em></span>
    </button>`).join("");
  const gap = sim.unit === "s"
    ? Math.abs(sim.gap).toFixed(2) + " s " + (sim.gap >= 0 ? "ahead" : "behind")
    : "Target " + Math.round(sim.target) + " " + sim.unit;
  return `<small>${icon("alert")} Race paused · ${gap}</small>
    <h2 id="md-dialog-title">${escape(issue.title)}</h2>
    <p id="md-description">${escape(issue.text)}</p>
    ${choices}${quit}`;
}

function engineSound(ctx, e, stats, sim) {
  if (ctx.sound === false) return;
  const sound = raceAudio({
    id: ctx.S.carId, mods: stats.mods || ctx.S.parts, redline: stats.redline,
    weather: e.weather, rival: { id: e.carId },
  });
  return {
    update() {
      const throttle = sim.stop > 0 ? 0 : sim.power * (1 - .5 * Math.abs(sim.turn));
      sound.update({
        rpm: sim.rpm, gear: sim.gear, throttle,
        boost: sim.boosted ? throttle : 0, nitrous: sim.spraying,
        speed: sim.mph * .44704, distance: sim.progress * sim.total,
      }, {
        rpm: sim.rivalRpm, gear: sim.rivalGear, throttle: sim.rival >= 1 ? 0 : .93,
        speed: sim.rivalMph * .44704, distance: sim.rival * sim.total,
      });
    },
    pause: () => sound.pause(),
    resume: () => sound.resume(),
    close: () => sound.close(),
  };
}

export function raceScreen(host, ctx, e) {
  const stats = ctx.stats(ctx.S.carId, e.weather);
  const sim = simulation(stats, e);
  const root = document.createElement("section");
  root.className = "md-screen";
  root.innerHTML = cockpit(e, sim);
  host.replaceChildren(root);
  const find = (q) => root.querySelector(q);
  const scene = overhead(find("canvas"), ctx.S, e, sim);
  const sound = engineSound(ctx, e, stats, sim);
  const modal = find("dialog"), toast = find(".md-toast");
  const fields = Object.fromEntries([...root.querySelectorAll("[data-read]")].map(el => [el.dataset.read, el]));
  const safe = find("[data-md=safe]"), full = find("[data-md=full]");
  const laps = ({ circuit: 3, endurance: 6 })[e.mode];
  let previous, raf, closed = false, paused = "", returnTo = "", notice = "", noticeUntil = 0;
  function set(key, text) {
    if (fields[key].textContent !== text) fields[key].textContent = text;
  }
  function draw(dt) {
    scene.draw(dt);
    const secs = sim.elapsed;
    const tenths = Math.floor(secs * 10);
    set("time", Math.floor(tenths / 600) + ":" + ((tenths % 600) / 10).toFixed(1).padStart(4, "0"));
    const lap = laps ? "Lap " + Math.min(laps, Math.floor(sim.progress * laps) + 1) + "/" + laps : "Time";
    set("rate", lap + (sim.rate === 1 ? "" : " ×" + sim.rate));
    set("speed", Math.round(sim.mph) + " mph");
    set("place", sim.unit === "pts" ? Math.floor(sim.score) + " pts" :
      sim.unit === "mph" ? Math.round(sim.total * (1 - sim.progress)) + " m" :
      sim.progress > sim.rival ? "1st" : sim.progress < sim.rival ? "2nd" : "Level");
    set("gap", sim.unit !== "s" ? Math.round(sim.target) + " " + sim.unit :
      (sim.gap > 0 ? "+" : "") + sim.gap.toFixed(2) + " s");
    set("risk", sim.risk > 0 && sim.risk < .005 ? "<1%" : pct(sim.risk));
    fields.risk.style.color = sim.risk >= .4 ? "#ff647a" : sim.risk >= .15 ? "#ffd17f" : "#64e5bf";
    for (const part in parts) {
      const value = clamp(sim.condition[part], 0, 100);
      set(part, Math.round(value) + "%");
      const el = fields[part].nextElementSibling;
      el.style.setProperty("--health", value.toFixed(1) + "%");
      el.style.setProperty("--tint", value < 35 ? "#ff5b70" : value < 65 ? "#ffc65d" : "#64e5bf");
    }
    for (const key of ["progress", "rival"]) {
      set(key, Math.floor(sim[key] * 100) + "%");
      fields[key].previousElementSibling.style.setProperty("--done", (100 * sim[key]).toFixed(1) + "%");
    }
    set("fullLabel", sim.limit < 1 ? "Max " + pct(sim.limit) : "Full power");
    if (full.getAttribute("aria-pressed") !== String(sim.pace === "full")) {
      full.setAttribute("aria-pressed", sim.pace === "full");
      safe.setAttribute("aria-pressed", sim.pace === "safe");
    }
    if (full.disabled !== (sim.stop > 0)) full.disabled = safe.disabled = sim.stop > 0;
    if (notice !== sim.notice) {
      notice = sim.notice;
      noticeUntil = secs + 3.5 * sim.rate;
    }
    const message = sim.stop > 0 ? "Repairing · " + sim.stop.toFixed(1) + " s" :
      (secs < noticeUntil && notice) || (sim.spraying ? "Nitrous" : "");
    if (toast.textContent !== message) toast.textContent = message;
    if (toast.hidden !== !message) toast.hidden = !message;
  }
  function cleanup() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    if (modal.open) modal.close();
    scene.close();
    sound?.close();
    window.removeEventListener("blur", autoPause);
    window.removeEventListener("pagehide", autoPause);
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("keydown", keys);
  }
  function pause(mode) {
    if (closed) return;
    if (mode === "retire") returnTo = paused;
    paused = mode;
    cancelAnimationFrame(raf);
    sound?.pause();
    modal.innerHTML = radio(mode, e, sim);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    modal.querySelector("button")?.focus({ preventScroll: true });
  }
  function resume() {
    if (closed) return;
    if (sim.result) {
      cleanup();
      ctx.finish(sim.result);
      return;
    }
    if (sim.issue) return pause("issue");
    if (modal.open) modal.close();
    if (paused) sound?.resume();
    paused = "";
    previous = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    if (closed || paused) return;
    if (now - previous < 15) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = clamp((now - previous) / 1000, 0, .15);
    previous = now;
    sim.step(dt * sim.rate);
    draw(dt);
    if (sim.result || sim.issue) return resume();
    sound?.update();
    raf = requestAnimationFrame(frame);
  }
  function cancel() {
    if (paused === "retire" && returnTo) pause(returnTo);
    else if (paused !== "issue") resume();
  }
  root.addEventListener("click", (ev) => {
    const button = ev.target.closest("[data-md]");
    if (!button || button.disabled || closed) return;
    const key = button.dataset.md;
    if (key === "pause" || key === "retire") return pause(key);
    if (key === "resume" || key === "cancel") return cancel();
    if (key === "confirm") sim.act("retire");
    else if (key === "resolve") sim.act(button.dataset.choice);
    else if (!paused && (key === "safe" || key === "full")) {
      sim.act(key);
      draw(0);
      return;
    } else return;
    draw(0);
    resume();
  });
  modal.addEventListener("cancel", ev => {
    ev.preventDefault();
    cancel();
  });
  function keys(ev) {
    if (ev.code === "Escape" && !ev.repeat && !paused) {
      ev.preventDefault();
      pause("pause");
    }
  }
  function autoPause() {
    if (!paused) pause("pause");
  }
  function hide() {
    if (document.hidden) autoPause();
  }
  window.addEventListener("blur", autoPause);
  window.addEventListener("pagehide", autoPause);
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("keydown", keys);
  draw(0);
  resume();
  return cleanup;
}
