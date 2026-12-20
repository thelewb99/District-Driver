// Short recorded layers for the Cars button when the full take is unavailable.
// See recordings.html for source vehicles and licences. Some recordings are
// related engines. Only the pressure model sets the engine's firing pattern.
import banks from "./audio/engines.js";
import bmwGT2 from "./audio/goodwood.js";
import { recordingFor } from "./recorded.js";

const rate = 20000;
const donors = {
  golfr: "tt", rs3: "tt", rs4: "350z", m3touring: "e46", gt3rs: "350z",
  trx: "camaro", trackhawk: "corvette", lc500: "vantage", temerario: "m3",
  f12: "s85", "812": "s85", v12vantage: "vantage",
};
const waves = new WeakMap();

function microphoneBuffer(ctx, row) {
  const [period, data] = row;
  let wave = waves.get(row);
  if (!wave) {
    const bytes = atob(data), n = bytes.length, cycles = n / period;
    const mean = new Float32Array(period);
    wave = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const byte = bytes.charCodeAt(i);
      const x = (byte > 127 ? byte - 256 : byte) / 127;
      wave[i] = Math.sign(x) * (256 ** Math.abs(x) - 1) / 255;
      mean[i % period] += wave[i] / cycles;
    }
    // Each take spans whole 720-degree cycles. Attenuate the coherent
    // component at each crank angle, retaining cycle-to-cycle variations
    // without doubling the model's strongest steady tones.
    let energy = 0;
    for (let i = 0; i < n; i++) {
      wave[i] -= .9 * mean[i % period];
      energy += wave[i] ** 2;
    }
    const scale = Math.min(4, .15 / Math.sqrt(energy / n));
    for (let i = 0; i < n; i++) wave[i] = Math.tanh(wave[i] * scale);
    waves.set(row, wave);
  }
  const buf = ctx.createBuffer(1, wave.length, rate);
  buf.getChannelData(0).set(wave);
  return buf;
}

export function texturedMotor(ctx, spec, base) {
  const id = spec.voiceId;
  const key = recordingFor(id) || donors[id];
  const takes = key === "m3" ? bmwGT2 : banks[key];
  if (!base?.intake || !takes) return base;
  function gain(to, level) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(to);
    return node;
  }
  const output = ctx.createGain(), intake = ctx.createGain();
  const body = gain(output, .55);
  base.output.connect(body);
  base.intake.connect(gain(intake, .77));

  // Keep both layers upstream of the same header, exhaust, intake and
  // throttle processing. A fitted build still sounds like its fitted parts.
  const mic = ctx.createBiquadFilter();
  mic.type = "highpass";
  mic.frequency.value = 125;
  mic.Q.value = -1;
  const colour = ctx.createBiquadFilter();
  colour.type = "highshelf";
  colour.frequency.value = 740;
  colour.gain.value = 2.5;
  mic.connect(colour);
  const pipe = gain(output, 1);
  colour.connect(pipe);
  colour.connect(gain(intake, .46));

  // Align the irregular texture of a related recording by firing rate.
  const ratio = { rs3: 5/4, f12: 12/10, "812": 12/10, v12vantage: 12/8 }[id] || 1;
  const now = ctx.currentTime;
  const parts = takes.map(row => {
    const source = ctx.createBufferSource(), fader = gain(mic, 0);
    const perRpm = ratio * row[0] / (120 * rate);
    source.buffer = microphoneBuffer(ctx, row);
    source.loop = true;
    source.playbackRate.value = spec.idle * perRpm;
    source.connect(fader);
    source.start(now);
    return { source, fader, perRpm };
  });
  return {
    ...base, output, intake,
    update(speed, rev, load, working, t) {
      base.update(speed, rev, load, working, t);
      // Let the revs fall naturally on lift. Crossfade the takes by speed
      // rather than jumping to the idle take on every closed throttle.
      const pos = Math.max(0, Math.min(2, 2.16 * rev + .12 * load - .08));
      // The GT2 take was recorded at track speeds, well above idle.
      const fade = key === "m3" ? .28 + .72 * Math.min(1, rev * 2) : 1;
      pipe.gain.setTargetAtTime(fade * (.81 + .25 * load + .11 * working), t, .025);
      body.gain.setTargetAtTime(.80 - .38 * fade, t, .02);
      for (let k = 0; k < parts.length; k++) {
        const { source, fader, perRpm } = parts[k];
        const distance = Math.abs(pos - k);
        const mix = distance < 1 ? Math.cos(distance * Math.PI * .5) : 0;
        source.playbackRate.setTargetAtTime(speed * perRpm, t, .011);
        fader.gain.setTargetAtTime(mix, t, .035);
      }
    },
    limiter(mod) {
      base.limiter(mod);
      for (const { source } of parts) mod.connect(source.detune);
    },
    stop(t) {
      base.stop(t);
      for (const { fader } of parts) fader.gain.setTargetAtTime(0, t, .031);
    },
  };
}

// A short blip, then a longer pull with a partial lift. Adapt the gesture to
// the engine's inertia. Use a fixed control rate, independent of display fps.
export function previewDrive(spec, drive, voice) {
  const first = .4 + .19 * (spec.rise - 1);
  const pull = 1.42 + .38 * (spec.rise - 1);
  const fast = spec.limit >= 8000;
  const rate = 180, step = 1 / rate;
  let ticks = 0, pedal = 0;
  function throttle(t) {
    const blip = (t - first) / spec.rise;
    if (blip >= 0 && blip < .52) {
      return (spec.blower ? .71 : .81) * Math.min(1, (.52 - blip) * 8);
    }
    const u = (t - pull) / spec.rise;
    if (u < 0 || u >= 1.12) return 0;
    // Feather the throttle briefly, then squeeze it to the top of the run.
    const ease = Math.max(0, 1 - Math.abs(u - (fast ? .48 : .38)) / .19);
    return (1 - .56 * ease) * Math.min(1, (1.12 - u) * 6);
  }
  return seconds => {
    const end = Math.floor(seconds * rate);
    while (ticks < end) {
      const next = throttle((ticks++ + .5) * step);
      if (!next && pedal) voice.lift(drive.rev);
      pedal = next;
      if (pedal) drive.advance(step * pedal, true);
      if (pedal < 1) drive.advance(step * (1 - pedal), false);
    }
    voice.update(drive.rpm, drive.rev, pedal, drive.cut, false);
  };
}
