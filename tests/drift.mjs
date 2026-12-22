// Drift-only scoring, timing, and visual pose regression. A full-power
// straight run and a permanently held button must not beat a controlled slide.
import assert from "node:assert/strict";
import { simulation,forecast } from "../modes.js";
import { slidePose } from "../street-scene.js";

const race = {id:"d1-drift-test", name:"Drift test", mode:"drift", hp:300,
  district:1, level:0, weather:"dry", adaptive:{rank:2,form:0}};
const car = {id:"350z", hp:230, weight:1450, drive:"RWD", handling:1.1, grip:1.1};
function run(s,e,style,draw=.5) {
  const sim=simulation(s,e,()=>draw);
  let frames=0,last=-1,maxAngle=0,minAngle=0,paused=false;
  while(!sim.result && frames++<9000){
    if(sim.issue){
      assert(!sim.drift.held,"Mechanical prompt releases the slide");
      assert.equal(sim.setDrift(true),false);
      const score=sim.score,angle=sim.drift.angle;
      sim.step(.2);
      assert.equal(sim.score,score);assert.equal(sim.drift.angle,angle);
      sim.act("push");paused=true;
    }
    const d=sim.drift,a=Math.abs(d.angle);
    sim.setDrift(style==="hold" || style==="skill" &&
      (d.zone||d.cue==="PREPARE") && (a<.49 || d.held&&a<.66));
    sim.step(.045*sim.rate);
    assert(sim.score>=last);
    maxAngle=Math.max(maxAngle,d.angle);minAngle=Math.min(minAngle,d.angle);
    last=sim.score;
  }
  assert(sim.result && sim.result.progress===1 && paused);
  assert.equal(sim.result.score,Math.round(sim.result.standings.find(x=>!x.id).value));
  return {score:sim.result.score,place:sim.result.place,maxAngle,minAngle,target:sim.target};
}
const novice=run(car,race,"none"),held=run(car,race,"hold"),skilled=run(car,race,"skill");
assert(skilled.score>held.score*1.7 && skilled.score>novice.score*3);
assert.equal(skilled.place,1);
assert(held.place>1 && novice.place>1);
assert(Math.max(skilled.maxAngle,-skilled.minAngle)>.35);
const high={...car,hp:750};
const highSkill=run(high,race,"skill"),highHold=run(high,race,"hold");
assert(skilled.score>highHold.score && skilled.score>highSkill.score*.83,
  "Power adds only a modest benefit; driving skill dominates");
const lowGrip=run({...car,handling:.78,grip:.9,drive:"FWD"},race,"skill");
const prepared=run({...car,handling:1.35,grip:1.2,compound:"drift",mods:{differential:3}},race,"skill");
assert(prepared.score>lowGrip.score*1.22,"Build, tyres and handling still matter");
for (const level of [0,1,2]){
  const e={...race,level};
  const result=run(car,e,"skill");
  assert(result.place===1,"Each difficulty must be winnable with controlled slides");
  assert(forecast(car,e).target>0);
}
// Mechanical visual pose is exclusive to drift events. Player angle is
// preserved exactly; rivals lean into both directions and countersteer.
for(const turn of [-.4,.4]){
  const pose=slidePose("drift",turn,40,.58*Math.sign(turn));
  assert.equal(pose.slip,.58*Math.sign(turn));
  assert(Math.sign(pose.steer)===-Math.sign(pose.slip));
  assert(Math.abs(slidePose("drift",turn,40,null,1).slip)>.45);
  assert.deepEqual(slidePose("circuit",turn,40,.58),{slip:0,steer:0});
  assert.deepEqual(slidePose("drift",turn,1,.58),{slip:0,steer:0});
}
assert.equal(simulation(car,{...race,mode:"circuit"},()=>.5).setDrift,undefined);
console.log("Drift control/score:", {novice,held,skilled,highSkill,highHold,prepared,lowGrip});
