import assert from 'node:assert/strict';
import { trade, offline, appraisal, barnList, space, benefits, listings } from '../business.js';
const hour = 3600000;
const start = hour * 498120,
  minute = 60000;
const roster = ['celica', 'mgb', 'xk8', 'r33', 'vantage', '406', 'laguna', 'e46', '350z', 'corvette'];
function fresh(cash = 300000) {
  const vehicles = roster.map((id, i) => [
    id,
    'UK',
    id,
    '2000–2004',
    200,
    4000 + 380 * i,
    i === 3 ? 3 : 0,
  ]);
  const newBuild = () => ({
    paint: { body: '#ff0000' },
    parts: { engine: 0, wheels: 0, livery: 0, decal: 0, underglow: 0 },
    owned: { engine: [0], wheels: [0], livery: [0], decal: [0], underglow: [0] },
  });
  const S = { builds: { celica: newBuild() }, cash, carId: 'celica', ...newBuild() };
  const city = { wins: 10, unlocked: 7, xp: 2500, fleet: { celica: {} }, earned: 0, inbox: [] };
  const ctx = {
    S,
    city,
    vehicles,
    getCar: (id) => vehicles.find((x) => x[0] === id),
    newBuild,
    money: (n) => '£' + n,
    log(s) {
      ctx.city.inbox.push(s);
    },
    save() {
      ctx.writes = (ctx.writes || 0) + 1;
    },
    add(id, b) {
      if (ctx.S.builds[id] || !space(ctx)) return false;
      ctx.S.builds[id] = b;
      ctx.city.fleet[id] = {};
      return true;
    },
    remove(id) {
      if (!ctx.S.builds[id] || Object.keys(ctx.S.builds).length === 1) return false;
      delete ctx.S.builds[id];
      delete ctx.city.fleet[id];
      return true;
    },
  };
  offline(ctx, start);
  return ctx;
}
function reload(ctx) {
  const loaded = fresh();
  loaded.S = JSON.parse(JSON.stringify(ctx.S));
  loaded.city = JSON.parse(JSON.stringify(ctx.city));
  return loaded;
}
const act = (c, k, n = '', ms = 0) => trade(c, k, String(n), start + ms);
{
  const c = fresh(0);
  assert.equal(space(c), 0);
  act(c, 'parking');
  assert.equal(c.S.cash, 0);
  act(c, 'help');
  act(c, 'help');
  assert.equal(c.S.cash, 300);
  act(c, 'sell', 'celica');
  assert(c.S.builds.celica);
  act(c, 'job', 1);
  assert.equal(c.city.business.jobs.length, 0);
  act(c, 'job', 0);
  act(c, 'job', 0);
  assert.equal(c.city.business.jobs.length, 1);
  offline(c, start + 44000);
  assert.equal(c.S.cash, 300);
  offline(c, start + 45000);
  assert(c.S.cash > 300);
  assert.equal(c.city.business.jobs.length, 0);
  const saved = reload(c),
    cash = saved.S.cash;
  offline(saved, start + 45000);
  offline(saved, start);
  assert.equal(saved.S.cash, cash);
}
{
  const c = fresh();
  act(c, 'property', 1);
  act(c, 'property', 1);
  assert.equal(c.S.cash, 295000);
  act(c, 'gear', 'lift');
  act(c, 'gear', 'lift');
  assert.equal(c.S.cash, 294380);
  act(c, 'parking');
  assert.equal(space(c), 2);
  act(c, 'hire', 'mechanic');
  act(c, 'train', 'mechanic');
  assert(benefits(c).repair < 0.9);
  act(c, 'hire', 'manager');
  assert.equal(benefits(c).slots, 2);
  act(c, 'job', 1);
  act(c, 'job', 0);
  assert.equal(c.city.business.jobs.length, 2);
  const a = reload(c),
    b = reload(c),
    d = reload(c);
  offline(a, start + 8 * hour);
  offline(b, start + 140 * hour);
  for (let i = 1; i <= 8 * 60; i++) offline(d, start + i * minute);
  assert.equal(a.S.cash, b.S.cash);
  assert.equal(d.S.cash, b.S.cash);
  const paid = b.S.cash;
  offline(b, start);
  offline(b, start + 140 * hour);
  assert.equal(b.S.cash, paid);
  assert.equal(a.city.business.staff.mechanic.xp, 2);
}
{
  const c = fresh();
  act(c, 'parking');
  const o = listings(c, start, 'used').find((o) => o.id !== 'celica');
  const balance = c.S.cash;
  act(c, 'inspect', o.uid);
  act(c, 'inspect', o.uid);
  assert.equal(c.S.cash, balance - 35);
  act(c, 'haggle', o.uid);
  act(c, 'buy', o.uid);
  const paid = balance - c.S.cash - 35;
  assert(paid <= o.price && paid > 0);
  const cash = c.S.cash;
  act(c, 'buy', o.uid);
  assert.equal(c.S.cash, cash);
  assert.equal(c.city.fleet[o.id].condition.engine, o.condition.engine);
  const old = appraisal(c, o.id, start);
  act(c, 'restore', o.id);
  assert(c.city.business.orders[o.id]);
  act(c, 'sell', o.id);
  assert(c.S.builds[o.id]);
  const d = reload(c);
  offline(d, start + 180000);
  assert(d.city.fleet[o.id].used.restored);
  assert(appraisal(d, o.id, start) > old);
  const amount = appraisal(d, o.id, start + 180000),
    saved = d.S.cash;
  act(d, 'sell', o.id, 180000);
  act(d, 'sell', o.id, 180000);
  act(d, 'buy', o.uid, 180000);
  assert.equal(d.S.cash, saved + amount);
  assert(!d.S.builds[o.id]);
  assert.notDeepEqual(listings(c, start + 360000, 'used'), listings(c, start, 'used'));
}
{
  const c = fresh();
  c.city.wins = 0;
  assert(!barnList(c)[0].unlocked);
  act(c, 'parking');
  act(c, 'recover', 'mgb');
  assert(!c.S.builds.mgb);
  c.city.wins = 2;
  act(c, 'recover', 'mgb');
  assert(c.S.builds.mgb);
  const f = c.city.fleet.mgb;
  assert.equal(f.condition.clutch, 0);
  act(c, 'rush', 'mgb');
  assert.equal(f.condition.engine, 100);
  act(c, 'rush', 'mgb');
  assert.equal(f.condition.clutch, 100);
  act(c, 'rush', 'mgb');
  assert(f.used.restored && !c.S.builds.mgb.parts.livery && !c.S.builds.mgb.parts.decal);
  const saved = c.S.cash;
  act(c, 'rush', 'mgb');
  assert.equal(c.S.cash, saved);
  act(c, 'consign', 'mgb');
  assert(!c.S.builds.mgb);
  act(c, 'recover', 'mgb');
  assert(!c.S.builds.mgb);
  const d = reload(c);
  offline(d, start + 180000);
  const after = d.S.cash;
  assert(after > saved);
  offline(d, start + 180000);
  assert.equal(d.S.cash, after);
}
{
  const c = fresh();
  act(c, 'parking');
  const item = listings(c, start, 'auction')[0];
  act(c, 'watch', item.uid);
  act(c, 'check', item.uid);
  const cash = c.S.cash;
  act(c, 'bid', item.uid);
  act(c, 'bid', item.uid);
  assert.equal(c.S.cash, cash - item.price);
  const d = reload(c);
  offline(d, start + 299000);
  const l = d.city.business.lots[item.uid];
  assert(l.watch && l.checked && l.history.length > 1);
  assert.equal(d.S.cash, cash);
  act(d, 'bid', item.uid, 299000);
  const paid = d.S.cash;
  assert(paid < cash);
  offline(d, start + 300000);
  assert(d.S.builds[item.id]);
  assert.equal(d.S.cash, paid);
  offline(d, start + 300000);
  assert.equal(d.S.cash, paid);
  act(d, 'buy', item.uid, 300000);
  assert.equal(d.S.cash, paid);
  const refund = reload(c);
  offline(refund, start + 299000);
  act(refund, 'bid', item.uid, 299000);
  refund.add('406', refund.newBuild());
  offline(refund, start + 300000);
  assert.equal(refund.S.cash, cash);
  const spare = listings(c, start, 'auction').at(-1);
  act(c, 'out', spare.uid);
  assert.equal(c.city.business.spares[spare.part], 1);
  const bought = c.S.cash;
  act(c, 'out', spare.uid);
  assert.equal(c.S.cash, bought);
  act(c, 'fit', spare.part);
  assert.equal(c.city.business.spares[spare.part], 0);
  assert(Object.values(c.S.parts).some((n) => n > 0));
}
{
  const c = fresh();
  const bad = reload(c);
  Object.assign(bad.city.business, {
    jobs: [null, {}, { index: 0, due: 0, reward: 50000000 }],
    staff: { a: null },
    sales: { bad: { offers: [-5] } },
    lots: { a: null },
    orders: { b: 5 },
    remainder: 2e20,
  });
  offline(bad, start + 100000);
  assert.equal(bad.S.cash, c.S.cash);
  const rare = listings(c, start, 'auction')[0];
  c.city.wins = 0;
  act(c, 'parking');
  const before = c.S.cash;
  act(c, 'out', rare.uid);
  assert.equal(c.S.cash, before);
  c.city.wins = 1;
  act(c, 'watch', rare.uid, 280000);
  assert(c.city.business.lots[rare.uid].history.length > 0);
}
// A legacy garage can keep an XK8 but the updated economy must offer the Ford.
function useEscorts(c) {
  c.retired = new Set(['mgb', 'xk8']);
  c.vehicles.push(['escort', 'UK', 'Ford Escort XR3i', '1986', 105, 3800, 0]);
  return c;
}
{
  const c = useEscorts(fresh());
  assert.deepEqual(barnList(c).map(x => x.id), ['celica', 'escort', 'r33', 'vantage']);
  act(c, 'parking');
  act(c, 'recover', 'xk8');
  assert(!c.S.builds.xk8);
  act(c, 'recover', 'escort');
  assert(c.S.builds.escort);
  assert.equal(c.city.fleet.escort.used.year, 1986);
  assert(barnList(c)[1].claimed);
  let offered = false;
  for (let n = 0; n < 16; n++) {
    for (const market of ['used', 'auction']) {
      for (const o of listings(c, start + n * 5 * minute, market)) {
        assert(!c.retired.has(o.id));
        if (o.id === 'escort') offered = true;
      }
    }
  }
  assert(offered);
}
{
  const c = fresh();
  act(c, 'parking');
  act(c, 'recover', 'xk8');
  const legacy = useEscorts(reload(c));
  assert(barnList(legacy)[1].claimed);
  for (let n = 0; n < 3; n++) act(legacy, 'rush', 'xk8');
  assert(!legacy.S.builds.xk8.parts.livery);
  assert.equal(legacy.S.builds.xk8.paint.body, '#6e163e');
  act(legacy, 'parking');
  act(legacy, 'recover', 'escort');
  assert(!legacy.S.builds.escort);
}
{
  const c = fresh();
  c.retired = new Set(['mgb']);
  c.getCar('xk8')[5] = 7400;
  act(c, 'parking');
  const cash = c.S.cash;
  let item, t = 0;
  for (; t < 100 * 5 * minute; t += 5 * minute) {
    item = listings(c, start + t, 'auction').find(x => x.id === 'xk8');
    if (item) break;
  }
  assert(item);
  act(c, 'bid', item.uid, t);
  assert.equal(c.S.cash, cash - item.price);
  const migrated = useEscorts(reload(c));
  offline(migrated, start + t);
  assert.equal(migrated.S.cash, cash);
  assert(!migrated.city.business.lots[item.uid]);
  const again = useEscorts(reload(migrated));
  offline(again, start + t + 5 * minute);
  assert.equal(again.S.cash, cash);
  assert(!again.S.builds.xk8);
}
console.log(
  'Workshop, payroll, parking, equipment, recovery, deals, barn finds, auction escrow, reload and offline cap passed.',
);
