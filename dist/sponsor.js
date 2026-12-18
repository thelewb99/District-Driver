// C2 handover. Coordinates and camera distances are in metres in the same
// garage as the live meet. The reward draw and save belong to meet.js.
import * as T from "./three.js";
import { systemFor } from "./exhaust.js";
import { isBench, bench, brakeAssembly } from "./inspection.js";
import { neon, lamps } from "./custom.js";

export const handoff = 4.2, duration = 6.5;
const PI = Math.PI;
const clamp = n => Math.max(0, Math.min(1, n));
function ease(t, from, to) {
  const u = clamp((t - from) / (to - from));
  return u * u * (3 - 2 * u);
}

// For engine and brake parts reuse the workshop geometry, including the
// awarded stage. For large components use a scale model on the foam insert.
function displayPart(holder, gift, build, tools) {
  const {key, value} = gift;
  const model = new T.Group();
  holder.add(model);
  const {add,box} = tools;
  const block = (k,x,y,z,w,h,d,r=.008) => box(k,x,y,z,w,h,d,r,model);
  const round = (k,x,y,z,r,d) => {
    const obj = add(new T.CylinderGeometry(r,r,d,24),k,x,y,z,model);
    obj.rotation.x=PI/2;
    return obj;
  };
  const mods = {...build.mods,[key]:value};
  if (isBench(key)) {
    bench(model,tools,{id:build.id,mods,focus:key});
    if (key === "suspension" || key === "nitrous") model.rotation.z = 1.06;
    model.rotation.y = -.36;
  } else if (key === "brakes" || key === "pads") {
    brakeAssembly(model,tools,mods,.245,false,key==="pads");
    model.rotation.y = -1.34;
    model.rotation.x = -.53;
  } else if (["tyres","profile","wheels","rimSize","fitment","camber"].includes(key)) {
    const n = key === "wheels" ? [6,6,5,5,12,6,10,14,5,10,8,5,12][value] : 5;
    const rim = key==="wheels" && value===1 ? "bronze" : "alloy";
    const tyre = key==="tyres" || key==="profile";
    add(new T.TorusGeometry(.155,tyre ? .048 : .024,10,32),"rubber",0,0,0,model);
    add(new T.TorusGeometry(.133,.011,8,32),"chrome",0,0,.023,model);
    for(let i=0;i<n;i++){
      const a=i*2*PI/n;
      block(rim,.077*Math.cos(a),.077*Math.sin(a),.016,.127,.026,.018).rotation.z=a;
    }
    round(rim,0,0,.022,.04,.036);
    round("black",0,0,.042,.017,.008);
    model.rotation.set(-.55,.29,0);
  } else if (key==="headlights" || key==="underglow") {
    const color = (key==="headlights"?lamps:neon)[value];
    const glow = new T.MeshBasicMaterial({color,toneMapped:false});
    for (const s of [-1,1]) {
      if (key==="headlights") {
        round("black",s*.078,0,0,.066,.104);
        round("chrome",s*.078,0,.043,.073,.047);
        round("black",s*.078,0,.066,.059,.012);
        round(glow,s*.078,0,.074,.049,.016);
        round("lens",s*.078,0,.079,.03,.008);
      } else {
        block("rubber",0,s*.035,0,.4,.053,.044);
        block(glow,0,s*.035,.022,.36,.028,.014);
        for (let i=-4;i<=4;i++) block("porcelain",.038*i,s*.035,.03,.015,.012,.004);
      }
    }
    model.rotation.x=-.42;
  } else if (key==="system" || key==="exhaust") {
    const pipe = key==="system" ? systemFor(build.id,value) : null;
    const original = ["corvette","camaro","m3"].includes(build.id) ? 4
      : ["celica","escort","alpine","mgb","c2","406"].includes(build.id) ? 1 : 2;
    const count = pipe ? ({single:1,twin:2,quad:4}[pipe.shape] || original)
      : [original,Math.max(original,2),1,1,2,4,1][value];
    const finish = (pipe ? pipe.finish==="titanium" : value===3) ? "anodised" : "chrome";
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*.13;
      round(finish,x,0,.052,.056,.17);
      round("black",x,0,.14,.047,.005);
    }
    if (key==="system") block("alloy",0,0,-.112,.32,.153,.24,.048);
    model.rotation.set(-.3,.73,0);
  } else if (["tint","decal","livery"].includes(key)) {
    const color=key==="tint"?"graphite":key==="livery"?["","porcelain","black","red","anodised","filter","porcelain"][value]:value===4?"black":"porcelain";
    for (const s of [-1,1]) {
      const roll = round(color,0,.041*s,.035*s,.04,.31);
      roll.rotation.y=PI/2;
      round("paper",.156,.041*s,.035*s,.025,.004).rotation.y=PI/2;
    }
    model.rotation.y=-.38;
  } else if (key==="spoiler" || key==="splitter") {
    // A replacement GT-R flap comes without another set of mounts.
    if (!tools.aeroGift?.(model,key,value)) block("graphite",0,0,0,.44,.019,.085);
    model.rotation.set(-.36,-.35,0);
  } else if (key==="skirts") {
    for (const s of [-1,1]) {
      block("graphite",0,0,s*.054,.44,.044,.058);
      block("black",0,-.016,s*.078,.44,.012,.042);
    }
    model.rotation.set(-.5,-.2,0);
  } else if (key==="hood" || key==="roof") {
    block("graphite",0,0,0,.36,.028,.25);
    for (const s of [-1,1]) block("black",s*.089,.016,0,.043,.014,.158);
    model.rotation.x=.42;
  } else if (key==="mirrors" || key==="fenders") {
    for (const s of [-1,1]) {
      if (key==="mirrors") {
        block("black",s*.085,0,0,.136,.08,.086,.034);
        block("reflector",s*.085,0,.04,.109,.058,.012,.006);
        block("black",s*.035,-.041,0,.026,.056,.025);
      } else {
        add(new T.TorusGeometry(.089,.024,8,18,PI),"graphite",s*.114,0,0,model);
      }
    }
  } else if (key==="diffuser") {
    block("graphite",0,0,0,.42,.016,.164);
    for(let i=-3;i<=3;i++) block("black",i*.057,-.028,0,.008,.068,.164).rotation.x=-.2;
    model.rotation.x=.44;
  } else {
    block("graphite",0,0,0,.42,.126,.089,.034);
    block("black",0,-.012,.039,.226,.065,.024);
    block("rubber",0,-.061,.02,.424,.018,.117);
    for (const s of [-1,1]) {
      block("black",s*.159,-.01,.042,.048,.056,.019);
      block("graphite",s*.197,0,-.068,.027,.113,.13);
    }
  }
  // Fit the turned model to the tray using its actual vertices. The slim
  // mobile Three build omits Box3, so compute these bounds once at load.
  model.updateMatrixWorld(true);
  const v=new T.Vector3(), lo=new T.Vector3(Infinity,Infinity,Infinity), hi=lo.clone().negate();
  model.traverse(o=>{
    if (!o.isMesh) return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      lo.min(v); hi.max(v);
    }
  });
  const size=hi.clone().sub(lo);
  const scale=Math.min(.37/size.x,.217/size.y,.292/size.z);
  model.scale.setScalar(scale);
  model.position.set(-scale*(hi.x+lo.x)/2,.094-scale*lo.y,-scale*(hi.z+lo.z)/2);
}

function caseFor(gift, build, tools) {
  const tray = new T.Group();
  const block=(k,x,y,z,w,h,d,r=.006)=>tools.box(k,x,y,z,w,h,d,r,tray);
  block("black",0,.045,0,.44,.09,.368,.019);
  block("red",0,.067,0,.445,.018,.372);
  block("rubber",0,.086,0,.42,.016,.343);
  for (const s of [-1,1]) {
    block("graphite",s*.201,.041,0,.03,.078,.374);
    block("alloy",s*.161,.057,.188,.027,.048,.009);
    block("black",s*.161,.049,.194,.018,.024,.008);
  }
  const surface=document.createElement("canvas");
  surface.width=768; surface.height=160;
  const c=surface.getContext("2d");
  c.fillStyle="#0b101d";c.fillRect(0,0,768,160);
  c.fillStyle="#fd153e";c.fillRect(0,0,174,160);
  c.fillStyle="white";c.font="italic 900 102px Arial";c.fillText("C2",21,118);
  c.font="italic 900 55px Arial";c.fillText("PERFORMANCE",203,69);
  c.font="700 42px Arial";c.fillText(gift.name.toUpperCase(),206,127,543);
  const map=new T.CanvasTexture(surface);
  map.colorSpace=T.SRGBColorSpace;
  tools.add(new T.PlaneGeometry(.27,.058),new T.MeshBasicMaterial({map,toneMapped:false}),0,.042,.19,tray);
  displayPart(tray,gift,build,tools);
  return tray;
}

// At both sides of the tray, solve the elbow angle for the same moving
// target. Both pairs of hands support it during the change of ownership.
function poseActor(rig, role, tray, t, approach) {
  const {root,hip,neck,arms,legs,mouth,torso}=rig;
  const rep=role===0, sign=rep?1:-1, scale=root.scale.x;
  const x=rep ? .54+2.58*(1-approach) : -.54-.51*(1-ease(t,0,.99));
  const step=rep ? 1-ease(t,1.39,2.07) : 1-ease(t,.28,.94);
  const stride = (rep ? approach*3.85 : ease(t,0,.99))*PI;
  root.position.set(x,0,3.4);
  root.rotation.y=-sign*PI/2;
  hip.position.y=.89+.005*Math.sin(4*t+role)+.024*step*Math.sin(stride)**2;
  torso.rotation.x=0;
  torso.rotation.z=0;
  const nod=ease(t,4.84+role*.34,5.12+role*.34)-ease(t,5.12+role*.34,5.45+role*.34);
  neck.rotation.x=.045+.26*(ease(t,2.25,2.85)-ease(t,4.29,4.81))+.22*nod+.022*Math.sin(t*6.1);
  neck.rotation.y=sign*(.16+.14*Math.sin(t*2.22));
  if (mouth) mouth.scale.y=1+(t>1.45 && t<3.3 ? 1.7*Math.sin(t*15)**2:0);
  for(const {leg,knee,shoe,side} of legs) {
    leg.rotation.x=.41*step*side*Math.sin(stride)-.058;
    leg.rotation.z=side*.096;
    knee.rotation.x=.103+.51*step*Math.max(0,-side*Math.cos(stride));
    shoe.rotation.x=-leg.rotation.x-knee.rotation.x;
  }
  const grip=rep?1-ease(t,4.14,4.96):ease(t,2.33,3.47);
  for (const {shoulder,elbow,hand,side} of arms) {
    const dz=(sign*(x-tray.position.x)-.117)/scale;
    const dx=side*(.181/scale-.215);
    const dy=hip.position.y+.451-(tray.position.y-.019)/scale;
    const reach=Math.hypot(dx,dz), distance=Math.hypot(dy,reach);
    const a=.297,b=.307;
    const bend=Math.acos(Math.max(-1,Math.min(1,(distance*distance-a*a-b*b)/(2*a*b))));
    const lift=Math.atan2(reach,dy)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
    shoulder.rotation.set(-lift*grip-(1-grip)*(.076+step*.28*side*Math.sin(stride)),
      Math.atan2(dx,dz)*grip,side*.177*(1-grip),"YXZ");
    elbow.rotation.x=-.23*(1-grip)-bend*grip;
    hand.rotation.x=(lift+bend-PI/2)*grip;
  }
}

// The runner approaches from the bumper side of the tray and exits along
// the open strip between the driver and the parked cars.
function snatch(rig, tray, t) {
  const {root,hip,neck,arms,legs,torso} = rig;
  const reach=ease(t,3.72,4.18), turn=ease(t,4.33,4.85);
  const run=Math.max(0,t-4.42), stride=run*15.3;
  const x=2.7*(1-ease(t,3.38,4.14))-.027-2.72*run*turn;
  const z=2.895+.048*reach;
  root.position.set(x,0,z);
  root.rotation.y=-(1-reach+turn)*PI/2;
  hip.position.y=.88+.065*turn*Math.sin(stride)**2-.086*reach*(1-turn);
  torso.rotation.x=.31*reach;
  neck.rotation.x=.08-.22*turn;
  for(const {leg,knee,shoe,side} of legs) {
    leg.rotation.x=side*.9*Math.sin(stride)*turn-.19;
    leg.rotation.z=side*.12;
    knee.rotation.x=.29+.76*turn*Math.max(0,-side*Math.cos(stride));
    shoe.rotation.x=-leg.rotation.x-knee.rotation.x;
  }
  for(const {shoulder,elbow,hand,side} of arms) {
    shoulder.rotation.x=-.61-.17*reach+.34*turn;
    shoulder.rotation.z=-side*.106;
    elbow.rotation.x=-.82-.47*turn;
    hand.rotation.x=-.31;
  }
  const grab=ease(t,4.135,4.52);
  tray.position.lerp(new T.Vector3(x-.444*turn,hip.position.y+.197,z+.46*(1-turn)),grab);
  tray.rotation.y=-turn*PI/2;
}

export function handover(park, gift, build, tools, crowd, stolen) {
  const scene = new T.Group();
  park.add(scene);
  const update=crowd(scene,stolen ? "theft" : true);
  const tray=caseFor(gift,build,tools);
  scene.add(tray);
  scene.visible=false;
  return (t,cam) => {
    scene.visible=t>=0 && t<duration;
    if (!scene.visible) return;
    const approach=1-(1-clamp(t/2.04))**1.31;
    const extend=ease(t,2.27,3.47), receive=ease(t,3.85,5.1);
    const bob=.013*(1-approach)*Math.sin(14*t);
    tray.position.set(.218+2.58*(1-approach)-.204*extend-.21*receive,
      1.024+.085*extend-.061*receive+bob,3.4);
    update(t,2,0,(rig,role)=>{
      if (role===2) return snatch(rig,tray,t);
      poseActor(rig,role,tray,t,approach);
      if (stolen && t>=handoff) {
        const react=ease(t,handoff,4.75);
        rig.neck.rotation.y-=react*(role ? -.98 : 1.03);
        for (const {shoulder,elbow,hand,side} of rig.arms) {
          shoulder.rotation.z+=side*react*.46;
          shoulder.rotation.x*=1-react;
          elbow.rotation.x=elbow.rotation.x*(1-react)-.88*react;
          hand.rotation.x*=1-react;
        }
      }
    });
    // A tracking wide, dialogue two-shot, insert and reaction. Keep all
    // action inside the centre square on rotated / compact screens.
    const shot=(width,height,x,y,z,lookX,lookY)=>{
      const dist=Math.hypot(x-lookX,y-lookY,z-3.4);
      cam.fov=2*Math.atan(Math.max(width/cam.aspect,height)/(2*dist))*180/PI;
      cam.position.set(x,y,z);
      cam.lookAt(lookX,lookY,3.4);
    };
    if(stolen && t>=3.99) {
      const pan = ease(t,4.36,5.95);
      shot(2.3+2.92*pan,1.52+1.1*pan,.03-2.83*pan,1.39,5.98+1.42*pan,
        -.025-2.4*pan,1.232-.21*pan);
    }else if(t<1.55){
      const u=ease(t,0,1.55);
      shot(5.1-1.78*u,2.34-.41*u,-.5+.82*u,1.29,7.98-1.35*u,.93-.65*u,1.02+.072*u);
    }else if(t<3.24){
      const u=ease(t,1.55,3.24);
      shot(2.22-.34*u,1.27-.11*u,-.71+.25*u,1.51,5.51-.24*u,.13-.11*u,1.316);
    }else if(t<5.01){
      const u=ease(t,3.24,5.01);
      shot(1.04-.18*u,.568-.042*u,tray.position.x+.15-.26*u,1.594,4.19,
        tray.position.x,tray.position.y+.097);
    }else{
      const u=ease(t,5.01,duration);
      shot(2.16+.72*u,1.37+.33*u,.68-.47*u,1.52,5.6+.69*u,-.08,1.285-.08*u);
    }
  };
}
