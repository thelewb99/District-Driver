import assert from "node:assert/strict";
import { fittedValue } from "../engineering.js";
import { phoneScreen, judge, signDeal, fitDecal, sponsorPay } from "../phone.js";

// Repriced hardware must reflect the current build, even when a more
// expensive stage or engine was previously fitted and has been removed.
assert.equal(fittedValue("c2", { paidStage: 6, swap: "jz" }), 0);
assert.equal(
  fittedValue("c2", {
    swap:"k20", powerStage:2, support:{ engine:2, brakes:1 },
    sixSpeed:true, awd:true, compound:"semi",
  }),
  6400 + 1650 + 5100 + 1350 + 3510 + 480 + 6400 + 18500 + 480,
);

const car = ["c2", "France", "Citroën C2", "2004", 125, 1550, 0];
const build = { parts:{ tyres:1 }, finish:{}, paint:{} };
const city = {
  fleet:{c2:{serial:1, powerStage:1}}, xp:240, records:{},
  bosses:{}, inbox:[], unlocked:0,
};
let collectionReads = 0;
const ctx = {
  S:{...build, carId:"c2", owned:{}, builds:{c2:build}, cash:100},
  city, vehicles:[car], getCar:()=>car, newBuild:()=>({ parts:{}, paint:{} }),
  catalog:()=>[["tyres","Tyres",null,["Stock","Road"],[0,125]]],
  money:n=>"£"+n, save(){}, log:text=>city.inbox.push({text}),
  entries(){
    collectionReads++;
    return [
      {id:"c2", serial:1, fleet:{powerStage:1}, build},
      {id:"c2", serial:2, fleet:{nickname:"<Racer>"}, build:{parts:{}}},
    ];
  },
};
const host = {querySelector:()=>null, addEventListener(){}, removeEventListener(){}};
const bank = () => phoneScreen(host,ctx,"bank")();
bank();
assert.equal(collectionReads, 1, "Build values and total should use one snapshot");
assert.match(host.innerHTML,/&lt;Racer&gt; · #02/);
assert.match(host.innerHTML,/£4875/);
assert(judge(ctx,"budget").eligible);
city.fleet.c2 = {serial:2, swap:"k20"};
ctx.S.parts = {};
bank();
assert(!city.inbox.some(({text})=>text.startsWith("Studio")));
assert(!judge(ctx,"budget").eligible);

ctx.S.parts.tyres = 1;
assert(signDeal(ctx,"vector") && fitDecal(ctx));
for (const [priorWins, pay] of [115,63,46,29].entries()) {
  const event = {id:"d0-0", name:"Race", repeated:priorWins>0, priorWins};
  city.records[event.id] = {attempts:priorWins+1};
  assert.equal(sponsorPay(ctx,event,{win:true}),pay);
  assert.equal(sponsorPay(ctx,event,{win:true}),0);
}
assert.equal(city.phone.contract,null);
assert.equal(city.phone.sponsorIncome,80 + 115 + 63 + 46 + 29);
console.log("Driver hub duplicate builds, workshop values, budget rules and replay pay passed.");
