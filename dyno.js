import {
  engineSpec,
  meetAudio,
  levels,
  setVolume,
  mixerPreview,
} from "./engine.js";
import { stats, powerAt } from "./engineering.js";
import { settings } from "./settings.js";

// Multipliers and ranges are shared with the race and engineering models.
const defaults = {
  boost: 1,
  finalDrive: 1,
  limiter: 1,
  launch: 1,
  nitrous: 1,
  pressure: 32,
  suspension: 0,
  differential: 0.45,
  bias: 0.6,
  aero: 0,
};
const controls = [
  [
    "boost",
    "Boost pressure",
    0.8,
    1.2,
    0.01,
    "A higher target adds power and heat.",
  ],
  [
    "limiter",
    "Rev limiter",
    0.9,
    1.1,
    0.01,
    "More RPM extends each gear but puts more stress on the engine.",
  ],
  [
    "launch",
    "Launch RPM",
    0.8,
    1.2,
    0.01,
    "Raise it for a strong start. Lower it if the driven wheels spin.",
  ],
  [
    "nitrous",
    "Nitrous delivery",
    0.8,
    1.2,
    0.01,
    "A stronger shot uses the bottle faster.",
  ],
  [
    "finalDrive",
    "Final drive",
    0.8,
    1.2,
    0.01,
    "Higher gearing numbers increase wheel torque but shorten every gear.",
  ],
  [
    "pressure",
    "Tyre pressure",
    20,
    44,
    1,
    "Softer tyres flex for traction. Change pressures to suit track conditions.",
  ],
  [
    "suspension",
    "Suspension",
    -1,
    1,
    0.05,
    "Use a softer setup on rough streets and a firmer one for a smooth circuit.",
  ],
  [
    "differential",
    "Differential lock",
    0.1,
    0.9,
    0.01,
    "Increase lock to help both driven wheels push together. Reduce it for easier turn-in.",
  ],
  [
    "bias",
    "Front brake bias",
    0.1,
    0.9,
    0.01,
    "Move braking forward for stability. Extreme bias wastes grip.",
  ],
  [
    "aero",
    "Downforce",
    -1,
    1,
    0.05,
    "Extra wing angle trades straight-line speed for grip through corners.",
  ],
];
const recipes = [
  [
    "Drag strip",
    {
      finalDrive: 1.07,
      launch: 1.1,
      boost: 1.08,
      differential: 0.76,
      pressure: 26,
    },
  ],
  [
    "Circuit",
    {
      finalDrive: 1.05,
      suspension: 0.35,
      bias: 0.62,
      differential: 0.54,
      aero: 0.6,
    },
  ],
  ["Top speed", { finalDrive: 0.89, limiter: 1.04, boost: 1.08, aero: -0.7 }],
  [
    "Wet road",
    {
      pressure: 29,
      boost: 0.85,
      launch: 0.8,
      differential: 0.37,
      suspension: -0.3,
      bias: 0.63,
    },
  ],
  [
    "Daily",
    { boost: 0.83, limiter: 0.93, launch: 0.89, nitrous: 0.83, pressure: 32 },
  ],
  [
    "Max power",
    {
      boost: 1.2,
      limiter: 1.08,
      nitrous: 1.2,
      launch: 1.08,
      differential: 0.65,
    },
  ],
];
const bound = (value, min, max, otherwise = 0) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : otherwise;
const esc = (s) =>
  String(s ?? "").replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const round = (value, digits = 0) =>
  Number(value).toLocaleString("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const delta = (value, digits = 0) =>
  (value > 0 ? "+" : "") + round(value, digits);
export function tuneValues(input, n = 6) {
  const out = { ...defaults };
  for (const [key, , min, max] of controls)
    out[key] = bound(input?.[key], min, max, defaults[key]);
  out.gears = Array.from({ length: n }, (_, i) =>
    bound(input?.gears?.[i], 0.8, 1.2, 1),
  );
  return out;
}
export function tuneRecipe(i, n) {
  return tuneValues(recipes[i]?.[1], n);
}
export function sweep(car) {
  // Uniform RPM intervals make two pulls comparable even on a phone dropping frames.
  const low = Math.round(Math.max(0, car.idle ?? 700)),
    high = Math.round(car.redline);
  const rows = [],
    steps = 100;
  for (let i = 0; i <= steps; i++) {
    const rpm = Math.round(low + ((high - low) * i) / steps);
    const { hp, torque } = powerAt(car, rpm);
    rows.push([rpm, Math.round(hp), Math.round(torque)]);
  }
  const hp = rows.reduce((a, b) => (a[1] >= b[1] ? a : b)),
    torque = rows.reduce((a, b) => (a[2] >= b[2] ? a : b));
  return {
    rows,
    hp: hp[1],
    hpAt: hp[0],
    torque: torque[2],
    torqueAt: torque[0],
  };
}
function validRun(run) {
  return (
    Array.isArray(run?.rows) &&
    run.rows.length === 101 &&
    run.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 3 &&
        row.every(
          (value) => Number.isFinite(value) && value >= 0 && value <= 50000,
        ),
    ) &&
    ["hp", "hpAt", "torque", "torqueAt"].every((key) =>
      Number.isFinite(run[key]),
    )
  );
}
function chart(container, active, previous) {
  // SVG coordinates are set only from numeric saved measurements.
  const width = 356,
    height = 126,
    pad = 29,
    end = 349,
    top = 8,
    base = 104;
  const runs = previous ? [previous, active] : [active];
  const max =
    Math.ceil(Math.max(50, ...runs.flatMap((r) => [r.hp, r.torque])) / 50) * 50;
  const right =
    Math.ceil(Math.max(...runs.map((r) => r.rows.at(-1)[0])) / 1000) * 1000;
  const x = (value) => pad + (value / right) * (end - pad);
  const y = (value) => base - (value / max) * (base - top);
  const grid = [];
  for (let i = 0; i <= 4; i++) {
    const amount = Math.round((max * i) / 4);
    grid.push(
      '<path d="M' +
        pad +
        " " +
        y(amount) +
        " H" +
        end +
        '"/><text x="24" text-anchor="end" y="' +
        (y(amount) + 3) +
        '">' +
        amount +
        "</text>",
    );
    grid.push(
      '<text x="' +
        x((right * i) / 4) +
        '" y="120" text-anchor="' +
        (i === 4 ? "end" : "middle") +
        '">' +
        Math.round((right * i) / 4) +
        "</text>",
    );
  }
  const paths = runs
    .map((r, index) =>
      [1, 2]
        .map(
          (axis) =>
            '<polyline fill="none" stroke="' +
            (axis === 1 ? "#ff6976" : "#6edbff") +
            '" stroke-width="2.2" ' +
            (index < runs.length - 1
              ? 'stroke-dasharray="3 3" opacity=".5"'
              : 'clip-path="url(#dynoClip)"') +
            ' points="' +
            r.rows
              .map(
                (row) => x(row[0]).toFixed(1) + "," + y(row[axis]).toFixed(1),
              )
              .join(" ") +
            '"/>',
        )
        .join(""),
    )
    .join("");
  container.innerHTML =
    '<svg aria-label="Engine power and torque by RPM" role="img" viewBox="0 0 ' +
    width +
    " " +
    height +
    '"><defs><clipPath id="dynoClip"><rect id="dynoReveal" width="356" height="108"/></clipPath></defs><g stroke="#304453" stroke-width=".7">' +
    grid.join("") +
    "</g>" +
    paths +
    '<line id="dynoCursor" stroke="#f3f6ff" stroke-opacity=".72" y1="8" y2="104" visibility="hidden"/></svg>';
  const cursor = container.querySelector("#dynoCursor"),
    reveal = container.querySelector("#dynoReveal");
  return (rpm) => {
    const mark = rpm ? x(rpm) : width;
    cursor.setAttribute("x1", mark);
    cursor.setAttribute("x2", mark);
    cursor.setAttribute("visibility", rpm ? "visible" : "hidden");
    reveal.setAttribute("width", mark);
  };
}

export function dynoScreen(host, ctx, param) {
  const id = ctx.S.carId,
    car = ctx.stats(id),
    fleet = (ctx.city.fleet[id] ??= {});
  const n = car.ratios.length;
  const current = tuneValues({ ...fleet.tune, pressure: car.pressure }, n);
  let draft = tuneValues(current, n);
  let latest = validRun(fleet.pulls?.[0]) ? fleet.pulls[0] : null;
  let prior = validRun(fleet.pulls?.[1]) ? fleet.pulls[1] : null;
  const saved = Array.from({ length: recipes.length }, (_, i) =>
    fleet.tunes?.[i] ? tuneValues(fleet.tunes[i], n) : null,
  );
  let view = param === "tune" ? "tune" : "run",
    running = false,
    closed = false,
    loaded = false;
  let timer,
    voice,
    mark,
    throttle = 0,
    pullStart = 0,
    lastTime = 0,
    previousFrame = -1;
  let gear = Math.min(n, 4),
    rollerDistance = 0;
  const prefs = settings(),
    mods = {
      ...ctx.S.parts,
      swap: car.swap,
      tune: current,
      powerStage: fleet.powerStage,
    };
  const spec = engineSpec({ id, mods });
  spec.limit = car.redline;
  spec.idle = car.idle ?? spec.idle;
  const result = sweep(car);
  const changed = () => JSON.stringify(current) !== JSON.stringify(draft);
  host.innerHTML = `<main class="ct-page ddDyno">
 <div class="ct-row dyTitle"><div><span class="ct-tag">Rolling road</span><h2>${esc(ctx.getCar(id)[2])}</h2></div><button class="secondary" data-dyshop="engineering">Engine</button></div>
 <div class="dyDeck">
  <section class="dyRoom" aria-label="Rolling road with your fitted vehicle">
   <div class="dyPlate"><strong>${esc(car.engine || spec.label)}</strong><span>${esc(car.drive)} · ${round(car.weight)} kg</span></div>
   <div class="dyStage"><div class="dyRig" aria-label="Vehicle"></div><div class="dyRollers" aria-hidden="true"><i></i><i></i></div><b class="dySmoke" aria-hidden="true"></b></div>
   <div class="dyLive">${[
     ["rpm", "RPM"],
     ["power", "hp"],
     ["torque", "Nm"],
     ["boost", "bar"],
     ["temp", "°C"],
   ]
     .map(
       ([k, u]) =>
         '<div><b data-live="' + k + '">–</b><small>' + u + "</small></div>",
     )
     .join("")}</div>
  </section>
  <div class="dyPanel">
   <nav class="dyTabs" aria-label="Dyno tools"><button data-dytab="run">Dyno</button><button data-dytab="tune">Tune</button><button data-dytab="presets">Presets</button></nav>
   <section class="dySheet"></section>
  </div>
 </div>
 </main>`;
  const root = host.querySelector(".ddDyno"),
    $ = (q) => root.querySelector(q);
  const panel = $(".dySheet"),
    room = $(".dyRoom"),
    rig = $(".dyRig");
  const fields = Object.fromEntries(
    [...root.querySelectorAll("[data-live]")].map((el) => [
      el.dataset.live,
      el,
    ]),
  );
  const status = (message) => {
    const el = $(".dyStatus");
    if (el) el.textContent = message;
  };
  const sliderKey = (key) =>
    key.startsWith("gear-") ? draft.gears[Number(key.slice(5))] : draft[key];
  const ambient = 82;
  let heat = ambient;
  function readout(rpm, hp, torque, boost, temp) {
    const numbers = {
      rpm: round(rpm),
      power: round(hp),
      torque: round(torque),
      boost: round(boost, 2),
      temp: round(temp),
    };
    for (const key in numbers)
      if (fields[key].textContent !== numbers[key])
        fields[key].textContent = numbers[key];
  }
  function resetRollers() {
    room.classList.remove("running", "flaring");
    ctx.spin?.(0);
    readout(spec.idle, 0, 0, 0, heat);
  }
  function peaks(active, compare) {
    return [
      ["hp", "Power", "hp"],
      ["torque", "Torque", "Nm"],
    ]
      .map(
        ([k, title, unit]) =>
          `<div><span>${title}</span><strong>${round(active[k])} ${unit}</strong><small>${round(active[k + "At"])} rpm ${compare ? " · " + delta(active[k] - compare[k]) + " " + unit : ""}</small></div>`,
      )
      .join("");
  }
  function showRun() {
    const line = latest || result;
    panel.innerHTML = `<div class="dyControls">
   <select aria-label="Dyno test gear" data-dygear>${car.ratios.map((r, i) => '<option value="' + (i + 1) + '" ' + (i + 1 === gear ? "selected" : "") + ">Gear " + (i + 1) + "</option>").join("")}</select>
   <button class="primary" data-pull ${loaded ? "" : "disabled"}>Run dyno</button>
  </div>
  <div class="dyStatus" role="status">${changed() ? "Unapplied changes. The dyno uses your fitted setup." : loaded ? "Full throttle from idle to the limiter." : "Loading your car…"}</div>
  <div class="dyPlot">
   <div class="ct-row"><span class="ct-tag dyLegend">${latest ? "Last pull" : "Predicted"}</span><small class="ct-muted dyCaption">${prior ? "Dashed · previous pull" : "Engine output by RPM"}</small></div>
   <div class="dyChart"></div><div class="dyPeaks">${peaks(line, prior)}</div>
  </div>
  <button class="secondary dyMix" data-dyshop="audio">Sound mixer</button>`;
    mark = chart($(".dyChart"), line, prior);
  }
  function stop(text) {
    running = false;
    cancelAnimationFrame(timer);
    voice?.close();
    voice = null;
    resetRollers();
    showRun();
    status(text);
    for (const b of root.querySelectorAll("[data-dytab],[data-dyshop]"))
      b.disabled = false;
  }
  const livePeaks = [0, 0];
  let lastPeakAt = 0;
  function frame(now) {
    if (!running || closed) return;
    timer = requestAnimationFrame(frame);
    if (now - previousFrame < 1000 / prefs.fps - 0.8) return;
    previousFrame = now;
    const dt = bound((now - lastTime) / 1000, 0, 0.25);
    lastTime = now;
    const elapsed = (now - pullStart) / 1000;
    const up = 6.4;
    const fraction = bound((elapsed - 0.45) / up, 0, 1);
    const coast = bound((elapsed - up - 0.45) / 1.65, 0, 1);
    const rpm = Math.round(
      spec.idle + (spec.limit - spec.idle) * fraction * (1 - coast) ** 2,
    );
    const rev = bound((rpm - spec.idle) / (spec.limit - spec.idle), 0, 1);
    const on = elapsed > 0.4 && coast === 0;
    const measured = powerAt(car, rpm);
    const boost = on ? car.boost * bound((rev - 0.08) * 2.6, 0, 1) : 0;
    heat +=
      dt *
      ((on ? (5.6 * rev) / Math.max(0.5, car.cooling) : 0) -
        0.12 * (heat - ambient));
    readout(rpm, on ? measured.hp : 0, on ? measured.torque : 0, boost, heat);
    const wheelRPM = rpm / (car.ratios[gear - 1] * car.finalDrive);
    ctx.spin?.(wheelRPM);
    rollerDistance = (rollerDistance + dt * wheelRPM * 0.086) % 6;
    room.style.setProperty("--dyno-speed", rollerDistance.toFixed(2) + "px");
    if (!coast) {
      mark(rpm);
      if (on) {
        livePeaks[0] = Math.max(livePeaks[0], measured.hp);
        livePeaks[1] = Math.max(livePeaks[1], measured.torque);
        if (now - lastPeakAt > 110) {
          const peaks = $(".dyPeaks").querySelectorAll("strong");
          peaks[0].textContent = round(livePeaks[0]) + " hp";
          peaks[1].textContent = round(livePeaks[1]) + " Nm";
          lastPeakAt = now;
        }
      }
    } else if (throttle) {
      voice?.lift(1);
      status("Coasting down…");
      mark(0);
    }
    throttle = on ? 1 : 0;
    voice?.update(rpm, rev, on, false, false, {
      boost: car.boost ? boost / car.boost : 0,
    });
    if (coast === 1) {
      prior = latest;
      latest = { ...result, gear };
      fleet.pulls = [latest, prior].filter(Boolean);
      ctx.save();
      stop("Pull saved · Gear " + gear + " · " + round(spec.limit) + " rpm");
    }
  }
  function start() {
    if (!loaded || running) return;
    running = true;
    for (const b of root.querySelectorAll(
      "[data-dytab],[data-dyshop],[data-dygear]",
    ))
      b.disabled = true;
    if (prefs.sound) {
      voice = meetAudio(spec, {
        dyno: true,
        flash: () => {
          if (prefs.particles && running) room.classList.add("flaring");
        },
      });
      voice.resume();
    }
    livePeaks.fill(0);
    mark = chart($(".dyChart"), result, latest);
    mark(spec.idle);
    $(".dyLegend").textContent = "Live sweep";
    $(".dyCaption").textContent = latest
      ? "Dashed · previous pull"
      : "Engine output by RPM";
    $(".dyPeaks").innerHTML =
      "<div><span>Peak power</span><strong>–</strong></div><div><span>Peak torque</span><strong>–</strong></div>";
    $("[data-pull]").textContent = "Stop run";
    status("Measuring power and torque…");
    room.classList.toggle("running", prefs.particles);
    throttle = 0;
    previousFrame = -1;
    lastTime = pullStart = performance.now();
    timer = requestAnimationFrame(frame);
  }

  function slider([key, label, min, max, step, help]) {
    return `<label class="dyAdjustment"><span>${label}<output data-value="${key}"></output></span><input aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${sliderKey(key)}" data-tuning="${key}"><small>${help}</small></label>`;
  }
  function previewStats() {
    const next = stats(ctx, id, "dry", draft);
    for (const el of root.querySelectorAll("[data-value]")) {
      const key = el.dataset.value,
        v = sliderKey(key);
      const format = {
        boost: round(next.boost, 2) + " bar",
        limiter: round(next.redline) + " rpm",
        launch: round(v * 100) + "%",
        nitrous: round(v * 100) + "% · " + round(next.nitrous, 1) + " s",
        finalDrive: round(next.finalDrive, 2),
        pressure: round(v) + " psi",
        suspension:
          v === 0
            ? "Neutral"
            : round(Math.abs(v * 100)) + "% " + (v < 0 ? "soft" : "firm"),
        differential: round(100 * v) + "%",
        bias: round(v * 100) + "%",
        aero: v === 0 ? "Neutral" : delta(v * 100) + "%",
      };
      el.textContent =
        format[key] ?? round(next.ratios[Number(key.slice(5))], 2) + ":1";
    }
    $(".dyComparison").textContent =
      round(next.hp) +
      " hp (" +
      delta(next.hp - car.hp) +
      ") · " +
      round(next.topSpeed) +
      " mph · " +
      round(next.risk * 100) +
      "% risk";
    $(".dyWarning").textContent = next.gearError
      ? "Each gear ratio must be lower than the one before."
      : next.warnings[0] || "No mechanical warnings";
    $("[data-applytune]").disabled = next.gearError || !changed();
  }
  function showTune() {
    const sliders = controls.filter(
      ([key]) =>
        (key !== "boost" || car.boost > 0) &&
        (key !== "nitrous" || car.nitrous > 0),
    );
    const section = (title, rows, open = false) =>
      `<details ${open ? "open" : ""}><summary>${title}</summary>${rows.map(slider).join("")}</details>`;
    const gears = car.ratios.map((_, i) => [
      "gear-" + i,
      "Gear " + (i + 1),
      0.8,
      1.2,
      0.01,
      i === 0
        ? "A shorter first gear can cause wheelspin."
        : "A smaller ratio stretches this gear.",
    ]);
    panel.innerHTML = `<div class="dyApply"><b class="dyComparison"></b><small class="dyWarning"></small>
  <div class="dyControls"><button class="secondary" data-neutral>Reset</button><button class="primary" data-applytune>Apply tune</button></div></div>
  <div class="dyTuner">
  ${section(
    "Engine & launch",
    sliders.filter(([k]) =>
      ["boost", "limiter", "launch", "nitrous"].includes(k),
    ),
    true,
  )}
  ${section("Gearbox", [controls[4], ...gears])}
  ${section("Chassis & grip", controls.slice(5))}
  ${!car.boost || !car.nitrous ? '<p class="ct-muted">Fit the relevant hardware to unlock ' + [!car.boost ? "boost" : "", !car.nitrous ? "nitrous" : ""].filter(Boolean).join(" and ") + " controls.</p>" : ""}
  <button class="secondary" data-dytab="presets">Save as preset</button>
  </div>`;
    previewStats();
  }
  function showPresets() {
    panel.innerHTML = `<p class="dyIntro">Load a starting setup or save your current adjustments here. Review and apply in Tune.</p>
  <div class="dyPresets">${recipes
    .map(
      ([name], i) => `<div>
   <div><b>${name}</b><small>${saved[i] ? "Saved setup" : "Suggested setup"}</small></div>
   <button class="secondary" data-loadtune="${i}">Load</button>
   <button class="secondary" data-savetune="${i}">${saved[i] ? "Replace" : "Save"}</button>
   </div>`,
    )
    .join("")}</div>`;
  }
  function show(v) {
    view = v;
    for (const button of root.querySelectorAll(".dyTabs button"))
      button.setAttribute("aria-pressed", String(button.dataset.dytab === v));
    if (v === "tune") showTune();
    else if (v === "presets") showPresets();
    else showRun();
  }
  root.oninput = (e) => {
    const key = e.target.dataset.tuning;
    if (!key) return;
    if (key.startsWith("gear-"))
      draft.gears[Number(key.slice(5))] = Number(e.target.value);
    else draft[key] = Number(e.target.value);
    previewStats();
  };
  root.onchange = (e) => {
    if (e.target.hasAttribute("data-dygear")) gear = Number(e.target.value);
  };
  root.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || closed) return;
    const d = b.dataset;
    if (d.pull != null) {
      if (running) stop("Pull cancelled. Last result kept.");
      else start();
      return;
    }
    if (running) return;
    if (d.dyshop) ctx.go(d.dyshop);
    if (d.dytab) show(d.dytab);
    if (d.neutral != null) {
      draft = tuneValues({ pressure: stats(ctx, id, "dry", {}).pressure }, n);
      showTune();
    }
    if (d.applytune != null) {
      if (stats(ctx, id, "dry", draft).gearError) return;
      fleet.tune = tuneValues(draft, n);
      ctx.save();
      ctx.go("dyno");
      ctx.notify("Tune fitted. Run the dyno to compare.");
    }
    if (d.loadtune != null) {
      const i = Number(d.loadtune);
      draft = saved[i] ? tuneValues(saved[i], n) : tuneRecipe(i, n);
      show("tune");
    }
    if (d.savetune != null) {
      if (stats(ctx, id, "dry", draft).gearError)
        return ctx.notify("Correct overlapping gear ratios first.");
      const i = Number(d.savetune);
      if (saved[i] && b.textContent === "Replace") {
        b.textContent = "Confirm";
        return;
      }
      saved[i] = tuneValues(draft, n);
      fleet.tunes = saved;
      ctx.save();
      showPresets();
      ctx.notify(recipes[i][0] + " setup saved.");
    }
  };
  function hide(e) {
    if ((e.type === "pagehide" || document.hidden) && running)
      stop("Pull interrupted. Last result kept.");
  }
  window.addEventListener("pagehide", hide);
  document.addEventListener("visibilitychange", hide);
  show(view);
  readout(spec.idle, 0, 0, 0, heat);
  Promise.resolve(ctx.mount(rig, "garage"))
    .then((ok) => {
      if (closed) return;
      if (ok === false) throw Error("Vehicle view unavailable");
      ctx.side?.();
      loaded = true;
      if (view === "run") showRun();
    })
    .catch(() => {
      if (!closed) {
        rig.textContent = "Vehicle unavailable. Reopen the dyno to retry.";
        status("Could not load vehicle.");
      }
    });
  return () => {
    closed = true;
    cancelAnimationFrame(timer);
    voice?.close();
    ctx.spin?.(0);
    window.removeEventListener("pagehide", hide);
    document.removeEventListener("visibilitychange", hide);
    root.onclick = root.onchange = root.oninput = null;
  };
}

export function audioScreen(host, ctx) {
  const labels = {
    engine: "Engine & exhaust",
    effects: "Mechanical effects & race cues",
    ambience: "Garage, track & weather",
    interface: "Menu sounds",
    music: "Menu music",
    crowd: "Meet crowd",
  };
  host.innerHTML = `<main class="ct-page ddDyno"><span class="ct-tag">Sound mixer</span><h2>Audio levels</h2>
 <p class="dyIntro">${settings().sound ? "These levels apply on this device." : "Sound is off. Enable engine sound in Settings to hear changes."}</p>
 <div class="ct-card dyMixer">${Object.entries(levels())
   .map(
     ([channel, value]) =>
       `<label class="dyAdjustment"><span>${labels[channel]}<output>${round(100 * value)}%</output></span><input aria-label="${labels[channel]}" data-channel="${channel}" type="range" min="0" max="100" value="${Math.round(value * 100)}"></label>`,
   )
   .join("")}</div>
 <button data-trymix class="secondary">Preview mix</button></main>`;
  const root = host.querySelector(".ddDyno");
  let voice, timer;
  const stop = () => {
    voice?.close();
    voice = null;
    cancelAnimationFrame(timer);
    root.querySelector("[data-trymix]").textContent = "Preview mix";
  };
  root.oninput = (e) => {
    if (!e.target.dataset.channel) return;
    if (voice) stop();
    setVolume(e.target.dataset.channel, e.target.value / 100);
    e.target.closest("label").querySelector("output").textContent =
      e.target.value + "%";
  };
  root.onchange = (e) => {
    if (settings().sound && e.target.dataset.channel)
      mixerPreview(e.target.dataset.channel);
  };
  root.onclick = (e) => {
    if (!e.target.closest("[data-trymix]")) return;
    if (voice) return stop();
    if (!settings().sound) {
      ctx.notify("Enable engine sound in Settings first.");
      return;
    }
    const car = ctx.stats(),
      spec = engineSpec({
        id: car.id,
        mods: {
          ...ctx.S.parts,
          powerStage: ctx.city.fleet[car.id]?.powerStage,
          tune: ctx.city.fleet[car.id]?.tune,
          swap: car.swap,
        },
      });
    voice = meetAudio(spec, { track: true, weather: "rain" });
    voice.resume();
    root.querySelector("[data-trymix]").textContent = "Stop preview";
    const start = performance.now();
    let lifted = false;
    const frame = (t) => {
      if (!voice) return;
      const u = Math.max(0, (t - start) / 2400);
      if (u >= 1 || document.hidden) return stop();
      const rev = Math.sin(u * Math.PI) * 0.81;
      voice.update(
        spec.idle + (spec.limit - spec.idle) * rev,
        rev,
        u < 0.52,
        false,
        false,
        { gear: u < 0.49 ? 1 : 2, speed: rev * 39, spin: u < 0.23 ? 0.44 : 0 },
      );
      if (!lifted && u > 0.55) {
        lifted = true;
        voice.lift(rev);
      }
      timer = requestAnimationFrame(frame);
    };
    timer = requestAnimationFrame(frame);
  };
  const visibility = () => {
    if (document.hidden) stop();
  };
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    stop();
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("visibilitychange", visibility);
    root.oninput = root.onchange = root.onclick = null;
  };
}
