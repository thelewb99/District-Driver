// Engine recordings are licensed individually. See recordings.html.
// 20 kHz mono, logarithmic 8-bit storage. A row contains one 720-degree
// period length followed by an integral number of recorded cycles.
import engines from "./audio/engines.js";
import goodwood from "./audio/goodwood.js";

const rate = 20000;
const banks = { ...engines, m3: goodwood };
const shared = { ls: "corvette", mgb: "escort", xk8: "vantage", clk: "406", laguna: "tt" };
const decoded = new WeakMap(), trackDecoded = new WeakMap();
const pcm = Float32Array.from({length:256}, (_, byte) => {
  const x = (byte > 127 ? byte - 256 : byte) / 127;
  return Math.sign(x) * (256 ** Math.abs(x) - 1) / 255;
});
export function recordingFor(id) {
  const key = Object.hasOwn(shared,id) ? shared[id] : id;
  return Object.hasOwn(banks,key) ? key : null;
}

// The existing 350Z low and VQ35HR middle takes were packed with their
// sixth cycle order ~27 dB below competing resonances. Blending those into
// the high take made the apparent engine pitch change character mid-pull.
// Recover the even-fire six-cylinder body at each take's original phase.
// The untouched orders and individual recorded cycles retain mic texture.
const vqColours = [
  [[6,1,.105],[25,.40],[30,.35],[33,.58]],
  [[6,1,.119],[18,.72],[26,.44]],
  [[6,1,.125],[7,.55],[12,1,.036],[18,.85]],
];
// Crank-order floors measured over a complete 720° cycle. These are
// conservative race voicings, not replacements or claims of OEM recordings.
// I4/I6 get regular combustion cadence; cross-plane V8s keep some of their
// uneven collector pulse train under the nominal eight-event firing order.
const cycleVoice = {
  c2:[.093,.032], crz:[.075,.025], celica:[.095,.039],
  tt:[.091,.031], mini:[.095,.033], alpine:[.082,.024],
  rcz:[.085,.028], laguna:[.072,.023], escort:[.105,.042],
  mgb:[.121,.048], k20:[.097,.035],
  e46:[.109,.035], r33:[.084,.031], jz:[.091,.029],
  challenger:[.108,.038], clk:[.091,.028], 406:[.092,.036],
  mustang:[.089,.034,.087], camaro:[.103,.042,.079],
  corvette:[.106,.039,.072], ls:[.108,.036,.075],
  m3:[.102,.051,.040], vantage:[.099,.042,.065], xk8:[.085,.030,.071],
  s85:[.102,.046],
};
function bringOutCycle(samples,period,take,spec) {
  if (spec.voiceId==="350z") return reshapeOrders(samples,period,vqColours[take]);
  const layout=spec.layout, order=Number(layout.slice(1));
  const shape=cycleVoice[spec.voiceId];
  if (!shape || !order) return;
  const [body,bite,collector] = shape;
  const rise=.85+.12*take;
  const strong=[[order,1,body*rise],[order*2,1,bite*rise]];
  if (collector) strong.push([4,1,collector*(1-.11*take)]);
  // Keep road-mic texture and actual harmonics. Attenuate only competing
  // non-firing orders in the middle/top of the range, not broad-band noise.
  const edge=take===2 ? .80 : .85;
  for (let k=order+1;k<=36;k++){
    if (k%order===0 || (collector && k%4===0)) continue;
    strong.push([k,edge,0,body*.58]);
  }
  reshapeOrders(samples,period,strong);
}
function reshapeOrders(samples,period,mix) {
  if(!mix) return;
  const phaseCurve = new Float32Array(period);
  const mean = new Float64Array(period);
  // Average only once per take regardless of how many orders we inspect.
  for (let i=0;i<samples.length;i+=period)
    for (let j=0;j<period;j++) mean[j]+=samples[i+j];
  const normalize=2/samples.length;
  for (const [order,multiplier,floor=0,ceiling=0] of mix) {
    const angle = 2*Math.PI*order/period;
    const cos=new Float32Array(period), sin=new Float32Array(period);
    for(let i=0;i<period;i++){
      cos[i]=Math.cos(angle*i);
      sin[i]=Math.sin(angle*i);
    }
    let x=0,y=0;
    // Project only the steady cycle order, not the real unsteady texture.
    for(let j=0;j<period;j++){x+=mean[j]*cos[j];y+=mean[j]*sin[j];}
    x*=normalize;
    y*=normalize;
    const old=Math.hypot(x,y);
    if (ceiling && old < ceiling) continue;
    const level=Math.max(old*multiplier,floor);
    if (old<.0001) { x=0; y=level; }
    const gain=old<.0001 ? 1 : level/old-1;
    for(let i=0;i<period;i++)phaseCurve[i]+=gain*(x*cos[i]+y*sin[i]);
  }
  for(let i=0;i<samples.length;i++)samples[i]=Math.max(-.94,Math.min(.94,samples[i]+phaseCurve[i%period]));
}
function decode(ctx, row, take, spec, track) {
  // Opponents can share the player’s buffer without sharing any controls.
  const bankCache = track ? trackDecoded : decoded;
  let cache = bankCache.get(ctx);
  if (!cache) bankCache.set(ctx, cache = new Map());
  const key = track ? spec.voiceId + ":" + take : row;
  if (cache.has(key)) return cache.get(key);
  const bytes = atob(row[1]);
  const buffer = ctx.createBuffer(1, bytes.length, rate);
  const samples = buffer.getChannelData(0);
  for (let i=0;i<samples.length;i++) samples[i]=pcm[bytes.charCodeAt(i)];
  if(track)bringOutCycle(samples,row[0],take,spec);
  cache.set(key,buffer);
  return buffer;
}

export function recordedMotor(ctx,spec,{track=false}={}) {
  const key = recordingFor(spec.voiceId);
  if (!key) return null;
  const output = ctx.createGain();
  const rows = banks[key].map((row,take)=>{
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=decode(ctx,row,take,spec,track);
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
