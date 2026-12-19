// Engine recordings are licensed individually. See recordings.html.
// 20 kHz mono, logarithmic 8-bit storage. A row contains one 720-degree
// period length followed by an integral number of recorded cycles.
import engines from "./audio/engines.js";
import goodwood from "./audio/goodwood.js";

const rate = 20000;
const banks = { ...engines, m3: goodwood };
const shared = { ls: "corvette", mgb: "escort", xk8: "vantage", clk: "406", laguna: "tt" };
const decoded = new WeakMap();
const pcm = Float32Array.from({length:256}, (_, byte) => {
  const x = (byte > 127 ? byte - 256 : byte) / 127;
  return Math.sign(x) * (256 ** Math.abs(x) - 1) / 255;
});
export function recordingFor(id) {
  const key = Object.hasOwn(shared,id) ? shared[id] : id;
  return Object.hasOwn(banks,key) ? key : null;
}

function decode(ctx, row) {
  // Opponents can share the player’s buffer without sharing any controls.
  let cache = decoded.get(ctx);
  if (!cache) decoded.set(ctx, cache = new Map());
  if (cache.has(row)) return cache.get(row);
  const bytes = atob(row[1]);
  const buffer = ctx.createBuffer(1, bytes.length, rate);
  const samples = buffer.getChannelData(0);
  for (let i=0;i<samples.length;i++) samples[i]=pcm[bytes.charCodeAt(i)];
  cache.set(row,buffer);
  return buffer;
}

export function recordedMotor(ctx,spec,{track=false}={}) {
  const key = recordingFor(spec.voiceId);
  if (!key) return null;
  const output = ctx.createGain();
  const rows = banks[key].map(row=>{
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=decode(ctx,row);
    source.loop=true;
    const perRPM=row[0]/(rate*120);
    source.playbackRate.value=spec.idle*perRPM;
    gain.gain.value=0;
    source.connect(gain);
    gain.connect(output);
    return {source,perRPM,level:gain.gain};
  });
  const t0=ctx.currentTime;
  for (const row of rows) row.source.start(t0);
  // The three microphones/takes stay on a common crank position. Blend
  // equal-power pairs, bringing the loaded take in earlier under torque.
  function update(speed,rev,load,working,t) {
    // Keep the mid take audible beyond the first half of a loaded pull, rather
    // than pinning a single high sample for the rest of every gear. The last
    // take still comes fully forward near redline on each recorded car.
    const last = rows.length - 1;
    const position = Math.min(last,Math.max(0,track
      ? rev*(2.04-.17*load) + .18*load + .15*working - .17
      : rev*(2.22-.28*load) + .32*load + .36*working - .13));
    const fraction = position % 1;
    // Recorded takes are crank-phase aligned and partially correlated; taper
    // the equal-power midpoint bump rather than pumping the race compressor.
    const blendTrim = track ? 1/(1+.25*Math.sin(Math.PI*fraction)) : 1;
    for (let k=0;k<rows.length;k++) {
      const {source,perRPM,level}=rows[k];
      const distance=Math.abs(position-k);
      const amplitude=distance>=1 ? 0 : Math.cos(Math.PI*.5*distance);
      source.playbackRate.setTargetAtTime(speed*perRPM,t,track ? .008 : .012);
      level.setTargetAtTime(amplitude * blendTrim,t,track ? .021 : .028);
    }
  }
  return {
    output,update,
    limiter(modulation) {
      for (const {source} of rows) modulation.connect(source.detune);
    },
    stop(t) {
      for (const {source,perRPM} of rows)
        source.playbackRate.setTargetAtTime(42*perRPM,t,.057);
    },
  };
}
