import { createVoice, engineSpec, exhaustBands, levels, motor, safetyCurve } from "./engine.js";
import { previewDrive } from "./preview-texture.js";
import { sample, takeFocus } from "./soundtrack.js";
import { takes } from "./audio/takes.js";
import { settings } from "./settings.js";

// The Cars button plays a whole recorded take at its native speed. Keep
// transients and overrun intact, including the pauses between throttle blips.
let playing;
const enabled = () => settings().sound && levels().engine > 0 && !document.hidden;
function stop() {
  if (!playing) return;
  const { frame, timer, ctx, button, bus, release, source } = playing;
  playing = null;
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  window.removeEventListener("pagehide", stop);
  window.removeEventListener("blur", stop);
  document.removeEventListener("visibilitychange", stop);
  document.removeEventListener("click", outside, true);
  button.removeAttribute("aria-busy");
  button.setAttribute("aria-pressed", "false");
  if (source) source.onended = null;
  release();
  const close = () => ctx.close().catch(() => {});
  if (ctx.state !== "running" || document.hidden) return close();
  bus.gain.setTargetAtTime(0, ctx.currentTime, .005);
  setTimeout(close, 36);
}
function outside(event) {
  if (!playing?.button.contains(event.target)) stop();
}

// Stock keeps the original microphone recording. For a build, use the
// garage's runner delays and EQ on that same take without re-pitching it.
function playback(run, spec, buffer) {
  const { ctx, bus } = run;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const { front, rear } = exhaustBands(spec);
  const { sound, header } = spec;
  let output = src;
  function band(hz, db, q = 1, type = "peaking") {
    if (!db) return;
    const eq = ctx.createBiquadFilter();
    eq.type = type;
    eq.frequency.value = hz;
    eq.gain.value = db;
    eq.Q.value = q;
    output.connect(eq);
    output = eq;
  }
  if (header.reflection) {
    const sum = ctx.createGain();
    src.connect(sum);
    for (const ms of [header.nearMs, header.farMs]) {
      const delay = ctx.createDelay(.01), level = ctx.createGain();
      delay.delayTime.value = ms / 1000;
      level.gain.value = -.5 * header.reflection;
      src.connect(delay).connect(level).connect(sum);
    }
    output = sum;
    band(front[0], front[1] * .8, .92);
    band(front[2], front[3] * .8, 1.16);
    band(front[4], front[5] * .8, 1.12);
  }
  if (spec.pipe) {
    band(170, sound.bass * .74, .7, "lowshelf");
    band(rear[0], rear[1] * .8);
    band(rear[2], rear[3] * .8, 1.2);
    band(sound.peak || 1050, sound.rasp * .65);
    band(1900, rear[4] + 2 * (sound.cutoff - 1), .7, "highshelf");
  }
  band(960, 3 * spec.intake + 2 * spec.tune);
  band(spec.blower ? 2250 : 3150, 4 * spec.airflow + 2 * spec.turboSize, 1.7);
  if (output !== src) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 9;
    limiter.ratio.value = 9;
    limiter.attack.value = .002;
    limiter.release.value = .14;
    // Leave headroom for coincident header and silencer peaks. Safari's
    // dynamics compressor can add make-up gain even on a quiet take.
    const trim = ctx.createGain(), ceiling = ctx.createWaveShaper();
    trim.gain.value = .70;
    ceiling.curve = safetyCurve;
    output.connect(limiter).connect(trim).connect(ceiling);
    output = ceiling;
  }
  output.connect(bus);
  bus.gain.value = .94 * levels().engine;
  run.source = src;
  src.onended = () => { if (playing === run) stop(); };
  src.start();
  run.timer = setTimeout(stop, 1000 * buffer.duration + 800);
}

function play(button, id, mods) {
  const same = playing?.button === button;
  stop();
  if (same || !enabled()) return;
  const spec = engineSpec({ id, mods });
  // Safari needs the context unlocked during the original tap, before fetch.
  let ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume().catch(() => { if (playing?.ctx === ctx) stop(); });
  } catch {
    ctx?.close().catch(() => {});
    return;
  }
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  const run = playing = { button, ctx, bus, release: takeFocus() };
  button.setAttribute("aria-pressed", "true");
  window.addEventListener("pagehide", stop);
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", stop);
  document.addEventListener("click", outside, true);

  // A late decode after changing cards or a timeout must never start a
  // second engine. Uncached offline previews use crank-synced banks.
  let advance, start;
  function begin(buffer) {
    if (playing !== run || run.started) return;
    if (!button.isConnected || !enabled()) return stop();
    run.started = true;
    button.removeAttribute("aria-busy");
    clearTimeout(run.timer);
    try {
      if (buffer) return playback(run, spec, buffer);
      const voice = createVoice(ctx, spec, Math.random, {
        preview: true, showroom: true, destination: bus,
      });
      voice.start();
      advance = previewDrive(spec, motor(spec), voice);
      start = performance.now();
      run.timer = setTimeout(stop, 4400);
    } catch { stop(); }
  }
  function tick(now) {
    if (playing !== run) return;
    if (!button.isConnected || !enabled()) return stop();
    if (advance) {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= 4.25) return stop();
      advance(t);
    }
    run.frame = requestAnimationFrame(tick);
  }
  if (Object.hasOwn(takes, spec.voiceId)) {
    button.setAttribute("aria-busy", "true");
    run.timer = setTimeout(() => begin(null), 3500);
    sample(ctx, "rev-" + spec.voiceId).then(begin);
  } else begin(null);
  tick(performance.now());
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
    name + " · " + (takes[fitted?.swap || id] || "Modelled engine sound") +
      (fitted ? " · Fitted build" : "");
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
