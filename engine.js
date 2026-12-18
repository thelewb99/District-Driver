// Audio tuning for the meet, in game RPM. These are synthetic voices.
// Layout, displacement, idle, limiter, unloaded spin-up time, exhaust resonance, induction.
const voices = {
  mustang: ["V8", 4.6, 710, 6000, 1.14, 108],
  camaro: ["V8", 5.7, 690, 6200, 1.08, 91],
  challenger: ["V6", 3.5, 720, 6500, 1.23, 139],
  celica: ["I4", 1.8, 860, 8250, 0.94, 218],
  "350z": ["V6", 3.5, 730, 6650, 0.91, 152],
  crz: ["I4", 1.5, 800, 6500, 0.98, 228],
  e46: ["I6", 3, 710, 6500, 0.99, 158],
  tt: ["I4", 2, 780, 6700, 0.97, 180, "turbo"],
  clk: ["V6", 3.2, 690, 6200, 1.24, 145],
  rcz: ["I4", 1.6, 805, 6750, 0.91, 207, "turbo"],
  406: ["V6", 2.95, 730, 6600, 1.12, 169],
  laguna: ["I4", 2, 770, 6500, 1.08, 173, "turbo"],
  mini: ["I4", 1.6, 830, 6750, 0.84, 196, "turbo"],
  xk8: ["V8", 4, 670, 6450, 1.21, 119],
  mgb: ["I4", 1.8, 900, 5650, 1.17, 144],
  corvette: ["V8", 6.2, 680, 6600, 0.95, 88],
  r33: ["I6", 2.6, 855, 8000, 1.02, 165, "turbo"],
  m3: ["V8", 4, 840, 8400, 0.85, 146],
  alpine: ["I4", 1.8, 810, 6800, 0.89, 199, "turbo"],
  vantage: ["V8", 4.3, 790, 7350, 0.94, 128],
};
const clamp = (x) => Math.min(1, Math.max(0, x));

// Profiles with no corresponding vehicle stay on the sound bench.
export const audioFamilies = {
  I3: ["I3", 1.2, 880, 6850, 0.85, 204, "turbo"],
  I4: voices.crz,
  I5: ["I5", 2.5, 800, 7150, 0.95, 184, "turbo"],
  I6: voices.e46,
  F4: ["F4", 2, 795, 7300, 1.04, 161, "turbo"],
  F6: ["F6", 3.6, 875, 8350, 0.81, 201],
  V6: voices["350z"],
  V8: voices.mustang,
  V10: ["V10", 5.2, 905, 8650, 0.85, 204],
  V12: ["V12", 6.5, 890, 8700, 0.89, 158],
  Rotary: ["Rotary", 1.3, 970, 9000, 0.77, 270],
  EV: ["EV", 0, 0, 16000, 0.64, 275],
};

export function engineSpec({ id, mods = {} }) {
  const [layout, litres, idle, redline, rise, tone, induction] =
    voices[id] ?? audioFamilies[id];
  const electric = layout === "EV",
    engine = mods.engine || 0,
    fuel = mods.turbo || 0,
    tune = clamp(engine / 6);
  const blower =
    !electric &&
    (mods.compressor === 2 ||
      (!mods.compressor &&
        fuel === 4 &&
        ["mustang", "350z", "e46", "corvette", "m3"].includes(id)));
  const turbo =
    !electric && !blower && (mods.compressor === 1 || induction === "turbo");
  const pipe = [0, 0.22, 0.5, 0.7, 0.76, 0.72, 1][mods.exhaust] || 0;
  const ecu = (mods.ecu || 0) / 3,
    fueling = (mods.fuel || 0) / 3,
    manifold = (mods.manifold || 0) / 3;
  const antiLag = turbo && ecu === 1;
  const enrichment =
    0.78 * tune +
    0.24 * ecu +
    0.18 * fueling +
    (fuel === 2 ? 0.22 : fuel >= 3 ? 0.16 : 0) +
    (antiLag ? 0.4 : 0);
  const overrun = electric || !enrichment ? 0 : clamp(enrichment + pipe * 0.29);
  return {
    id,
    layout,
    litres,
    electric,
    antiLag,
    manifold,
    idle: electric ? 0 : idle + Math.round(tune * 110 + ecu * 32),
    limit: redline + Math.max(engine - 2, 0) * 75 + Math.round(125 * ecu),
    rise: rise / (1 + 0.27 * tune + 0.025 * (mods.intake || 0)),
    tone: tone * (1 + 0.08 * manifold),
    turbo,
    blower,
    pipe,
    tune,
    overrun,
    intake: (mods.intake || 0) / 2,
    boost: turbo ? 0.5 + (0.5 * fuel) / 6 : 0,
    label: electric
      ? "Electric motor"
      : litres.toFixed(1) +
        " L " +
        layout +
        (blower ? " SC" : turbo ? " Turbo" : ""),
  };
}

// Analytic spin-up, coast down and hard limiter. Integrate between limiter
// transitions so a 30 Hz display earns exactly the same attention as 120 Hz.
export function motor(spec) {
  const accel = 0.33 / spec.rise,
    top = 1.18 / 0.33,
    coast = 0.98 * (1 + spec.tune * 0.18),
    drag = 0.25 / 0.98,
    recovery = 0.943;
  let speed = 0,
    peak = 0,
    cut = false;
  return {
    get rev() {
      return speed;
    },
    get rpm() {
      return Math.round(spec.idle + speed * (spec.limit - spec.idle));
    },
    get cut() {
      return cut;
    },
    reset() {
      speed = peak = 0;
      cut = false;
    },
    advance(dt, pressed) {
      if (!pressed) {
        cut = false;
        peak = speed = Math.max(
          0,
          (speed + drag) * Math.exp(-dt * coast) - drag,
        );
        return { load: 0, rise: 0 };
      }
      let load = 0;
      const oldPeak = peak;
      while (dt > 0) {
        const before = speed;
        if (cut) {
          const duration = (speed - recovery) / 1.12,
            step = Math.min(dt, duration);
          cut = step < duration;
          speed = cut ? speed - step * 1.12 : recovery;
          load += 0.5 * (before + speed) * step;
          dt -= step;
        } else {
          const duration = Math.log((top - speed) / (top - 1)) / accel,
            step = Math.min(dt, duration);
          cut = step >= duration;
          speed = cut ? 1 : top + (speed - top) * Math.exp(-accel * step);
          load += top * step + (before - speed) / accel;
          dt -= step;
          peak = Math.max(speed, peak);
        }
      }
      return { load, rise: peak - oldPeak };
    },
  };
}

// Firing intervals per 720 degrees, adjusted for collector delays.
// A two-rotor delivers two pulses per shaft revolution.
const offsets = {
  I3: [0.032, 0.004, -0.036],
  I4: [0.023, 0.009, -0.017, -0.015],
  I5: [0.061, -0.026, 0.022, -0.058, 0.001],
  I6: [0.021, 0.009, -0.021, -0.009, 0.013, -0.013],
  F4: [0.174, -0.174, -0.155, 0.155],
  F6: [0.047, -0.05, 0.025, -0.034, 0.03, -0.018],
  V6: [0.068, -0.068, 0.057, -0.049, 0.071, -0.056],
  V8: [0.117, -0.117, 0.117, 0.117, -0.117, 0.117, -0.117, -0.117],
  V10: [
    0.087, -0.049, 0.053, -0.068, 0.069, -0.057, 0.083, -0.053, 0.041, -0.067,
  ],
  V12: [
    0.029, -0.025, 0.027, -0.03, 0.019, -0.028, 0.024, -0.023, 0.032, -0.024,
    0.028, -0.029,
  ],
  Rotary: [0.014, -0.014, 0.013, -0.013],
};
function electricMotor(ctx, inverter) {
  const length = Math.round(ctx.sampleRate / 5),
    buf = ctx.createBuffer(1, length, ctx.sampleRate),
    data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const x = (2 * Math.PI * i) / length;
    data[i] = inverter
      ? 0.083 * Math.sin(121 * x + 0.37 * Math.sin(10 * x)) +
        0.048 * Math.sin(159 * x)
      : 0.105 * Math.sin(40 * x) +
        0.062 * Math.sin(90 * x) +
        0.048 * Math.sin(20 * x);
  }
  return { buf, base: (600 * ctx.sampleRate) / length };
}
function combustion(ctx, spec, inlet) {
  if (spec.electric) return electricMotor(ctx, inlet);
  const profile = offsets[spec.layout],
    count = profile.length,
    cycles = 32;
  const period = Math.round(ctx.sampleRate / 25);
  const buf = ctx.createBuffer(1, cycles * period, ctx.sampleRate),
    data = buf.getChannelData(0),
    gap = period / count;
  const deep = spec.litres / count;
  for (let j = 0; j < count * cycles; j++) {
    const offset = profile[j % count],
      side = Math.sign(offset);

    const center = Math.round(
      (j + 1 + offset + (inlet ? 0.42 : 0) + 0.014 * (Math.random() - 0.5)) *
        gap,
    );
    const gain =
      (0.85 + 0.11 * Math.sin((j % count) * 4.13) + 0.14 * Math.random()) *
      (side === 1
        ? 1
        : spec.layout === "V8"
          ? 0.52
          : spec.layout === "V6"
            ? 0.79
            : 0.93);
    const width = gap * (inlet ? 0.071 : 0.075 + deep * 0.081);
    for (let i = 0; i < gap * 2; i++) {
      const x = i / width,
        pos = (center + i) % data.length;
      const shock = (1 - x) * Math.exp(-x);
      const reflected =
        0.22 * Math.sin((3.2 + spec.tone * 0.003) * x) * Math.exp(-0.58 * x);
      const turbulence = (Math.random() - 0.5) * 0.105 * Math.exp(-x * 0.38);
      data[pos] +=
        gain * (shock + reflected + turbulence) * (1 - Math.exp(-x * 8));
    }
  }
  return { buf, base: (ctx.sampleRate * 120) / period };
}

export function createVoice(
  ctx,
  spec,
  random = Math.random,
  { track = false, flash = () => {} } = {},
) {
  const bus = ctx.createGain(),
    mix = ctx.createGain(),
    master = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -13;
  compressor.knee.value = 9;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.12;
  bus.connect(mix);
  mix.connect(compressor);
  compressor.connect(master);
  master.connect(ctx.destination);
  master.gain.value = 0;
  const filter = (type, f, q = 0.8) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const noise = (seconds, decay = 0) => {
    const b = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * seconds),
      ctx.sampleRate,
    );
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random() * 2 - 1) * Math.exp((-decay * i) / d.length);
    return b;
  };
  // Parking bay reflections, with progressively darker returns.
  const wall = filter("lowpass", 2650);
  bus.connect(wall);
  for (const [delay, level] of [
    [0.021, 0.22],
    [0.047, 0.16],
    [0.089, 0.12],
    [0.153, 0.085],
    [0.238, 0.05],
  ]) {
    const d = ctx.createDelay(0.3),
      g = ctx.createGain();
    d.delayTime.value = delay;
    g.gain.value = level * (track ? 0.19 : 1);
    wall.connect(d);
    d.connect(g);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = delay === 0.047 || delay === 0.153 ? 0.62 : -0.56;
      g.connect(pan);
      pan.connect(mix);
    } else g.connect(mix);
  }
  const run = (buffer, ...effects) => {
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    gain.gain.value = 0;
    src.buffer = buffer;
    src.loop = true;
    let prev = src;
    for (const e of effects) {
      prev.connect(e);
      prev = e;
    }
    prev.connect(gain);
    gain.connect(bus);
    src.start();
    return { src, gain: gain.gain };
  };
  const manifold = filter("peaking", spec.tone, 1.14);
  manifold.gain.value = 6.5;
  const rasp = filter("peaking", spec.tone * 4.8, 1.36);
  rasp.gain.value = spec.id === "350z" ? 6 : 2.3 + spec.pipe * 2;
  const muffler = filter("lowpass", 620, 0.69);
  const exhaust = combustion(ctx, spec, false),
    induction = combustion(ctx, spec, true);
  const pipe = run(
    exhaust.buf,
    filter("highpass", 41),
    manifold,
    rasp,
    muffler,
  );
  const intakeFilter = filter("bandpass", 850, 1.2);
  const intake = run(induction.buf, intakeFilter);
  const airFilter = filter("bandpass", 1500, 1.4),
    air = run(noise(1.1), airFilter);
  const whineFilter = filter("bandpass", 1550, 18),
    spool = run(noise(1.4), whineFilter);
  // Garage ventilation gives way to road air and tyre noise at speed.
  const roomFilter = filter("bandpass", track ? 318 : 185, 0.72),
    room = run(noise(2.15), roomFilter);
  const skidFilter = track && filter("bandpass", 1550, 13);
  const skid = track && run(noise(0.94), skidFilter);
  const spray = track && run(noise(1.43), filter("highpass", 3550));
  const pop = noise(0.21, 8),
    breath = noise(0.35, 5);
  function shot(buffer, at, level, freq, Q, rate) {
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      f = filter("lowpass", freq, Q);
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + buffer.duration / rate);
    f.frequency.exponentialRampToValueAtTime(freq * 0.26, at + 0.12);
    s.connect(f);
    f.connect(g);
    g.connect(bus);
    s.start(at);
  }
  function ignition(at, energy) {
    if (energy > 0.38 && spec.overrun > 0.54)
      flash(at - ctx.currentTime, energy);
  }
  let lastBurst = -1;
  function lift(rev) {
    if (rev < 0.32 || ctx.currentTime - lastBurst < 0.24) return 0;
    const t = (lastBurst = ctx.currentTime);
    if (spec.turbo && rev > 0.48) {
      // Dump valve hiss followed by decaying compressor flutter.
      shot(breath, t + 0.028, 0.145 * rev * spec.boost, 5100, 1.15, 0.72);
      if (spec.boost > 0.55 || spec.intake) {
        for (let i = 0; i < 4; i++)
          shot(
            pop,
            t + 0.075 + 0.048 * i + 0.008 * i * i,
            (0.13 - 0.025 * i) * spec.boost * rev,
            2800 - 310 * i,
            2.1,
            1.12,
          );
      }
    }
    const energy = spec.overrun * clamp((rev - 0.28) / 0.58);
    if (energy < 0.09 || random() > Math.min(1, energy * 1.65)) return 0;
    const count = 1 + Math.floor(energy * (1.7 + random() * 2.1));
    let at = t + 0.045;
    for (let i = 0; i < count; i++) {
      const size = (energy * (0.66 + 0.34 * random())) / (1 + 0.25 * i);
      shot(
        pop,
        at,
        size * 0.7,
        1600 + random() * 2600,
        1.1,
        0.82 + random() * 0.48,
      );
      shot(
        pop,
        at + 0.002,
        size * 1.34,
        145 + spec.tone * 0.46,
        4,
        0.55 + random() * 0.14,
      );
      ignition(at, size);
      at += 0.058 + random() * 0.122;
    }
    return count;
  }
  let lastCut = -1,
    wasCut = false;
  let gear = 0,
    previousRev = 0,
    shiftEnd = -1,
    injecting = false;
  function update(rpm, rev, pressed, cut, silent, telemetry = {}) {
    const t = ctx.currentTime;
    const target = (p, v, tau = 0.02) => p.setTargetAtTime(v, t, tau);
    // Preserve idle-to-redline headroom after the mobile peak limiter.
    target(master.gain, silent ? 0 : 0.29 + 0.43 * Math.sqrt(rev), silent ? 0.012 : 0.035);
    const pedal =
      typeof pressed === "number" ? clamp(pressed) : Number(pressed);
    if (track) {
      const speed = clamp((telemetry.speed || 0) / 85),
        spin = clamp(telemetry.spin || 0);
      if (!silent && gear && telemetry.gear > gear) {
        // Driveline unloading and recoupling, plus any intake release.
        shiftEnd = t + 0.066;
        shot(pop, t + 0.004, 0.62, 178, 2.7, 0.7);
        shot(pop, t + 0.027, 0.084, 820, 1.2, 1.48);
        if (!spec.electric) lift(previousRev);
      }
      if (!silent && telemetry.nitrous && !injecting)
        shot(breath, t + 0.002, 0.18, 5200, 1.2, 0.86);
      injecting = !!telemetry.nitrous;
      gear = telemetry.gear || 0;
      target(roomFilter.frequency, 310 + speed * 620);
      target(room.gain, 0.014 + speed * speed * 0.145, 0.11);
      target(
        skidFilter.frequency,
        850 + 930 * spin + Math.sin(t * 38) * 73,
        0.009,
      );
      target(skid.gain, Math.sqrt(spin) * 0.68, 0.022);
      target(spray.gain, injecting ? 0.073 : 0, 0.04);
    } else target(room.gain, 0.025 + 0.002 * Math.sin(t * 2.1), 0.19);
    previousRev = rev;
    const load = cut || t < shiftEnd ? 0.13 : 0.23 + 0.77 * pedal;
    const speed =
      rpm *
      (1 + 0.007 * (1 - rev) * Math.sin(t * 16) + 0.004 * Math.sin(t * 27));
    target(pipe.src.playbackRate, Math.max(0.007, speed / exhaust.base), 0.012);
    target(
      intake.src.playbackRate,
      Math.max(0.007, speed / induction.base),
      0.012,
    );
    target(
      pipe.gain,
      (0.25 + 0.67 * rev + 0.33 * load) *
        (1 + spec.pipe * 0.42 + spec.manifold * 0.14) *
        (cut ? 0.16 : t < shiftEnd ? 0.31 : 1) *
        (spec.electric ? clamp(12 * rev) : 1),
      0.008,
    );
    target(
      muffler.frequency,
      310 +
        spec.tone +
        rev * (610 + spec.pipe * 1420 + spec.tune * 860) +
        load * 680,
    );
    target(intakeFilter.frequency, 275 + rev * 1370 + spec.tone);
    target(
      intake.gain,
      (0.12 + 0.72 * rev) *
        load *
        (0.45 + spec.intake * 0.5 + spec.tune * 0.26) *
        (spec.electric ? clamp(12 * rev) : 1),
    );
    target(airFilter.frequency, 450 + rev * 2100);
    target(air.gain, (0.013 + rev * 0.103) * (1 + spec.intake * 0.5) * load);
    target(
      whineFilter.frequency,
      spec.blower ? 520 + rev * 2900 : 900 + rev * 3950,
      0.065,
    );
    const pressure =
      telemetry.boost == null ? rev * rev : clamp(telemetry.boost);
    target(
      spool.gain,
      spec.blower
        ? load * rev * 0.35
        : Math.max(spec.antiLag && rev > 0.4 ? 0.54 : 0, load) *
            pressure *
            0.29 *
            spec.boost,
      spec.blower ? 0.029 : 0.08,
    );
    if (
      !silent &&
      cut &&
      !wasCut &&
      spec.overrun > 0.48 &&
      t - lastCut > (spec.antiLag ? 0.165 : 0.34)
    ) {
      shot(pop, t + 0.01, 0.32 * spec.overrun, 2200, 1, 0.85);
      ignition(t + 0.01, spec.overrun * 0.73);
      lastCut = t;
    }
    wasCut = cut;
  }
  return { update, lift };
}

// One short-lived graph per active race or meet. Resume is called from the
// initiating gesture for Safari, before any asynchronous model load.
export function meetAudio(spec, options = {}) {
  let context,
    voice,
    closed = false;
  return {
    resume() {
      if (closed) return;
      try {
        if (!context) {
          context = new (window.AudioContext || window.webkitAudioContext)();
          if (context.state !== "running") context.resume().catch(() => {});
          voice = createVoice(context, spec, Math.random, options);
        } else if (context.state !== "running")
          context.resume().catch(() => {});
      } catch {
        // Silent mode, an unsupported browser or an interrupted mobile audio route.
        context?.close().catch(() => {});
        context = null;
        voice = null;
      }
    },
    update(...args) {
      voice?.update(...args);
    },
    lift(rev) {
      return voice?.lift(rev) || 0;
    },
    close() {
      closed = true;
      voice = null;
      context?.close().catch(() => {});
      context = null;
    },
  };
}
export function raceAudio({ id, mods, enabled = true }) {
  const spec = engineSpec({ id, mods }),
    sound = meetAudio(spec, { track: true });
  let paused = false;
  if (enabled) sound.resume();
  return {
    update(state) {
      if (paused || !enabled) return;
      const rpm = Math.max(
        spec.idle,
        Math.min(spec.limit, state.rpm || spec.idle),
      );
      const rev = clamp((rpm - spec.idle) / (spec.limit - spec.idle));
      sound.update(rpm, rev, state.throttle ?? 1, !!state.cut, false, state);
    },
    pause() {
      paused = true;
      sound.update(spec.idle, 0, false, false, true);
    },
    resume() {
      paused = false;
      if (enabled) sound.resume();
    },
    close() {
      paused = true;
      sound.close();
    },
  };
}
