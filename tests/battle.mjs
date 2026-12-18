import assert from "node:assert/strict";
import { pickGift, leader, rivalDriver, sponsorOutcome, limiterSeconds, shutdownTime, limitWarning } from "../battle.js";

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
assert.equal(limiterSeconds(5,.1,false,1),0);
assert.equal(limiterSeconds(5,.1,true,.91),0);
assert.equal(limiterSeconds(2.9,.1,true,.943),limitWarning);
assert.equal(limiterSeconds(7.75,.25,true,1),shutdownTime);
console.log("10% theft and continuous limiter thresholds passed");
