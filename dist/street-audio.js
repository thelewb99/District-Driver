// The broadcast follows the player's lane. Road, airflow, passing tyres and
// the crowd use the existing mixer independently of engine and exhaust audio.
import { levels } from "./engine.js";
import { sample, takeFocus } from "./soundtrack.js";

const unit = x => Math.max(0, Math.min(1, x));

export function streetAudio(enabled, event, sim) {
  const mix = levels();
  if (!enabled || !(mix.ambience || mix.effects || mix.crowd)) return;
  let ctx, release;
  try {
    // Unlock inside the start tap. Loading the six models can outlast the
    // browser's user activation, so the bus stays silent until the grid runs.
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume().catch(() => {});
    release = takeFocus();
    return build(ctx, release, event, sim);
  } catch {
    ctx?.close().catch(() => {});
    release?.();
  }
}

function build(ctx, release, event, sim) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  const wet = event.weather === "heavy" ? 1 : event.weather === "rain" ? .63 : 0;
  const loose = event.weather === "street" || event.weather === "snow";
  const drifting = event.mode === "drift";
  const set = (param, value, tau = .048) => param.setTargetAtTime(value, ctx.currentTime, tau);
  // Independent offsets through the same noise buffer. Keep the generator
  // separate from the random draws used for reliability and race events.
  const texture = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = texture.getChannelData(0);
  let seed = 1783;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  function layer(offset, q, stereo = false) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    const pan = stereo && ctx.createStereoPanner?.();
    src.buffer = texture;
    src.loop = true;
    filter.type = "bandpass";
    filter.Q.value = q;
    level.gain.value = 0;
    src.connect(filter).connect(level);
    if (pan) level.connect(pan).connect(bus);
    else level.connect(bus);
    src.start(0, offset);
    return (hz, volume, side = 0) => {
      set(filter.frequency, hz);
      set(level.gain, volume);
      if (pan) set(pan.pan, Math.max(-.87, Math.min(.87, side)), .08);
    };
  }
  const road = layer(0, .78), wind = layer(.34, .72, true);
  const tread = layer(.7, 1.6), spray = wet && layer(1.05, .82);
  const scrub = layer(1.33, 19, true), squeal = layer(1.67, 48, true);
  const pass = layer(2.1, 1.25, true), bass = layer(2.62, 1.6, true);
  const tyres = ctx.createGain(), clips = {};
  tyres.gain.value = 0;
  tyres.connect(bus);
  if (levels().effects) {
    for (const name of ["skid", "scrub", "pass"]) {
      sample(ctx, name).then(buffer => { clips[name] = buffer; });
    }
  }
  function playTyres(name, volume, side, rate) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = clips[name];
    src.playbackRate.value = rate;
    gain.gain.value = volume;
    src.connect(gain);
    const pan = ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.value = Math.max(-.82, Math.min(.82, side));
      gain.connect(pan).connect(tyres);
    } else gain.connect(tyres);
    src.start();
  }
  let bending = false, near = false, nextBend = 0, nextPass = 0, lastSkid;
  let cheers, played = -1;
  const stands = ctx.createGain();
  stands.gain.value = 0;
  stands.connect(bus);
  if (levels().crowd) sample(ctx, "applause").then(buffer => { cheers = buffer; });
  let timer, playing = false, closed = false, last = -1, prevMph = sim.mph;
  let braking = 0;
  function update(scene) {
    const t = ctx.currentTime;
    if (!playing || t - last < .025) return;
    const dt = last < 0 ? .03 : t - last;
    last = t;
    const { ambience, effects, crowd } = levels();
    const mph = sim.stop ? 0 : sim.mph;
    const speed = unit(mph / 135);
    const motion = unit(mph / 19);
    const metres = sim.progress * sim.total;
    const turn = sim.turn;
    braking = sim.stop ? 0 : Math.max(braking * Math.exp(-dt * 6), unit((prevMph - mph) / 4));
    prevMph = mph;
    // Speed-dependent tread texture, with bumps at irregular road joints.
    const bumps = Math.pow(Math.max(0, Math.cos(metres * .52 + Math.sin(metres * .19))), 12);
    const load = unit(Math.abs(turn) * (mph / 33) ** 2 + braking * .62);
    const roll = ambience * motion;
    road(99 + 110 * speed, roll * (.39 + .44 * speed + bumps * (loose ? .38 : .2)));
    wind(285 + 610 * speed, roll * (.035 + .33 * speed ** 1.5), -.38 * turn);
    tread(501 + 485 * speed, roll * (.088 + .13 * speed + .064 * load));
    if (spray) spray(1970 + 1390 * speed, wet * ambience * (.018 + .15 * speed));
    // A sliding tyre has unstable, narrow resonances. Release them on the
    // straight or when the driver eases off. Rain takes the edge off scrub.
    const strain = effects * motion * load * (drifting ? 1.25 : .84) *
      (sim.pace === "safe" ? .56 : 1) * (1 - .5 * wet);
    const pitch = 634 + 268 * speed + 103 * load + 19 * Math.sin(t * 35) + 32 * Math.sin(metres * .46);
    set(tyres.gain, effects * motion);
    const bend = Math.abs(turn);
    // Vary consecutive bends without touching the race's random state.
    const skid = drifting || braking > .62 || (lastSkid === "skid" && braking > .12)
      ? "scrub" : "skid";
    if (!bending && bend > .18 && load > .52 && effects && motion && t > nextBend && clips[skid]) {
      const volume = (drifting ? .39 : .21 + .11 * braking) * load * (sim.pace === "safe" ? .43 : 1);
      playTyres(skid, volume * (1 - .5 * wet), turn, .92 + speed * .16 + turn * .05);
      lastSkid = skid;
      nextBend = t + (skid === "scrub" ? 2.35 : 1.7);
      bending = true;
    }
    if (bend < .08) bending = false;
    scrub(pitch, (clips[skid] ? .28 : .53) * strain, turn);
    squeal(1.59 * pitch, (clips[skid] ? .08 : .31) * strain ** 2, turn);
    // Use uncompressed gaps for loudness, actual on-screen lanes for stereo.
    // Approaching tyres brighten and recede as the relative velocity reverses.
    let best = 0, side = 0, approach = 0;
    for (const other of sim.racers) {
      if (!other.id || other.finished) continue;
      const gap = (other.progress - sim.progress) * sim.total;
      const relative = mph - other.mph;
      const close = (1 / (1 + (gap / 8) ** 2)) * unit(other.mph / 32) *
        (.19 + .81 * unit(Math.abs(relative) / 15));
      if (close <= best) continue;
      best = close;
      side = (scene.lane(other.id) - scene.lane(0)) / 5;
      approach = Math.tanh(gap / 3) * Math.tanh(relative / 13);
    }
    pass(970 + 448 * approach, effects * best * .34, side);
    bass(244 + 75 * approach, effects * best * .63, side);
    if (!near && best > .32 && approach > .08 && motion && effects && clips.pass && t > nextPass) {
      playTyres("pass", .28 + .15 * best, side, 1.18 + .24 * speed);
      nextPass = t + 1.75;
      near = true;
    }
    if (best < .23) near = false;
    // Spectators stand around the timing line. Trigger a single swell per
    // crossing even at fast simulation rates, with no late cheer on the menu.
    const lap = sim.progress * sim.laps;
    const line = Math.round(lap);
    const distance = Math.abs(lap - line) * sim.total / sim.laps;
    set(stands.gain, crowd * .62 * unit(1 - distance / 100), .095);
    if (cheers && crowd && distance < 82 && line > played) {
      played = line;
      const applause = ctx.createBufferSource();
      applause.buffer = cheers;
      applause.playbackRate.value = line ? 1.04 : .92;
      applause.connect(stands);
      applause.start();
    }
  }
  return {
    update,
    resume() {
      if (closed || playing) return;
      clearTimeout(timer);
      playing = true;
      last = -1;
      prevMph = sim.mph;
      ctx.resume().catch(() => {});
      set(bus.gain, .88, .055);
    },
    pause() {
      if (closed || !playing) return;
      playing = false;
      set(bus.gain, 0, .012);
      timer = setTimeout(() => {
        if (!playing && !closed) ctx.suspend().catch(() => {});
      }, 95);
    },
    close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      set(bus.gain, 0, .008);
      release();
      if (ctx.state === "running") setTimeout(() => ctx.close().catch(() => {}), 58);
      else ctx.close().catch(() => {});
    },
  };
}
