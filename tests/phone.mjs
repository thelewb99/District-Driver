import assert from "node:assert/strict";
import {
  isUnread,
  sponsors,
  sponsorRequirements,
  signDeal,
  sponsorPay,
  shows,
  judge,
  enterShow,
  useColours,
  phoneScreen,
  showsScreen,
  sponsorsScreen,
} from "../phone.js";

const upgrades =
  "tyres wheels engine intake turbo manifold fuel ecu nitrous rimSize suspension weight tint front rear hood skirts fenders headlights exhaust system brakes mirrors".split(
    " ",
  );
const make = (origin = "Japan") => {
  const car = ["car", origin, "Test car", "1998–2002", 155, 16000, 1];
  const S = {
    carId: "car",
    cash: 0,
    meets: 0,
    notoriety: 0,
    sponsorGifts: 0,
    parts: {},
    owned: { decal: [0] },
    paint: { body: "#ffffff" },
    finish: { body: "Gloss" },
    paintOwned: [],
    builds: {},
  };
  S.builds.car = { parts: S.parts };
  const city = {
    wins: 0,
    losses: 0,
    streak: 0,
    xp: 9000,
    earned: 0,
    unlocked: 0,
    records: {},
    bosses: {},
    inbox: [],
    fleet: { car: {} },
  };
  return {
    S,
    city,
    vehicles: [car],
    getCar: () => car,
    newBuild: () => ({ parts: {}, paint: { body: "#ffffff" } }),
    money: (n) => "£" + n,
    save() {
      this.saved = JSON.stringify({ S: this.S, city: this.city });
    },
    log(text, { quiet = false } = {}) {
      this.city.inbox.unshift({ at: Date.now(), text, quiet });
    },
    catalog: () =>
      upgrades.map((k) => [k, k, null, ["Stock", "Upgrade"], [0, 50]]),
  };
};
const win = { win: true },
  loss = { win: false };
const event = (id) => ({ id, name: "Event " + id });
const attempt = (ctx, id, r) => {
  const rec = (ctx.city.records[id] ??= { attempts: 0 });
  rec.attempts++;
  return sponsorPay(ctx, event(id), r);
};
assert.equal(sponsors.length, 9);
{
  const ctx = make();
  assert(isUnread({at: 15}, 10), "Legacy messages remain readable");
  assert(!isUnread({at: 9}, 10));
  assert(!isUnread({at: 15, quiet: true}, 10));
  assert.equal(attempt(ctx, "first", win), 0);
  ctx.S.parts.tyres = 1;
  assert(signDeal(ctx, "vector"));
  assert.equal(attempt(ctx, "second", win), 115);
  assert(ctx.city.inbox.every(row => !isUnread(row, 0)), "Routine receipts do not notify Driver");
  assert(ctx.city.inbox.some(row => row.text.includes("£115")), "The fee still appears in Bank");
  ctx.S.parts.tyres = 0;
  assert.equal(attempt(ctx, "third", win), 0);
  assert.equal(ctx.city.inbox.filter(row => isUnread(row, 0)).length, 1);
  assert.match(ctx.city.inbox[0].text, /Check your fitted part/);
}
{
  const ctx = make(), offer = sponsors[0];
  ctx.S.parts[offer.part] = 1;
  assert(signDeal(ctx, offer.id));
  assert.equal(attempt(ctx, "race-a", win), offer.pay);
  const deal = ctx.city.phone.contract;
  deal.unique.push("race-a", null);
  // Duplicate entries in an old contract must not trigger the variety bonus.
  assert.equal(attempt(ctx, "race-a", win), offer.pay);
  assert.deepEqual(deal.unique, ["race-a"]);
  assert.equal(attempt(ctx, "race-b", win), 2 * offer.pay);
  assert.equal(attempt(ctx, "race-c", win), offer.pay);
  assert.equal(ctx.city.phone.contract, null);
}
for (const parts of [{system:5, exhaust:0}, {system:0, exhaust:3}]) {
  const ctx = make();
  ctx.city.unlocked = 1;
  Object.assign(ctx.S.parts,parts);
  assert(signDeal(ctx,"tunnel"));
}
{
  const ctx = make();
  const arc = sponsors.find(o => o.id === "arc");
  ctx.S.parts.ecu = 1;
  ctx.city.records = {
    "d0-0": { wins: 2, levels: 3 },
    "d0-1": { wins: 1, levels: 4 },
  };
  assert.equal(sponsorRequirements(ctx.city, arc).length, 2);
  ctx.city.unlocked = 3;
  assert.deepEqual(sponsorRequirements(ctx.city, arc), ["Win the same event on Normal, Hard and Driver"]);
  assert(!signDeal(ctx, "arc"), "Clearing different events does not count as mastery");
  assert.equal(ctx.S.cash, 0);
  ctx.city.records["d0-0"] = { wins: 3, levels: 7 };
  assert(signDeal(ctx, "arc"));
  assert.equal(ctx.S.cash, arc.sign);
}
{
  // A contract from before district locks must finish and renew normally,
  // including after recovering a partially saved signing ledger.
  const ctx = make();
  ctx.S.parts.ecu = 1;
  ctx.city.phone = { contract: { id: "arc", left: 1, wins: 0 } };
  assert.equal(attempt(ctx, "legacy", win), 1500);
  assert.equal(ctx.city.phone.contract, null);
  assert(signDeal(ctx, "arc"));
  assert.equal(ctx.S.cash, 0);
  assert.equal(ctx.city.phone.sponsorIncome, 1500);
}
for (const o of sponsors) {
  const ctx = make(),
    { S, city } = ctx;
  city.records["d0-0"] = { wins: 3, levels: 7 };
  city.unlocked = o.district;
  assert(!signDeal(ctx, o.id));
  S.parts[o.part] = 1;
  if (o.district) {
    city.unlocked--;
    assert(!signDeal(ctx, o.id), o.name + " needs its district even with full XP and the right part");
    assert.equal(S.cash, 0);
    city.unlocked++;
  }
  if (o.xp) {
    city.xp = o.xp - 1;
    assert(!signDeal(ctx, o.id));
  }
  city.xp = o.xp;
  city.records.previous = { attempts: 1 };
  assert(signDeal(ctx, o.id));
  assert.equal(S.cash, o.sign);
  assert(!signDeal(ctx, o.id));
  assert(!useColours(ctx, o.id));
  assert.equal(sponsorPay(ctx, event("previous"), win), 0);
  assert.equal(attempt(ctx, "no-decal", loss), 0);
  assert.equal(S.parts.decal, undefined);
  S.parts[o.part] = 0;
  assert.equal(attempt(ctx, "no-part", win), 0);
  S.parts[o.part] = 1;
  for (let i = 0; i < o.rounds - 2; i++) {
    assert.equal(
      attempt(ctx, "run" + i, win),
      i === o.goal - 1 ? 2 * o.pay : o.pay,
    );
    assert.equal(sponsorPay(ctx, event("run" + i), win), 0);
  }
  assert.equal(city.phone.contract, null);
  assert.equal(city.phone.sponsorIncome, o.sign + (o.rounds - 1) * o.pay);
  assert(useColours(ctx, o.id));
  assert.equal(S.paint.body, o.body);
  assert.equal(
    S.cash,
    o.sign,
    "Only race settlement should pay the returned amount",
  );
  const restore = Object.assign(make(), JSON.parse(ctx.saved));
  assert(signDeal(restore, o.id));
  assert.equal(restore.S.cash, o.sign);
  assert.equal(attempt(restore, "loss", loss), 0);
  for (let i = 1; i < o.rounds; i++)
    assert.equal(attempt(restore, "job" + i, win), o.pay);
  assert.equal(restore.city.phone.contract, null);
}
{
  const ctx = make();
  ctx.S.parts.tyres = 1;
  assert(signDeal(ctx, "vector"));
  assert.equal(sponsorPay(ctx, event("bad"), win), 0);
  assert.equal(attempt(ctx, "bad", {}), 0);
  for (let i = 0; i < 4; i++)
    assert.equal(attempt(ctx, "same", win), sponsors[0].pay);
  assert(ctx.city.phone.completed.vector);
  assert(!ctx.city.phone.bonus.vector);
  assert.equal(attempt(ctx, "another", win), 0);
  assert.equal(ctx.city.phone.contract, null);
}

assert.equal(shows.length, 10);
for (const show of shows) {
  const ctx = make({ usa: "USA", euro: "France" }[show.id]),
    { S, city } = ctx;
  const initial = city.xp;
  assert(!enterShow(ctx, show.id));
  assert(!useColours(ctx, show.id));
  assert.equal(S.cash, 0);
  for (const k of upgrades) S.parts[k] = 1;
  if (show.id === "sleeper")
    for (const key of [
      "hood",
      "front",
      "rear",
      "skirts",
      "fenders",
    ])
      delete S.parts[key];
  city.fleet.car.used = { restored: true };
  S.paint = { body: "#abcdff", rim: "#abcdff", caliper: "#abcdff" };
  S.finish = { body: "Satin", rim: "Chrome" };
  const result = judge(ctx, show.id);
  assert.equal(result.breakdown.length, 9);
  assert(result.breakdown.every((x) => x >= 0 && x <= 10));
  assert(result.total <= 100 && result.total >= show.target, show.id);
  assert(enterShow(ctx, show.id), show.id);
  assert.equal(S.cash, show.cash);
  assert.equal(city.xp, initial + show.xp);
  assert.equal(city.phone.showIncome, show.cash);
  assert.equal(city.earned, show.cash);
  const restored = Object.assign(make(), JSON.parse(ctx.saved));
  assert(!enterShow(restored, show.id));
  assert.equal(restored.S.cash, show.cash);
  assert(useColours(restored, show.id) && useColours(restored, show.id));
  assert.equal(restored.S.paintOwned.length, 2);
  assert.equal(restored.S.paint.rim, show.rim);
  assert.equal(restored.S.finish.body, "Satin");
}
{
  const ctx = make();
  assert(!judge(ctx, "usa").eligible);
  assert(!judge(ctx, "restored").eligible);
  assert(!judge(ctx, "wide").eligible);
  assert(!judge(ctx, "engine").eligible);
  ctx.S.parts.engine = 1;
  ctx.catalog = () => [["engine", "Engine", null, [], [0, 1801]]];
  assert(!judge(ctx, "budget").eligible);
}
{
  const ctx = make();
  ctx.log('<img onerror="alert()">');
  ctx.city.streak = 5;
  attempt(ctx, "race", win);
  ctx.city.streak = 0;
  const host = {
    innerHTML: "",
    listeners: new Set(),
    querySelector: () => null,
    addEventListener(_, f) {
      this.listeners.add(f);
    },
    removeEventListener(_, f) {
      this.listeners.delete(f);
    },
  };
  for (const [screen, key] of [
    [phoneScreen],
    [phoneScreen, "stats"],
    [phoneScreen, "messages"],
    [phoneScreen, "bank"],
    [phoneScreen, "rewards"],
    [phoneScreen, "parts"],
    [phoneScreen, "achievements"],
    [showsScreen],
    [sponsorsScreen],
  ]) {
    const dispose = screen(host, ctx, key);
    assert.doesNotMatch(host.innerHTML, /undefined|NaN|<img/);
    if (key === "messages") assert.match(host.innerHTML, /&lt;img/);
    if (screen === sponsorsScreen) {
      assert.match(host.innerHTML, /Reach Industrial Estate/);
      assert.match(host.innerHTML, /Reach The Docks/);
      assert.match(host.innerHTML, /Reach Downtown/);
      assert.match(host.innerHTML, /Normal, Hard and Driver/);
      assert.doesNotMatch(host.innerHTML, /data-pulse="sign:arc"/);
    }
    if (!key && screen === phoneScreen)
      assert.match(host.innerHTML, /data-pulse="audio"/);
    dispose();
    assert.equal(host.listeners.size, 0);
  }
  assert(ctx.city.phone.pins.Untouchable);
  assert.equal(ctx.S.cash, 0);

  // Visiting C2 is optional. A quiet visit counts, a rev earns only
  // notoriety, and the badge never changes the race or sponsor ledger.
  const xp = ctx.city.xp;
  ctx.S.meets = 1;
  phoneScreen(host, ctx, "stats")();
  assert.match(host.innerHTML, /Meets attended<\/span><b>1<\/b>/);
  assert.match(host.innerHTML, /Lifetime notoriety<\/span><b>0<\/b>/);
  assert.doesNotMatch(host.innerHTML, /C2 wins|data-pulse="meet"/);
  assert(!ctx.city.phone.pins["Crowd pleaser"]);
  Object.assign(ctx.S, { invite: 0, meets: 3, notoriety: 1234, sponsorGifts: 2 });
  phoneScreen(host, ctx, "stats")();
  assert.match(host.innerHTML, /Lifetime notoriety<\/span><b>1,234<\/b>/);
  assert.match(host.innerHTML, /Sponsor gifts<\/span><b>2<\/b>/);
  assert.match(host.innerHTML, /data-pulse="meet"/);
  assert(ctx.city.phone.pins["Crowd pleaser"]);
  phoneScreen(host, ctx, "achievements")();
  assert.match(host.innerHTML, /Earn notoriety at C2/);
  assert.equal(ctx.city.inbox.filter(({ text }) => text.includes("Crowd pleaser")).length, 1);
  assert.equal(ctx.S.cash, 0);
  assert.equal(ctx.city.xp, xp);
  assert.equal(ctx.city.phone.sponsorIncome, 0);
}
console.log(
  "Phone, 9 sponsors and 10 shows passed, including reload, duplicate settlements, eligibility, rewards and teardown.",
);
