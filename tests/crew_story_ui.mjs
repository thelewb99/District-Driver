import assert from "node:assert/strict";
import { crewStoryScreen, recordCrewWin, availableCrewChapter } from "../crew_story.js";

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.dataset = {};
    this.textContent = "";
    this.attributes = {};
  }
  append(el) { this.children.push(el); el.parent = this; }
  replaceChildren() { this.children = []; }
  addEventListener(key, handler) { this[key] = handler; }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus() {}
  remove() { this.parent.children = this.parent.children.filter(el => el !== this); }
  all() { return [this, ...this.children.flatMap(el => el.all())]; }
}
globalThis.document = { createElement: tag => new Element(tag) };
const host = new Element("main");
const labels = () => host.all().map(el => el.textContent).join(" ");
const button = label => host.all().find(el => el.tagName === "button" &&
  (el.textContent.startsWith(label) || el.attributes["aria-label"] === label));
function fire(label) {
  const el = button(label);
  assert.ok(el && !el.disabled, "missing or disabled " + label);
  el.click();
}
function win(city, n) {
  const id = "d" + Math.floor(n / 12) + "-" + n % 12;
  city.records[id] = { wins: 1 };
  city.wins++;
  recordCrewWin(city, { id });
}

for (const [name, id, response, result] of [
  ["Switchyard", "switchyard", "Send the receipts", "Three gangs signed"],
  ["Night Ferry", "ferry", "Ask Saff", "first entry slip"],
  ["Kingsgate", "kingsgate", "Pay the drivers", "Seventeen was the Celica"],
]) {
  let saves = 0, closed = 0, stop;
  const city = { records: {}, wins: 0, losses: 0, business: {} };
  const ctx = { city, save: () => { saves++; return true; }, space: () => 1 };
  function show() {
    stop?.();
    stop = crewStoryScreen(host, ctx, { onClose: () => closed++ });
    assert(!host.all().some(el => ["img", "video", "canvas"].includes(el.tagName)));
  }
  show();
  assert.match(labels(), /Kling/);
  assert.match(labels(), /25% off brakes/);
  assert.match(labels(), /Free R33/);
  assert.match(labels(), /15% more career/);
  fire("Stay independent");
  assert.equal(closed, 1);
  fire("View offer from " + name);
  fire("Back to offers");
  assert.equal(saves, 0);
  fire("View offer from " + name);
  const old = button("Join " + name);
  old.click();
  old.click();
  assert.equal(saves, 1, "stale offer cannot sign a second time");
  assert.equal(city.gangs.active, id);
  fire("Compare gangs");
  assert.equal(button("Go independent").disabled, true);
  fire("Open " + name);
  win(city, 0);
  assert.match(availableCrewChapter(city).title, /New message/);
  show();
  assert.equal(availableCrewChapter(city), null);
  for (let n = 1; n < 5; n++) win(city, n);
  show();
  assert.match(availableCrewChapter(city).title, /reply/);
  fire(response);
  assert.equal(button(response), undefined);
  assert.equal(availableCrewChapter(city), null);
  for (let n = 5; n < 24; n++) win(city, n);
  show();
  assert.ok(labels().includes(result));
  assert.ok(labels().includes("Earlier messages"));
  assert.equal(Boolean(button("Collect free Skyline")), id === "ferry");
  fire("Compare gangs");
  fire("Go independent");
  fire("Leave " + name);
  assert.equal(city.gangs.active, null);
  stop();
  assert.equal(host.children.length, 0);
}
console.log("Verified text-only gang offers, replies, alternate endings, independent route, re-entry and unread messages.");
