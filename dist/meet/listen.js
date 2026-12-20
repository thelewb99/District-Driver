import { engineSpec, levels, meetAudio, motor } from "./engine.js";
import { settings } from "./settings.js";

// The shop replaces its DOM for every choice. Keep the motor, the throttle
// trace and the voice alive across those redraws. Change one part at a time.
let active;
const canHear = () => settings().sound && levels().engine > 0;
const clamp = (v) => Math.max(0, Math.min(1, v));

function show(controls, session) {
  const button = controls.querySelector(".ex-listen");
  button.setAttribute("aria-pressed", String(!!session));
  const part = controls.dataset.part === "manifold" ? "manifold" : "exhaust";
  button.setAttribute("aria-label", session ? "Stop " + part + " preview" : "Hear " + part + " rev");
  button.textContent = session ? "■ " + Math.round(session.drive.rpm / 10) * 10 : "Hear rev";
  controls.querySelector("[data-listen=sweep]").hidden = !session;
  for (const b of controls.querySelectorAll("[data-listen]")) {
    const pressed = b.dataset.listen === session?.mode;
    b.setAttribute("aria-pressed", String(pressed));
    if (b.dataset.listen === "hold") b.textContent = pressed ? "Lift" : "Hold";
  }
}

export function stopListening() {
  if (!active) return;
  const { controls, voice, frame, timeout } = active;
  active = null;
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
  document.removeEventListener("visibilitychange", stopListening);
  window.removeEventListener("pagehide", stopListening);
  window.removeEventListener("blur", stopListening);
  voice.close();
  show(controls, null);
}

// Prevent an unattended comparison continuing forever on a parked tab.
function renew(s) {
  clearTimeout(s.timeout);
  s.timeout = setTimeout(stopListening, 24000);
}

function mode(s, next) {
  if (s.throttle && (next === "idle" || next === "sweep")) {
    s.voice.lift(s.drive.rev);
    s.throttle = 0;
  }
  // A held note cannot stay stuck in a fuel cut.
  if (next === "hold" && s.drive.cut) s.drive.advance(0, false);
  s.mode = next;
  s.start = performance.now();
  s.last = 0;
  renew(s);
  show(s.controls, s);
}

// A repeatable rise, a partial-throttle plateau, a loaded pull to the
// limiter and a lift. Varying frame rates integrate the same effective pull.
function sweep(t, rise) {
  const ramp = clamp((t - 0.28) / 1.02);
  const pull = clamp((t - 1.80) / 1.25);
  return (0.34 * ramp + 0.66 * pull) * rise + Math.max(0, t - 3.05);
}

function tick(now) {
  const s = active;
  if (!s) return;
  const { controls, drive, spec, voice, last } = s;
  if (!controls.isConnected || document.hidden || !canHear()) return stopListening();
  const t = Math.max(last, (now - s.start) / 1000);
  const dt = t - last;
  let throttle = 0, quiet = false;
  if (s.mode === "blip" || s.mode === "sweep") {
    const full = s.mode === "sweep";
    const liftAt = full ? 3.19 : Math.min(0.43, spec.rise * 0.62);
    // Only the one-tap Hear rev demo stops automatically after a pull.
    // The interactive modes return to idle, ready for another comparison.
    if (s.once && t >= 4.85) return stopListening();
    quiet = s.once && t >= 4.77;
    if (last < liftAt) {
      const until = Math.min(t, liftAt);
      const seconds = full
        ? sweep(until, spec.rise) - sweep(last, spec.rise)
        : until - last;
      if (seconds > 0) drive.advance(seconds, true);
      else if (t < 0.28) drive.advance(dt, false);
      if (t >= liftAt) voice.lift(drive.rev);
    }
    if (t >= liftAt) {
      drive.advance(t - Math.max(last, liftAt), false);
      if (!s.once) {
        s.mode = "idle";
        show(controls, s);
      }
    } else throttle = !full ? 1 : t < 0.28 ? 0 : t < 1.30 ? 0.52 : t < 1.80 ? 0.24 : 1;
  } else if (s.mode === "hold") {
    // Latch the current note for one-handed comparisons. From idle, build
    // to a useful mid-range tone first and let Lift return it to idle.
    if (drive.rev < 0.52) drive.advance(Math.min(dt, 0.055), true);
    throttle = 0.35 + 0.26 * drive.rev;
  } else {
    drive.advance(dt, false);
  }
  voice.update(drive.rpm, drive.rev, throttle, drive.cut, quiet);
  if (Math.floor(t * 10) !== Math.floor(last * 10)) {
    const button = controls.querySelector(".ex-listen");
    const text = "■ " + Math.round(drive.rpm / 10) * 10;
    if (button.textContent !== text) button.textContent = text;
  }
  s.throttle = throttle;
  s.last = t;
  s.frame = requestAnimationFrame(tick);
}

export function listenControls({ mods, id, key, audition }) {
  const controls = document.createElement("div");
  controls.className = "ex-controls";
  controls.dataset.part = key;
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", key === "manifold" ? "Exhaust manifold preview" : "Exhaust preview");
  controls.innerHTML = `
    <button type="button" data-listen="idle" data-trymix>Idle</button>
    <button type="button" data-listen="blip" data-trymix>Blip</button>
    <button type="button" data-listen="hold" data-trymix>Hold</button>
    <button type="button" data-listen="sweep" data-trymix>Sweep</button>
    <button type="button" class="ex-listen" data-trymix></button>`;
  show(controls, null);
  if (!canHear()) {
    stopListening();
    const button = controls.querySelector(".ex-listen");
    button.disabled = true;
    button.textContent = "Sound off";
    button.removeAttribute("aria-label");
    controls.replaceChildren(settings().sound
      ? "Raise Engine & exhaust in the sound mixer"
      : "Turn on game sound in Settings", button);
    return controls;
  }
  const spec = engineSpec({ id, mods });
  const signature = JSON.stringify(spec);
  function start(next) {
    if (document.hidden || !canHear()) return;
    if (!active) {
      const drive = motor(spec);
      const voice = meetAudio(spec, { preview: true });
      // Unlock AudioContext synchronously within the original gesture.
      voice.resume();
      voice.update(drive.rpm, 0, 0, false, false);
      active = { controls, id, key, signature, spec, drive, voice, throttle: 0 };
      active.frame = requestAnimationFrame(tick);
      document.addEventListener("visibilitychange", stopListening);
      window.addEventListener("pagehide", stopListening);
      window.addEventListener("blur", stopListening);
    }
    active.once = !next;
    mode(active, next === "hold" && active.mode === "hold" ? "idle" : next || "sweep");
  }
  controls.onclick = (event) => {
    event.stopPropagation();
    const button = event.target.closest("button");
    if (!button) return;
    if (!button.dataset.listen && active) return stopListening();
    start(button.dataset.listen);
  };
  if (active && (active.id !== id || active.key !== key)) stopListening();
  if (active && active.signature !== signature) {
    // A donor-engine change cannot reuse the old crank/source graph.
    if (!active.voice.setSpec(spec)) stopListening();
    else {
      Object.assign(active, { signature, spec });
      // Apply the new collector to the held note before the next animation
      // frame. Reuse the live voice, crank position and exact throttle.
      if (active.mode === "hold") {
        const { drive, voice, throttle } = active;
        voice.update(drive.rpm, drive.rev, throttle, drive.cut, false);
      }
    }
  }
  if (active) {
    active.controls = controls;
    if (audition && active.once) {
      // Rerun the exact same trace for another part, not whichever RPM
      // happened to be audible at the moment the option was tapped.
      active.drive = motor(active.spec);
      active.throttle = 0;
      mode(active, "sweep");
    } else {
      // Keep an explicitly chosen hold / blip / sweep alive for A/B.
      renew(active);
      show(controls, active);
    }
  } else if (audition) {
    // Audition parts under load, not on indistinguishable idle alone.
    // No explicit mode means the finite sweep closes itself after 4.85 s.
    start();
  }
  return controls;
}
