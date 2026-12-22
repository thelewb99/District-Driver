// Upgrade choices must have concrete effects and leave old purchases valid.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { drivetrain, ratedPower, donorPower } from "../physics.js";
import { compatibleParts, newParts } from "../custom.js";
import { inductionFor } from "../exhaust.js";
import { stats, workOrder, standardSetup } from "../engineering.js";
import { partLock } from "../progression.js";
import { forecast } from "../modes.js";
import { eventsFor } from "../world.js";
const id="trackhawk", stock=707, hp=m=>ratedPower(id,stock,m), empty={};
const parts={};
const ctx={S:{carId:id,cash:1000000,parts},city:{unlocked:4,fleet:{[id]:{setup:{camber:-3,height:-20,split:70}}}},
  getCar:()=>[id,"USA","Jeep Grand Cherokee Trackhawk","2018",stock],
  base:()=>drivetrain(id,stock,ctx.S.parts),build:()=>({parts:ctx.S.parts}),money:String,save(){}};
const before=stats(ctx);
assert.deepEqual(before.setup,standardSetup,"legacy manual values no longer overwrite purchased hardware");
assert.equal(hp({intake:1}),Math.round(stock*1.035));
assert.equal(hp({intake:2}),Math.round(stock*1.07));
for(let grade=1;grade<=5;grade++)assert(hp({intake:grade})>hp({intake:grade-1}),"each air intake adds increasing flow");
const names=readFileSync(new URL("../index.html",import.meta.url),"utf8");
assert.match(names,/Sealed carbon intake.*Competition carbon ram-air/);
for(const key of ["rods","crank","block","valvetrain","carbonPanels"]){
 const p=newParts(id).find(p=>p[0]===key); assert(p && p[3].length===4);
 assert(p[4].slice(1).every((n,i)=>n>p[4][i]),"ascending prices");
 assert(partLock({unlocked:0},key,3));
 assert.equal(partLock({unlocked:7},key,3),"");
 assert.equal(compatibleParts(id,{[key]:3})[key],3);
}
assert.equal(hp({suspension:5}),stock);
assert(stats({...ctx,build:()=>({parts:{suspension:5}})}).handling>before.handling);
assert(stats({...ctx,build:()=>({parts:{brakes:5}})}).braking>before.braking);
assert(stats({...ctx,build:()=>({parts:{tyres:4}})}).grip>before.grip);
assert.equal(hp({rods:3,block:3}),stock);
const forged=stats({...ctx,build:()=>({parts:{rods:3,block:3}})});
assert(forged.engineReliability>before.engineReliability && forged.reliability===before.reliability);
assert(hp({crank:3,valvetrain:3})>stock);
assert.equal(drivetrain(id,stock,{}).mass-drivetrain(id,stock,{carbonPanels:3}).mass,48);
assert.equal(hp({carbonPanels:3}),stock);
assert.equal(donorPower.red_eye,797);
assert.equal(donorPower.hellephant,1000);
assert(inductionFor(id,{swap:"red_eye"}).blower && inductionFor(id,{swap:"hellephant"}).blower);
const cash=ctx.S.cash;
assert(!workOrder(ctx,"swap-hellephant"),"late crate motor gated");
assert.equal(ctx.S.cash,cash,"locked swap doesn't charge");
assert(workOrder(ctx,"swap-red_eye"));
assert.equal(stats(ctx).hp,797);
assert(stats(ctx).blower);
ctx.city.unlocked=6;
assert(workOrder(ctx,"swap-hellephant"));
assert.equal(stats(ctx).hp,1000);
assert(stats(ctx).blower);
const paid=ctx.S.cash;
assert(workOrder(ctx,"stock"));
assert.equal(stats(ctx).hp,stock);
assert(workOrder(ctx,"swap-hellephant"));
assert.equal(ctx.S.cash,paid,"owned donor refit free");
console.log("PASS: real part effects, old intake ratings, reliability, suspension/brakes/tyres, carbon mass, lock gates, both HEMI donors & original free refits");
