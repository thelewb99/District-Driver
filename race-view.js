import { streetAudio } from "./street-audio.js";
import { simulation } from "./modes.js";
import { streetScene } from "./street-scene.js";
import { streetRoute } from "./street-route.js";

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const pct = (x) => Math.round(100 * x) + "%";
const escape = (x) => String(x).replace(/[&<>"']/g, (key) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[key]);
const parts = { engine: "Engine", clutch: "Clutch", shaft: "Shafts", tyres: "Tyres", cooling: "Cooling" };
const events = {
  drag: "Street dash", sprint: "Junction sprint", roll: "Rolling start", trap: "Speed trap",
  mile: "City mile", time: "Time attack", endurance: "Endurance",
  drift: "Drift", hill: "Hill climb", circuit: "Circuit", bracket: "Handicap", pink: "Pink slip",
};
const weather = {
  dry: "Dry", rain: "Rain", heavy: "Heavy rain", snow: "Snow",
  cold: "Cold", heat: "Heatwave", street: "Loose", strip: "Grippy",
};
const icons = {
  pause: "M9 5v14M15 5v14",
  safe: "M12 3l8 3v5q0 7 -8 10q-8 -3 -8 -10V6Z M8 11l3 3 5 -5",
  full: "M3 18l8 -6 -8 -6m9 12 8 -6 -8 -6",
  repair: "M14 5a6 6 0 0 0 -2 6l-8 7a2 2 0 0 0 3 3l7 -8a6 6 0 0 0 7 -7l-4 4 -3 -3 4 -4q-2 -1 -4 2Z",
  retire: "M5 21V5q4 -3 8 -1t7 0v9q-3 2 -7 0t-8 1",
  alert: "M12 3L2 20h20L12 3Zm0 6v4m0 3v.1",
  camera: "M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 10l6-4v12l-6-4",
  sun: "M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M2 12H.5M23.5 12H22M12 2V.5M12 23.5V22M4 4l1.4 1.4M20 4l-1.4 1.4M4 20l1.4-1.4M20 20l-1.4-1.4",
  rain: "M5 15a4.5 4.5 0 0 1 0-9a6.7 6.7 0 0 1 12.5 1A4.2 4.2 0 1 1 18 15M8 14l-3 7m8-7l-3 7m8-7l-3 7",
  snow: "M12 1v22M2 6l20 12M2 18L22 6M9 3l3 3 3-3M9 21l3-3 3 3M2 10l4-2-1-4m14 16-1-4 4-2M2 14l4 2-1 4m14-16-1 4 4 2",
  timer: "M4 14a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 14l4-3M10 2h4M19 8l2-2",
  order: "M10 6h12M10 12h12M10 18h12M2 6h2M2 12h2M2 18h2",
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${name === "pause" ? 3 : 2}" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
const read = (key) => `<b data-read="${key}"></b>`;
const paint = (value) => /^#[0-9a-f]{6}$/i.test(value) ? value : "#e7eaf0";
const seconds = t => t.toFixed(2) + " s";
const interval = (r, unit) => unit !== "s" ? r.value.toFixed(unit === "mph" ? 1 : 0) + " " + unit
  : r.finished ? "Finished" : r.place === 1 ? "Leader" : "+" + seconds(r.gap);
const nextView = { follow: "wide", wide: "close", close: "follow" };

function runningOrder(sim) {
  return `<ol class="md-order">${[...sim.racers].sort((a, b) => a.place - b.place).map(r =>
    `<li${r.id === 0 ? ' class="md-me"' : ""}><strong>${r.place}</strong>
      <i style="background:${paint(r.colour)}"></i><b>${escape(r.name)}</b>
      <span>${interval(r, sim.unit)}</span></li>`).join("")}</ol>`;
}

function cockpit(e, sim) {
  const name = e.name.split(" · ").at(-1);
  const weatherIcon = ["heavy","rain"].includes(e.weather) ? "rain" :
    ["snow","cold"].includes(e.weather) ? "snow" : "sun";
  const distance = sim.total >= 1000 ? +(sim.total / 1000).toFixed(2) + " km" : Math.round(sim.total) + " m";
  return `<header>
    <div class="md-place" aria-label="Race position">${read("place")}<span>/6</span></div>
    <div class="md-title"><small>${events[e.mode]} · ${distance}</small>
      <h2 title="${escape(e.name)}">${escape(name)}</h2></div>
    <div class="md-lap"><small>Lap</small>${read("lap")}</div>
    <button data-md="pause" aria-label="Pause race">${icon("pause")}</button>
    <div class="md-strip">
      <span class="md-${weatherIcon}">${icon(weatherIcon)}${weather[e.weather] || "Dry"}</span>
      <span>${icon("timer")}${read("time")}</span>
      <span class="md-gap">${read("gapLabel")} ${read("gap")}</span>
    </div>
    <div class="md-distance"><i></i></div>
  </header>
  <div class="md-scene">
    <canvas aria-label="${sim.drift ? "Live drift race with six cars" : "Live street race with six cars"}"></canvas>
    <div class="md-grid" role="status">
      <div class="md-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <strong>Preparing the grid</strong>
      <div class="md-recovery">
        <button data-md="retry">Try again</button>
        <button data-md="back" hidden>Back to event</button>
      </div>
    </div>
    <button data-md="order" aria-label="Show running order" title="Running order">
      <svg class="md-route" viewBox="0 0 84 51" aria-hidden="true"></svg>
      <span>${icon("order")}Order</span>
    </button>
    <button data-md="camera" data-view="follow" aria-label="Switch to wide camera" aria-pressed="false" title="Switch to wide camera">${icon("camera")}</button>
    <div class="md-toast" role="status" hidden></div>
  </div>
  <div class="md-standings"><small>Running order</small>${runningOrder(sim)}</div>
  <div class="md-panel">
    <div class="md-line">
      <b class="md-speed"><span data-read="speed"></span> <small>mph</small></b>
      <span>${sim.unit === "pts" ? read("score") + " pts" : read("progress") + " done"}</span>
      <span class="md-stress">Stress ${read("stress")}</span>
      <span title="Risk of failing to finish">DNF<span class="md-risk-label"> risk</span> ${read("risk")}</span>
    </div>
    <div class="md-health" aria-label="Car condition">${Object.entries(parts).map(([part, label]) =>
      `<div><span>${label}</span>${read(part)}<i></i></div>`).join("")}</div>
    ${sim.drift ? `<div class="md-drift" aria-label="Drift angle and control">
      <div class="md-drift-read"><strong data-read="driftCue">STRAIGHT</strong><span>Angle ${read("driftAngle")}</span></div>
      <div class="md-drift-meter" aria-hidden="true"><i></i><em></em></div>
      <button class="md-drift-hold" data-md="drift" aria-label="Hold to drift, release to straighten" aria-pressed="false">Hold to drift <span>Release in the green zone</span></button>
    </div>` : ""}
    <div class="md-controls">
      <button data-md="safe">${icon("safe")}<span>${sim.boosted ? "Low boost" : "Ease off"}</span></button>
      <button data-md="full">${icon("full")}${read("fullLabel")}</button>
      <button data-md="retire">${icon("retire")}<span>Retire</span></button>
    </div>
  </div>
  <dialog class="md-modal" aria-labelledby="md-dialog-title" aria-describedby="md-description"></dialog>`;
}

// Plot a single lap of the actual circuit and reuse the geometry for the
// timing dots. Draw the player last, even when the pack is tightly grouped.
function timingMap(svg, e, sim, standings) {
  const route = streetRoute(e);
  const points = Array.from({ length: 161 }, (_, i) => route.at(i / (160 * route.laps)));
  const bounds = ["x", "y"].map(k => {
    const values = points.map(p => p[k]);
    const first = Math.min(...values), last = Math.max(...values);
    return { centre: (first + last) / 2, size: last - first };
  });
  const [x, y] = bounds;
  const scale = Math.min(71 / (x.size || 1), 38 / (y.size || 1));
  const at = p => [42 + (p.x - x.centre) * scale, 25.5 + (p.y - y.centre) * scale];
  const path = points.map(p => at(p).map(n => n.toFixed(1)).join(",")).join(" ");
  svg.innerHTML = `<polyline points="${path}" fill="none" stroke="#a6acbe" stroke-width="2.2" stroke-linejoin="round"/>
    ${[...sim.racers].reverse().map(r =>
      `<circle data-driver="${r.id}" r="${r.id === 0 ? 4.6 : 3.4}" fill="${r.id === 0 ? "#fe3354" : paint(r.colour)}" stroke="${r.id === 0 ? "#fff" : "#11131c"}" stroke-width="1.4"/>`).join("")}`;
  const dots = [...svg.querySelectorAll("[data-driver]")].reverse();
  const largeScreen = window.matchMedia("(min-width: 935px) and (min-height: 630px)");
  let next = 0;
  return function update(dt) {
    next -= dt;
    const moved = next <= 0 || dt === 0 || sim.issue || sim.result;
    for (const r of sim.racers) {
      const el = dots[r.id];
      if (el.dataset.place !== String(r.place)) el.dataset.place = r.place;
      if (!moved) continue;
      const [dx,dy] = at(route.at(r.progress));
      el.setAttribute("cx", dx.toFixed(2));
      el.setAttribute("cy", dy.toFixed(2));
      if (largeScreen.matches) {
        const row = standings.children[r.place - 1];
        if (row.children[2].textContent !== r.name) {
          row.classList.toggle("md-me", r.id === 0);
          row.children[1].style.background = paint(r.colour);
          row.children[2].textContent = r.name;
        }
        const gap = interval(r, sim.unit);
        if (row.lastElementChild.textContent !== gap) row.lastElementChild.textContent = gap;
      }
    }
    if (moved) next = .065;
  };
}

function radio(mode, e, sim) {
  const pink = e.mode === "pink";
  const quit = `<button data-md="retire">${icon("retire")}${pink ? "Forfeit car…" : "Retire…"}</button>`;
  if (mode === "order") {
    return `<small>Race paused · Lap ${Math.min(sim.laps, Math.floor(sim.progress * sim.laps) + 1)}/${sim.laps}</small>
      <h2 id="md-dialog-title">Running order</h2>
      <p id="md-description">${sim.unit === "s" ? "Gaps to the leader" : sim.unit === "mph" ? "Ranked by current speed. Fastest speed at the finish wins." : "Ranked by drift points so far. Highest final score wins."}</p>
      ${runningOrder(sim)}
      <button data-md="resume">Resume race</button>`;
  }
  if (mode === "retire") return `
    <small>Confirm retirement</small><h2 id="md-dialog-title">${pink ? "Give up your car?" : "Retire from the race?"}</h2>
    <p id="md-description">${pink ? "You will lose your car to " + escape(e.opponent) + "." : "This counts as a loss. Wear so far stays on the car."}</p>
    <button data-md="cancel">Keep racing</button>
    <button data-md="confirm" class="md-danger">${pink ? "Forfeit my car" : "Retire now"}</button>`;
  if (mode === "pause") return `
    <small>Race paused · ${sim.rate}× playback</small><h2 id="md-dialog-title">${escape(e.name)}</h2>
    <p id="md-description">${sim.drift ? "Hold Drift approaching a bend. Release and feather it to keep the angle in green; points reward controlled slides. The car follows the route. " : "The car drives itself. "}${sim.boosted ? "Low boost" : "Easing off"} relieves stress and reduces failure risk at the cost of speed. Watch the gap to the car behind before lifting. ${pink ? "Retiring forfeits your car." : ""}</p>
    <button data-md="resume">Resume race</button>${quit}`;
  const issue = sim.issue;
  const choices = issue.choices.filter(({ id }) => id !== "retire").map(({ id, label, hint, risk }) =>
    `<button data-md="resolve" data-choice="${escape(id)}" class="${risk ? "md-risk" : ""}">
      ${icon(({ push: "full", ease: "safe", repair: "repair" })[id] || "alert")}
      <span>${escape(label)}<em>${escape(hint || "")}</em></span>
    </button>`).join("");
  const gap = sim.unit === "s"
    ? (sim.ahead == null ? "Leading" : seconds(sim.ahead) + " to P" + (sim.place - 1))
    : "Target " + sim.target.toFixed(sim.unit === "mph" ? 1 : 0) + " " + sim.unit;
  const defence = sim.unit === "s" && sim.behind != null
    ? " P" + (sim.place + 1) + " is " + seconds(sim.behind) + " behind." : "";
  const span = issue.toFinish ? issue.metres + " m to the finish" : "the next " + issue.metres + " m";
  return `<small>${icon("alert")} Race paused · P${sim.place} · ${gap}</small>
    <h2 id="md-dialog-title">${escape(issue.title)}</h2>
    <p id="md-description">${escape(issue.text)}${defence} Estimates cover ${span}.</p>
    ${choices}${quit}`;
}
export function raceScreen(host, ctx, e) {
  const stats = ctx.stats(ctx.S.carId, e.weather);
  const sim = simulation(stats, e);
  const audio = streetAudio(ctx.sound, e, sim, stats);
  sim.racers[0].colour = paint(ctx.S.paint?.body);
  const root = document.createElement("section");
  root.className = "md-screen";
  root.innerHTML = cockpit(e, sim);
  host.replaceChildren(root);
  const find = (q) => root.querySelector(q);
  const gridMessage = find(".md-grid strong");
  const map = timingMap(find(".md-route"), e, sim, find(".md-standings ol"));
  const distance = find(".md-distance i");
  const modal = find("dialog"), toast = find(".md-toast");
  const fields = Object.fromEntries([...root.querySelectorAll("[data-read]")].map(el => [el.dataset.read, el]));
  const safe = find("[data-md=safe]"), full = find("[data-md=full]");
  const laps = sim.laps;
  const driftButton = find("[data-md=drift]");
  let driftPointer = null, driftKey = false;
  function controlDrift(active) {
    if (!driftButton || closed) return;
    sim.setDrift(active && !paused && !driftButton.disabled);
    driftButton.setAttribute("aria-pressed", String(sim.drift.held));
  }
  function releaseDrift() {
    const pointer = driftPointer;
    driftPointer = null;
    driftKey = false;
    if (pointer!==null && driftButton?.hasPointerCapture(pointer)) driftButton.releasePointerCapture(pointer);
    controlDrift(false);
  }
  if (driftButton) {
    driftButton.disabled=true;
    driftButton.addEventListener("pointerdown", ev => {
      if (ev.button!==0 || driftPointer!==null || paused || driftButton.disabled) return;
      ev.preventDefault();
      driftPointer=ev.pointerId;
      driftButton.setPointerCapture(ev.pointerId);
      controlDrift(true);
    });
    const release = ev => { if (ev.pointerId===driftPointer) releaseDrift(); };
    for (const event of ["pointerup","pointercancel","lostpointercapture"]) driftButton.addEventListener(event,release);
    driftButton.addEventListener("contextmenu", ev => ev.preventDefault());
  }
  let cameraNotice = "", cameraUntil = 0;
  let scene, previous, raf, closed = false, paused = "", returnTo = "", notice = "", noticeUntil = 0;
  async function prepareGrid() {
    root.dataset.grid = "loading";
    gridMessage.textContent = "Preparing the grid";
    try {
      const configs = ctx.streetBuilds?.(sim.racers);
      scene = streetScene(find("canvas"), ctx.S, e, sim, configs);
      if (configs) {
        draw(0);
        await scene.ready;
      }
      if (closed) return;
      root.dataset.grid = "ready";
      draw(0);
    } catch (error) {
      if (closed) return;
      console.warn("Could not prepare the grid", error);
      scene?.close();
      scene = null;
      root.dataset.grid = "error";
      gridMessage.textContent = "Couldn’t load the cars";
      find("[data-md=back]").hidden = !ctx.cancelGrid;
      draw(0);
      return;
    }
    ctx.gridReady?.();
    // A pause, blur or retirement prompt during loading takes precedence.
    if (!paused) resume();
  }
  function set(key, text) {
    if (fields[key].textContent !== String(text)) fields[key].textContent = text;
  }
  function draw(dt) {
    const ready = root.dataset.grid === "ready";
    if (ready) scene.draw(dt);
    map(dt);
    const secs = sim.elapsed;
    const tenths = Math.floor(secs * 10);
    set("time", Math.floor(tenths / 600) + ":" + ((tenths % 600) / 10).toFixed(1).padStart(4, "0"));
    set("lap", Math.min(laps, Math.floor(sim.progress * laps) + 1) + "/" + laps);
    set("speed", Math.round(sim.mph));
    set("place", "P" + sim.place);
    set("gapLabel", sim.unit === "s" ? (sim.place === 1 ? "Lead" : "To P" + (sim.place - 1)) : "Target");
    set("gap", sim.unit === "s" ? seconds(sim.ahead ?? sim.behind) : sim.target.toFixed(sim.unit === "mph" ? 1 : 0) + " " + sim.unit);
    if (sim.unit === "pts") set("score", Math.floor(sim.score));
    else set("progress", Math.floor(sim.progress * 100) + "%");
    distance.style.transform = "scaleX(" + clamp(sim.progress).toFixed(4) + ")";
    const stress = clamp(sim.stress ?? 0);
    set("stress", Math.floor(stress * 100) + "%");
    const meter = fields.stress.parentElement;
    meter.style.setProperty("--load", pct(stress));
    meter.style.setProperty("--heat", stress >= 1 ? "#ff647a" : stress >= .7 ? "#ffd17f" : "#64e5bf");
    set("risk", sim.risk > 0 && sim.risk < .005 ? "<1%" : pct(sim.risk));
    fields.risk.style.color = sim.risk >= .4 ? "#ff647a" : sim.risk >= .15 ? "#ffd17f" : "#64e5bf";
    for (const part in parts) {
      const value = clamp(sim.condition[part], 0, 100);
      set(part, Math.round(value) + "%");
      const el = fields[part].nextElementSibling;
      el.style.setProperty("--health", value.toFixed(1) + "%");
      el.style.setProperty("--tint", value < 35 ? "#ff5b70" : value < 65 ? "#ffc65d" : "#64e5bf");
    }
    set("fullLabel", sim.limit < 1 ? "Max " + pct(sim.limit) : "Full power");
    if (full.getAttribute("aria-pressed") !== String(sim.pace === "full")) {
      full.setAttribute("aria-pressed", sim.pace === "full");
      safe.setAttribute("aria-pressed", sim.pace === "safe");
    }
    const locked = !ready || sim.stop > 0;
    if (full.disabled !== locked) full.disabled = safe.disabled = locked;
    if (driftButton) {
      const d=sim.drift, degrees=Math.round(Math.abs(d.angle)*180/Math.PI);
      set("driftAngle", degrees + "°");
      set("driftCue", d.cue === "CONTROL" ? "GREEN · FEATHER" : d.cue);
      const meter=find(".md-drift-meter");
      meter.style.setProperty("--drift-angle", clamp(degrees/60)*100+"%");
      meter.dataset.cue=d.zone && d.quality>.85 ? "green" : d.cue==="RELEASE" ? "red" : "idle";
      if (driftButton.disabled !== locked) driftButton.disabled=locked;
      if (locked && d.held) releaseDrift();
      driftButton.setAttribute("aria-pressed", String(d.held));
    }
    if (notice !== sim.notice) {
      notice = sim.notice;
      noticeUntil = secs + 3.5 * sim.rate;
      cameraUntil = 0;
    }
    const message = sim.stop > 0 ? "Repairing · " + sim.stop.toFixed(1) + " s" :
      (secs < cameraUntil && cameraNotice) ||
      (secs < noticeUntil && notice) || (sim.spraying ? "Nitrous" : "");
    if (toast.textContent !== message) toast.textContent = message;
    if (toast.hidden !== !message) toast.hidden = !message;
  }
  function cleanup() {
    if (closed) return;
    releaseDrift();
    closed = true;
    audio?.close();
    cancelAnimationFrame(raf);
    if (modal.open) modal.close();
    scene?.close();
    window.removeEventListener("blur", autoPause);
    window.removeEventListener("pagehide", autoPause);
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("keydown", keys);
    window.removeEventListener("keyup", keyUp);
  }
  function pause(mode) {
    if (closed) return;
    if (mode === "retire") returnTo = paused;
    releaseDrift();
    paused = mode;
    audio?.pause();
    cancelAnimationFrame(raf);
    modal.innerHTML = radio(mode, e, sim);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    modal.querySelector("button")?.focus({ preventScroll: true });
  }
  function resume() {
    if (closed) return;
    if (sim.result) {
      // Voluntary retirement can still carry an earlier, minor incident.
      if (sim.result.dnf && sim.result.incident?.severity === 1) audio?.warning(true);
      cleanup();
      ctx.finish(sim.result);
      return;
    }
    if (sim.issue) return pause("issue");
    if (modal.open) modal.close();
    paused = "";
    if (root.dataset.grid !== "ready") return;
    audio?.resume();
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
    // Only the advancing clock can raise a new fault. Reopening the same
    // decision after cancelling retirement must not play it again.
    if (sim.issue?.mechanical) audio?.warning();
    if (sim.result || sim.issue) return resume();
    audio?.update(scene);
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
    if (key === "retry" && root.dataset.grid === "error") return prepareGrid();
    if (key === "back" && root.dataset.grid === "error" && ctx.cancelGrid) {
      cleanup();
      return ctx.cancelGrid();
    }
    if (key === "camera" && !paused && root.dataset.grid === "ready") {
      const view = nextView[button.dataset.view];
      button.dataset.view = view;
      button.setAttribute("aria-pressed", String(view === "wide"));
      button.title = "Switch to " + nextView[view] + " camera";
      button.setAttribute("aria-label", button.title);
      cameraNotice = view[0].toUpperCase() + view.slice(1) + " camera";
      cameraUntil = sim.elapsed + 1.35 * sim.rate;
      scene.camera(view);
      return;
    }
    if (key === "pause" || key === "retire" || key === "order") return pause(key);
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
    if (ev.code==="Space" && driftButton && !paused && !driftButton.disabled && !ev.repeat) {
      ev.preventDefault();
      driftKey=true;
      controlDrift(true);
      return;
    }
    if (ev.code === "Escape" && !ev.repeat && !paused) {
      ev.preventDefault();
      pause("pause");
    }
  }
  function keyUp(ev) {
    if (ev.code==="Space" && driftKey) {
      ev.preventDefault();
      driftKey=false;
      if (driftPointer===null) controlDrift(false);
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
  window.addEventListener("keyup", keyUp);
  prepareGrid();
  return cleanup;
}
