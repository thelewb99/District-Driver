import { texturedMotor } from "./preview-texture.js";
import { stagingFor } from "./staging.js";
import { recordedMotor } from "./recorded.js";
import { originalVq35Motor } from "./vq35-dsp.js";
import { fleetMotor } from "./fleet-dsp.js";
import { FLEET } from "./fleet-profiles.js";
import { installScore, updateMusic, spectators, siren, takeFocus } from "./soundtrack.js";
import { headerFor } from "./headers.js";
import { inductionFor, systemFor } from "./exhaust.js";
// Driving parameters and acoustic calibration for the recorded engines.
// Layout, displacement, idle, limiter, unloaded spin-up time, exhaust resonance, induction.
const voices = {
  c2: ["I4", 1.4, 830, 6250, 0.86, 237],
  mustang: ["V8", 4.7, 670, 5500, 1.2, 103],
  camaro: ["V8", 7, 730, 7000, 0.96, 88],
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
  mini: ["I4", 2, 790, 6750, 0.87, 184, "turbo"],
  escort: ["I4", 1.6, 880, 6500, 0.9, 218],
  xk8: ["V8", 4, 670, 6450, 1.21, 119],
  mgb: ["I4", 1.8, 900, 5650, 1.17, 144],
  corvette: ["V8", 6.2, 680, 6600, 0.95, 88],
  r33: ["I6", 2.6, 855, 8000, 1.02, 165, "turbo"],
  m3: ["V8", 4, 840, 8400, 0.85, 146],
  alpine: ["I4", 1.8, 810, 6800, 0.89, 199, "turbo"],
  vantage: ["V8", 4.3, 790, 7350, 0.94, 128],
  rs4: ["V6", 2.9, 750, 6800, 0.93, 136, "turbo"],
  trx: ["V8", 6.2, 680, 6200, 1.18, 88, "supercharged"],
  rs3: ["I5", 2.5, 825, 7100, 0.86, 181, "turbo"],
  m3touring: ["I6", 3, 770, 7200, 0.85, 156, "turbo"],
  gt3rs: ["F6", 4, 900, 9000, 0.75, 201],
  temerario: ["V8", 4, 930, 10000, 0.75, 215, "turbo"],
  lc500: ["V8", 5, 720, 7300, 0.98, 125],
  golfr: ["I4", 2, 805, 6700, 0.87, 183, "turbo"],
  trackhawk: ["V8", 6.2, 715, 6200, 1.04, 99, "supercharged"],
  f12: ["V12", 6.3, 860, 8700, 0.84, 174],
  "812": ["V12", 6.5, 890, 8900, 0.77, 198],
  v12vantage: ["V12", 6, 750, 7050, 1.01, 132],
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

// All recorded and procedural voices share the saved mixer.
const channelDefaults = {
  engine: 1,
  effects: 1,
  ambience: 0.75,
  interface: 0.55,
  music: 0.33,
  crowd: 0.38,
};
const mixerKey = "dragDistrictVolumes1";
function loadMixer() {
  const channels = { ...channelDefaults };
  try {
    const input = JSON.parse(localStorage.getItem(mixerKey));
    for (const key in channels)
      if (Number.isFinite(input?.[key])) channels[key] = clamp(input[key]);
  } catch {}
  return channels;
}
const mixer = loadMixer();
export function levels() {
  return { ...mixer };
}
export function setVolume(channel, value) {
  if (!Object.hasOwn(mixer, channel) || !Number.isFinite(value)) return;
  mixer[channel] = clamp(value);
  if (channel === "music") updateMusic();
  try {
    localStorage.setItem(mixerKey, JSON.stringify(mixer));
  } catch {}
}

function note(ctx, out, at, hz, target, duration, volume, type = "sine") {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, at);
  osc.frequency.exponentialRampToValueAtTime(target, at + duration);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  osc.start(at);
  osc.stop(at + duration + 0.005);
}
// A short workshop fan tail behind garage interactions. Reuse a single
// loop at the bench and let the audio context close when the player is idle.
let uiCtx, releaseUi, workshop, finishFade, pageLeaving=false;
// Only the most recent audition needs a fade tail. A busy frame or a
// frozen tab can delay timers long enough to retain several whole graphs.
function fadeAndClose(ctx, voice, options) {
  finishFade?.();
  voice.fadeOut(!options.preview);
  const finish = () => {
    clearTimeout(timer);
    finishFade=null;
    ctx.close().catch(()=>{});
  };
  const timer=setTimeout(finish, options.preview ? 45 : options.track ? 74 : 158);
  finishFade=finish;
}
function garageVent(ctx) {
  if (!workshop) {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const fan = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    fan.buffer = noise;
    fan.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 410;
    filter.Q.value = 2;
    workshop = ctx.createGain();
    workshop.gain.value = 0;
    fan.connect(filter);
    filter.connect(workshop);
    workshop.connect(ctx.destination);
    fan.start();
  }
  const t = ctx.currentTime;
  workshop.gain.cancelScheduledValues(t);
  workshop.gain.setTargetAtTime(0.085 * mixer.ambience, t, 0.18);
  workshop.gain.setTargetAtTime(0, t + 1.65, 0.4);
}
function stopUi() {
  clearTimeout(releaseUi);
  uiCtx?.close().catch(() => {});
  uiCtx = null;
  workshop = null;
}
function uiNote(volume, accept = false, garage = false) {
  if (!volume && !(garage && mixer.ambience)) return;
  try {
    uiCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (uiCtx.state !== "running") uiCtx.resume().catch(() => {});
    if (garage && mixer.ambience) garageVent(uiCtx);
    else if (workshop) {
      workshop.gain.cancelScheduledValues(uiCtx.currentTime);
      workshop.gain.setTargetAtTime(0, uiCtx.currentTime, 0.03);
    }
    if (volume)
      note(
        uiCtx,
        uiCtx.destination,
        uiCtx.currentTime,
        accept ? 780 : 520,
        accept ? 1140 : 310,
        accept ? 0.125 : 0.055,
        0.075 * volume,
        "triangle",
      );
    clearTimeout(releaseUi);
    releaseUi = setTimeout(stopUi, garage ? 4000 : 1200);
  } catch {
    stopUi();
  }
}
export function installMenuAudio(enabled = () => true) {
  const stopScore = installScore(() => {
    const audible=enabled();
    // Apply settings stops any workshop tail started by the submit tap.
    if (!audible && uiCtx) stopUi();
    return audible;
  }, mixer);
  const click = (e) => {
    const b = e.target.closest?.("button");
    if (
      !b ||
      b.disabled ||
      !enabled() ||
      b.closest(".racebody,.basement,[data-gameplay]") ||
      b.matches(
        "#tap,[data-rival],[data-action=race],[data-meet],[data-pull],[data-begin],[data-trymix]",
      )
    )
      return;
    uiNote(
      mixer.interface,
      b.matches(".buy,.primary,[data-buy],[data-buykit]"),
      document.body.dataset.screen === "garage" &&
        !!b.closest("#app") &&
        !b.closest("nav,[data-tab],[data-cityto]"),
    );
  };
  const onHide = () => {
    pageLeaving=true;
    stopUi();
    finishFade?.();
  };
  const onShow = () => { pageLeaving=false; };
  const onVisibility = () => {
    if (document.hidden) onHide();
    else onShow();
  };
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("click", click, true);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("pageshow", onShow);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("click", click, true);
    window.removeEventListener("pagehide", onHide);
    window.removeEventListener("pageshow", onShow);
    onShow();
    finishFade?.();
    stopScore();
    stopUi();
  };
}
export function mixerPreview(key) {
  if (Object.hasOwn(mixer, key)) uiNote(mixer[key], true);
}
const powerplants = {
  k20: ["I4", 2, 880, 8400, 0.84, 228, "turbo"],
  jz: ["I6", 3, 790, 7200, 0.965, 147, "turbo"],
  ls: ["V8", 6.2, 725, 6600, 0.94, 91],
  s85: ["V10", 5, 910, 8250, 0.83, 201],
  red_eye: ["V8", 6.2, 735, 6500, 0.94, 96, "supercharged"],
  hellephant: ["V8", 7, 710, 6500, 1.03, 84, "supercharged"],
};
// Original procedural pressure variants of the real HEMI family, not
// source recordings. Fixed receiver resonance and displacement differentiate
// the crate motor and Redeye from the stock Jeep/Ram calibration.
const hemiSwaps = Object.freeze({
  red_eye: Object.freeze({
    ...FLEET.trackhawk, engine:"6.2 HEMI Redeye", idleRpm:735, inGameMaxRpm:6500,
    exhaustResonances:[[105,.84,.64],[216,.91,.42],[455,.85,.29]],
    intakeResonances:[[308,.91,.29],[648,.87,.25]], pulseWidthMs:2.72, roughness:.24,
  }),
  hellephant: Object.freeze({
    ...FLEET.trackhawk, engine:"7.0 Hellephant HEMI", displacementL:7,
    idleRpm:710, inGameMaxRpm:6500, exhaustResonances:[[91,.83,.67],[194,.90,.43],[395,.84,.26]],
    intakeResonances:[[274,.89,.31],[586,.84,.25]],pulseWidthMs:3.08,lowEnd:.93,roughness:.28,
  }),
});
export function engineSpec({
  id,
  mods = {},
  swap = mods.swap,
  tune: calibration = mods.tune,
}) {
  const donor = Object.hasOwn(powerplants, swap) ? powerplants[swap] : null;
  const [layout, litres, idle, redline, rise, tone, induction] =
    donor ?? voices[id] ?? audioFamilies[id] ?? voices.crz;
  const limitMult = Number.isFinite(calibration?.limiter)
    ? Math.min(1.1, Math.max(0.9, calibration.limiter))
    : 1;
  const boostMult = Number.isFinite(calibration?.boost)
    ? Math.min(1.2, Math.max(0.8, calibration.boost))
    : 1;
  const electric = layout === "EV",
    engine = mods.engine || 0,
    fuel = mods.turbo || 0,
    tune = clamp(engine / 6);
  // Preserve the original filter/airbox/CAI levels. The additional fitted
  // carbon, large-bore and competition intakes have distinct acoustic levels.
  const intakeGrade=Math.max(0,Math.min(5,Math.round(Number(mods.intake)||0)));
  const intakeLevel=[0,.5,1,1.16,1.30,1.46][intakeGrade];
  const intakeExtra=Math.max(0,intakeLevel-1);
  const installed = { ...mods, swap };
  const resolved = inductionFor(id, installed);
  const blower = !electric && resolved.blower;
  const turbo = !electric && !blower &&
    (resolved.turbo || (!donor && Object.hasOwn(audioFamilies, id) && induction === "turbo"));
  const system = systemFor(id, mods.system, installed);
  const original =
    mods.system === undefined || mods.legacyPipe === mods.exhaust;
  const pipe =
    system.open ||
    (original ? [0, 0.22, 0.5, 0.7, 0.76, 0.72, 1][mods.exhaust] : 0) ||
    0;
  const ecu = (mods.ecu || 0) / 3,
    fueling = (mods.fuel || 0) / 3,
    header = headerFor(id, mods.manifold, installed),
    manifold = electric ? 0 : header.grade / 3;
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
    voiceId: donor ? swap : id,
    litres,
    electric,
    antiLag,
    manifold,
    header,
    idle: electric ? 0 : idle + Math.round(tune * 110 + ecu * 32),
    limit: Math.round(
      (redline + Math.max(engine - 2, 0) * 75 + Math.round(125 * ecu)) *
        limitMult,
    ),
    rise: rise / (1 + 0.27 * tune + 0.025 * (mods.intake || 0)),
    sound: system.sound,
    exhaustName: system.name,
    tone: tone * system.pitch * (1 + 0.08 * manifold),
    staging: stagingFor(donor ? swap : id, mods, turbo),
    turbine: turbo && system.name === "Turbo-back" ? 1.44 : 1,
    turboSize: turbo ? clamp(Math.max(fuel >= 4 ? (fuel - 2)/4 : 0,
        mods.compressor === 1 ? .45 : 0, donor ? .35 : 0)) : 0,
    airflow: clamp(Math.max(intakeLevel, fuel >= 4 && !blower ? .62 : fuel === 1 ? .22 : 0)),
    turbo,
    blower,
    factoryBlower: resolved.factoryBlower,
    twins: resolved.twins,
    pipe,
    tune,
    overrun,
    intake: intakeLevel,
    intakeExtra,
    boost: turbo
      ? Math.max(
          0.5 + (0.5 * fuel) / 6,
          donor ? 0.81 : 0,
        ) * boostMult
      : 0,
    label: electric
      ? "Electric motor"
      : litres.toFixed(1) +
        " L " +
        layout +
        (blower ? " SC" : resolved.twins ? " Twin Turbo" : turbo ? " Turbo" : "") +
        (id === "temerario" && !donor ? " Hybrid" : ""),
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

// Acoustic controls, tuned for the game rather than measured from recordings.
// Intake resonance (Hz), exhaust pulse width as a fraction of a firing interval,
// relative level of the far bank, idle variation and high-lift transition (RPM).
const acoustics = {
  rs4: [718, 0.13, 0.65, 0.78],
  trx: [510, 0.19, 0.42, 1.38],
  rs3: [830, 0.117, 1, 1.08],
  m3touring: [905, 0.103, 1, 0.85],
  gt3rs: [1080, 0.102, 0.68, 0.9],
  temerario: [1180, 0.095, 0.84, 0.78],
  lc500: [738, 0.13, 0.64, 0.86],
  golfr: [742, 0.119, 1, 0.77],
  trackhawk: [570, 0.172, 0.47, 1.23],
  red_eye: [612,0.168,0.47,1.19],
  hellephant: [526,0.183,0.42,1.31],
  f12: [1035, 0.11, 0.78, 0.79],
  "812": [1150, 0.098, 0.81, 0.73],
  v12vantage: [681, 0.143, 0.55, 0.93],
  mustang: [595, 0.176, 0.43, 1.44],
  camaro: [510, 0.19, 0.32, 1.23],
  corvette: [575, 0.18, 0.49, 1.18],
  xk8: [530, 0.166, 0.77, 0.55],
  m3: [1020, 0.106, 0.76, 0.78],
  vantage: [834, 0.122, 0.62, 0.98],
  challenger: [525, 0.165, 0.83, 0.83],
  "350z": [772, 0.121, 0.54, 1.01],
  clk: [604, 0.156, 0.77, 0.69],
  406: [685, 0.134, 0.65, 0.8],
  r33: [875, 0.106, 1, 0.88],
  e46: [650, 0.143, 1, 0.48],
  celica: [1030, 0.11, 1, 0.89, 6200],
  mini: [770, 0.121, 1, 0.88],
  escort: [913, 0.128, 1, 1.35],
  tt: [623, 0.148, 1, 0.7],
  alpine: [916, 0.109, 1, 1],
  rcz: [770, 0.129, 1, 0.82],
  laguna: [570, 0.146, 1, 0.66],
  mgb: [483, 0.16, 1, 1.8],
  c2: [670, 0.139, 1, 1.12],
  crz: [720, 0.12, 1, 0.76],
  k20: [965, 0.114, 1, 1, 5500],
  jz: [712, 0.129, 1, 0.79],
  ls: [565, 0.186, 0.39, 1.3],
  s85: [1080, 0.104, 0.8, 0.81],
};
// Each slot spans 720° / cylinder count. Adjacent events in the same V8
// collector give it 90°, 180° and 270° gaps, despite even firing overall.
// The sound-bench boxer uses unequal runners. Rotary has two pulses per turn.
const banks = {
  V8: [0, 0, 1, 0, 1, 1, 0, 1],
  V6: [0, 1, 0, 1, 0, 1],
  V10: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  V12: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  F4: [0, 1, 1, 0],
  F6: [0, 1, 0, 1, 0, 1],
};
const lsBanks = [0, 1, 0, 1, 1, 0, 1, 0];
// Runner delay in firing intervals, pressure resonance under load (Hz),
// resonance gain (dB), variation in cylinder filling. Retain the donor's
// character on swaps, even with the recipient's exhaust installed.
const heads = {
  rs4: [0.102, 804, 5.1, 0.095],
  trx: [0.178, 474, 5.8, 0.141],
  rs3: [0.082, 1080, 6.5, 0.081],
  m3touring: [0.061, 1230, 6.1, 0.069],
  gt3rs: [0.065, 1610, 6.7, 0.055],
  temerario: [0.051, 1580, 6.9, 0.048],
  lc500: [0.113, 1070, 5.8, 0.075],
  golfr: [0.053, 669, 5.6, 0.091],
  trackhawk: [0.14, 577, 5.1, 0.122],
  red_eye: [0.14,605,5.4,0.126],
  hellephant: [0.161,505,5.6,0.142],
  f12: [0.084, 1460, 6.3, 0.061],
  "812": [0.058, 1710, 6.8, 0.048],
  v12vantage: [0.124, 846, 5.5, 0.08],
  mustang: [0.19, 365, 5.4, 0.16],
  camaro: [0.154, 480, 6.2, 0.125],
  corvette: [0.094, 790, 4.7, 0.078],
  m3: [0.059, 1650, 6.8, 0.05],
  vantage: [0.132, 960, 6.3, 0.104],
  xk8: [0.104, 423, 2.7, 0.072],
  challenger: [0.064, 424, 4.2, 0.08],
  "350z": [0.15, 1180, 6.9, 0.103],
  e46: [0.029, 489, 4.9, 0.036],
  r33: [0.076, 1350, 6.4, 0.068],
  mini: [0.114, 601, 5.9, 0.118],
  tt: [0.033, 380, 4.7, 0.054],
  escort: [0.145, 821, 6.1, 0.148],
  alpine: [0.068, 1120, 5.6, 0.053],
  celica: [0.037, 1570, 6.3, 0.087],
  k20: [0.025, 1420, 6.7, 0.045],
  ls: [0.112, 570, 5.4, 0.143],
  jz: [0.101, 620, 6.2, 0.088],
  s85: [0.07, 1830, 6.9, 0.049],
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
function combustion(ctx, spec, inlet, timbre, head, random) {
  if (spec.electric) return electricMotor(ctx, inlet);
  const [resonance, width, balance, roughness] = timbre;
  const { sound } = spec;
  const bank =
    !inlet &&
    (["ls", "camaro", "corvette"].includes(spec.voiceId)
      ? lsBanks
      : banks[spec.layout]);
  const count = spec.layout === "Rotary" ? 4 : Number(spec.layout.slice(1));
  const cycles = 37,
    period = Math.round(ctx.sampleRate / 25);
  const gap = period / count;
  const buf = ctx.createBuffer(bank ? 2 : 1, cycles * period, ctx.sampleRate);
  const left = buf.getChannelData(0),
    right = bank && buf.getChannelData(1);
  // Precompute the pressure front, expansion wave and the shorter ringing
  // tail once per voice. The graph need only resample two buffers per frame.
  const duration =
    gap * (inlet ? 0.094 : width * sound.pulse * (1 - spec.pipe * 0.14));
  const pressure = new Float32Array(Math.ceil(10 * duration));
  const texture = new Float32Array(pressure.length);
  const ring = inlet ? 0.25 : (0.12 + 0.095 * spec.pipe) * sound.ring;
  const hiss = inlet ? 0.076 : 0.106 * sound.grain;
  const normalize = inlet ? 1 : 1 / Math.sqrt(sound.pulse);
  for (let i = 0; i < pressure.length; i++) {
    const x = i / duration;
    const rise = 1 - Math.exp(-x * (inlet ? 4 : 7 + 6 * spec.pipe));
    pressure[i] =
      normalize *
      rise *
      ((1 - x) * Math.exp(-x) +
        ring * Math.sin((2.6 + resonance / 1024) * x) * Math.exp(-0.59 * x));
    texture[i] = hiss * rise * Math.exp(-0.46 * x);
  }
  const runner = head[0];
  const collector = inlet ? 1 : sound.collector;
  const otherBank = Math.max(0.16, 1 - (1 - balance) * collector);
  // Equal-length runners reduce the timing spread at the collector.
  const mismatch = inlet
    ? 1
    : collector * ([1, 0.87, 0.22, 0.59, 1.15][spec.header.index] ?? 1);
  for (let j = 0; j < count * cycles; ++j) {
    const cylinder = j % count;
    const far = bank && bank[cylinder];
    // The two branches of an inline manifold merge into a single pipe.
    // Stagger the exhaust arrivals only. Intake events stay on the crank.
    const delay = !inlet && (bank ? far : cylinder % 2) ? runner * mismatch : 0;
    const stagger =
      (inlet ? 0.006 : 0.021) *
      mismatch *
      Math.sin(cylinder * 4.1 + resonance * 0.009);
    // A slow change in filling across successive cycles sits beneath the
    // independent timing error of each ignition. Neither changes firing order.
    const cycle = Math.floor(j / count);
    const breathing = Math.sin(2*Math.PI*cycle*3/cycles) + .57*Math.cos(2*Math.PI*cycle*7/cycles);
    const jitter = ((random() - .5)*.027 + .004*breathing)*roughness;
    const center = Math.round(
      (j + 0.1 + delay + stagger + jitter + (inlet ? 0.39 : 0)) * gap,
    );
    const strength =
      (1 +
        head[3] * Math.sin(cylinder * 2.3) + .021*roughness*breathing +
        (random() - 0.5) * 0.21 * roughness) *
      (far ? otherBank : 1);
    // Keep both banks present in a mono downmix on small speakers.
    const pan = bank ? (far ? 0.23 : -0.23 * otherBank) : 0;
    let pos = center;
    for (let i = 0; i < pressure.length; ++i) {
      if (pos === left.length) pos = 0;
      const sample =
        strength * (pressure[i] + texture[i] * (random() - 0.5));
      left[pos] += (1 - pan) * sample;
      if (right) right[pos] += (1 + pan) * sample;
      ++pos;
    }
  }
  return { buf, base: (ctx.sampleRate * 120) / period };
}

// Unequal pressure and rarefaction at the collector. The small offset
// brings out even harmonics of the recording, and the high pass removes DC.
const pressureCurve=Float32Array.from({length:1025},(_,i)=>{
  const x=i/512-1;
  return .28*(Math.tanh(4*x-.66)+Math.tanh(.66));
});
// Keep loaded recording transients intact on the strip. The garage keeps its
// original close-mic character; only racing uses this gentler pressure knee.
const stripPressureCurve = Float32Array.from({length:1025},(_,i)=> {
  const x = i / 512 - 1;
  return .64 * (Math.tanh(1.65*x-.34) + Math.tanh(.34));
});
// Soft knee for coincident combustion, tyre and transient peaks. The curve
// remains linear at normal listening levels. Leave headroom on both channels.
export const safetyCurve = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  return Math.abs(x) < 0.65
    ? x
    : Math.sign(x) * (0.65 + 0.28 * Math.tanh((Math.abs(x) - 0.65) / 0.28));
});

// Modulate the existing firing pulses upstream of the player's exhaust.
// Run the soft cut on the audio clock, so a slow display frame never
// stretches a skipped ignition or changes the pulse cadence.
function launchLimiter(ctx, spec, rpm, cylinders, roughness, feed, pipe, intake, motor) {
  const {style,wander} = spec.staging;
  const manual=style==="hold", hard=style==="cut";
  const rate = 8000, firing = rpm * cylinders / 120;
  const cadence = 5.6 + 1.2 / spec.rise + .9 * (rpm / spec.limit)
    + .54 * Number(spec.turbo) - .17 * spec.litres;
  const group = Math.max(5, Math.round(firing / cadence));
  const cycles = 19, length = hard ? Math.round(cycles * rate * group / firing) : rate*3;
  const src = ctx.createBufferSource();
  const shape = ctx.createBuffer(1, length, rate);
  const envelope = shape.getChannelData(0);
  // Throttle corrections rather than ignition cuts on a driver-held
  // launch. Integral periods keep the modulation continuous across the loop.
  if (!hard) {
    for (let i=0; i<length; i++) {
      const phase=i*2*Math.PI/length;
      envelope[i] = .55*Math.sin(phase*(manual ? 4 : 9)) +
        .29*Math.sin(phase*(manual ? 7 : 14)) + .16*Math.sin(phase*17);
    }
  }
  let start = 0;
  // Vary the number of missed cylinders, with a softer recovery on
  // heavy flywheels. The intake keeps turning while the exhaust cuts.
  for (let j = 0; hard && j < cycles; j++) {
    const extra = Math.round(Math.sin(j * 2.4) * roughness);
    const end = j === cycles - 1 ? length
      : Math.round((j + 1) * length / cycles + extra * rate / firing);
    const duty = (spec.antiLag ? .29 : .37) + .04 * Math.sin(j * 3.6);
    const width = Math.round((end - start) * duty);
    const depth = .91 + .084 * Math.cos(j * 2.8);
    for (let i = 0; i < width; i++) {
      const edge = clamp(Math.min(i / (.12 * width), (width - i) / (.39 * width)));
      envelope[start + i] = depth * edge * edge * (3 - 2 * edge);
    }
    start = end;
  }
  src.buffer = shape;
  src.loop = true;
  const gate = ctx.createGain(), inertia = ctx.createBiquadFilter(), sag = ctx.createGain();
  const depth = hard ? .41 + .12*spec.pipe + .09*spec.tune + (spec.antiLag ? .1 : 0)
    : (manual ? .088 : .044)*wander;
  gate.gain.value = 0;
  gate.gain.setTargetAtTime(-depth, ctx.currentTime, .025);
  src.connect(gate);
  gate.connect(feed.gain);
  inertia.type = "lowpass";
  inertia.frequency.value = 14 / spec.rise;
  inertia.Q.value = -3;
  // Apply the same droop in cents to all three recorded speed ranges.
  const droop = hard ? .028+.008*roughness : (manual ? .017 : .008)*wander/depth;
  sag.gain.value = motor ? 1731* droop : droop*rpm/3000;
  gate.connect(inertia);
  inertia.connect(sag);
  if (motor) motor.limiter(sag);
  else {
    sag.connect(pipe.src.playbackRate);
    sag.connect(intake.src.playbackRate);
  }
  src.onended = () => {
    src.disconnect();
    gate.disconnect();
    inertia.disconnect();
    sag.disconnect();
  };
  src.start();
  return () => {
    gate.gain.setTargetAtTime(0, ctx.currentTime, .006);
    src.stop(ctx.currentTime + .08);
  };
}


// These are broad acoustic transfer curves, not added synth voices. The
// tailpipe gets a complementary presence/notch pair where a phone can still
// reproduce it. Bass, cylinder timing and induction remain separate.
const outletColours = Object.freeze({
  "Factory system": [430, 0, 1070, 0, 0],
  "Cat-back": [325, 4.1, 870, -8, -2.7],
  "Sports silencer": [350, 4.5, 900, -8.5, -2.9],
  "Straight pipe": [755, 6.4, 365, -3.1, 2.8],
  "Sports cat": [1080, 5.6, 542, -5.1, 1.1],
  "Stainless manifold-back": [512, 6.2, 1080, -3.7, -1.6],
  "Turbo-back": [430, 5.3, 712, -6.1, 2.2],
  "Resonated race system": [665, 3.9, 1380, -7.8, -1.65],
  "QuickSilver Ultralight": [445, 5.7, 910, -5.6, -.9],
  "Fabspeed Sport Cat": [1000, 5.5, 443, -6.1, 1.7],
  "HKS Super Turbo": [322, 5.9, 930, -6.0, -1.7],
});
function exhaustColour(sound, name) {
  if (Object.hasOwn(outletColours, name)) return outletColours[name];
  // Brand rows already contain authored pulse shape, reflection and case
  // length. Retain those differences rather than assign by price or slot.
  const body = 290 + .27 * sound.peak + 175 * (sound.collector - .5);
  const hollow = (sound.reflection < 0 ? 910 : 675) * Math.sqrt(sound.length);
  return [
    body,
    3.4 + 2.1 * Math.min(1, Math.abs(sound.pulse - 1) + .39 * Math.abs(sound.ring - 1)),
    Math.abs(body - hollow) < body * .22 ? hollow * 1.5 : hollow,
    -3.6 - 4.3 * Math.abs(sound.reflection),
    clamp((sound.ring - .45) / 1.5) * 3.6 - 1.65,
  ];
}
// Distinct runner/collector shapes. Each row has two complementary bands,
// with the strongest low-mid cues deliberately above 300 Hz.
const headerColours = Object.freeze([
  [425, 0, 960, 0, 650, 0],
  [527, 5.9, 1330, 3.4, 850, -5.6],
  [730, 6.0, 1535, 3.7, 435, -5.4],
  [393, 4.7, 1040, 6.0, 670, -5.9],
  [286, 6.2, 1750, 5.8, 560, -6.3],
]);

// The recorded car cards and the interactive garage share the same
// frequency bands. Cards apply these as changes to the recorded baseline.
export function exhaustBands(spec) {
  const sound = spec.sound, resonance = acoustics[spec.voiceId]?.[0] ?? 690;
  const k = spec.header.index;
  const throat = spec.header.shape === "integrated" ? .70 : spec.turbo ? .82 : 1;
  const family = (resonance / 690) ** .25;
  const scale = family / spec.header.scale ** .18;
  // These heads place more of their race-collector difference on
  // harmonics transferable to a small speaker.
  const raceHeaders = k === 3 && (spec.id === "mustang" || spec.id === "350z");
  // Porting reshapes the throat without adding long primaries. The
  // sport profile favours the lower mids over the race port's top end.
  const ported = ["cast", "integrated"].includes(spec.header.shape);
  const bands = k === 4 && ported ? [240, 7.4, 1560, 4.1, 460, -7.0]
    : !k && spec.header.reflection ? [340, 4, 1140, -2, 690, -4]
    : raceHeaders ? [550, 5.5, 1210, 7, 380, -6.5] : headerColours[k];
  const [body, bodyDb, edge, edgeDb, hollowness, nullDb] = bands;
  const mustangOutlet = spec.id === "mustang" && ({
    "Straight pipe": [820, 9, 410, -8, 3.4],
    "Sports silencer": [470, 6.8, 810, -8.7, -2.7],
    "MagnaFlow Street 2.5″": [535, 6.2, 730, -4.5, -.8],
  })[spec.exhaustName];
  const vqSportCatalyst = spec.id === "350z" && spec.exhaustName === "Sports cat"
    ? [735, 8, 420, -6.5, 1.8] : null;
  const [outletHz, bodyGain, hollowHz, hollowGain, airGain] = mustangOutlet || vqSportCatalyst ||
    (spec.id === "challenger" && spec.exhaustName === "Resonated race system"
      ? [885, 5.2, 440, -6.5, -2.7]
      : exhaustColour(sound, spec.exhaustName));
  return {
    front: [scale*body, bodyDb*throat, scale*edge, edgeDb*throat, scale*hollowness, nullDb*throat],
    rear: [family*outletHz, bodyGain, family*hollowHz, hollowGain, airGain],
  };
}

// C2 has a show throttle. A short blip makes one small pop and a hard
// lift burns off the remaining charge in a decaying series. Keep this
// separate from the on-road overrun map and the garage's exhaust preview.
// With audio off the tailpipe renderer uses exactly the same event shapes.
function c2Burst(spec, rev, limiter, random, fire) {
  if (spec.electric || rev < .3) return 0;
  const load = clamp((rev - .3) / .64);
  const tune = clamp(.7 * spec.overrun + .3 * spec.pipe);
  const count = limiter ? 1 :
    1 + Math.floor(load * (1.18 + 2 * tune + .27 * random()));
  const strength = (.34 + .33 * load + .33 * tune) *
    (.93 + .07 * clamp(spec.litres / 4)) * (limiter ? .96 : 1);
  let delay = limiter ? .008 : .024 + .015 * random();
  for (let i = 0; i < count; i++) {
    const size = strength * (.9 + .1 * random()) / (1 + .34 * i);
    fire(delay, size);
    delay += (.067 + random() * .049 + i * .009) * (spec.antiLag ? .78 : 1);
  }
  return count;
}

export function createVoice(
  ctx,
  spec,
  random = Math.random,
  {
    track = false,
    c2 = false,
    dyno = false,
    showroom = false,
    preview = false,
    live = false,
    distant = false,
    weather = "dry",
    flash = () => {},
    // A shared race bus can own the faders and keep audio noise off the
    // simulation's random stream. Existing standalone voices retain their mix.
    channels = mixer,
    noiseRandom = Math.random,
    destination = ctx.destination,
  } = {},
) {
  const bus = ctx.createGain(),
    mix = ctx.createGain(),
    master = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  // Give shifts and strong exhaust pulses room before the final peak ceiling.
  compressor.threshold.value = track ? -10 : -13;
  compressor.knee.value = track ? 11 : 9;
  compressor.ratio.value = track ? 3.2 : 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.12;
  const channel = (key) => {
    const gain = ctx.createGain();
    gain.gain.value = channels[key] * (distant && key !== "engine" ? .16 : 1);
    gain.connect(bus);
    return gain;
  };
  const engine = channel("engine"),
    effects = channel("effects"),
    ambience = channel("ambience");
  bus.connect(mix);
  mix.connect(compressor);
  compressor.connect(master);
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = safetyCurve;
  master.connect(ceiling);
  ceiling.connect(destination);
  master.gain.value = 0;
  const filter = (type, f, q = 0.8) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const noise = (seconds, decay = 0, rand = noiseRandom) => {
    const b = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * seconds),
      ctx.sampleRate,
    );
    const d = b.getChannelData(0);
    const falloff = Math.exp(-decay / d.length);
    let amplitude = 1;
    for (let i = 0; i < d.length; i++) {
      d[i] = (rand() * 2 - 1) * amplitude;
      amplitude *= falloff;
    }
    return b;
  };
  // Parking bay reflections, with progressively darker returns.
  const wall = filter("lowpass", 2650);
  bus.connect(wall);
  for (const [delay, level] of (distant ? [[.047,.105]] : [
    [0.021, 0.22],
    [0.047, 0.16],
    [0.089, 0.12],
    [0.153, 0.085],
    [0.238, 0.05],
  ])) {
    const d = ctx.createDelay(0.3),
      g = ctx.createGain();
    d.delayTime.value = delay;
    g.gain.value = level * (track ? .19 : showroom ? .43 : 1);
    wall.connect(d);
    d.connect(g);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = delay === 0.047 || delay === 0.153 ? 0.62 : -0.56;
      g.connect(pan);
      pan.connect(mix);
    } else g.connect(mix);
  }
  const run = (buffer, output, ...effects) => {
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
    gain.connect(output);
    src.start();
    return { src, gain: gain.gain };
  };
  const timbre = acoustics[spec.voiceId] ?? [690, 0.132, 0.58, 1];
  const [resonance, , , roughness, liftRPM] = timbre;
  const fleetProfile = !spec.electric && (Object.hasOwn(FLEET,spec.voiceId) ? FLEET[spec.voiceId] : Object.hasOwn(hemiSwaps,spec.voiceId) ? hemiSwaps[spec.voiceId] : null) || null;
  const originalVq = spec.voiceId === "350z" && !!fleetProfile;
  const head = ((originalVq || (track && spec.voiceId==="350z"))
    ? [0.15,1060,4.7,0.103] : heads[spec.voiceId]) ?? [
    spec.layout === "F4" ? 0.29 : 0.087,
    resonance,
    3.4,
    0.064,
  ];
  let { sound } = spec;
  const manifold = filter("peaking", spec.tone, 1.14);
  const cabin = filter("peaking", sound.droneHz, 2.54);
  const bark = filter("peaking", head[1], 1.86);
  const rasp = filter("peaking", sound.peak || spec.tone * 4.8, 1.55);
  const muffler = filter("lowpass", 620, 0.69);
  // The runners act upstream of the silencer. These fixed resonances colour
  // the original firing orders without changing cylinder timing or pitch.
  const runners = !spec.electric && filter("peaking", 425, .92);
  const headerEdge = runners && filter("peaking", 960, 1.16);
  const headerNull = runners && filter("peaking", 650, 1.12);
  // Two short return paths colour the exhaust pulses before the silencer.
  // Fade fixed taps, never sweep delay time during a held-RPM comparison.
  // Only allocate branches for headers auditioned on this voice.
  const paths = new Map();
  function colourRunners(header, set) {
    if (header.reflection && !paths.has(header)) {
      const mix = ctx.createGain();
      mix.gain.value = 0;
      mix.connect(runners);
      for (const ms of [header.nearMs, header.farMs]) {
        const bounce = ctx.createDelay(.008);
        bounce.delayTime.value = ms / 1000;
        highPass.connect(bounce);
        bounce.connect(mix);
      }
      paths.set(header, mix);
    }
    for (const [option, mix] of paths) {
      set(mix.gain, option === header ? -.5 * header.reflection : 0);
    }
  }
  const outletPresence = runners && filter("peaking", 430, .97);
  const outletNull = runners && filter("peaking", 1070, 1.24);
  const outletAir = runners && filter("highshelf", 1360);
  // Tailpipe and intake start from the recorded crank. The race bank
  // restores engine orders where road-mic resonances would mask them.
  let recorded = originalVq ? originalVq35Motor(ctx,spec) : fleetProfile ? fleetMotor(ctx,spec,fleetProfile) : recordedMotor(ctx,spec,{track});
  if (showroom && fleetProfile) recorded = texturedMotor(ctx, spec, recorded);
  const induction = recorded ? null : combustion(ctx, spec, true, timbre, head, noiseRandom);
  const highPass = filter("highpass", 38);
  const feed = ctx.createGain(), tail = ctx.createGain();
  // Different collectors reinforce or suppress different engine orders.
  // Apply pressure distortion to the exhaust only, leaving the intake dry.
  const canister = recorded && filter("peaking", 240, 2.7);
  const collector = recorded && filter("peaking", 300, 1.34);
  const outletBody = fleetProfile && filter("peaking", 320, 1.04);
  const outletDip = fleetProfile && filter("peaking", 180, 1.06);
  const preamp=recorded && ctx.createGain(), pressureKnee=recorded && ctx.createWaveShaper();
  const trim=recorded && ctx.createGain();
  const throat = recorded && filter("highshelf", 1100);
  if (recorded) {
    pressureKnee.curve=(track || fleetProfile) ? stripPressureCurve : pressureCurve;
    recorded.output.connect(preamp);
    preamp.connect(pressureKnee);
    pressureKnee.connect(trim);
    trim.connect(canister);
    canister.connect(collector);
    collector.connect(throat);
    if (outletBody) {
      throat.connect(outletBody);
      outletBody.connect(outletDip);
      outletDip.connect(feed);
    } else throat.connect(feed);
  }
  feed.connect(highPass);
  if (runners) {
    highPass.connect(runners);
    runners.connect(headerEdge);
    headerEdge.connect(headerNull);
    headerNull.connect(manifold);
  } else highPass.connect(manifold);
  manifold.connect(cabin);
  cabin.connect(bark);
  bark.connect(rasp);
  rasp.connect(muffler);
  if (outletPresence) {
    muffler.connect(outletPresence);
    outletPresence.connect(outletNull);
    outletNull.connect(outletAir);
    outletAir.connect(tail);
  } else muffler.connect(tail);
  tail.gain.value=0;
  tail.connect(engine);
  const reflection = ctx.createDelay(.012), bleed=ctx.createGain();
  if (!spec.electric) {
    feed.connect(reflection);
    reflection.connect(bleed);
    bleed.connect(highPass);
  }
  // Keep the crank, intake, room and compressor running on A/B changes.
  // Integrate the smoothed crank rate to start a new collector on the same
  // firing cycle. Only the exhaust pressure source overlaps for 90 ms.
  const systems = new Map();
  let pipe, exhaust, pipeTrim, outputTrim, raspDB, pressureDrive;
  let phaseOffset=0, phaseAt=ctx.currentTime, rate, targetRate;
  const inertia=.012;
  function integrate(t) {
    const delta=t-phaseAt;
    const error=(rate-targetRate)*(1-Math.exp(-delta/inertia));
    phaseOffset=(phaseOffset+targetRate*delta+inertia*error)%exhaust.buf.duration;
    rate-=error;
    phaseAt=t;
  }
  function setSpec(next) {
    if (next.voiceId!==spec.voiceId) return false;
    if (pipe && next.sound===sound && next.pipe===spec.pipe &&
        next.header===spec.header && next.tone===spec.tone) return true;
    const t=ctx.currentTime;
    const old=pipe;
    if(old && !recorded) integrate(t);
    spec=next;
    sound=spec.sound;
    const set=(param,x)=> {
      if(old) param.setTargetAtTime(x,t,.021);
      else param.value=x;
    };
    set(manifold.frequency,spec.tone);
    set(manifold.gain,(spec.layout==="I6"?4.25:5.6)+sound.bass);
    if (runners) {
      colourRunners(spec.header, set);
      const {front, rear} = exhaustBands(spec);
      for (const [node, hz, db] of [
        [runners, front[0], front[1]], [headerEdge, front[2], front[3]],
        [headerNull, front[4], front[5]], [outletPresence, rear[0], rear[1]],
        [outletNull, rear[2], rear[3]],
      ]) {
        set(node.frequency, hz);
        set(node.gain, db);
      }
      set(outletAir.gain, rear[4]);
    }
    set(cabin.frequency,sound.droneHz);
    set(rasp.frequency,sound.peak||spec.tone*4.8);
    raspDB=(originalVq ? .9 : spec.voiceId==="350z" ? (track ? 1.55 : 6.3) : 2.3)+sound.rasp;
    set(rasp.gain,raspDB);
    set(reflection.delayTime,.43*sound.length/spec.tone);
    set(bleed.gain,sound.reflection);
    const overlap=sound.peak ? Math.min(head[1],sound.peak)/Math.max(head[1],sound.peak) : 0;
    const trimDB=.68*Math.max(0,sound.bass)+(.19+.54*overlap**3)*Math.max(0,sound.rasp);
    pipeTrim=10**(-trimDB/20);
    outputTrim=1-(.3*(1-spec.pipe)+.016*trimDB)*channels.engine;
    if (recorded) {
      // Loaded turbo-backs have a pronounced mid-range note. A small
      // restrictive can attenuates that band even with hot gases.
      const longPipe = spec.turbo && sound.length > 1.3;
      const openCat = sound.pulse < .9 && sound.grain < 1.4 && sound.collector > .8;
      const resonated = sound.reflection > .4 && sound.ring < .5 && sound.length > 1;
      const quiet = sound.ring < .5 && sound.pulse > 1;
      set(canister.frequency, longPipe ? 331 : openCat ? 315 :
        resonated ? 1.42*spec.tone : quiet ? 205 : sound.droneHz * 1.76 / sound.length);
      set(canister.gain, longPipe ? 7.5 : openCat ? 5.8 : resonated ? (fleetProfile ? 10.8 : 8.4) : quiet ? -8.6 :
        2.8*(sound.collector-1) - 1.5*sound.bass/7);
      pressureDrive = fleetProfile ? .58 + .29 * spec.pipe + .065 * sound.grain
        : track ? .56 + .41 * spec.pipe + .14 * sound.grain
        : .48 + 1.25 * spec.pipe + .43 * sound.grain;
      set(preamp.gain, pressureDrive);
      set(trim.gain, .82 / pressureDrive ** .7);
      set(collector.frequency, spec.tone*(.67+1.7*sound.length)/sound.pulse);
      set(collector.gain, (fleetProfile ? 12 : 8)*(sound.collector-1) + (fleetProfile ? 6 : 4)*(sound.ring-1) + 2*spec.manifold);
      set(throat.frequency, 680*sound.pulse);
      set(throat.gain, (fleetProfile ? 6.3 : 3.8)*(sound.ring-1) + (fleetProfile ? 2.1 : 1.4)*spec.pipe);
      if (outletBody) {
        // Authored response differences for similar fittings. Keep all
        // gains broad and fixed in Hertz, not extra engine-rate oscillators.
        const curves = {
          "350z/Borla S-Type Classic": [550, 7.0, 263, -4.3],
          "camaro/Sports cat": [465, 5.4, 240, -4.4],
          "e46/Borla S-Type": [320, 6.7, 154, -4.9],
          "xk8/Sports cat": [590, 8.4, 260, -8.0],
          "xk8/Adamesh Stage 1": [305, 5.6, 605, -5.2],
          "corvette/Sports cat": [475, 5.1, 220, -4.2],
          "corvette/Borla ATAK": [690, 4.6, 365, -2.8],
          "vantage/Sports cat": [540, 4.1, 296, -4.6],
          "m3touring/AC Schnitzer": [340, 5.9, 690, -4.3],
          "f12/Fabspeed Sport": [855, 6.6, 408, -4.7],
          "f12/Novitec Inconel": [892, 6.6, 590, -8.9],
          "gt3rs/Fabspeed Nordschleife": [450, 6.3, 232, -5.8],
        };
        const [hz, gain, notch, depth] = curves[spec.id + "/" + spec.exhaustName] || (spec.id === "corvette" && spec.pipe === 0 ? [470, 6.7, 302, -5.4] : [320, 0, 180, 0]);
        set(outletBody.frequency,hz);
        set(outletBody.gain,gain);
        set(outletDip.frequency,notch);
        set(outletDip.gain,depth);
      }
      pipe ??= {gain:tail.gain};
      return true;
    }
    // Bounded per-voice cache. Returning to a part reuses the exact waveform.
    const key=JSON.stringify([sound,spec.manifold,spec.pipe]);
    exhaust=systems.get(key);
    if(!exhaust) {
      exhaust=combustion(ctx,spec,false,timbre,head,noiseRandom);
      if(systems.size>=3) systems.delete(systems.keys().next().value);
      systems.set(key,exhaust);
    }
    const src=ctx.createBufferSource(), blend=ctx.createGain();
    src.loop=true;
    src.buffer=exhaust.buf;
    if(!old) rate=targetRate=Math.max(.007,spec.idle/exhaust.base);
    src.playbackRate.value=rate;
    src.playbackRate.setTargetAtTime(targetRate,t,inertia);
    src.connect(blend);
    blend.connect(feed);
    src.onended=()=>{src.disconnect();blend.disconnect();};
    if(old) {
      old.blend.gain.setTargetAtTime(0,t,.016);
      old.src.stop(t+.09);
      blend.gain.value=0;
      blend.gain.setTargetAtTime(1,t,.016);
    }
    src.start(t,phaseOffset);
    pipe={src,blend,gain:tail.gain};
    return true;
  }
  setSpec(spec);
  const intakeFilter = filter("bandpass", resonance, 1.7);
  let intake;
  if (recorded) {
    const coupling=ctx.createGain();
    coupling.gain.value=0;
    const intakeSource=recorded.intake ?? recorded.output;
    intakeSource.connect(intakeFilter);
    intakeFilter.connect(coupling);
    coupling.connect(engine);
    intake={src:intakeSource,gain:coupling.gain};
  } else intake=run(induction.buf,engine,intakeFilter);
  // Valves and cam drive keep turning even with the throttle shut or spark
  // cut. Tap the crank-synchronous intake pulses before the throttle filter.
  const valveTrain = !spec.electric && ctx.createGain();
  if (valveTrain) {
    const headCover = filter("bandpass", resonance * 1.46, 1.37);
    valveTrain.gain.value = 0;
    intake.src.connect(headCover);
    headCover.connect(valveTrain);
    valveTrain.connect(engine);
  }
  // Avoid sweeping down from the buffers' nominal 3000 rpm on startup.

  if (!recorded) intake.src.playbackRate.value = Math.max(0.007, spec.idle / induction.base);
  const airFilter = filter("bandpass", 1500, 1.4),
    air = run(noise(1.1), engine, airFilter);
  const whineFilter = spec.turbo && filter("bandpass", 1550, 13);
  const spool = spec.turbo && run(noise(1.4), engine, whineFilter);
  // The turbine spins down independently of the crank between gears.
  const turbine = spec.turbo && ctx.createOscillator();
  const whistle = turbine && ctx.createGain();
  if (turbine) {
    turbine.frequency.value = 810;
    whistle.gain.value = 0;
    turbine.connect(whistle);
    whistle.connect(engine);
    turbine.start();
  }
  // A belt-driven blower follows shaft speed, a turbo follows gas flow.
  const rotor = spec.blower && ctx.createOscillator();
  const whine = rotor && ctx.createGain();
  // The stock 6.2 HEMI uses a 2.36:1 IHI twin-screw drive with a
  // three-lobe male rotor. Its approximate first pressure order is
  // 7.08 per crank revolution. Higher harmonics are audible via the inlet.
  // A fitted blower uses an illustrative order, not a measured OEM clip.
  const hemiBlower = spec.factoryBlower && ["trx", "trackhawk", "red_eye", "hellephant"].includes(spec.voiceId);
  const blowerOrder = hemiBlower ? 7.08/60 : .145;
  const blowerGrainFilter = rotor && filter("bandpass", 1000, 2.15);
  const blowerGrain = rotor && run(noise(1.08), engine, blowerGrainFilter);
  if (rotor) {
    // The second harmonic is prominent but the rotor is not a pure sine:
    // a softer, lower pressure order and textured air fill the gear whine.
    const harmonics = hemiBlower ? [0,.68,1,.35,.10] : [0,.60,1,.31,.09];
    rotor.setPeriodicWave(ctx.createPeriodicWave(
      new Float32Array(harmonics.length), new Float32Array(harmonics)));
    rotor.frequency.value = spec.idle * blowerOrder;
    whine.gain.value = 0;
    rotor.connect(whine);
    whine.connect(engine);
    rotor.start();
  }
  // Garage ventilation gives way to road air and tyre noise at speed.
  // A race or meet has one acoustic environment. Rivals share the main
  // backdrop rather than generating and filtering more room noise.
  const roomFilter = !distant && channels.ambience && filter("bandpass", track ? 318 : 185, 0.72),
    room = roomFilter && run(noise(2.15), ambience, roomFilter);
  const skidFilter = track && !distant && filter("bandpass", 1550, 13);
  const skid = track && !distant && run(noise(0.94), effects, skidFilter);
  const spray = track && !distant && run(noise(1.43), effects, filter("highpass", 3550));
  const rain = !distant &&
    ({ rain: 0.055, heavy: 0.1, snow: 0.025, wet: 0.05 }[weather] || 0);
  const sprayRoad =
    rain && channels.ambience &&
    run(
      noise(2.81),
      ambience,
      filter("highpass", weather === "snow" ? 1100 : 3200),
    );
  // Alternating vocal formants respond to engine load at meets. A narrow
  // roller resonance replaces the spectators when on the dyno.
  const crowd =
    !preview &&
    !dyno &&
    !live && channels.ambience &&
    run(
      noise(1.87),
      ambience,
      filter("bandpass", 670, 4.1),
      filter("peaking", 1750, 2),
    );
  const rollerPitch = dyno && filter("bandpass", 140, 12);
  const roller = dyno && run(noise(0.72), effects, rollerPitch);
  const pop = noise(0.21, 8),
    breath = noise(0.35, 5);
  function shot(buffer, at, level, freq, Q, rate, output = engine) {
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      f = filter("lowpass", freq, Q);
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + buffer.duration / rate);
    // Delayed crackles retain their attack until the scheduled ignition.
    f.frequency.setValueAtTime(freq, at);
    f.frequency.exponentialRampToValueAtTime(freq * 0.26, at + 0.12);
    s.connect(f);
    f.connect(g);
    g.connect(output);
    s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
    s.start(at);
  }
  // Use short, unpitched pressure/shift-linkage impulses, not a chirp.
  // Both the bite and release start from the first observed gear edge, so a
  // stalled animation frame can't stretch the cue into a second dead gap.
  let shiftSeed = 6391;
  const shiftRandom = () => (shiftSeed = (Math.imul(shiftSeed,1664525)+1013904223)>>>0) / 4294967296;
  const syncImpact = track && !distant ? noise(.038, 3.2, shiftRandom) : null;
  const syncAir = track && !distant ? noise(.118, 2.1, shiftRandom) : null;
  // A close mechanical cue must not push the whole motor down through
  // the sustained-engine compressor. It still follows the Engine slider,
  // lifecycle fade/mute and the same final output peak limiter.
  const shiftBus = syncImpact && ctx.createGain();
  if (shiftBus) {
    shiftBus.gain.value = channels.engine * 2.3;
    shiftBus.connect(master);
  }
  function shiftImpulse(buffer, at, length, level, hz, endHz, q) {
    const src = ctx.createBufferSource(), shape = ctx.createGain();
    const band = filter("bandpass", hz, q);
    src.buffer = buffer;
    src.playbackRate.value = buffer.duration / length;
    band.frequency.setValueAtTime(hz, at);
    band.frequency.exponentialRampToValueAtTime(endHz, at + length);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(level, at + Math.min(.003, length * .18));
    shape.gain.exponentialRampToValueAtTime(.0001, at + length);
    src.connect(band);
    band.connect(shape);
    shape.connect(shiftBus);
    src.onended = () => { src.disconnect(); band.disconnect(); shape.disconnect(); };
    src.start(at);
  }
  function playerShiftCue(t, rev, cut) {
    const open = clamp(spec.airflow) + .55*(spec.intakeExtra||0);
    // Dog/linkage bite reads through small phone speakers, with a softer
    // lower second impact as the next gear takes up underneath the air.
    const biteHz = 620 + 260 * rev + 125 * cylinderSize;
    shiftImpulse(syncImpact, t + .001, .025, .92 + .19 * rev,
      biteHz * 1.16, biteHz * .75, .90);
    shiftImpulse(syncImpact, t + .0025, .018, .50 + .10 * rev,
      biteHz * 1.68, biteHz * 1.27, .76);
    const biteAt = t + Math.min(.041, Math.max(.020, cut));
    shiftImpulse(syncImpact, biteAt, .029, .47 + .09 * rev,
      biteHz * .77, biteHz * .58, .74);
    const flow = .49 + .51 * rev;
    if (spec.turbo) {
      // Pressurised turbo lift: flutter and hiss, not a fixed whistle.
      const gain = (.53 + .81 * open) * flow * (.72 + .28 * Math.sqrt(clamp(pressure)));
      shiftImpulse(syncAir, t + .003, .103, gain,
        2600 + 540 * rev, 980 - 240 * open, .76);
      shiftImpulse(syncAir, t + .032, .072, gain * .29, 1470, 670, 1.1);
    } else if (spec.blower) {
      // The existing belt-driven tone continues with RPM; the transient is
      // rotor load letting go, then a dull pull from the bypass closing.
      const gain = (.52 + .77 * open) * flow;
      shiftImpulse(syncAir, t + .004, .091, gain, 1700 + rev * 440, 680, 1.32);
      shiftImpulse(syncAir, biteAt, .074, gain * .45, 1140, 570, .83);
    } else {
      // NA has only an intake runner gulp, with no staged compressor dump.
      const gain = (.51 + .79 * open) * flow;
      const runner = 780 + .24 * resonance + 410 * rev;
      shiftImpulse(syncAir, t + .003, .089, gain, runner * 1.18, runner * .58, .91);
      shiftImpulse(syncAir, biteAt, .080, gain * .64,
        runner * (1 - .12 * open), runner * .63, 1.16);
    }
  }
  function ignition(at, energy) {
    if (energy > 0.38 && spec.overrun > 0.54)
      flash(at - ctx.currentTime, energy);
  }
  // Keep the attack audible over the sustained engine on a phone speaker.
  // Like the gear linkage, it follows the engine fader and peak ceiling.
  const crack = c2 && ctx.createGain();
  if (crack) {
    crack.gain.value = channels.engine;
    crack.connect(master);
  }
  function meetIgnition(delay, size) {
    const at = ctx.currentTime + delay;
    // Fast pressure crack and lower resonant bark through the garage wall
    // reflections. Collector tone follows the fitted engine.
    const edge = (1620 + 3.4 * resonance + random() * 640) *
      (.73 + .27 * sound.crackle) * (spec.turbo ? .86 : 1);
    const bark = 254 + spec.tone * 1.46;
    const level = size * (.87 + .27 * spec.pipe);
    // Fast pressure front, followed by differently coloured expanding gas.
    // Use noise transients for both: the old pitched note rang like a synth.
    shot(pop, at, level * 2.95, edge, 1.04, 1.54 + .28 * random(), crack);
    shot(pop, at + .002, level * 3.35, bark, 2.7, .77 + .19 * random());
    shot(pop, at + .009, level * (.70 + .24 * cylinderSize),
      154 + spec.tone*.62, 1.39, .52 + .12 * random());
    flash(delay, size);
  }
  // A filtered airbox transient, independent of ECU crackles and the
  // turbo bypass valve. Naturally aspirated engines also inhale on shifts.
  function shiftAir(t, rev, phase) {
    if (spec.electric) return;
    const size = spec.airflow + .48*(spec.intakeExtra||0), airSpeed = .43+.57*rev;
    const gulp = phase === "takeup";
    const blip = phase === "blip";
    // Stock airboxes are audible, too. NA uses a short, lower runner gulp;
    // boost release itself comes separately from lift(), on turbo cars only.
    // A high-flow intake uncovers the turbo's transient that the factory
    // airbox muffles; keep the stock gulp and boost the fitted part only.
    // A larger naturally aspirated engine needs a stronger transient for the
    // open filter to come through the exhaust on a downshift.
    const blipAir = !spec.turbo && !spec.blower && spec.litres >= 5
      ? .45 + .15 * clamp(spec.litres - 5) + .30 * clamp(spec.litres - 6) : .24;
    const openIntake = (spec.turbo ? (.61+.17*size)*size : .35*size) +
      (fleetProfile && blip ? blipAir*size : 0);
    const loudness = (spec.blower ? .21 : spec.turbo ? .19 : .24) + openIntake;
    const gain = loudness*airSpeed*(gulp ? 1 : blip ? .89 : .66)*(distant ? .62 : 1);
    const raceInlet = track && spec.voiceId!=="350z";
    const centre = ((spec.blower ? 1130 : spec.turbo ? 1500 : raceInlet ? 620 : 780) +
      resonance*(raceInlet ? 1.12 : .83) + 660*rev) * (1-(fleetProfile && blip ? .09 : .16)*size);
    const onset = gulp ? t : t + .004;
    shot(breath,onset,gain,centre,1.25,.98-.16*size);
    if (!distant && (gulp || blip))
      shot(breath,onset+.019,gain*.31,centre*1.38,.95,1.35);
  }
  let lastBurst = -1;
  function lift(rev, releaseSpeed=1, shift=false) {
    if (rev < (c2 ? .3 : .32) || ctx.currentTime - lastBurst < .24) return 0;
    const t = (lastBurst = ctx.currentTime);
    if (spec.turbo && rev > 0.48 && pressure > 0.035) {
      // Dump valve hiss followed by decaying compressor flutter.
      const charge = Math.sqrt(pressure) * spec.boost;
      const valveHz = (track && spec.voiceId!=="350z" ? 4750+.46*resonance : 5100)
        - 450*spec.turboSize;
      shot(breath,t+(shift ? .011 : .028),(track ? .39 : .245)*charge, valveHz,1.15,.72);
      if (spec.boost > 0.55 || spec.intake) {
        for (let i = 0; i < 4; i++)
          shot(
            pop,
            t + 0.075 + 0.048 * i + 0.008 * i * i,
            (0.17 - 0.032 * i) * charge,
            2800 - 310 * i,
            2.1,
            1.12,
          );
      }
    }
    const impulse=clamp(releaseSpeed);
    // A passive muffler can expose a soft exhaust tail. It cannot add ECU
    // enrichment, arm an ignition flash or turn a stock engine into anti-lag.
    if (sound.burble && !spec.electric && rev>.38 && !shift) {
      const weight=sound.burble*(.52+.48*cylinderSize)*rev*impulse;
      shot(pop,t+.041,.49*weight,124+spec.tone*.73,2.24,.49+random()*.15);
      if(random()<.54) shot(pop,t+.128+.057*random(),.31*weight,110+spec.tone*.59,1.8,.43);
    }
    if (c2) return c2Burst(spec, rev, false, random, meetIgnition);
    const sizeFactor=.87+.13*clamp(spec.litres/3);
    const energy=spec.overrun*clamp((rev-.28)/.58)*sizeFactor*heat*
      (.27+.73*impulse)*(shift && !spec.antiLag ? .91 : 1);
    if (energy < 0.09 || random() > Math.min(1, energy * 1.65)) return 0;
    const count = Math.min(shift?2:4,1+Math.floor(energy*(1.58+random()*1.87)));
    let at=t+.033+random()*.025;
    for (let i = 0; i < count; i++) {
      const size = (energy * (0.66 + 0.34 * random())) / (1 + 0.25 * i);
      shot(
        pop,
        at,
        size * (0.39 + spec.pipe * 0.21) * Math.sqrt(sound.crackle),
        (1520 + random() * 2570) * (0.57 + 0.33 * spec.pipe) * sound.crackle,
        1.1,
        (0.82 + random() * 0.48) * Math.sqrt(sound.crackle),
      );
      shot(
        pop,
        at + 0.002,
        size * (1.34 + sound.bass * 0.055),
        145 + spec.tone * 0.46,
        4,
        0.55 + random() * 0.14,
      );
      // The low pressure thump is distinct from the short, sharp crack.
      if (size > 0.29)
        note(
          ctx,
          engine,
          at + 0.003,
          spec.tone * 1.08,
          spec.tone * 0.47,
          0.09 + 0.065 * size,
          size * (0.25 + spec.pipe * 0.14),
        );
      ignition(at, size);
      at += 0.058 + random() * 0.122;
    }
    return count;
  }
  let lastCut = -1,
    wasCut = false,
    c2Redline = false,
    nextC2Pop = -1,
    releaseLimiter;
  let gear = 0,
    previousRev = 0,
    previousPedal = -1,
    shiftEnd = -1, shiftStarted = -1, takeupUntil = -1,
    clutchOut = false,
    cutStart = -1,
    tipIn = -1,
    release = -1,
    injecting = false,
    pressure = 0;
  // A rush of air from the tips follows individual pressure pulses under load.
  const turbulence=filter("bandpass",1320,1.72);
  const gas=(!spec.electric && !distant) && run(noise(.79),engine,turbulence);
  let previousUpdate=ctx.currentTime, lastDrop=0, heat=1;
  let crankStart=-1, variation=0, deviation=0, wanderAt=0;
  const cylinders=spec.layout==="Rotary"?4:Number(spec.layout.slice(1))||1;
  const cylinderSize=clamp((spec.litres/cylinders-.26)/.59);
  const stagingSkidScale = ({staged, launch}) => staged || launch ? .57 : .39;
  function update(rpm, rev, pressed, cut, silent, telemetry = {}) {
    const t = ctx.currentTime;
    const target = (p, v, tau = 0.02) => p.setTargetAtTime(v, t, tau);
    // Preserve idle-to-redline headroom after the mobile peak limiter.
    target(
      master.gain,
      silent ? 0 : (0.29 + 0.43 * Math.sqrt(rev)) * outputTrim,
      silent ? 0.012 : 0.035,
    );
    const pedal =
      typeof pressed === "number" ? clamp(pressed) : Number(pressed);
    const dt=Math.min(.25,Math.max(.004,t-previousUpdate));
    previousUpdate=t;
    if (Number.isFinite(telemetry.engineTemp))
      heat=.57+.43*clamp((telemetry.engineTemp-32)/55);
    if (previousPedal>=0) {
      const drop=clamp((previousPedal-pedal)/dt*.105);
      lastDrop=Math.max(drop,lastDrop*Math.exp(-dt/.084));
    }
    if (
      !silent &&
      !cut &&
      pedal > 0.45 &&
      previousPedal >= 0 &&
      previousPedal <= 0.18
    )
      tipIn = t;
    if (!silent && pedal < 0.18 && previousPedal >= 0.45 && !cut) release = t;
    if (track) {
      const speed = clamp((telemetry.speed || 0) / 85),
        spin = clamp(telemetry.spin || 0);
      if (!silent && gear && telemetry.gear > gear) {
        // Driveline unloading and recoupling, plus any intake release.
        shiftStarted = t;
        takeupUntil = t + Math.min(.65, Math.max(.08, telemetry.shift ?? .018) + .12);
        shiftEnd = t + Math.min(0.031, telemetry.shiftCut ?? telemetry.shift ?? 0.018);
        clutchOut = (telemetry.shiftCut ?? telemetry.shift ?? .018) > 0;
        // The player cue is audible on the engine channel even with
        // general effects muted. Rival shifts remain lower and positional.
        if (!distant && !spec.electric) {
          playerShiftCue(t, Math.max(previousRev, rev),
            telemetry.shiftCut ?? Math.min(.041, telemetry.shift ?? .018));
        } else {
          shot(pop,t+.004,.23*sound.attack,105+spec.tone*.46,2.25,.73,effects);
          shiftAir(t, previousRev, "lift");
        }
        if (!spec.electric && (distant || spec.overrun > .2))
          lift(previousRev, .91, true);
      } else if (!silent && !spec.electric && telemetry.gear>0 && gear>telemetry.gear) {
        // The throttle blip and driveline lash are distinct from an upshift.
        takeupUntil = -1;
        shiftAir(t, rev, "blip");
        tipIn=t;
        shot(breath,t,.12*sound.attack,920+rev*940,1.1,1.63);
        shot(pop,t+.023,.24,160+spec.tone,2.4,.67,effects);
        note(ctx,engine,t,1.35*spec.tone,1.82*spec.tone,.097,.078*sound.attack,"triangle");
      } else if (
        !silent &&
        !spec.electric &&
        !cut &&
        previousPedal >= 0.18 &&
        pedal < 0.18
      ) {
        // Braking for a corner can release boost even without an upshift.
        lift(previousRev, lastDrop);
      }
      if (silent) {
        clutchOut = false;
        takeupUntil = -1;
      }
      if (clutchOut && t >= shiftEnd && !((telemetry.shiftCut ?? telemetry.shift) > 0))
        clutchOut = false;
      if (t > takeupUntil || !telemetry.gear) takeupUntil = -1;
      if (!clutchOut && !cut && t <= takeupUntil &&
          pedal > (telemetry.shiftCut == null ? .30 : .10)) {
        // The gear has engaged and the first load is back.
        // Trigger once at the first real load, not at a fixed pedal peak.
        takeupUntil = -1;
        tipIn = t;
        shiftAir(t, rev, "takeup");
        const bite = .28 * pedal * sound.attack * (distant ? .65 : 1);
        shot(pop, t, bite, 82 + spec.tone, 2.15, 0.76, effects);
      }
      if (!silent && telemetry.nitrous && !injecting)
        shot(breath, t + 0.002, 0.18, 5200, 1.2, 0.86, effects);
      injecting = !!telemetry.nitrous;
      gear = telemetry.gear || 0;
      if (room) {
        target(roomFilter.frequency, 310 + speed * 620);
        target(room.gain, 0.008 + speed * speed * 0.096 * (1 - .32 * pedal), 0.11);
      }
      if (!distant) {
        target(
          skidFilter.frequency,
          850 + 930 * spin + Math.sin(t * 38) * 73,
          0.009,
        );
        target(skid.gain, Math.sqrt(spin) * (stagingSkidScale(telemetry)), 0.022);
        target(spray.gain, injecting ? 0.073 : 0, 0.04);
      }
    } else if (room) target(room.gain, (originalVq ? .012 : .025) + .002 * Math.sin(t * 2.1), 0.19);
    if (sprayRoad)
      target(sprayRoad.gain, rain * (0.6 + clamp((telemetry.speed || 0) / 45)));
    if (crowd)
      target(
        crowd.gain,
        (track ? 0.009 : 0.016 + 0.077 * rev * pedal) *
          (1 + 0.28 * Math.sin(t * 6.4) + 0.19 * Math.cos(t * 8.8)),
        0.18,
      );
    if (roller) {
      target(rollerPitch.frequency, 110 + 560 * rev);
      target(roller.gain, 0.21 * rev);
    }
    previousPedal = silent ? 0 : pedal;
    previousRev = rev;
    // The free-rev motor already bounces off its own limiter. Under road
    // load, the transmission can hold the tach at redline continuously.
    // Cycle ignition there, instead of sustaining one muted note.
    const staged = !!telemetry.staged || !!telemetry.launch;
    const holding = track && staged && !spec.electric && !silent && !cut &&
      rev > .15 && rev < .88 && (telemetry.launchControl ?? telemetry.launchCharge >= .99);
    if (holding && !releaseLimiter) {
      releaseLimiter = launchLimiter(ctx, spec, rpm, cylinders, roughness, feed, pipe, intake, recorded);
    } else if (!holding && releaseLimiter) {
      releaseLimiter();
      releaseLimiter = null;
      if (!silent && !staged && pedal > .4) {
        tipIn = t;
        shot(pop, t + .008, .16 * sound.attack, 96 + spec.tone, 2.1, .75, effects);
      }
    }
    const limiting = track && !spec.electric && (cut || (staged && rev>.88 && pedal>.8));
    // Keep the phase across staged over-revs even if physics has not set `cut`.
    const cutting = cut || limiting;
    if (!cutting) cutStart = -1;
    else if (cutStart < 0) cutStart = t;
    const phase = limiting ? ((t - cutStart) * (5 + spec.limit / 2200)) % 1 : 0;
    const firingCut = cutting && phase < (spec.antiLag ? 0.32 : staged ? .41 : .48);
    const throttle = limiting && !firingCut ? 0.92 : holding
      ? spec.staging.style === "cut" ? .72 + .08 * Number(spec.antiLag)
        : spec.staging.style === "soft" ? .53 : .44 + .15*rev
      : pedal;
    // A gear change unloads torque but doesn't turn the exhaust off. Keep
    // the new, falling crank note audible and limit the sharp interruption
    // to the start of the shift, including slow/penalized shifts.
    const shiftDip = clutchOut ? Math.exp(-(t-shiftStarted)/.023) : 0;
    // The unloaded exhaust still carries the spinning engine. Avoid making
    // a throttle cut sound as if the ignition or sound source switched off.
    const load = firingCut ? (c2 ? .31 : track ? .28 : .13) : clutchOut ? .77-.14*shiftDip : .23 + .77*throttle;
    const attack = sound.attack * throttle * Math.exp(-(t - tipIn) / (0.053 * spec.rise));
    const coast = (1 - throttle) * rev * Math.exp(-(t - release) / 0.27);
    const torque = (track && !staged) || dyno ? 1.16 : .97;
    const working=clamp(rev*load*torque);
    const braking=track && !clutchOut && !staged ? (1-pedal)*rev : 0;
    // A collector mode is fixed in Hz. Its first two orders cross the
    // firing frequency at different road speeds on each engine family.
    const frequency = rpm*cylinders/120;
    const overlap = Math.min(Math.abs(frequency-sound.droneHz),Math.abs(frequency*2-sound.droneHz));
    const bloom=1/(1+(overlap/(sound.droneHz*.28))**2);
    target(cabin.gain,sound.drone*(.12+load*.37+bloom*(.46+.27*load)+braking*.22),.044);
    target(rasp.gain,raspDB+sound.bite*working*(.36+.64*rev)-.9*(1-load),.03);
    if (gas) {
      target(turbulence.frequency,690+resonance*.33+rev*(1200+450*spec.pipe),.027);
      const hiss = fleetProfile ? .002 + (.017 - .007*fleetProfile.lowEnd) * working**1.65
        : track ? .003+.025*working**1.55 : .005+.053*working**1.4;
      target(gas.gain,hiss*sound.grain*(.4+.6*spec.pipe),.026);
    }
    // New values at irregular intervals, ramped by the same AudioParams as
    // the engine. No per-frame noise in the RPM reading or racing physics.
    if (t>=wanderAt) {
      variation=(random()-.5)*.064*roughness;
      deviation=(random()-.5)*.0037*roughness;
      wanderAt=t+.051+random()*.11;
    }
    const idleTime = t * (spec.idle / 780);
    const flutter =
      roughness *
      (1 - rev) ** 3 *
      (0.013 * Math.sin(idleTime * 16) +
        0.007 * Math.sin(idleTime * 27) +
        0.009 * Math.cos(idleTime * 6.7));
    const catchTime=crankStart<0?2:t-crankStart;
    const catchUp=catchTime<.76 && rev<.17 ?
      (1-.71*Math.exp(-catchTime*13)+.29*Math.sin(catchTime*5.6)*Math.exp(-catchTime*3.3)) : 1;
    const speed=rpm*catchUp*(1+flutter+deviation*(1-rev*.65)-(track ? .009 : .024)*Math.sin(Math.PI*phase));
    const highCam = liftRPM ? clamp((rpm - liftRPM) / 360) * pedal : 0;
    if (recorded) {
      recorded.update(speed,rev,load,working,t);
      if ((track || fleetProfile) && !spec.electric) {
        // Give the collector a different bite at load without boiling every
        // recording down to the same clipped buzz. Real RPM still drives pitch.
        const drive = pressureDrive * (.81 + .36 * working + .11 * attack);
        target(preamp.gain,drive,.026);
        target(trim.gain,.82/drive**.7,.035);
      }
    } else {
      integrate(t);
      targetRate=Math.max(.007,speed/exhaust.base);
      target(pipe.src.playbackRate,targetRate,inertia);
      target(intake.src.playbackRate, Math.max(.007, speed / induction.base), .012);
    }
    // Partially restored drive still spins and fires the engine. A short
    // acoustic carry fills out its lower exhaust note while the penalty
    // still limits torque. It does not affect throttle, boost or RPM.
    const recoveryPressure = track && !spec.electric && !clutchOut && !firingCut &&
      telemetry.shiftCut === 0 && telemetry.shift > 0 && throttle > .10
      ? 1 + .34*(1-throttle) : 1;
    // Preserve the vibrating exhaust tail across the RPM step, particularly
    // on heavy V8s dropping below the strongest collector resonance.
    const shiftBody = track && !distant && !firingCut && shiftStarted >= 0
      ? 1 + (.23 + .35 * cylinderSize) * Math.exp(-(t-shiftStarted)/.139)
      : 1;
    target(
      pipe.gain,
      (.24+.66*rev+.34*load) * recoveryPressure * shiftBody * (1+variation+.074*cylinderSize) *
        (track && !staged ? 1+.14*working : 1-.032*working) *
        pipeTrim *
        (1 + spec.pipe * 0.59 + spec.manifold * 0.14) *
        (firingCut
          ? (c2 ? .48 : track ? .43 : .17)
          : clutchOut
            ? .97-.13*shiftDip
            : 1 + attack * 0.26 + coast * 0.18 - 0.53 * rev * (1 - throttle)) *
        (spec.electric ? clamp(12 * rev) : 1),
      track && !clutchOut && attack > .12 ? .005 : .008,
    );
    // Runner resonance blooms under load, then falls away on overrun.
    target(
      bark.gain,
      spec.electric
        ? 0
        : head[2] * load * (0.46 + 0.54 * rev) * torque +
            spec.header.edge * load * (.25 + .75 * rev) + 3.5 * attack +
            1.8 * highCam + 1.4*braking + (track && !staged ? 1.24*working : 0) -
            4 * coast,
      0.013,
    );
    target(
      muffler.frequency,
      sound.cutoff * (.86+.14*spec.pipe+.14*working) *
        ((showroom ? 355 : 235) +
          spec.tone +
          (rev * ((showroom ? 1240 : 510) + spec.pipe * 1570 + spec.tune * 740) +
            load * torque * (190 + 0.71 * resonance) +
            attack * resonance * 0.68 +
            highCam * 640) *
            (spec.turbo ? 0.81 + spec.pipe * 0.18 : 1)),
    );
    target(
      intakeFilter.frequency,
      resonance * (0.78 + 0.49 * rev + 0.21 * highCam),
    );
    target(
      intake.gain,
      (0.12 + 0.72 * rev) *
        load *
        (0.54 +
          attack * 0.45 +
          spec.intake * (fleetProfile ? 0.91 : 0.5) +
          spec.tune * 0.26 +
          highCam * 0.52) *
        (spec.electric ? clamp(12 * rev) : 1),
    );
    if (valveTrain)
      target(
        valveTrain.gain,
        (0.12 * roughness + 0.075 * rev) * (1 - 0.85 * throttle),
        0.024,
      );
    target(airFilter.frequency, (track && spec.voiceId!=="350z" ? 260 + .32*resonance : 450) + rev * 2100);
    const broadAir=fleetProfile ? .004+rev*(.028+.065*spec.intake) : .013+rev*.103;
    target(air.gain,broadAir*(1+spec.airflow*.84+.38*(spec.intakeExtra||0))*load*(1+.18*braking));
    if (rotor) {
      // The blower is belt-driven, so it winds down and back up with the
      // crank through a shift even when the throttle momentarily lifts.
      const shaftHz = Math.max(34, speed * blowerOrder);
      target(rotor.frequency, shaftHz, track ? .008 : .013);
      const underLoad = track ? .052 + .158 * load : .035 + .137 * load;
      const open = spec.airflow + .72*(spec.intakeExtra||0);
      const mesh = underLoad * Math.pow(rev,.88) * (1+.33*open) *
        (hemiBlower ? 1.16 : 1);
      target(whine.gain, mesh * (1+variation), track ? .017 : .026);
      // A broad turbulent component follows the shaft and gas flow, and
      // disappears on coast rather than leaving an electric-sounding ring.
      target(blowerGrainFilter.frequency, Math.max(290, shaftHz*2.36), .035);
      target(blowerGrain.gain, mesh*(.13+.19*load+.10*open), .046);
    }
    if (spool) {
      // Free revs build less boost than a loaded pull. A larger wheel
      // spools more slowly and whistles lower, retaining speed on a lift.
      pressure = telemetry.boost == null ? rev*rev*(originalVq && !track ? .48 : 1) : clamp(telemetry.boost);
      const charge =
        Math.max(spec.antiLag && rev > 0.4 ? 0.54 : 0, clutchOut ? .26 : load) * pressure *
        (holding ? 1.13 + .21 * Number(spec.antiLag) : 1);
      target(
        whineFilter.frequency,
        900 + Math.sqrt(charge) * 3950,
        spec.antiLag ? 0.052 : 0.106,
      );
      const drive = charge * spec.turbine * spec.boost;
      const lag = (spec.antiLag ? .071 : .055 + .028*spec.litres) + .065*spec.turboSize;
      target(spool.gain, drive * (.285+.122*spec.pipe), 0.08);
      target(
        turbine.frequency,
        810 + Math.sqrt(charge) * (1180 + resonance) * (1-.22*spec.turboSize),
        lag,
      );
      const whistleLevel = track
        ? .049 + .022*spec.pipe + .062*spec.turboSize + .017*spec.airflow
        : .021 + .012*spec.pipe + .042*spec.turboSize + .008*spec.airflow;
      target(whistle.gain, drive * whistleLevel * (1+variation), lag);
    }
    // The 51 ms cut may fall between sampled display frames. In C2 arm
    // on the actual tachometer reaching limiter, stay armed throughout
    // the bounce, and emit one bounded combustion event per cadence.
    // Never catch up missed shots in a frozen/backgrounded frame.
    if (c2) {
      if (silent || spec.electric || pedal < .55 || rev < .91) c2Redline = false;
      else if (rev >= .975 || (cut && rev >= .94)) c2Redline = true;
      if (c2Redline && t >= nextC2Pop) {
        c2Burst(spec, rev, true, random, meetIgnition);
        const tune = clamp(.7*spec.overrun+.3*spec.pipe);
        nextC2Pop = t + (.215 + .095*random()) * (1-.18*tune);
      }
    } else if (
      !silent &&
      firingCut &&
      !wasCut &&
      spec.overrun > 0.48 &&
      t - lastCut > (spec.antiLag ? .19 : .37) && random() < .47+.42*spec.overrun
    ) {
      shot(pop,t+.01,(.22+random()*.14)*spec.overrun*heat,2200*sound.crackle,1,.72+.23*random());
      ignition(t + 0.01, spec.overrun * 0.73);
      lastCut = t;
    }
    wasCut = firingCut;
  }
  function start() {
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(0.29 * outputTrim, t, 0.012);
    if (spec.electric) {
      note(ctx, engine, t, 500, 1250, 0.38, 0.14);
      return;
    }
    // A spinning starter followed by compression strokes as it catches.
    // In the exhaust comparison the engine is already running.
    if (preview) return;
    crankStart=t;
    shot(breath, t, 0.13, 1640, 1.8, 0.6);
    for (let i = 0; i < 4; i++) {
      const at = t + (0.083 - 0.01 * i) * i;
      shot(pop, at, 0.49, spec.tone + i * 34, 3, 0.91);
      note(ctx, engine, at, spec.tone, 0.57 * spec.tone, 0.082, 0.13);
    }
  }
  function countdown(number) {
    const hz = number === 0 ? 1244 : 622;
    note(
      ctx,
      effects,
      ctx.currentTime,
      hz,
      hz,
      number === 0 ? 0.5 : 0.23,
      0.44,
    );
  }
  function failure() {
    const t = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      shot(pop, t + 0.032 * i, 0.85, 2600 - i * 500, 2, 1.4, effects);
      note(
        ctx,
        effects,
        t + i * 0.034,
        270 + i * 24,
        50,
        0.12,
        0.5,
        "triangle",
      );
    }
    shot(breath, t + 0.08, 0.31, 4100, 1.3, 0.51, effects);
  }
  function fadeOut(stopMotor) {
    const t=ctx.currentTime;
    // A final rundown at the end of a drive. Auditions simply fade, so
    // rapid changes don't sound like repeated starter motors.
    if (stopMotor && !spec.electric) {
      if (recorded) recorded.stop(t);
      else {
        pipe.src.playbackRate.setTargetAtTime(.014,t,.057);
        intake.src.playbackRate.setTargetAtTime(.014,t,.071);
      }
      shot(pop,t+.038,.125,180,2,.58,effects);
    }
    master.gain.setTargetAtTime(0,t,stopMotor ? .038 : .008);
  }
  // An installed C2 kit ignites a measured charge independently of a lift.
  // Use the car's existing collector tone, exhaust and engine mixer channel.
  function flame() {
    if (!c2 || spec.electric) return;
    // The installed kit has its own richer burst, but avoid a coincident
    // ordinary limiter click burying that pressure front.
    nextC2Pop = Math.max(nextC2Pop, ctx.currentTime + .20);
    meetIgnition(0, .98);
    meetIgnition(.095, .64);
    meetIgnition(.23, .46);
  }
  return { update, setSpec, lift, start, countdown, failure, fadeOut, flame };
}

// Share the mobile audio context and one final peak limiter across all bays.
// The main car stays centred. Both rivals duck when the player opens up.
export function battleMix(ctx, spec, options) {
  const output = ctx.createWaveShaper();
  output.curve = safetyCurve;
  output.connect(ctx.destination);
  const engines = ctx.createGain();
  engines.connect(output);
  const main = createVoice(ctx, spec, Math.random, { ...options, destination: engines });
  const audience = options.live && !options.track && !options.social ? spectators(ctx,output,mixer) : null;
  const neighbours = options.rivals.map((other, side) => {
    const level = ctx.createGain();
    level.gain.value = 0;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = options.social ? .32 : options.track ? .48 : side ? 0.74 : -0.74;
      level.connect(pan);
      pan.connect(engines);
    } else level.connect(engines);
    const voice = createVoice(ctx, other, Math.random, {
      preview: true, distant: true, track: !!options.track,
      // A friend can rev with you. Keep the two ambient cars in the background.
      c2: !!options.social && !!options.c2,
      flash: options.track ? triggerFlame("rival") : undefined, destination: level,
    });
    return { level, voice };
  });
  return {
    ...main,
    audience(...args) { audience?.update(...args); },
    fadeOut(stopMotor) {
      main.fadeOut(stopMotor);
      for(const n of neighbours) n.voice.fadeOut(stopMotor);
      audience?.disperse();
    },
    shutdown(onEnd) {
      main.fadeOut(true);
      for(const n of neighbours) n.voice.fadeOut(true);
      audience?.disperse();
      engines.gain.setTargetAtTime(0,ctx.currentTime,.16);
      if (mixer.effects) siren(ctx,output,mixer.effects,onEnd);
      else if (onEnd) setTimeout(onEnd,210); // let the engine rundown finish
    },
    opponent(state, player) {
      const {level,voice}=neighbours[0];
      const separation=Math.abs((state?.distance||0)-(player?.distance||0));
      // Soften a distant car and make space for the player's exhaust
      // without changing its crank speed or masking the shift prompt.
      const amount=state ? (.34-.16*clamp(player.throttle??1))/(1+separation/19) : 0;
      level.gain.setTargetAtTime(amount,ctx.currentTime,.062);
      if (state) driveVoice(voice,options.rivals[0],state);
    },
    rival(side, drive, pressed, playerRev) {
      const { level, voice } = neighbours[side];
      const gain = options.social ? .87 - .32 * playerRev : .41 - .23 * playerRev;
      level.gain.setTargetAtTime(gain, ctx.currentTime, 0.065);
      voice.update(drive.rpm, drive.rev, pressed, drive.cut, false);
    },
    rivalLift(side, rev) { neighbours[side].voice.lift(rev); },
  };
}

// One short-lived graph per active race or meet. Resume is called from the
// initiating gesture for Safari, before any asynchronous model load.
export function meetAudio(spec, options = {}) {
  let context,
    voice,
    paused = false,
    closed = false,
    busted = false,
    releaseMusic;
  // A muted meet may have no AudioContext at all. Keep visual ignition
  // timing on the animation clock without waking or creating an audio graph.
  let mutedRedline = false, nextMutedPop = -1, lastMutedLift = -1;
  const visualBurst = (rev, limiter) =>
    c2Burst(spec, rev, limiter, Math.random, options.flash ?? (() => {}));
  function startVoices() {
    if (options.social && !options.rivals?.length) return;
    voice = options.rivals?.length
      ? battleMix(context, spec, { ...options, live: true })
      : createVoice(context, spec, Math.random, options);
    voice.start();
  }
  return {
    // Unlock the phone's context on Create / Join. Build the voices only
    // when the partner's actual engine and exhaust have arrived.
    pair(peer) {
      if (!options.social || closed) return;
      voice?.fadeOut(true);
      voice=null;
      options.rivals=peer ? [peer] : [];
      if (context && context.state!=="closed") startVoices();
    },
    resume() {
      if (closed || (busted && (!context || context.state==="closed"))) return;
      releaseMusic ??= takeFocus();
      const needsResume = paused;
      paused = false;
      try {
        // A mobile audio route change can invalidate an existing context.
        // Rebuild only on the next user gesture, never from the frame loop.
        if (!context || context.state === "closed") {
          stopUi();
          context = new (window.AudioContext || window.webkitAudioContext)();
          if (context.state !== "running") context.resume().catch(() => {});
          startVoices();
        } else if (needsResume || context.state !== "running") {
          // A rapid mute/unmute may have a suspend queued even though
          // state still says running. Always queue the matching resume.
          context.resume().catch(() => {});
        }
      } catch {
        context?.close().catch(() => {});
        context = null;
        voice = null;
        releaseMusic?.();
        releaseMusic = null;
      }
    },
    pause() {
      if (paused || closed) return;
      paused = true;
      if (!context || context.state === "closed") return;
      if (!busted) voice?.update(spec.idle, 0, false, false, true);
      context.suspend?.().catch(() => {});
    },
    setSpec(next) {
      if (closed || next.voiceId!==spec.voiceId) return false;
      spec=next;
      return voice?.setSpec(next) ?? true;
    },
    countdown(number) {
      if (!paused) voice?.countdown(number);
    },
    failure() {
      if (!paused) voice?.failure();
    },
    update(...args) {
      if (options.c2 && !closed && !busted) {
        const [, rev, pressed, cut, silent] = args;
        if (!pressed || rev < .91 || spec.electric) mutedRedline = false;
        else if (rev >= .975 || (cut && rev >= .94)) mutedRedline = true;
        if ((paused || !voice || silent) && mutedRedline) {
          const now = performance.now() / 1000;
          if (now >= nextMutedPop) {
            visualBurst(rev, true);
            nextMutedPop = now + .27;
          }
        }
      }
      if (!paused && !busted) voice?.update(...args);
    },
    audience(...args) {
      if (!paused) voice?.audience?.(...args);
    },
    shutdown(muted=false) {
      if (closed || busted) return;
      busted=true;
      // Close all three motors and the looping crowd when the last
      // siren ends on the audio clock. Keep menu focus until exit.
      const finish=()=>{
        voice=null;
        context?.close().catch(()=>{});
        context=null;
      };
      if (muted || paused || !voice?.shutdown) finish();
      else voice.shutdown(finish);
    },
    opponent(...args) {
      if (!paused) voice?.opponent?.(...args);
    },
    reward(stolen) {
      if (paused || !context || !mixer.effects) return;
      const t=context.currentTime, g=mixer.effects;
      note(context,context.destination,t,810,132,.08,.057*g,"triangle");
      if (stolen) {
        note(context,context.destination,t+.035,311,104,.37,.067*g,"triangle");
        return;
      }
      note(context,context.destination,t+.042,659.26,659.26,.33,.042*g);
      note(context,context.destination,t+.14,987.77,987.77,.51,.033*g);
    },
    rival(...args) {
      if (!paused) voice?.rival(...args);
    },
    rivalLift(...args) {
      if (!paused) voice?.rivalLift(...args);
    },
    flame() {
      if (options.c2 && !closed && !paused && !busted) voice?.flame();
    },
    lift(rev, speed=1) {
      if (closed || busted) return 0;
      if (options.c2 && (paused || !voice)) {
        const now = performance.now() / 1000;
        if (rev < .3 || now - lastMutedLift < .24) return 0;
        lastMutedLift = now;
        return visualBurst(rev, false);
      }
      return paused ? 0 : voice?.lift(rev,speed) || 0;
    },
    close() {
      if (closed) return;
      closed = true;
      releaseMusic?.();
      const owner=context;
      if (owner?.state==="running" && voice && !paused && !busted && !pageLeaving)
        fadeAndClose(owner,voice,options);
      else owner?.close().catch(()=>{});
      context=null;
      voice=null;
    },
  };
}
// Short-lived events consumed by the side-on render pass. The GPU and
// the offline tests can both run without an animation loop in the audio code.
const ignitions = {player:[],rival:[]};
const triggerFlame = role => (delay, energy) => {
  const queue=ignitions[role];
  if (queue.length===8) queue.shift();
  queue.push([performance.now()+delay*1000,energy]);
};
export function exhaustFlash(role,now) {
  const queue=ignitions[role];
  let size=0;
  if (!queue) return size;
  for(let i=queue.length-1;i>=0;i--){
    const age=now-queue[i][0];
    if(age>108) queue.splice(i,1);
    else if(age>=0) size=Math.max(size,queue[i][1]*(1-age/108));
  }
  return size;
}
function driveVoice(sound,spec,state) {
  const rpm=Math.max(spec.idle,Math.min(spec.limit,state.rpm||spec.idle));
  const rev=clamp((rpm-spec.idle)/(spec.limit-spec.idle));
  sound.update(rpm,rev,state.throttle??1,!!state.cut,false,state);
}

export function raceAudio({
  id,
  mods,
  enabled = true,
  redline,
  weather,
  swap,
  tune,
  rival,
}) {
  const spec = engineSpec({ id, mods, swap, tune });
  const other=rival && engineSpec(rival);
  if (other && Number.isFinite(rival.redline) && rival.redline>other.idle) other.limit=rival.redline;
  const sound=meetAudio(spec,{track:true,weather,flash:triggerFlame("player"),rivals:other?[other]:null});
  ignitions.rival.length=ignitions.player.length=0;
  if (Number.isFinite(redline) && redline > spec.idle) spec.limit = redline;
  let paused = false;
  if (enabled) sound.resume();
  return {
    countdown(number) {
      if (enabled && !paused) sound.countdown(number);
    },
    failure() {
      if (enabled && !paused) sound.failure();
    },
    update(state, opponent) {
      if (paused || !enabled) return;
      driveVoice(sound,spec,state);
      if(other) sound.opponent(opponent,state);
    },
    pause() {
      paused = true;
      sound.pause();
    },
    resume() {
      paused = false;
      if (enabled) sound.resume();
    },
    close() {
      paused = true;
      ignitions.rival.length=ignitions.player.length=0;
      sound.close();
    },
  };
}
