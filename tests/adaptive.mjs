// Check that forecasts are measurements of the live field, not decorative
// percentages or a second lottery after the finish.
import assert from "node:assert/strict";
import { forecast, simulation } from "../modes.js";
import { eventsFor, settle } from "../world.js";
import { stats } from "../engineering.js";
import { drivetrain } from "../physics.js";
import { migrateCity } from "../city.js";

const id = "350z", parts = {engine:3, tyres:2, brakes:2, launch:1};
const S = { cash:1800, carId:id, parts, builds:{[id]:{parts}} };
const city = migrateCity(S);
city.sportStart = true;
const ctx = { S, city, getCar:k => [k,"",k,0,276], build:()=>S,
  stats:(key,weather)=>stats(ctx,key,weather), base:()=>drivetrain(id,276,parts),
  money:String, save(){}, log(){}, forecast:e=>forecast(ctx.stats(id,e.weather),e) };
const event = (level=0) => eventsFor(ctx,0,level)[2];
const read = (level=0) => ctx.forecast(event(level));
const old = read();
const car = ctx.stats(id,event().weather);
const stronger = forecast({...car,hp:car.hp+125},event());
assert(stronger.rivalHp > old.rivalHp && stronger.rivalHp < old.rivalHp + 125);
assert(stronger.target < old.target);
assert.deepEqual(read(),old,"repeated forecast must not ratchet the field");
city.xp=50000;
const highRank=read();
assert(highRank.chance < old.chance && highRank.rivalHp > old.rivalHp);
assert(read().chance > read(1).chance && read(1).chance > read(2).chance);
const hard=read(1);
const finish=(ticket,place,dnf=false)=>settle(ctx,{...event(),ticket},{win:place===1,place,time:27,dnf});
finish("one",1);
const afterWin=read();
assert(afterWin.target < highRank.target);
assert.deepEqual(read(1),hard,"difficulty ratings must remain separate");
finish("one",1);
finish("quit",6,true);
assert.deepEqual(read(),afterWin,"duplicate settlement and retirement must not adjust pace");
finish("real loss",4);
assert(read().target > highRank.target);
assert.deepEqual(migrateCity(JSON.parse(JSON.stringify(S))).paceForm,city.paceForm);
assert.equal(ctx.city.records[event().id].wins,1);
let seed=1729;
const rng = ()=>(seed=seed*16807%2147483647)/2147483647;
for(const level of [0,1,2]){
  const e=event(level);
  const f=forecast(car,e);
  let wins=0;
  for(let i=0;i<500;i++){
    const sim=simulation(car,e,rng);
    while(!sim.result){
      if(sim.issue) sim.act("push");
      sim.step(1000);
    }
    wins+=Number(sim.result.win);
  }
  console.log(["Normal","Hard","Driver"][level],f.rivalHp,"hp, forecast",Math.round(100*f.chance),"observed",wins/5);
  assert(Math.abs(wins/500-f.chance)<.065);
}
