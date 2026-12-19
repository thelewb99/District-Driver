/* Import this module in a browser served from the same HTTP origin as candidate.
   run(renderFn) also accepts independently captured PCM for game-level testing. */
export const fs = 48000;
const frames=9*fs;
const ramp=(x,a,b)=>a+(b-a)*Math.max(0,Math.min(1,x));
const rpmData={
 race:[ [0,750],[0.7,750],[1.8,3000],[2.35,3000],[3.4,6250],[3.5,4350],[4.6,4350],[5.7,6500],[6,6500],[6.9,3000],[7.4,3000],[8.4,750],[9,750] ],
 meet:[ [0,750],[0.7,750],[1.8,2200],[2.35,2200],[3.4,4600],[3.7,4600],[4.6,2700],[5.1,2700],[5.5,4500],[6,4500],[6.9,2200],[7.4,2200],[8.4,750],[9,750] ]
};
export function state(mode,t){
 const key=rpmData[mode];const k=Math.max(0,key.findIndex(([time])=>time>t)-1);
 const [a,b]=key[k];const [c,d]=key[k+1];
 const rpm=ramp((t-a)/(c-a),b,d);
 const load=mode==='meet'?(t<.7||t>6?.10:t>3.7&&t<4.6?.16:.36):
  (t<.7||t>6?.10:t>=3.4&&t<3.5?.12:.78);
 return {rpm,load,rev:Math.max(0,Math.min(1,(rpm-750)/5750)),working:t>.7&&t<6};
}
export async function renderCandidate(module,mode){
 const ctx=new OfflineAudioContext(1,frames,fs);
 const motor=module.originalVq35Motor(ctx,{voiceId:'350z',idle:750});
 motor.output.connect(ctx.destination);
 if(motor.intake){const g=ctx.createGain();g.gain.value=.15;motor.intake.connect(g).connect(ctx.destination)}
 for(let i=0;i<9*60;i++){const t=i/60; const {rpm,load,rev,working}=state(mode,t);motor.update(rpm,rev,load,working,t)}
 return (await ctx.startRendering()).getChannelData(0);
}
const measure=(buf,a,b,f=0)=>{
 const i0=Math.round(a*fs),i1=Math.round(b*fs),l=i1-i0;let e=0,w=0,I=0,Q=0;
 for(let j=0;j<l;j++){
  const x=buf[i0+j];e+=x*x;
  if(f){const h=.5-.5*Math.cos(2*Math.PI*j/(l-1));w+=h; const p=2*Math.PI*f*j/fs;I+=x*h*Math.cos(p);Q+=x*h*Math.sin(p)}
 }
 return f?2*Math.hypot(I,Q)/w:Math.sqrt(e/l);
};
const ratio=(a,b)=>20*Math.log10(Math.max(a,1e-9)/Math.max(b,1e-9));
export function analyze(buf,mode){
 if(buf.length!==frames)throw Error('expected exactly 9 seconds at 48 kHz');
 let peak=0,delta=0,dc=0,bad=0;
 for(let j=0;j<buf.length;j++){const x=buf[j];if(!Number.isFinite(x))bad++;peak=Math.max(peak,Math.abs(x));dc+=x;if(j)delta=Math.max(delta,Math.abs(x-buf[j-1]))}
 const checks=[],check=(metric,value,pass)=>checks.push({metric,value:Math.round(value*100)/100,pass});
 check('non-finite samples',bad,bad===0);
 check('peak',peak,peak>.003&&peak<.98);
 check('absolute DC',Math.abs(dc/buf.length),Math.abs(dc/buf.length)<.02);
 check('absolute worst adjacent-sample change',delta,delta<.5);
 const windows=mode==='race'?[[2,2.25,3000],[4.04,4.30,4350],[5.78,5.98,6500]]:[[2,2.25,2200],[3.42,3.67,4600],[4.72,5.04,2700]];
 for(const [a,b,rpm] of windows){
  const f=rpm/20,rms=measure(buf,a,b),h1=measure(buf,a,b,f),h2=measure(buf,a,b,2*f);
  const plausible=ratio(Math.hypot(h1,h2),rms);
  check('V6 firing order or its harmonic, relative to total RMS at '+rpm+' rpm (dB)',plausible,plausible>-18);
  const off=Math.max(measure(buf,a,b,f*.88),measure(buf,a,b,f*1.12));
  const fundamental=ratio(h1,off);
  check('firing order above adjacent off-order frequencies at '+rpm+' rpm (dB)',fundamental,fundamental>3);
 }
 if(mode==='race'){
  const ref=measure(buf,3.27,3.38);
  let floor=Infinity;
  for(let t=3.4;t<3.56;t+=.02)floor=Math.min(floor,measure(buf,t,t+.02));
  const retention=ratio(floor,ref);
  check('worst 20ms V6 shift level relative to pre-shift (dB)',retention,retention>-30);
  const pickup=ratio(measure(buf,3.56,3.66),ref);
  check('post-shift recovery by 160ms after lift (dB)',pickup,pickup>-15);
  const loadDelta=ratio(measure(buf,2.0,2.25),measure(buf,7.0,7.25));
  check('loaded vs lifted sound at identical rpm (dB)',loadDelta,loadDelta>2);
 }
 return {mode,pass:checks.every(x=>x.pass),checks};
}
export function selftest(){
 const outcomes=[];
 for(const defect of ['none','dead-gap','wrong-engine','no-load','clipping']){
  const synth=(mode)=>{
   const buf=new Float32Array(frames);let ph=0;
   for(let i=0;i<frames;i++){const t=i/fs,{rpm,load}=state(mode,t);ph+=2*Math.PI*rpm/(defect==='wrong-engine'?30:20)/fs;
    const gain=defect==='no-load'?.3:.12+.38*load;
    buf[i]=defect==='dead-gap'&&mode==='race'&&t>=3.39&&t<3.53?0:
      gain*(.7*Math.sin(ph)+.22*Math.sin(2*ph)+.08*Math.sin(4*ph))*(defect==='clipping'?6:1)}
   return buf;
  };
  const byMode=['race','meet'].map(mode=>analyze(synth(mode),mode));
  outcomes.push({defect,pass:byMode.every(x=>x.pass)===(defect==='none'),failed:byMode.flatMap(x=>x.checks.filter(c=>!c.pass).map(c=>c.metric))});
 }
 return outcomes;
}
export async function run(module){return Promise.all(['race','meet'].map(async mode=>analyze(await renderCandidate(module,mode),mode)));}
