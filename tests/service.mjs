// A service order belongs to the active chassis, never a catalogue upgrade.
import assert from "node:assert/strict";
import { drivetrain } from "../physics.js";
import { applySetup, raceSetup, serviceQuote, standardSetup, stats, wear, workOrder } from "../engineering.js";

const id = "350z";
function owner(f = {}) {
  const parts = { clutch:2, tyres:3, intake:2 };
  return {
    S: { carId:id, cash:5000, parts, owned:{clutch:[0,2]}, partReceipts:{clutch:{2:400}} },
    getCar: () => [id, "", id, "", 276],
    build: () => ({ parts }),
    base: () => drivetrain(id, 276, parts),
    city: { fleet: { [id]:f }, business:{orders:{}} },
    money: n => "£"+n, saves:0,
    save() { this.saves++; },
  };
}
const f = { condition:{tyres:60, clutch:30}, filter:55, oil:12 };
const c = owner(f);
const pristine = structuredClone(f);
const quote = key => serviceQuote(c).parts.find(p => p.key === key);
assert.equal(quote("fl").condition,60);
assert.equal(stats(c).weakestTyre,60);
assert.deepEqual(f,pristine);
assert.deepEqual(stats(c).setup,standardSetup);
assert.deepEqual(raceSetup({camber:45,height:-500,rear:44,split:70},"RWD"),standardSetup);
assert(!applySetup(c,{...standardSetup,split:70}));
assert(!applySetup(c,{...standardSetup,height:-30}));
const fitted = structuredClone(c.S);
const draft = {...standardSetup,camber:-2,height:-10,rear:20};
assert(applySetup(c,draft));
draft.height=0;
assert.deepEqual(stats(c).setup,standardSetup); // legacy saved setup no longer controls the car
assert.deepEqual(c.S,fitted);
const setup = f.setup;
const originalPrice = quote("fl").price;
c.city.business.orders[id]={};
assert(!applySetup(c,standardSetup));
assert(!workOrder(c,"fl"));
delete c.city.business.orders[id];
c.benefits = () => ({repair:.5});
assert(!workOrder(c,"fl",originalPrice));
assert.equal(c.saves,1);
assert(workOrder(c,"fl",quote("fl").price));
assert(!workOrder(c,"fl"),"already renewed");
assert.deepEqual(f.tyreHealth,{fl:100,fr:60,rl:60,rr:60});
assert.equal(stats(c).condition.tyres,70);
assert.equal(stats(c).weakestTyre,60);
assert.equal(f.condition.clutch,30);
const total=serviceQuote(c).price;
const cash=c.S.cash;
assert(workOrder(c,"service",total));
assert.equal(c.S.cash,cash-total);
assert.equal(serviceQuote(c).price,0);
assert.equal(f.oil,100);
assert.equal(f.filter,100);
assert.deepEqual({...c.S,cash:fitted.cash},fitted);
assert.deepEqual(f.setup,setup);

const e={name:"Backstreets", mode:"sprint", distance:1200,weather:"dry"};
const finish=(ctx, condition,progress=1,reduced=0) => wear(ctx,e,{condition,progress,reduced});
const saved=structuredClone(f);
finish(c,{},0);
assert.equal(f.filter,100);
assert.equal(f.oil,100);
const safe=owner(saved);
finish(c,{tyres:96});
finish(safe,{tyres:98},1,.95);
assert(f.oil<saved.oil && f.filter<saved.filter);
assert(f.tyreHealth.rr<f.tyreHealth.fl);
assert.equal(stats(c).condition.tyres,96);
finish(c,{tyres:0},.3);
assert.equal(Object.values(f.tyreHealth).filter(x=>!x).length,1);
assert.equal(serviceQuote(c).broken,true);
assert.equal(stats(c).condition.tyres,0);
c.S.cash=0;
assert(!workOrder(c,"rr"));
assert(workOrder(c,"recovery"));
assert.equal(Object.values(f.tyreHealth).filter(x=>x===25).length,1);
assert.equal(serviceQuote(c).broken,false);
const repaired=owner({tyreHealth:{fl:30,fr:70,rl:90,rr:90}});
finish(repaired,{tyres:78});
assert.equal(stats(repaired).condition.tyres,78);
assert.equal(stats(repaired).weakestTyre,62);
console.log("Old saves, quotes, legacy setup isolation, free patch, pit stops, consumables and single-wheel wear passed.");
