import { engineSpec, levels, meetAudio, motor } from "./engine.js";
import { settings } from "./settings.js";

let active;

export function stopListening() {
  if (!active) return;
  const { button, voice, frame, timeout, audition } = active;
  active = null;
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
  document.removeEventListener("visibilitychange", stopListening);
  window.removeEventListener("pagehide", stopListening);
  window.removeEventListener("blur", stopListening);
  voice.close();
  button.textContent = "Hear rev";
  button.setAttribute("aria-label", "Hear exhaust rev");
  button.setAttribute("aria-pressed", "false");
  return audition;
}

export function listenButton(mods, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ex-listen";
  button.dataset.trymix = ""; // Skip the usual menu click and workshop noise.
  button.textContent = "Hear rev";
  button.setAttribute("aria-label", "Hear exhaust rev");
  button.setAttribute("aria-pressed", "false");
  if (!settings().sound || !levels().engine) {
    button.disabled = true;
    button.textContent = "Sound off";
    button.removeAttribute("aria-label");
    button.title = settings().sound
      ? "Raise Engine & exhaust in the sound mixer"
      : "Enable engine sound in Settings";
    return button;
  }

  button.onclick = (event) => {
    event.stopPropagation();
    const playing = active?.button === button;
    stopListening();
    if (playing || document.hidden || !settings().sound || !levels().engine)
      return;

    const spec = engineSpec({ id, mods });
    const drive = motor(spec);
    const voice = meetAudio(spec, { preview: true });
    // Safari needs the audio context opened within the original tap.
    voice.resume();
    voice.update(drive.rpm, 0, false, false, false);
    button.textContent = "■ " + spec.idle;
    button.setAttribute("aria-pressed", "true");

    button.setAttribute("aria-label", "Stop exhaust preview");
    // Run every system on the same throttle trace. Give the resonators time
    // to ring at part throttle, then let the real limiter and overrun take over.
    const start = performance.now();
    const liftAt = 3.19, end = 4.85;
    // Effective full-throttle seconds. The motor controls RPM, fuel cut and decay.
    function pull(t) {
      const ramp = Math.max(0, Math.min(1, (t - 0.28) / 1.02));
      const sweep = Math.max(0, Math.min(1, (t - 1.80) / 1.25));
      return (0.34 * ramp + 0.66 * sweep) * spec.rise +
        Math.max(0, Math.min(t, liftAt) - 3.05);
    }
    let last = 0;
    function tick(now) {
      if (active?.voice !== voice) return;
      const t = Math.max(last, (now - start) / 1000);
      if (
        t >= end ||
        !button.isConnected ||
        document.hidden ||
        !settings().sound ||
        !levels().engine
      )
        return stopListening();
      if (last < liftAt) drive.advance(pull(t) - pull(last), true);
      if (last < liftAt && t >= liftAt) voice.lift(drive.rev);
      if (t >= liftAt) drive.advance(t - Math.max(last, liftAt), false);
      const load = t < 0.28 || t >= liftAt ? 0 :
        t < 1.30 ? 0.52 : t < 1.80 ? 0.24 : 1;
      voice.update(drive.rpm, drive.rev, load, drive.cut, t > end - 0.08);
      if (Math.floor(t * 10) !== Math.floor(last * 10))
        button.textContent = "■ " + Math.round(drive.rpm / 10) * 10;
      last = t;
      active.frame = requestAnimationFrame(tick);
    }
    active = {
      audition: {id, system: mods.system, manifold: mods.manifold},
      button,
      voice,
      frame: requestAnimationFrame(tick),
      timeout: setTimeout(stopListening, (end + 0.05) * 1000),
    };
    document.addEventListener("visibilitychange", stopListening);
    window.addEventListener("pagehide", stopListening);
    window.addEventListener("blur", stopListening);
  };
  return button;
}
