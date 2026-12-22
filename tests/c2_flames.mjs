import assert from "node:assert/strict";
import { automaticFlames, flameControls, fuelLevel } from "../fuel.js";

function setup({hasKit = true, fuelPct = 100} = {}) {
  const car = {parts: {flameKit: hasKit ? 1 : 0}, fuelPct, cash: 1800};
  let saves=0, bursts=0;
  const control = flameControls(car, () => saves++);
  const fire = automaticFlames({hasKit:control.flameKit, ...control, onBurst: () => bursts++});
  return {car, fire, get saves() {return saves;}, get bursts() {return bursts;}};
}
let c=setup({hasKit:false});
assert(!c.fire.available && !c.fire.setEnabled(true));
c.fire.advance(2,true);
assert.equal(fuelLevel(c.car),100);
assert.equal(c.bursts,0);

c=setup();
assert(c.fire.available && !c.fire.enabled);
c.fire.advance(2,true);
assert.equal(fuelLevel(c.car),100);
assert(c.fire.setEnabled(true));
c.fire.advance(1,false);
assert.equal(c.fire.remaining,0);
assert.equal(fuelLevel(c.car),100);
c.fire.advance(.1,true);
assert.equal(c.fire.remaining,.55);
assert.equal(fuelLevel(c.car),90);
assert.equal(c.saves,1);
assert.equal(c.bursts,1);
c.fire.advance(.55,true);
assert(c.fire.remaining<1e-8);
assert.equal(fuelLevel(c.car),90); // No pre-charge at exact boundary.
c.fire.advance(.001,true);
assert.equal(fuelLevel(c.car),80);
c.fire.setEnabled(false);
assert.equal(c.fire.remaining,0);
c.fire.advance(1,true);
assert.equal(fuelLevel(c.car),80);
c.fire.setEnabled(true);
c.fire.advance(.1,true);
c.fire.stop();
assert.equal(c.fire.remaining,0);
assert(c.fire.enabled);
c.fire.advance(.4,false);
assert.equal(fuelLevel(c.car),70);

// Genuine engine redline time at 15–120Hz spends the same fuel and emits
// the same number of pulses, with each one saved exactly once.
for(const hz of [15,30,60,120]){
  const s=setup();
  s.fire.setEnabled(true);
  for(let i=0;i<hz*3;i++)s.fire.advance(1/hz,true);
  assert.equal(fuelLevel(s.car),50);
  assert.equal(s.saves,5);
  assert.equal(s.bursts,5);
  assert(Math.abs(s.fire.remaining-.25)<1e-8);
}

// The last paid pulse can finish, then the switch disarms and no extra
// fuel or cash is debited even if the limiter is held.
c=setup({fuelPct:10});
assert(c.fire.setEnabled(true));
c.fire.advance(.1,true);
assert(c.fire.remaining>.5 && c.fire.available);
assert.equal(fuelLevel(c.car),0);
c.fire.advance(.6,true);
assert(!c.fire.available && !c.fire.enabled && !c.fire.remaining);
assert.equal(c.saves,1);
assert.equal(c.bursts,1);
assert.equal(c.car.cash,1800);
assert(!c.fire.setEnabled(true));
c.fire.advance(10,true);
assert.equal(c.saves,1);
console.log("Automatic redline flames: safe off/idle, limiter only, release, frame-rate fairness, final pulse and fuel persistence passed.");
