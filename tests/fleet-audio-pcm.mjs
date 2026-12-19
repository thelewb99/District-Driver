import assert from "node:assert/strict";
import { FLEET } from "../fleet-profiles.js";
import { recipe } from "../fleet-dsp.js";
const layers = new Set();
for (const [id, profile] of Object.entries(FLEET)) {
  const pcm = recipe(profile);
  assert.equal(pcm.length, 3);
  for (const [i, layer] of pcm.entries()) {
    let peak=0, power=0, dc=0, jump=Math.abs(layer[0]-layer.at(-1));
    for (const [j,x] of layer.entries()) {
      assert(Number.isFinite(x), id + " nonfinite pulse");
      peak=Math.max(peak,Math.abs(x));power+=x*x;dc+=x;
      if(j)jump=Math.max(jump,Math.abs(x-layer[j-1]));
    }
    assert(peak>.02 && peak<1 && Math.sqrt(power/layer.length)>.003, id + " silent pressure layer " + i);
    assert(Math.abs(dc/layer.length)<.0001 && jump<.25, id + " pressure loop seam " + i);
    const signature = Array.from(layer.slice(0,200)).map(x=>x.toFixed(5)).join(",");
    assert(!layers.has(signature), id + " duplicate pressure source " + i);
    layers.add(signature);
  }
}
console.log(layers.size + " original pulse layers passed finite, level, variation, DC and loop-seam checks.");
