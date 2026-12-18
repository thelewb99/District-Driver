import { engineSpec, levels, meetAudio, motor } from "./engine.js";
import { settings } from "./settings.js";

let active;

export function stopListening() {
  if (!active) return;
  const { button, voice, frame, timeout } = active;
  active = null;
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
  document.removeEventListener("visibilitychange", stopListening);
  window.removeEventListener("pagehide", stopListening);
  window.removeEventListener("blur", stopListening);
  voice.close();
  button.textContent = "Hear rev";
  button.setAttribute("aria-pressed", "false");
}

export function listenButton(mods, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ex-listen";
  button.dataset.trymix = ""; // Skip the usual menu click and workshop noise.
  button.textContent = "Hear rev";
  button.setAttribute("aria-pressed", "false");
  if (!settings().sound || !levels().engine) {
    button.disabled = true;
    button.textContent = "Sound off";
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
    button.textContent = "Stop";
    button.setAttribute("aria-pressed", "true");

    // Brief idle, one pull to the limiter, then lift and coast. Split the
    // throttle transition at the same time even on a low frame rate display.
    const start = performance.now();
    const liftAt = 0.22 + spec.rise;
    let last = 0;
    function tick(now) {
      if (active?.voice !== voice) return;
      const t = Math.max(last, (now - start) / 1000);
      if (
        t >= 2.85 ||
        !button.isConnected ||
        document.hidden ||
        !settings().sound
      )
        return stopListening();
      if (t > 0.14 && last < liftAt)
        drive.advance(Math.min(t, liftAt) - Math.max(last, 0.14), true);
      if (last < liftAt && t >= liftAt) voice.lift(drive.rev);
      if (t >= liftAt) drive.advance(t - Math.max(last, liftAt), false);
      voice.update(
        drive.rpm,
        drive.rev,
        t > 0.14 && t < liftAt,
        drive.cut,
        t > 2.77,
      );
      last = t;
      active.frame = requestAnimationFrame(tick);
    }
    active = {
      button,
      voice,
      frame: requestAnimationFrame(tick),
      timeout: setTimeout(stopListening, 2900),
    };
    document.addEventListener("visibilitychange", stopListening);
    window.addEventListener("pagehide", stopListening);
    window.addEventListener("blur", stopListening);
  };
  return button;
}
