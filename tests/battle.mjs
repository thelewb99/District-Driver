import assert from "node:assert/strict";
import { pickGift, rivalDriver, sponsorChance, sponsorTicket, sponsorOutcome, complaintLevel, complaintLimit, redlineFraction } from "../battle.js";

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
// A quiet visit never grants a part, including on the luckiest possible draw.
for (const points of [undefined, NaN, -1, 0]) {
  assert.equal(sponsorChance(points, 125, 5000), 0);
  assert.equal(pickGift(shop, stock, sponsorTicket(0, points, 125, 5000)), null);
}
for (const [style, total] of [[0, 0], [125, 0], [0, 1000], [125, 1000]]) {
  for (let p = 1; p <= 100; p++) {
    const chance = sponsorChance(p, style, total);
    assert(chance > sponsorChance(p - 1, style, total));
    assert(chance <= .4125);
    assert(pickGift(shop, stock, sponsorTicket(chance - 1e-8, p, style, total)));
    assert.equal(pickGift(shop, stock, sponsorTicket(chance, p, style, total)), null);
  }
  assert.equal(sponsorChance(100, style, total), .4125);
}
assert.equal(sponsorChance(50), .4125 / 2);
assert(sponsorChance(50, 125) > sponsorChance(50));
assert(sponsorChance(50, 0, 1000) > sponsorChance(50));
assert.equal(sponsorChance(50, 1000, 10000), sponsorChance(50, 125, 1000));
assert.equal(sponsorChance(101, 999, 10000), .4125);

// Compare all four bands at half and full attention, including the rarest.
for (const pts of [50, 100]) {
  const counts = [0,0,0,0,0];
  for (let i = 0; i < 20000; i++) {
    const ticket = sponsorTicket((i + .5) / 20000, pts);
    const part = pickGift(shop, stock, ticket);
    counts[part?.value ?? 0]++;
  }
  assert.deepEqual(counts, pts === 50
    ? [15875,3500,500,100,25] : [11750,7000,1000,200,50]);
}

for (const side of [0,1]) {
  const car = {id:side?"tt":"350z",mods:{system:1,engine:3}};
  let reference;
  for (const hz of [15,30,60,120]) {
    const rival = rivalDriver(car, side);
    assert(!("points" in rival || "target" in rival));
    let lifts = 0, top = 0;
    function tick() {
      rival.advance(1/hz, () => lifts++);
      top = Math.max(top,rival.drive.rpm);
    }
    for (let i=0;i<hz*8;i++) tick();
    assert(top > 0.96*rival.spec.limit && lifts >= 3);
    reference ??= [rival.drive.rpm,lifts];
    assert.deepEqual([rival.drive.rpm,lifts],reference);
    for (let i=0;i<hz*12;i++) tick();
    assert(lifts > reference[1]);
  }
}
console.log("50,000 tickets, price bands, idle visits, sponsor odds and ambient revs passed");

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
assert.equal(complaintLimit, 12);
for (const hz of [4, 15, 30, 60, 120]) {
  let noise = 0;
  // Nobody arrives during idle, regardless of the time spent at the meet.
  assert.equal(complaintLevel(0, 1e10, false), 0);
  for (let i=1; i<=complaintLimit*hz; i++) {
    noise = complaintLevel(noise, 1/hz, true);
    if (i < complaintLimit*hz) assert(noise < complaintLimit);
  }
  assert.equal(noise, complaintLimit);
}
assert.equal(complaintLevel(0, 0, true), 0);
assert.equal(complaintLevel(8, 1.25, false), 5.5);
assert.equal(complaintLevel(9, 1e10, false), 0);
let repeated = 0;
for (let i=0; i<100; i++) {
  repeated = complaintLevel(repeated, 3, true);
  repeated = complaintLevel(repeated, 2, false);
}
assert.equal(repeated, 0);
const lifted = complaintLevel(complaintLevel(0, 9, true), .25, false);
assert.equal(complaintLevel(lifted, 3, true), 11.5);
assert.equal(complaintLevel(lifted, 3.5, true), complaintLimit);
console.log("10% theft, safe idle, sustained complaints and quiet recovery at 4–120 Hz passed");
