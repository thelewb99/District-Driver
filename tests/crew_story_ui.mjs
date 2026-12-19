import assert from "node:assert/strict";
import { crewStoryScreen } from "../crew_story.js";
// Small DOM contract test. Physical iPhone and cinematic rendering are separate.
class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.handlers = {};
    this.dataset = {};
    this.textContent = "";
    this.attributes = {};
  }
  append(child) { this.children.push(child); child.parent = this; }
  replaceChildren() { for (const c of this.children) c.parent = null; this.children = []; }
  addEventListener(name,f) { this.handlers[name] = f; }
  setAttribute(name,value) { this.attributes[name] = value; }
  focus() {}
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
}
globalThis.document = { createElement(tag) { return new Element(tag); }, hidden:false };
globalThis.matchMedia = () => ({ matches:true });
const host = new Element("main");
const find = (el, label) => {
  if (el.tagName === "button" && el.textContent.startsWith(label)) return el;
  for (const c of el.children) { const b = find(c, label); if (b) return b; }
};
const fire = (label) => {
  const b = find(host, label);
  assert.ok(b, "missing " + label);
  b.handlers.click();
};
let calls = 0, exited = 0, visuals = 0, cleaned = 0;
const ctx = { city: { records: { "d0-0": { wins:1 } } }, S: { cash:100 }, save() { calls++; return true; } };
const stop = crewStoryScreen(host, ctx, { id:"invitation", onClose:() => exited++, visual() { visuals++; return () => cleaned++; } });
assert.equal(visuals,1);
fire("Next shot");
assert.equal(visuals,2);
assert.equal(cleaned,1);
fire("Skip scene");
assert.equal(cleaned,2);
assert.equal(calls,0, "skip must not claim a chapter");
fire("Back to career");
assert.equal(exited,1);
assert.equal(calls,0);
fire("Take the shakedown key");
assert.equal(calls,1);
assert.equal(ctx.S.cash,100);
fire("Back to crew files");
fire("Replay scene");
fire("Skip scene");
assert.equal(find(host,"Take the shakedown key"),undefined);
assert.equal(calls,1);
stop();
assert.equal(host.children.length,0);
assert.equal(visuals,cleaned);
console.log("Passed subtitle/shot transitions, skip and exit without claim, replay without reward button, and cleanup.");
