// Original pressure pulse renderer. No recordings or third-party presets.
// Pitch is commanded only by Revline's engine RPM. Receiver resonances are fixed in Hz.
const sr=24000, period=1440, cycles=19, length=period*cycles, baseRpm=120*sr/period;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const tables=new WeakMap(), cache=new WeakMap();
const bump=(x,c,w)=>{const q=(x-c)/w; return Math.abs(q)<1?(1-q*q)**3:0};
export function recipe(profile){
  if(tables.has(profile)) return tables.get(profile);
  const n=profile.bankSequence.length, firing=profile.firingIntervalsDeg ?? Array(n).fill(720/n);
  if(firing.length!==n || Math.abs(firing.reduce((a,b)=>a+b,0)-720)>1e-4)
    throw new Error('Firing intervals must span a four-stroke cycle');
  const arrays=[new Float32Array(length),new Float32Array(length),new Float32Array(length)];
  const width=profile.pulseWidthMs*.001, blend=profile.bankBlend, rough=profile.roughness;
  let seed=Uint32Array.from(profile.bankSequence,c=>c.charCodeAt(0)).reduce((a,b)=>Math.imul(a,33)+b,4812)^Math.round(1000*profile.displacementL);
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  for(let j=0;j<cycles;j++){
    let degrees=0;
    for(let k=0;k<n;k++){
      const right=profile.bankSequence[k]==='B';
      const weight=(1+(rng()-.5)*rough*.25)*(right ? 1-.22*blend:1);
      const early=(right ? .0010:.00044)*sr*blend;
      const centre=j*period+degrees*period/720;
      degrees+=firing[k];
      const w=width*(.95+.1*rng())*(right?1+.18*blend:1),
        start=Math.floor(centre), delay=early/sr;
      for(let h=-Math.ceil(.008*sr);h<.019*sr;h++){
        const t=h/sr-delay, i=(start+h+length)%length;
        const body=bump(t,w*.69,w*.69), tail=bump(t,w*2.1,w*1.27), echo=bump(t,w*3.46,w*.92);
        arrays[0][i]+=weight*(.64*body-.34*tail+(.12+.10*profile.lowEnd)*echo);
        arrays[1][i]+=weight*(.82*bump(t,w*.62,w*.63)-.40*tail+(.15+.08*profile.lowEnd)*echo);
        arrays[2][i]+=weight*(.24*bump(t+.0048,w*.64,w*.75)-.16*bump(t+.0048,w*2.0,w*1.11));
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
export function fleetMotor(ctx,spec,profile) {
  if(!profile || spec.electric)return null;
  const output=ctx.createGain(), intake=ctx.createGain(), tailBus=ctx.createGain(), inBus=ctx.createGain();
  radiate(ctx,tailBus,output,profile.exhaustResonances,660+600*(1-profile.lowEnd),.64);
  radiate(ctx,inBus,intake,profile.intakeResonances,1100+850*(1-profile.lowEnd),.75);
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
      const strength=.84+.16*clamp(load);
      set(rows[0][1].gain,(1-pressure)*strength,t,.015);
      set(rows[1][1].gain,pressure*strength,t,.015);
      const highCam=profile.highCamRpm?clamp((rpm-profile.highCamRpm)/550):0;
      set(rows[2][1].gain,(.28+.69*clamp(load))*(1+.38*highCam),t,.019);
      const target=rate(clamp(Number.isFinite(rpm)?rpm:spec.idle,180,Math.max(11000,(spec.limit||0)*1.05)));
      for(const [s] of rows)set(s.playbackRate,target,t,.010);
    },
    limiter(m){for(const [s] of rows)m.connect(s.detune)},
    stop(t){for(const [s,g] of rows){set(s.playbackRate,rate(45),t,.05);set(g.gain,0,t,.04)}}
  };
}
