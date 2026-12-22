import assert from "node:assert/strict";
import { simulation, forecast } from "../modes.js";

const starter = { id:"350z", hp:276, weight:1500, drive:"RWD", grip:1.15 };
const first = { id:"d0-0", level:0, district:0, mode:"drag", hp:150, weather:"dry" };
const sprint = { ...first, id:"d2-1", mode:"sprint", level:1, district:2 };
const near = (a,b) => assert(Math.abs(a-b) < 1e-7, a + " vs " + b);
const option = (sim,id) => sim.issue.choices.find(c => c.id===id);
const start = (car,event,draw=.73) => {
  const sim = simulation(car,event,() => draw);
  sim.step(10000);
  assert(sim.issue && !sim.result);
  return sim;
};

// Every opening starter can push without a random failure on a fresh car.
// Another attempt moves the intervention without changing the number of stops.
for (const hp of [105,276,505]) {
  const car = { ...starter, hp };
  for (const id of ["d0-0","d0-1"]) {
    const event = { ...first, id };
    assert.equal(forecast(car,event).risk,0);
    const early = start(car,event,0), late = start(car,event,.99);
    assert(early.progress > .2 && late.progress < .6 && late.progress - early.progress > .2);
    for (const sim of [early,late]) {
      assert(!sim.issue.mechanical && !option(sim,"repair"));
      assert.equal(option(sim,"push").dnf,0);
      assert(option(sim,"push").wear > option(sim,"ease").wear);
      assert(!sim.act("repair"));
      assert(sim.act("push"));
      sim.step(10000);
      assert(!sim.result.dnf);
    }
  }
}

// Estimates use each discipline's scoring metric at the next call. Run
// the selected plan and compare the actual split against the decision.
for (const mode of ["sprint","trap","drift","endurance"]) {
  const event = { ...sprint,mode };
  for (const action of ["push","ease"]) {
    const sim = start(starter,event);
    let count = 0, previous;
    while (sim.issue) {
      const { title, metres, toFinish } = sim.issue;
      assert.notEqual(title,previous);
      previous = title;
      const choice = option(sim,action), at = sim.progress, scored=sim.drift?.score;
      assert(metres > 0);
      assert(option(sim,"ease").hint.includes(sim.unit));
      assert(sim.act(action));
      near(sim.risk,choice.dnf);
      sim.step(10000);
      assert.equal(Math.round((sim.progress - at)*sim.total),metres);
      assert.equal(!!sim.result,toFinish);
      if (sim.unit==="s") near(sim.elapsed,choice.estimate);
      if (sim.unit==="mph") near(sim.result.speed,choice.estimate);
      if (sim.unit==="pts") {
        // This unattended run deliberately holds no slide. Forecasts assume
        // competent technique only for the remaining road; already-earned
        // points survive a pace change exactly.
        assert(Math.abs(sim.score-(scored+.19*(choice.estimate-scored)))<=1);
      }
      count++;
    }
    assert.equal(count,mode==="endurance" ? 3 : mode==="drift" ? 2 : 1);
    assert(!sim.result.dnf);
  }
}

// Both low-risk choices still tell the driver what preserving the car saves.
const lightWear = start({ ...starter, condition: {clutch:96} }, { ...first, level:2 });
for (const id of ["push","ease"]) {
  const choice = option(lightWear,id);
  assert(choice.dnf < .01);
  assert(choice.hint.includes(choice.wear.toFixed(1) + "%"));
}

// A real fault means a choice between speed, a lower probability of a
// breakdown and a timed repair. Sudden pace changes cannot reset exposure.
const worn = { ...starter, condition:{radiator:34} };
const race = start(worn,sprint);
const push = option(race,"push"), ease = option(race,"ease"), repair = option(race,"repair");
assert(push.dnf > ease.dnf && ease.dnf > 0 && !repair.dnf);
assert(push.estimate < ease.estimate && ease.estimate < repair.estimate);
assert.match(push.hint,/DNF risk/);
const at = race.progress;
assert(race.act("ease"));
near(race.risk,ease.dnf);
race.step(1);
const spent = (race.progress-at)/(1-at);
assert(spent > 0 && spent < 1);
near(race.risk,ease.dnf*(1-spent)/(1-spent*ease.dnf));
assert(race.act("full"));
near(race.risk,push.dnf*(1-spent)/(1-spent*ease.dnf));
race.step(10000);
assert(!race.result.dnf);

// The same physical wear that forces a DNF must be visible before
// choosing a pace. A completed repair works across large frames too.
for (const action of ["push","ease","repair"]) {
  const build = { ...starter, condition:{radiator:1} };
  const drive = dt => {
    const sim = start(build,sprint,.98);
    const choice = option(sim,action);
    assert.equal(choice.dnf,action==="repair" ? 0 : 1);
    assert(sim.act(action));
    for (let i=0; i<5000 && !sim.result; i++) sim.step(dt);
    assert(sim.result);
    assert.equal(sim.result.dnf,action!=="repair");
    if (action==="repair") {
      near(sim.result.time,choice.estimate);
      assert(sim.result.repaired && sim.result.condition.radiator > 1);
    }
    return sim.result;
  };
  const normal = drive(.05), skipped = drive(10000);
  near(normal.time,skipped.time);
  assert.deepEqual(normal.condition,skipped.condition);
}
console.log("Variable race calls, safe openers, pace estimates, remaining risk and pit stops passed.");

// Holding the same output on a less stressed engine reduces the chance
// of a failure. An intercooler also helps without costing wheel power.
const tuned = { ...starter, stockHp:250, hp:500, boost:2 };
const dryRisk = forecast(tuned, sprint).risk;
assert(dryRisk >= .10 && dryRisk < .20);
assert(forecast({ ...tuned, stockHp:500 }, sprint).risk < dryRisk);
assert(forecast({ ...tuned, cooling:1.2 }, sprint).risk < dryRisk);
assert(forecast(tuned, { ...sprint, weather:"heat" }).risk > dryRisk);

const hot = { ...tuned, hp:1800, weight:1400, cooling:1.01 };
const marathon = { id:"d6-9", district:6, mode:"endurance", hp:1270, level:0,
  weather:"heat", adaptive:{rank:9, form:0} };
function manageHeat(mode, plan, dt = 10000) {
  const event = { ...marathon, mode };
  const sim = start(hot, event, .87);
  const calls = [];
  while (sim.issue) {
    const push = option(sim, "push"), ease = option(sim, "ease");
    assert(push.stress > ease.stress && push.dnf > ease.dnf);
    const decision = plan[calls.length] === "E" ? ease : push;
    calls.push({push, ease});
    assert(sim.act(decision.id));
    for (let i=0; i<10000 && !sim.result && !sim.issue; i++) sim.step(dt);
    assert(sim.result || sim.issue);
    near(sim.stress, decision.stress);
    near(sim.unit === "s" ? sim.elapsed : sim.result.speed, decision.estimate);
  }
  assert(!sim.result.dnf);
  return { sim, calls };
}
const flat = manageHeat("endurance", "PPP");
const paced = manageHeat("endurance", "EPP");
const gentle = manageHeat("endurance", "EEE");
assert(flat.sim.limit < 1 && paced.sim.limit === 1);
assert(flat.calls[1].push.dnf > 2 * paced.calls[1].push.dnf);
assert(paced.sim.elapsed < flat.sim.elapsed && paced.sim.elapsed < gentle.sim.elapsed);
assert(flat.sim.result.details.some(([label]) => label === "Overheating"));
assert(!paced.sim.result.details.some(([label]) => label === "Overheating"));
assert(flat.sim.result.condition.radiator < paced.sim.result.condition.radiator);
const stepped = manageHeat("endurance", "PPP", .05);
near(stepped.sim.elapsed, flat.sim.elapsed);
assert.deepEqual(stepped.sim.result.condition, flat.sim.result.condition);
const trapped = manageHeat("trap", "P"), lifted = manageHeat("trap", "E");
assert(trapped.sim.result.speed < lifted.sim.result.speed);
assert.match(trapped.calls[0].push.hint, /power limit/);
assert.match(lifted.calls[0].ease.hint, /\+\d+ mph/);

// Blipping the lift button cannot clear an existing protection cut.
const capped = start(hot, marathon, .87);
assert(capped.act("push"));
capped.step(10000);
assert(capped.act("push"));
while (!capped.issue && capped.limit === 1) capped.step(.05);
assert(capped.limit < 1 && !capped.issue);
assert(capped.act("safe") && capped.act("full") && capped.power < 1);
assert(capped.act("safe"));
while (!capped.result && capped.limit < 1) {
  if (capped.issue) assert(capped.act("ease"));
  capped.step(.05);
}
assert(capped.stress <= .70 && capped.limit === 1);
console.log("Thermal protection, lift timing, stress recovery and full-power risk passed.");
