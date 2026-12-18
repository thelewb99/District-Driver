import assert from "node:assert/strict";
import { pickGift, leader, rivalDriver, sponsorOutcome, complaintLevel, noiseWarning, noiseDanger, redlineFraction } from "../battle.js";

const stock = { parts: { x:0 }, owned:{ x:[0] } };
const prices = [0,200,500,1000,4200];
const shop = [["x","Part","body",["Standard","A","B","C","D"], prices]];
const hist = [0,0,0,0,0];
for (let i = 0; i < 10000; i++) {
  const part = pickGift(shop, stock, (i + 0.5)/10000);
  hist[part?.value ?? 0]++;
}
assert.deepEqual(hist, [5875,3500,500,100,25]);
for (const [roll,cost] of [[0,200],[0.35,500],[0.40,1000],[0.41,4200],[0.4125,undefined]])
  assert.equal(pickGift(shop, stock, roll)?.cost, cost);
assert.equal(pickGift(shop, {parts:{x:1}, owned:{x:[0]}}, 0), null);
assert.equal(pickGift(shop, {parts:{x:0}, owned:{x:[0,1]}}, 0), null);
assert.equal(pickGift(shop, stock, 0.99999), null);
assert.equal(pickGift([], stock, 0), null);
assert.deepEqual(stock.owned.x,[0]);
assert.equal(leader([17,22,15]),1);
assert.equal(leader([22,22,15]),-1);
assert.equal(leader([20,21,23]),2);
assert.equal(leader([26,11,15]),0);

for (const side of [0,1]) {
  const car = {id:side?"tt":"350z",mods:{system:1,engine:3}};
  let reference;
  for (const hz of [15,30,60,120]) {
    const rival = rivalDriver(car, side, 150);
    const start = rival.points;
    let lifts = 0, top = 0;
    function tick(judging) {
      rival.advance(1/hz, judging, () => lifts++);
      top = Math.max(top,rival.drive.rpm);
      assert(rival.points <= 150);
    }
    for (let i=0;i<hz*8;i++) tick(true);
    assert(top > 0.96*rival.spec.limit && lifts >= 3);
    assert(rival.points > start && rival.points < 150);
    reference ??= [rival.points,rival.drive.rpm,lifts];
    assert.deepEqual([rival.points,rival.drive.rpm,lifts],reference);
    for (let i=0;i<hz*12;i++) tick(false);
    assert.equal(rival.points,reference[0]);
    assert(lifts > reference[2]);
    for (let i=0;i<hz*30;i++) tick(true);
    assert.equal(rival.points,150);
  }
}
console.log("10,000 tickets, price boundaries, eligibility, ties, rival RPM and scores passed");

const gift = pickGift(shop, stock, .20);
let losses = 0;
for (let i=0;i<10000;i++){
  const result=sponsorOutcome(gift,false,()=>i/10000);
  if (result.stolen) losses++;
  assert.equal(result.reward,i<1000 ? null : gift);
}
assert.equal(losses,1000);
assert.deepEqual(sponsorOutcome(null,false,()=>assert.fail()),{stolen:false,reward:null});
assert.equal(sponsorOutcome(gift,"18").reward,gift);
assert.equal(sponsorOutcome(gift,"theft").reward,null);
assert.equal(redlineFraction, .94);
assert.equal(noiseWarning, 50);
assert.equal(noiseDanger, 80);
for (const hz of [4, 15, 30, 60, 120]) {
  let noise = 0;
  for (let i=1; i<=3*hz; i++) {
    noise = complaintLevel(noise,1/hz,true);
    if(i===hz || i===2*hz) assert(Math.abs(noise - (40 + 20*i/hz)) < 1e-7);
    if(i<3*hz) assert(noise < 100);
  }
  assert.equal(noise,100);
}
assert.equal(complaintLevel(0,1,false),0);
assert.equal(complaintLevel(0,3.1,true),100);
assert.equal(complaintLevel(60,5,false),0);
assert.equal(complaintLevel(30,10,false),0);
const lifted = complaintLevel(complaintLevel(0,1,true),.25,false);
assert.equal(lifted,57);
assert(complaintLevel(lifted,.5,true)>noiseWarning);
let repeated = 0;
for(let i=0;i<5;i++){
  repeated = complaintLevel(repeated,.8,true);
  if (repeated===100) break;
  repeated = complaintLevel(repeated,.2,false);
}
assert.equal(repeated,100);
console.log("10% theft, cumulative complaints, cooling and 3s shutdown at 4–120 Hz passed");
