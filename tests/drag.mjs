import assert from "node:assert/strict";
import { canRace, careerProgress, careerRequired, nextDrag, rivalTime } from "../drag.js";
import { advance, drivetrain, ladderShiftTuning, stage, step } from "../physics.js";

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

const rivals = ["celica","mini","e46","mustang","350z","camaro","challenger","m3","r33","corvette","alpine","vantage"];
const stock = [189,178,231,225,276,505,250,414,280,430,252,380];
const targets = rivals.map((id, i) => rivalTime(i,id,stock[i]));
assert(targets[0] < 15.55 && targets[7] < 11 && targets[11] < 14.7);
for (let i=1; i<12; ++i) if (i!==8) assert(targets[i] < targets[i-1]);

// Same car and same shift point. Measure actual seconds of needle travel.
let previous = Infinity;
for (let i=0; i<12; i++) {
  const d = drivetrain("350z", 276);
  const {rate, greenHalf} = ladderShiftTuning(i);
  d.shiftRate = rate;
  stage(d,4);
  let visible = 0, green = 0;
  while (d.progress <= 76+greenHalf && d.clock < 8) {
    advance(d);
    if (d.progress > 0) visible += step;
    if (Math.abs(d.progress-76) <= greenHalf) green += step;
  }
  assert(green >= 1/30 && visible < previous && visible > .4);
  if (i === 0) assert(visible > 1.1);
  if (i === 11) assert(visible < .55);
  previous = visible;
}
console.log("Drag unlocks, legacy replays, rival targets and 12 increasing shift speeds passed.");
