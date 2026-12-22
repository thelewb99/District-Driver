import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { retired, starters } from "../roster.js";
import { systems } from "../exhaust.js";
import { headers } from "../headers.js";
import { canRace, careerProgress, careerRequired, dragPrize, dragWins, recordDragWin, nextDrag, rivalTime } from "../drag.js";
import { advance, drivetrain, ladderShiftTuning, launchGrade, rivalBuild, shift, shiftGrade, shiftTarget, showShiftFrame, stage, step } from "../physics.js";

const records = { fake: {wins:1}, "d0-0": {wins:0}, "d0-1":{attempts:3} };
const state = { tier: 0, wins: 500, city: { wins: 0, xp: 50000, records } };
assert.equal(careerProgress(state.city), 0);
assert(canRace(state, 0) && !canRace(state, 1));
assert(!canRace(state, 1.5) && !canRace(state, -1) && !canRace(state, 12));
state.tier = 1;
assert(!canRace(state, 1));
assert.match(nextDrag(state, {win:true}), /Go to Career/);
assert.match(nextDrag(state, {win:false}), /TRY AGAIN/);
assert(canRace(state, 0) && canRace(state, 1, true));
for (let i = 0; i <= 18; ++i) {
  for (const [n, wins] of careerRequired.entries()) {
    state.tier = n;
    assert.equal(canRace(state, n), i >= wins);
    if (n > 0) assert(canRace(state, n-1));
    assert(!canRace(state, n+1));
  }
  records["d" + Math.floor(i/10) + "-" + i%10] = { wins: 99 };
  assert.equal(careerProgress(state.city), i + 1);
}
assert.equal(careerProgress({bosses: {0:true, 1:true}, records: {"d1-boss":{wins:4}}}), 2);
for (let i=0;i<12;i++) assert(canRace({tier:12},i), "Existing ladder replay " + i);

const rivals = ["tt","challenger","e46","mustang","350z","camaro","rs3","m3","r33","trackhawk","m3touring","temerario"];
const stock = [200,250,231,225,276,505,401,414,280,707,503,907];
// Both pages must show the same field and only invite current models to C2.
assert.equal(new Set(rivals).size, 12);
assert(rivals.every((id, i) => !retired.has(id) && stock[i] >= 200));
for (const file of ["index.html", "meet-test.html"]) {
  const html = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const ids = html.match(/const opponentsById = (\[[^\]]+\])/)[1];
  assert.deepEqual(JSON.parse(ids.replace(/,\s*\]/, "]")), rivals, file);
  const guests = JSON.parse(html.match(/const ids=(\[[^\]]+\])\.filter\(id=>id!==S.carId/)[1]);
  assert(new Set(guests).size >= 3 && guests.every(id => starters.includes(id)), file);
}
const targets = rivals.map((id, i) => rivalTime(i,id,stock[i],"driver"));
for (const [i, id] of rivals.entries()) {
  const normal = rivalTime(i, id, stock[i]);
  const hard = rivalTime(i, id, stock[i], "hard");
  assert(normal > hard && hard > targets[i], "Successively faster targets for " + id);
  assert.equal(normal, rivalTime(i, id, stock[i], "normal"));
  if (i > 0 && i !== 8) for (const difficulty of ["normal", "hard"]) {
    assert(rivalTime(i,id,stock[i],difficulty) < rivalTime(i-1,rivals[i-1],stock[i-1],difficulty));
  }
  const [easy, mid, pro] = ["normal", "hard", "driver"].map(level=>ladderShiftTuning(i,level));
  assert(easy.rate < mid.rate && mid.rate < pro.rate);
  assert(easy.greenHalf > mid.greenHalf && mid.greenHalf > pro.greenHalf);
  assert(easy.limiterGrace > mid.limiterGrace && mid.limiterGrace > pro.limiterGrace);
}
let save = {tier:0, city:{records:{}}};
assert.equal(dragPrize(save, 0, 425, "normal").payout,425);
assert.equal(dragPrize(save, 0, 425, "driver").payout,743);
recordDragWin(save, 0, "driver");
save = JSON.parse(JSON.stringify(save));
assert.equal(dragWins(save,0),4);
assert.equal(dragPrize(save,0,425,"driver").payout,74);
assert.equal(dragPrize(save,0,425,"normal").payout,425);
recordDragWin(save,0,"normal");
assert.deepEqual(dragPrize(save,0,425,"hard"),{replay:false,bonus:212,payout:785});
recordDragWin(save,0,"hard");
assert.equal(dragWins(save,0),7);
assert.deepEqual(dragPrize(save,0,425,"hard"),{replay:true,bonus:0,payout:57});
assert.equal(save.tier,1);
assert(!canRace(save,1));
assert.equal(careerProgress(save.city),0);
assert.equal(dragWins({tier:1},0),1);
assert.equal(dragWins({tier:1},1),0);
const previousTargets = [15.447, 14.550, 13.704, 13.000, 12.339, 11.852, 11.422, 10.918, 16.651, 15.953, 15.278, 14.616];
for (const [i, target] of targets.entries())
  assert(target + .30 < previousTargets[i], "Faster rival for " + rivals[i]);
for (let i=1; i<12; ++i) if (i!==8) assert(targets[i] < targets[i-1]);

// Run the player's actual clutch and shift window against each rival with
// matching hardware. A precise 125 ms launch and clean shifts must be enough
// for every build. Leaving every shift to the safety override must lose.
function playerTime(i, id, hp, mods, grade, reaction = .125, level = "driver") {
  const d = drivetrain(id, hp, mods);
  const timing = ladderShiftTuning(i,level), split = i < 8 ? "quarter" : "half";
  d.shiftRate = timing.rate;
  d.perfectStart = launchGrade(reaction) === "Perfect";
  stage(d, 4);
  while (!d.times[split] && d.clock < 45) {
    if (d.progress >= 100 || d.over >= timing.limiterGrace) shift(d, "red", true, true);
    else if (d.progress >= { green: shiftTarget - timing.greenHalf, amber: 66, red: 54, missed: Infinity }[grade]) {
      const actual = shiftGrade(d.progress, timing);
      assert.equal(actual, grade, id + " at " + d.progress);
      shift(d, actual);
    }
    advance(d);
  }
  return d.times[split] + reaction;
}
for (const [i, id] of rivals.entries()) {
  const {mods} = rivalBuild(i, id, stock[i], "driver");
  const drive = grade => playerTime(i, id, stock[i], mods, grade);
  const clean = drive("green"), good = drive("amber"), bad = drive("red"), missed = drive("missed");
  assert(clean < targets[i] && missed > targets[i], "Timing matters for " + id);
  if (i >= 8) assert(good > targets[i], "Early amber shifts lose a matched Driver half-mile on " + id);
  assert(clean < good && good < bad && bad < missed, "Distinct shift grades for " + id);
  assert(bad - clean > .25, "Bad shifts cost acceleration on " + id);
}
// Retired starters can still enter on saves that already own them.
const entrants = { e46:231, mustang:225, "350z":276, camaro:505, challenger:250, tt:200,
  celica:189, mini:178, escort:105 };
assert(starters.every(id => id in entrants));
const rookie = (id, level) => rivalTime(0,rivals[0],stock[0],level,id);
for (const [id, hp] of Object.entries(entrants))
  assert(playerTime(0, id, hp, {}, "missed", 0) > rookie(id, "driver"), "Hands-off " + id);
assert(playerTime(0, "350z", 276, {}, "green") < targets[0]);
assert(playerTime(0, "350z", 276, {}, "red") > targets[0]);
assert(playerTime(0, "tt", 200, {}, "green", .125, "normal") < rookie("tt", "normal"));
assert(playerTime(0, "tt", 200, {}, "green", .275, "driver") > rookie("tt", "driver"));

// Regression for Lew's maxed Trackhawk sweep: simulate actual shifts and
// all available legacy speed hardware, rather than an arbitrary HP gate.
// A budget competition build is not a shortcut into the late Driver ladder;
// a full race Jeep remains useful but cannot beat the two lightest fast
// half-mile entries. More than one properly tuned AWD alternative can clear.
const trackBuild = (id, compressor, engine) => {
  const m = { engine, compressor, turbo:6, gearbox:6, tyres:5, clutch:3,
    weight:3, nitrous:3, launch:2, differential:3, intake:2, ecu:3,
    intercooler:3, fuel:3, suspension:7 };
  m.system = systems(id,m).reduce((best,s,i,a)=>s.gain>a[best].gain?i:best,0);
  m.manifold = headers(id,m).reduce((best,h,i,a)=>h.grade>a[best].grade?i:best,0);
  return m;
};
for (const compressor of [1,2]) {
  for (const engine of [6,7]) {
    const m = trackBuild("trackhawk",compressor,engine);
    assert(playerTime(8,"trackhawk",707,m,"green") > targets[8], "Budget or Pro Trackhawk no longer sweeps the Driver half-mile");
  }
  const maxed = trackBuild("trackhawk",compressor,8);
  assert(playerTime(9,"trackhawk",707,maxed,"green") < targets[9], "An Unlimited Jeep can still compete");
  for (const i of [10,11])
    assert(playerTime(i,"trackhawk",707,maxed,"green") > targets[i], "Even the old full-spec Jeep loses late Driver " + i);
}
for (const [id,hp] of [["temerario",907],["m3touring",503],["r33",280],["rs3",401]]) {
  const mods={...trackBuild(id,1,8),intake:5,carbonPanels:3,rods:3,block:3,crank:3,valvetrain:3};
  assert(playerTime(11,id,hp,mods,"green") < targets[11], "Final Driver remains achievable in " + id);
  assert(playerTime(11,id,hp,mods,"amber") > targets[11], "Final Driver demands precision in " + id);
}
// Releasing this tune never revokes a driver's old medal/prize history.
const legacy = {tier:12,city:{dragLevels:{8:4,9:7,10:4,11:1}}};
assert.deepEqual([8,9,10,11].map(i=>dragWins(legacy,i)),[4,7,4,1]);
assert(dragPrize(legacy,9,2315,"driver").replay && canRace(legacy,11));

// Verify actual perfect and near-miss grades at both edges of the visible
// window. The blue band is 60% narrower throughout the ladder.
for (const [level, help] of [["normal",1],["hard",.5],["driver",0]]) {
  let previous = Infinity;
  for (let i=0; i<12; i++) {
    const timing = ladderShiftTuning(i, level);
    const {greenHalf, amberHalf, rate} = timing;
    const oldHalf = 6.5 + 3.5 * help - i * .20;
    assert(Math.abs(greenHalf / oldHalf - .40) < 1e-9);
    for (const side of [-1,1]) {
      const grade = offset => shiftGrade(shiftTarget + side * offset, timing);
      assert.equal(grade(greenHalf), "green");
      assert.equal(grade(greenHalf + .01), "amber");
      assert.equal(grade(oldHalf), "amber");
      assert.equal(grade(amberHalf), "amber");
      assert.equal(grade(amberHalf + .01), "red");
    }
    // Same car and ideal RPM. At 120 Hz the shortest blue window takes
    // just two simulation ticks. Check the displayed window separately.
    const d = drivetrain("350z", 276);
    if (level === "driver") assert(rate > 1 + i * .10 + Math.max(0, i - 3) * .05);
    d.shiftRate = rate;
    stage(d,4);
    let visible = 0, green = 0;
    while (d.progress <= shiftTarget + greenHalf && d.clock < 8) {
      advance(d);
      if (d.progress > 0 && d.progress <= shiftTarget + greenHalf) visible += step;
      if (shiftGrade(d.progress, timing) === "green") green += step;
    }
    assert(green >= 2 * step && visible < previous && visible > .38);
    if (level === "driver") {
      if (i === 0) assert(visible > 1.05 && green <= .075);
      if (i === 11) assert(visible < .41 && green <= .025);
    }
    previous = visible;
  }
}

// Test the frame rescue used by the live controls. Every upshift must
// leave at least one visible opportunity, even with an 80 ms frame.
for (const fps of [12.5, 30, 60]) {
  for (const [i, id] of rivals.entries()) {
    const {mods} = rivalBuild(i, id, stock[i], "driver");
    const d = drivetrain(id, stock[i], mods);
    const timing = ladderShiftTuning(i, "driver");
    const split = i < 8 ? "quarter" : "half";
    d.shiftRate = timing.rate;
    d.perfectStart = true;
    stage(d,4);
    let budget = 0;
    while (!d.times[split] && d.clock < 45) {
      const previous = d.progress;
      budget += 1 / fps;
      while (budget >= step) {
        budget -= step;
        if (d.gear < d.ratios.length) {
          assert(d.progress < 100 && d.over < timing.limiterGrace, "Skipped blue band " + id);
        }
        advance(d);
        if (d.times[split] || showShiftFrame(previous, d, timing)) break;
      }
      const grade = shiftGrade(d.progress, timing);
      if (grade === "green") shift(d, grade);
    }
    assert(d.times[split] && d.times[split] + .125 < targets[i], id + " at " + fps + " fps");
  }
}


// The factory bracket must allow a clean Normal run, require the player
// to shift, and keep the next rival ahead on every difficulty.
for (const [id,hp] of Object.entries(entrants)) {
  const opening = rookie(id, "normal");
  assert(playerTime(0,id,hp,{},"green",.125,"normal") < opening, id);
  assert(playerTime(0,id,hp,{},"missed",.275,"normal") > opening, id);
  for (const level of ["normal","hard","driver"]) {
    let last;
    for (let i=0;i<8;i++) {
      const time = rivalTime(i,rivals[i],stock[i],level,id);
      if (i > 0) {
        const gain = last - time;
        assert(gain > .2 && gain < 1.1, id + " " + level + " step " + i + " = " + gain);
      }
      if (i === 7) assert.equal(time, rivalTime(i,rivals[i],stock[i],level), "Shared Nitro field");
      last = time;
    }
  }
  // A Ã‚Â£1,060 starter build and a Good launch with amber shifts should
  // reach Sidewinder on Normal without carrying the player past Torque.
  const parts = { engine:1, turbo:1, tyres:1, gearbox:1 };
  const good = i => playerTime(i,id,hp,parts,"amber",.275,"normal");
  const target = i => rivalTime(i,rivals[i],stock[i],"normal",id);
  assert(good(1) < target(1), id + " should beat Sidewinder with street parts");
  assert(good(3) > target(3), id + " should need better shifts or parts for Torque");
}
console.log("Drag and C2 rosters, unlocks, matched rivals, starter upgrades, shift penalties and 12.5/30/60 fps passed.");
