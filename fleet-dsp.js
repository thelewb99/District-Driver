// Original pressure pulse renderer. No recordings or third-party presets.
// Pitch is commanded only by Revline's engine RPM. Receiver resonances are fixed in Hz.
const sr=24000, period=1440, cycles=19, length=period*cycles, baseRpm=120*sr/period;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const tables=new WeakMap(), cache=new WeakMap();
const bump=(x,c,w)=>{const q=(x-c)/w; return Math.abs(q)<1?(1-q*q)**3:0};
// Pressure turbulence stays attached to each firing event instead of
// replaying a constant layer of hiss. This is coloured, deterministic noise
// with a compact envelope; the loop wrap is already handled by the caller.
export function pressureGrain(rate, random, n, hardness) {
  const out=new Float32Array(n);
  const fast=1-Math.exp(-2*Math.PI*(1850+hardness*1250)/rate);
  const slow=1-Math.exp(-2*Math.PI*(240+hardness*190)/rate);
  let top=0, floor=0;
  for(let i=0;i<n;i++){
    top+=fast*(2*random()-1-top);
    floor+=slow*(top-floor);
    out[i]=(top-floor);
  }
  return out;
}
export function recipe(profile){
  if(tables.has(profile)) return tables.get(profile);
  const n=profile.bankSequence.length, firing=profile.firingIntervalsDeg ?? Array(n).fill(720/n);
  if(firing.length!==n || Math.abs(firing.reduce((a,b)=>a+b,0)-720)>1e-4)
    throw new Error('Firing intervals must span a four-stroke cycle');
  const arrays=[new Float32Array(length),new Float32Array(length),new Float32Array(length)];
  const width=profile.pulseWidthMs*.001, blend=profile.bankBlend, rough=profile.roughness;
  let seed=Uint32Array.from(profile.bankSequence,c=>c.charCodeAt(0)).reduce((a,b)=>Math.imul(a,33)+b,4812)^Math.round(1000*profile.displacementL);
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  // Runner lengths vary by cylinder and are fixed across cycles; small
  // nonrepeating-in-a-single-cycle changes represent combustion variability.
  const mass=clamp((profile.displacementL/n-.34)/.50);
  const hardness=clamp(.68-.34*mass+.46*rough-.22*profile.lowEnd,0,1);
  const cylinders=Array.from({length:n},(_,k)=>{
    // Some real firing orders use bank-labelled cylinders (Jaguar A1/B1).
    // Resolve that label before doing runner-length arithmetic.
    const label=profile.firingOrder?.[k]??k+1;
    const cylinder=Number(String(label).match(/\d+/)?.[0])||k+1;
    return {pipe:.00026 + .00011*(cylinder%4)+.0004*rng(),
      trim:.91+.16*rng(), reflection:.0033+.0011*mass+.0012*rng()};
  });
  for(let j=0;j<cycles;j++){
    let degrees=0;
    for(let k=0;k<n;k++){
      const right=profile.bankSequence[k]==='B';
      const runner=cylinders[k];
      const weight=runner.trim*(1+(rng()-.5)*(.07+rough*.37))*(right ? 1-.25*blend:1);
      const delay=runner.pipe+(right?.00090:.00016)*blend + (rng()-.5)*(.00011+.00045*rough);
      const centre=j*period+degrees*period/720;
      degrees+=firing[k];
      const w=width*(.91+.18*rng())*(right?1+.17*blend:1),
        start=Math.floor(centre), frac=centre-start,
        noise=pressureGrain(sr,rng,Math.ceil(.030*sr),hardness);
      for(let h=-Math.ceil(.007*sr);h<.023*sr;h++){
        const t=(h-frac)/sr-delay, i=(start+h+length)%length;
        // A steeper opening, broad rarefaction and irregular reflected crest
        // avoid both the old rounded buzz and a pure pulse train.
        const body=bump(t,w*.69,w*.69), tail=bump(t,w*2.15,w*1.28);
        const rebound=bump(t,runner.reflection+w*.72,w*.88)-.49*bump(t,runner.reflection+w*1.61,w*1.15);
        const grit=noise[h+Math.round(.006*sr)]??0;
        const grain=grit*(.063+.093*hardness)*bump(t,w*1.31,w*1.38);
        arrays[0][i]+=weight*(.62*body-.32*tail+(.17+.09*profile.lowEnd)*rebound+grain*.59);
        arrays[1][i]+=weight*(.79*bump(t,w*.62,w*.62)-.38*tail+(.22+.08*profile.lowEnd)*rebound+grain*1.40);
        const inTime=t+.0048;
        arrays[2][i]+=weight*(.23*bump(inTime,w*.66,w*.73)-.15*bump(inTime,w*2.03,w*1.07)
          + (.075+.105*hardness)*grit*bump(inTime,w*1.45,w*1.5));
      }
    }
  }
  const normalized=arrays.map((z,i)=>{
    const mean=z.reduce((a,b)=>a+b,0)/z.length;
    for(let j=0;j<z.length;j++) z[j]=(z[j]-mean)*(i===2?.72:.78);
    return z;
  });
  tables.set(profile,normalized); return normalized;
}
function buffers(ctx,profile){
  let m=cache.get(ctx); if(!m) cache.set(ctx,m=new Map());
  if(!m.has(profile)){
    const b=recipe(profile).map(x=>{const a=ctx.createBuffer(1,x.length,sr);a.getChannelData(0).set(x);return a;});
    m.set(profile,b);
    if(m.size>12)m.delete(m.keys().next().value);
  }
  return m.get(profile);
}
function amp(ctx,to,value){const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
function node(ctx,type,hz,q){const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=hz;b.Q.value=q;return b}
function radiate(ctx,input,output,rows,cut,direct){
  const lo=node(ctx,'lowpass',cut,.73); input.connect(lo); lo.connect(amp(ctx,output,direct));
  for(const [hz,q,gain] of rows){
    // A shelf/peak adds body without replacing the broadband combustion transient.
    const modal=node(ctx,'bandpass',hz,q); input.connect(modal);modal.connect(amp(ctx,output,gain));
  }
}
// Continuously flowing gas is not phase-locked to combustion. At high RPM,
// turbulent jets and pipe reflections are wideband; a stretched pulse table
// alone becomes a very regular whistle. This independent pressure path
// exchanges a little periodic energy for a pipe-shaped roar. It uses no
// recordings, keeps exact crank pitch, and gets the same downstream header/
// exhaust transfer function as the other source (not an added global effect).
let flowTable;
const flowBuffers=new WeakMap();
function flowBuffer(ctx){
  if(flowBuffers.has(ctx))return flowBuffers.get(ctx);
  if(!flowTable){
    const loop=sr*4, cross=Math.round(sr*.21), work=new Float32Array(loop+cross);
    let rng=0x78c4a353, fast=0, bottom=0, jet=0, motion=0, target=.46, remain=0;
    const noise=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/2**31-1);
    for(let i=0;i<work.length;i++){
      const w=noise();
      if(--remain<=0){remain=195+Math.round(480*(w*.5+.5));target=.55+.38*noise()}
      motion+=.006*(target-motion);
      fast+=.54*(w-fast);bottom+=.055*(fast-bottom);
      jet+=.107*(w-jet);
      work[i]=(.68+.64*motion)*(1.42*(fast-bottom)+.83*jet);
    }
    for(let i=0;i<cross;i++){
      // Two distinct sections have zero slope at the handoff.
      const g=.5-.5*Math.cos(Math.PI*i/cross);
      work[i]=g*work[i]+(1-g)*work[i+loop];
    }
    flowTable=work.subarray(0,loop);
  }
  const b=ctx.createBuffer(1,flowTable.length,sr);b.getChannelData(0).set(flowTable);
  flowBuffers.set(ctx,b);return b;
}
export function turbulentTail(ctx,output,spec,profile){
  const body=profile.lowEnd??.67;
  // Larger runners retain more 300–650 Hz breath. This is not identical
  // whine across the roster; each engine's receiver reshapes the same
  // shaped turbulence, which is independent of the dominant firing order.
  const centre=profile.exhaustResonances?.[1]?.[0]??390;
  const a=clamp(170+.27*centre,235,440);
  const b=clamp((profile.exhaustResonances?.[2]?.[0]??750)*.43+215,410,905);
  const filterA=node(ctx,'bandpass',a,.64);
  const filterB=node(ctx,'bandpass',b,.87);
  const trim=amp(ctx,output,0);
  const source=ctx.createBufferSource();source.buffer=flowBuffer(ctx);source.loop=true;
  const offset=((Math.round(profile.displacementL*3709)^(profile.bankSequence?.length??6)*1177)%3690)/1000;
  source.loopStart=0;source.loopEnd=source.buffer.duration;
  source.connect(filterA);source.connect(filterB);
  filterA.connect(amp(ctx,trim,.70+body*.50));
  filterB.connect(amp(ctx,trim,.65-.33*body));
  source.playbackRate.value=.865+.032*(profile.bankSequence?.length??6);
  source.start(ctx.currentTime,offset);
  return {
    update(rev,load,working,t){
      const high=clamp((rev-.65)/.33);
      const ramp=high*high*(3-2*high);
      const active=ramp*(.38+.62*clamp(load))*(.69+.31*clamp(working));
      const tuning=profile.airflowTuning??clamp(.145+.35*(body-.36),.14,.30);
      trim.gain.setTargetAtTime(active*tuning,t,.032);
      return 1-.11*active;
    },
    stop(t){trim.gain.setTargetAtTime(0,t,.043)}
  };
}

export function fleetMotor(ctx,spec,profile) {
  if(!profile || spec.electric)return null;
  const output=ctx.createGain(), intake=ctx.createGain(), tailBus=ctx.createGain(), inBus=ctx.createGain();
  // The largest cylinders have greater lower-mid pressure body. Keep
  // the bright small engines distinct; don't apply a whole-roster bass EQ.
  const depth=clamp((profile.lowEnd-.61)/.27);
  const body=node(ctx,'peaking',clamp(profile.exhaustResonances[1]?.[0]??230,175,285),.83);
  const edge=node(ctx,'peaking',1170,.79);
  body.gain.value=4.8*depth;
  edge.gain.value=-2.3*depth;
  radiate(ctx,tailBus,body,profile.exhaustResonances,660+600*(1-profile.lowEnd),.64);
  body.connect(edge);edge.connect(output);
  output.gain.value=1+.075*depth;
  radiate(ctx,inBus,intake,profile.intakeResonances,1100+850*(1-profile.lowEnd),.75);
  const flow=turbulentTail(ctx,output,spec,profile);
  const now=ctx.currentTime, rate=rpm=>rpm/baseRpm;
  const rows=buffers(ctx,profile).map((b,j)=>{
    const g=amp(ctx,j===2?inBus:tailBus,[.82,.18,.6][j]),s=ctx.createBufferSource();
    s.buffer=b;s.loop=true;s.playbackRate.value=rate(spec.idle || profile.idleRpm);
    s.connect(g);s.start(now);return [s,g];
  });
  const set=(p,v,t,s)=>p.setTargetAtTime(v,t,s);
  return {output,intake,originalEngineAudio:true,
    update(rpm,rev,load,working,t){
      const pressure=.09+.89*clamp((load-.15)/.84)*(.84+.16*clamp(working));
      const strength=(.84+.16*clamp(load))*flow.update(rev,load,working,t);
      set(rows[0][1].gain,(1-pressure)*strength,t,.015);
      set(rows[1][1].gain,pressure*strength,t,.015);
      const highCam=profile.highCamRpm?clamp((rpm-profile.highCamRpm)/550):0;
      set(rows[2][1].gain,(.28+.69*clamp(load))*(1+.38*highCam),t,.019);
      const target=rate(clamp(Number.isFinite(rpm)?rpm:spec.idle,180,Math.max(11000,(spec.limit||0)*1.05)));
      for(const [s] of rows)set(s.playbackRate,target,t,.010);
    },
    limiter(m){for(const [s] of rows)m.connect(s.detune)},
    stop(t){flow.stop(t);for(const [s,g] of rows){set(s.playbackRate,rate(45),t,.05);set(g.gain,0,t,.04)}}
  };
}

