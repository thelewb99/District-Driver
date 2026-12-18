import { engineSpec, levels, meetAudio, motor } from "./engine.js";
import { settings } from "./settings.js";

// One short free-rev at a time. No Web Audio graph exists until a deliberate
// tap, even if the user scrolls through dozens of parked builds.
let playing;
function stop() {
  if (!playing) return;
  const { frame, timer, voice, button } = playing;
  playing = null;
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  window.removeEventListener("pagehide", stop);
  window.removeEventListener("blur", stop);
  document.removeEventListener("visibilitychange", stop);
  document.removeEventListener("click", outside, true);
  voice.close();
  button.setAttribute("aria-pressed", "false");
}
function outside(event) {
  if (!playing?.button.contains(event.target)) stop();
}

function play(button, id, mods) {
  const same = playing?.button === button;
  stop();
  if (same || !settings().sound || !levels().engine || document.hidden) return;
  const spec = engineSpec({id, mods}), drive = motor(spec);
  const voice = meetAudio(spec, {preview:true});
  voice.resume();
  button.setAttribute("aria-pressed", "true");
  const start = performance.now();
  const run = playing = { button, voice, timer: setTimeout(stop, 4400) };
  let last = 0;
  // Keep the blip and long pull tied to engine inertia. Integrate across
  // throttle edges even if a new car render costs the browser a frame.
  const edges = [.56, .56 + .44 * spec.rise, 1.63, 1.63 + .96 * spec.rise];
  let step = 0;
  function tick(now) {
    if (playing !== run) return;
    const t = Math.max(last, (now - start) / 1000);
    if (t >= 4.25 || !button.isConnected || !settings().sound ||
        !levels().engine || document.hidden) return stop();
    while (step < edges.length && t >= edges[step]) {
      drive.advance(edges[step] - last, step % 2 === 1);
      if (step % 2) voice.lift(drive.rev);
      last = edges[step++];
    }
    const gas = step % 2 === 1;
    drive.advance(t - last, gas);
    last = t;
    voice.update(drive.rpm, drive.rev, gas, drive.cut, false);
    run.frame = requestAnimationFrame(tick);
  }
  tick(start);
  window.addEventListener("pagehide", stop);
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", stop);
  document.addEventListener("click", outside, true);
}

export function carButton(id, name, fitted) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "car-listen";
  button.dataset.hearCar = id;
  button.dataset.trymix = "";
  button.disabled = !settings().sound || !levels().engine;
  const label = button.disabled ? "Sound off" : fitted ? "Hear build" : "Hear car";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", label + " · " + name);
  button.title = button.disabled ? "Enable game sound and engine volume" :
    name + (fitted ? " · Fitted engine and exhaust" : " · Stock engine and exhaust");
  button.innerHTML = '<span class="car-speaker" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12"/></svg></span><span class="car-word">' + label + '</span><span class="car-stop">Stop</span>';
  button.onclick = event => {
    event.stopPropagation();
    play(button, id, fitted || {system:0});
  };
  return button;
}

export function bindCarSounds(root, getCar, installed) {
  for (const card of root.querySelectorAll(".st-art, .vehicle")) {
    const id = card.querySelector("[data-card]")?.dataset.card;
    if (!id) continue;
    card.append(carButton(id, getCar(id)[2], installed(id)));
  }
}
