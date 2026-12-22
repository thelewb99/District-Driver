// A six-car field must support partial finishes without fake overtakes.
// Hold the fault roll fixed, vary just the meeting pace, then inspect
// both the live order and the classified results for each discipline.
import assert from "node:assert/strict";
import { eventsFor, settle } from "../world.js";
import { simulation, forecast } from "../modes.js";
import { stats } from "../engineering.js";
import { drivetrain } from "../physics.js";
import { positionField } from "../street-scene.js";

const id = "350z";
const parts = { engine:6, turbo:6, compressor:1, intercooler:3, gearbox:6, clutch:2,
  tyres:2, brakes:2, differential:3, suspension:4, weight:2, ecu:2, exhaust:2 };
const city = {
  xp:4800, unlocked:7, records:{}, wins:0, streak:0, losses:0, earned:0,
  bosses:Object.fromEntries(Array.from({length:8}, (_,i)=>[i,true])),
  sportStart:true, fleet:{[id]:{}},
};
const ctx = {
  S:{carId:id, owned:{}, cash:90000, parts}, city,
  base:()=>drivetrain(id,276,parts), build:()=>({parts}),
  getCar:k=>[k,0,k,null,276], stats:(k,w)=>stats(ctx,k,w),
  forecast:e=>forecast(stats(ctx,id,e.weather),e), money:String, log(){},
};
const bins = {}, checks = new Set();
let starts = 0, middle = 0;
function checkLive(sim, views) {
  const order = [...sim.racers].sort((a,b)=>a.place-b.place);
  assert.equal(order[sim.place-1].id, 0);
  assert.equal(sim.ahead === null, sim.place === 1);
  assert.equal(sim.behind === null, sim.place === 6);
  assert(sim.ahead >= 0 && sim.behind >= 0);
  for (let n=1; n<6; n++) {
    const a = order[n-1], b = order[n];
    if (sim.unit === "s") assert(a.progress >= b.progress);
    else {
      assert(a.value >= b.value);
      assert.equal(b.gap, order[0].value-b.value);
    }
  }
  // Live speed and score can change without overtaking.
  const road = positionField(views, sim, .1).target;
  assert(road.every((car,i)=>!i || road[i-1].raw >= car.raw));
}
for (const level of [0,1,2]) for (const district of [0,1,2,3,4]) {
  for (const e of eventsFor(ctx,district,level).slice(0,13)) {
    const s = stats(ctx,id,e.weather);
    if (s.hp < e.minimum || (e.cap && s.hp > e.cap)) continue;
    const counts = bins[e.mode] ??= [0,0,0,0,0,0];
    const draws=e.mode==="drift"?100:20;
    for (let draw=0; draw<=draws; draw++) {
      let first = true;
      const sim = simulation(s,e,()=> {
        if (!first) return .87;
        first = false;
        return draw / draws;
      });
      const inspect = !checks.has(e.mode), views = [];
      for (let i=0; i<20000 && !sim.result; i++) {
        if (inspect) checkLive(sim, views);
        if (sim.issue) assert(sim.act("push"));
        if (sim.drift) {
          // Vary actual control skill across these starts; a straight car
          // should not win merely because its engine is powerful.
          const d=sim.drift, angle=Math.abs(d.angle);
          const participating=sim.elapsed%12 < draw/draws*12;
          sim.setDrift(participating && (d.zone||d.cue==="PREPARE") &&
            (angle<.49 || d.held&&angle<.66));
        }
        sim.step(inspect || sim.drift ? .1 : 1000);
      }
      checks.add(e.mode);
      const r = sim.result;
      assert(r && !r.dnf);
      assert.equal(r.win, r.place === 1);
      assert.equal(r.place, sim.place);
      assert.equal(r.standings[r.place-1].id, 0);
      const best = r.standings.find(driver=>driver.id);
      assert(Math.abs(best.value - sim.target) < 1e-6);
      for (let i=0; i<6; i++) {
        const driver = r.standings[i];
        assert.equal(sim.racers[driver.id].place, i+1);
        if (!i) continue;
        const diff = driver.value - r.standings[i-1].value;
        assert(r.unit === "s" ? diff >= 0 : diff <= 0);
      }
      counts[r.place-1]++;
      if (r.place > 1 && r.place < 6) middle++;
      starts++;
    }
  }
}
assert.equal(checks.size, 12);
for (const [mode, counts] of Object.entries(bins)) {
  assert(counts[0] && counts.slice(1,5).every(n=>n>0), mode + " " + counts);
}
assert(middle > starts / 4, "Too many first-or-last finishes");
console.log(starts, "starts,", middle, "P2–P5 finishes across all twelve disciplines.");

// No podium on its own grants a win or mastery. Reopening the result
// must not pay a second time. A retirement earns no placement money.
let previous = 1000;
for (const place of [2,3,4,5,6]) {
  const e = { ...eventsFor(ctx,0)[0], purse:{cash:1000}, ticket:"position-" + place };
  const before = ctx.S.cash;
  const r = { place, win:false, time:28 };
  const receipt = settle(ctx,e,r);
  assert.equal(receipt.xp, 0);
  assert.equal(receipt.cash, ctx.S.cash - before);
  assert(receipt.cash < previous);
  assert.equal(receipt.cash > 0, place < 6);
  previous = receipt.cash;
  assert.equal(settle(ctx,e,r).cash, 0);
  assert.equal(city.records[e.id].wins, 0);
  assert.equal(city.wins, 0);
}
const e = eventsFor(ctx,0)[0];
assert.equal(settle(ctx,e,{place:2, win:false, dnf:true}).cash, 0);
assert.equal(city.earned, ctx.S.cash - 90000);
console.log("Finishing purses, replay guard, DNF and win credit passed.");
