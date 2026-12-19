// Original early VQ35DE-inspired DSP; no recordings, no extracted game audio.
// The six firing events are evenly spaced on a four-stroke 720 degree cycle.
// This is an acoustic approximation, not a recording or measurement of the OEM car.
import { pressureGrain, turbulentTail } from "./fleet-dsp.js";

const hz = 24000;
const defaultPeriod = 1280;
const anchorPeriods = [defaultPeriod, 720, 533, 443];
const cycleCount = 23;
const cache = new WeakMap();
const tables = new Map();
const clamp = (n,a=0,b=1)=>Math.max(a,Math.min(b,n));

function point(x, centre, radius) {
  const z=(x-centre)/radius;
  if(Math.abs(z)>=1)return 0;
  const t=1-z*z;
  return t*t*t;
}

export function vq35Recipe(period=defaultPeriod) {
  // Three phase-aligned tables: light-load exhaust, loaded exhaust,
  // and a genuinely separate runner/induction excitation.
  const n=period*cycleCount;
  const light=new Float32Array(n), heavy=new Float32Array(n), inlet=new Float32Array(n);
  const eventCount=cycleCount*6;
  const dt=period/6;
  const tailLen=.054*hz;
  const inletLen=.020*hz;
  const bankDelays=[.00056,.00132];
  const runner=[.00019,.00052,.00027,.00029,.00049,.00022];
  const collector=[.0076,.0078,.0081,.0084,.0089,.0087];
  const weight=[1,.91,.96,1.018,.948,1.025];
  // Variation is intentionally faint and circular to avoid a seam. It does
  // not move ignition timings or create an audible beat at the loop length.
  let seed=380035;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  for(let j=0;j<eventCount;j++){
    const cylinder=j%6, bank=cylinder&1, energy=weight[cylinder]*(.95+.10*random());
    const origin=j*dt+(bankDelays[bank]+runner[cylinder]+(random()-.5)*.00019)*hz;
    const shape=.88+.24*random();
    const noise=pressureGrain(hz,random,Math.ceil(tailLen)+1,.42);
    const bankWeight=bank ? .81 : 1;
    for(let k=0;k<=tailLen;k++){
      const pos=Math.floor(origin)+k;
      const t=(pos-origin)/hz;
      if(t<0)continue;
      const x=(pos+n)%n, end=clamp((.054-t)/.008);
      // Fast positive pressure crest followed by rarefaction and runner
      // reflections; broaden rather than clip the wave as load increases.
      const soft=.49*point(t,.00158,.00156*shape)-.22*point(t,.0049,.0031*shape);
      const hard=.61*point(t,.00132,.00137*shape)-.25*point(t,.0046,.00295*shape)
        +.091*point(t,.0075,.0024);
      // Reflections remain pressure pulses, not sine resonators pitch-
      // shifted by playbackRate. Fixed-Hz pipe/body modes happen downstream.
      const reflection=collector[cylinder];
      const bounce=.178*point(t,reflection*shape,.00285)-.087*point(t,reflection+.0037,.0031)
        +.060*point(t,reflection+.0061,.0036);
      const grain=noise[k]*(.155*point(t,.0032,.0031)+.047*point(t,reflection,.0022));
      light[x]+=energy*bankWeight*end*(soft+.51*bounce+.60*grain);
      heavy[x]+=energy*bankWeight*end*(hard+bounce+1.35*grain);
    }

    const inOrigin=j*dt-.0048*hz;
    for(let k=0;k<=inletLen;k++){
      const pos=Math.floor(inOrigin)+k, t=(pos-inOrigin)/hz;
      if(t<0)continue;
      const x=(pos+n)%n, end=clamp((.02-t)/.004);
      // Independent, shorter induction gulp leading the exhaust front.
      const valve=.093*point(t,.0054,.0018)-.043*point(t,.0078,.002);
      const texture=.163*(noise[Math.floor(inletLen-k)]??0)*point(t,.0032,.0029);
      inlet[x]+=energy*end*(.142*point(t,.00136,.00125)-.088*point(t,.00366,.0019)+valve+texture);
    }
  }

  // Preserve natural low/high-load level differences; remove DC only.
  const centered=(samples,scale)=>{
    const mean=samples.reduce((a,b)=>a+b,0)/samples.length;
    for(let j=0;j<samples.length;j++)samples[j]=(samples[j]-mean)*scale;
    return samples;
  };
  return [centered(light,.76),centered(heavy,.83),centered(inlet,1.21)];
}

function buffers(ctx) {
  if(cache.has(ctx))return cache.get(ctx);
    const b=anchorPeriods.map(period=>{
    if(!tables.has(period)) tables.set(period,vq35Recipe(period));
    return {rpm:hz*120/period, layers:tables.get(period).map(w=>{
    const p=ctx.createBuffer(1,w.length,hz);
    p.getChannelData(0).set(w);
    return p;
    })};
  });
  cache.set(ctx,b);
  return b;
}

export function originalVq35Motor(ctx,spec) {
  // Authenticity is scoped to this original model only. Never relabel a swap
  // or another engine. Engine wrapper should fall back on a null result.
  if(spec.voiceId!=="350z" || spec.electric)return null;
  const output=ctx.createGain(), intake=ctx.createGain(), tailBus=ctx.createGain();
  // Stationary muffler/air receiver, independent of RPM. Broader low
  // mids rather than a narrow pitched drone, and no subharmonic synth.
  const fixed=(type,frequency,q,db=0)=>{
    const f=ctx.createBiquadFilter();
    f.type=type;
    f.frequency.value=frequency;
    f.Q.value=q;
    f.gain.value=db;
    return f;
  };
  const warm=fixed("lowshelf",285,.707,2.85);
  const body=fixed("peaking",248,.81,4.2);
  const edge=fixed("peaking",1190,.86,-4.1);
  const lid=fixed("lowpass",1950,.71);
  const pipeMode=fixed("peaking",390,.83,1.8);
  const inletBody=fixed("peaking",515,.9,2.7);
  const inletLid=fixed("lowpass",2040,.73);
  const inletBus=ctx.createGain();
  inletBus.connect(inletBody);inletBody.connect(inletLid);inletLid.connect(intake);
  tailBus.connect(warm);warm.connect(body);body.connect(pipeMode);pipeMode.connect(edge);edge.connect(lid);lid.connect(output);
  output.gain.value=.98;
  const flow=turbulentTail(ctx,tailBus,spec,{
    airflowTuning:.265, lowEnd:.67, displacementL:3.498, bankSequence:"ABABAB",
    exhaustResonances:[[171,.8,1],[390,.83,1],[880,.8,1]],
  });
  const current=ctx.currentTime;
  // All anchors share the same cycle count and start in phase. Since
  // source rate is divided by the exact anchor RPM, the crank frequencies
  // match across anchor boundaries; weights sum to one rather than doubling.
  const banks=buffers(ctx).map(({rpm:anchor,layers}, i)=>({anchor, rows:layers.map((buffer,j)=>{
    const source=ctx.createBufferSource(), g=ctx.createGain();
    source.buffer=buffer;
    source.loop=true;
    source.playbackRate.value=(spec.idle || 750)/anchor;
    source.connect(g);
    g.connect(j===2 ? inletBus : tailBus);
    g.gain.value=i===0?[.73,.27,1][j]:0;
    source.start(current);
    return {source,g};
  })}));
  const target=(p,value,t,s)=>p.setTargetAtTime(value,t,s);

  return {
    output,intake,
    update(rpm,rev,load,working,t){
      const r=clamp(Number.isFinite(rpm) ? rpm : (spec.idle || 750),180,8200);
      const pressure=clamp((load-.18)/.79)*(.84+.16*clamp(working));
      // Linear blend maintains gain on the highly correlated pressure trains.
      // A nonzero light-load path stays running through gear changes.
      const balance=.08+.92*pressure;
      const lift=(.84+.16*clamp(load))*flow.update(rev,load,working,t);
      const isBlower=spec.blower || spec.turbo;
      const next=banks.findIndex(b=>b.anchor>=r);
      // Smoothstep around neighboring pressure recordings. At 6500 RPM
      // the 6501-RPM pressure table is nearly unpitched instead of 2.9x.
      const hi=next<0?banks.length-1:next, lo=Math.max(0,hi-1);
      const blend=next<0?1:hi===lo?0:clamp((r-banks[lo].anchor)/(banks[hi].anchor-banks[lo].anchor));
      const eased=blend*blend*(3-2*blend);
      const gains=[(1-balance)*lift,balance*lift,(.45+.55*clamp(load))*(isBlower?.82:1)];
      for(let i=0;i<banks.length;i++){
        const {anchor,rows}=banks[i];
        const weight=hi===lo?(i===hi?1:0):i===lo?1-eased:i===hi?eased:0;
        for(let j=0;j<3;j++){
          target(rows[j].source.playbackRate,r/anchor,t,.009);
          target(rows[j].g.gain,weight*gains[j],t,.018);
        }
      }
    },
    limiter(modulation) {
      for(const {rows} of banks)for(const {source} of rows)modulation.connect(source.detune);
    },
    stop(t) {
      flow.stop(t);
      for(const {anchor,rows} of banks)for(const {source,g} of rows) {
        target(source.playbackRate,42/anchor,t,.057);
        target(g.gain,0,t,.045);
      }
    },
    originalEngineAudio:true,
  };
}
