import {fleetRows} from "../fleet.js";
import { retired } from '../roster.js';
import assert from 'node:assert/strict';
import { trade, offline, appraisal, barnList, space, benefits, listings } from '../business.js';
import { acquirePart, partOffers, repairReceipts, sellPart } from '../career.js';
import { carLock } from '../progression.js';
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
  // A full wallet and Drag ladder must not bypass Career requirements.
  const c = fresh();
  c.city.unlocked = 0;
  c.S.tier = 12;
  c.vehicles = c.vehicles.filter(v => ['celica', 'r33'].includes(v[0]));
  act(c, 'parking');
  const before = c.S.cash;
  const reason = carLock(c.city, 'r33');
  assert(reason);
  for (const [kind, actions] of [['used', ['inspect', 'haggle', 'buy']], ['auction', ['bid', 'out']]]) {
    const listing = listings(c, start, kind).find(o => o.id === 'r33');
    for (const cmd of actions) {
      assert.equal(act(c, cmd, listing.uid), reason);
      assert.equal(c.S.cash, before);
      assert(!c.S.builds.r33);
    }
  }
  c.city.unlocked = 2;
  const unlocked = listings(c, start, 'used').find(o => o.id === 'r33');
  act(c, 'buy', unlocked.uid);
  assert(c.S.builds.r33 && c.S.cash === before - unlocked.price);
}
{
  // The used market keeps an accessible car even in a mostly premium roster.
  const c = fresh();
  c.vehicles.splice(1, c.vehicles.length - 1, ...fleetRows);
  for (let n = 0; n < 24; n++) {
    const t = start + n * 5 * minute;
    c.city.unlocked = 0;
    const stock = listings(c, t, 'used').map(o => o.id);
    assert.equal(new Set(stock).size, 6);
    assert(stock.includes('celica'));
    c.city.unlocked = 7;
    assert.deepEqual(listings(c, t, 'used').map(o => o.id), stock);
  }
}
{
  // Reaching the last district alone doesn't unlock the Temerario.
  const c = fresh(500000);
  c.vehicles.splice(1, c.vehicles.length - 1, fleetRows.find(v => v[0] === 'temerario'));
  c.city.records = {
    'd0-0': { wins: 3, levels: 7 },
    'd0-1': { wins: 3, levels: 7 },
    'd0-2': { wins: 4, levels: 3 },
  };
  act(c, 'parking');
  const before = c.S.cash;
  const lot = listings(c, start, 'auction')[0];
  assert.equal(lot.id, 'temerario');
  assert.equal(act(c, 'out', lot.uid), carLock(c.city, lot.id));
  assert.equal(c.S.cash, before);
  assert(!c.S.builds.temerario);
  c.city.records['d0-2'].levels = 7;
  assert.match(act(c, 'out', lot.uid), /Airfield/);
  assert.equal(c.S.cash, before);
  c.city.records['d5-0'] = { wins:3, levels:7 };
  act(c, 'out', lot.uid);
  assert(c.S.builds.temerario && c.S.cash < before);
}
{
  // A saved bid predating the unlock rules still delivers the promised car.
  const c = fresh();
  act(c, 'parking');
  const lot = listings(c, start, 'auction')[0];
  assert.equal(lot.id, 'r33');
  act(c, 'bid', lot.uid, 299000);
  assert(c.city.business.lots[lot.uid].held);
  const d = reload(c);
  d.city.unlocked = 0;
  offline(d, start + 300000);
  assert(d.S.builds.r33);
  assert.equal(d.S.cash, c.S.cash);
}
{
  // Two factory options, an old part, a discounted upgrade and a C2 gift.
  const stock = { parts: { spoiler: 2 }, owned: { spoiler: [0, 2] } };
  const catalogue = [['spoiler', 'Spoiler', 'body',
    ['None', 'Lip', 'Factory wing', 'Ducktail', 'Track wing'], [0, 170, 285, 100, 350]]];
  const build = { ...structuredClone(stock), cash: 10 };
  build.owned.spoiler.push(1);
  acquirePart(build, 'spoiler', 3, 75);
  acquirePart(build, 'spoiler', 4, 350, true);
  acquirePart(build, 'spoiler', 4, 300); // Free refit keeps gift value.
  build.parts.spoiler = 3;
  repairReceipts(build);
  const offers = partOffers(build, catalogue, stock);
  assert.deepEqual(offers.map(o => [o.index, o.value]), [[4, 210], [1, 102], [3, 45]]);
  assert(offers[0].gift);
  assert(!sellPart(build, catalogue, stock, { ...offers[0], value: 1000 }));
  assert(sellPart(build, catalogue, stock, offers[0]));
  assert(!sellPart(build, catalogue, stock, offers[0]));
  assert.equal(build.parts.spoiler, 3);
  assert.equal(build.cash, 220);
  assert(sellPart(build, catalogue, stock, offers[2]));
  assert.equal(build.cash, 265);
  assert.equal(build.parts.spoiler, 2);
  assert.deepEqual(build.owned.spoiler, [0, 2, 1]);
  assert.deepEqual(build.partReceipts, {});
}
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
  // One pre-receipt stack, then the same part won by bidding and by buy-now.
  const old = fresh();
  old.city.business.spares[0] = 1;
  delete old.city.business.spareReceipts;
  const c = reload(old);
  const wheels = listings(c, start, 'auction').at(-1);
  assert.equal(wheels.part, 0);
  const balance = c.S.cash;
  act(c, 'bid', wheels.uid, 299000);
  offline(c, start + 300000);
  const bid = balance - c.S.cash;
  const next = listings(c, start + 900000, 'auction').at(-1);
  act(c, 'out', next.uid, 900000);
  const buyNow = balance - bid - c.S.cash;
  assert(bid > 0 && buyNow > bid);
  const d = reload(c);
  assert.equal(d.city.business.spares[0], 3);
  act(d, 'sell-spare', 0);
  assert.equal(d.S.cash, c.S.cash + Math.round(wheels.estimate * 0.6));
  act(d, 'sell-spare', 0);
  assert.equal(d.S.cash, c.S.cash + Math.round(wheels.estimate * 0.6) + Math.round(bid * 0.6));
  assert.equal(d.city.earned, d.S.cash - c.S.cash);
  assert.equal(d.S.parts.wheels, 0);
  act(d, 'fit', 0);
  assert.equal(d.S.partReceipts['wheels:1'], buyNow);
  assert.equal(d.S.builds.celica.partReceipts['wheels:1'], buyNow);
  const e = reload(d);
  act(e, 'sell-spare', 0);
  assert.equal(e.S.cash, d.S.cash);
  assert.equal(e.city.business.spares[0], 0);
  assert.equal(e.S.parts.wheels, 1);
}
{
  const c = fresh();
  c.city.business.spares[0] = 1;
  c.city.business.spareReceipts[0] = [210];
  const wheels = listings(c, start, 'auction').at(-1);
  const balance = c.S.cash;
  act(c, 'out', wheels.uid);
  const paid = balance - c.S.cash;
  act(c, 'list', 0);
  assert.equal(c.city.business.spares[0], 1);
  assert.equal(Object.keys(c.city.business.sales).length, 1);
  c.S.owned.wheels.push(1);
  act(c, 'fit', 0);
  assert.equal(c.city.business.spares[0], 1);
  act(c, 'sell-spare', 0);
  assert.equal(c.S.cash, balance - paid + Math.round(paid * 0.6));
  assert.equal(c.city.business.spares[0], 0);
}
{
  const c = fresh();
  c.city.business.spares[1] = 1;
  c.city.business.spareReceipts[1] = [1e9];
  const d = reload(c);
  act(d, 'sell-spare', 1);
  assert.equal(d.S.cash, c.S.cash + Math.round(90 * 0.6));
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
// Exercise the earlier switch from the XK8 to the Escort.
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
// An auction displaced by the larger roster must not consume a pending bid.
{
  const c = fresh();
  act(c, 'parking');
  const cash = c.S.cash;
  const next = fresh();
  next.vehicles.push(...fleetRows);
  let item, t = 0;
  for (; t < 50 * minute; t += 5 * minute) {
    const offers = listings(next, start + t, 'auction');
    item = listings(c, start + t, 'auction').find(x => x.id && x.id !== 'celica' &&
      !offers.some(y => y.uid === x.uid));
    if (item) break;
  }
  assert(item);
  act(c, 'bid', item.uid, t);
  assert.equal(c.S.cash, cash - item.price);
  for (let game = c, i = 0; i < 2; i++) {
    game = reload(game);
    game.vehicles.push(...fleetRows);
    offline(game, start + t);
    assert.equal(game.S.cash, cash);
    assert(!game.city.business.lots[item.uid]);
  }
}

// Model the live garage API. Retired rows are still addressable by getCar,
// but only appear in the city's vehicle list while the player owns a build.
const discontinued = ['celica', 'mini', 'escort'];
function market(current, save, expanded = true) {
  const c = save ? reload(save) : fresh();
  if (!save) {
    c.S.carId = '350z';
    c.S.builds = { '350z': c.newBuild() };
    c.city.fleet = { '350z': {} };
    delete c.city.business;
  }
  c.vehicles.push(
    ['tt', 'Germany', 'Audi TT', '2006–2010', 200, 5500, 0],
    ['mustang', 'USA', 'Ford Mustang', '1965', 225, 10000, 0],
    ['mini', 'UK', 'MINI Cooper S', '2021–2024', 178, 8800, 0],
    ['escort', 'UK', 'Ford Escort XR3i', '1986', 105, 3800, 0],
  );
  if (expanded) c.vehicles.push(...fleetRows);
  c.retired = current ? retired : new Set([...retired].filter(id => !discontinued.includes(id)));
  c.vehicles = c.vehicles.filter(([id]) => !c.retired.has(id) || c.S.builds[id]);
  if (!save) offline(c, start);
  return c;
}
{
  const c = market(true);
  assert.deepEqual(barnList(c).map(x => x.id), ['tt', 'mustang', 'r33', 'vantage']);
  for (const id of discontinued) assert.equal(act(c, 'recover', id), 'Listing expired');
  for (const [id, colour] of [['tt', '#235844'], ['mustang', '#6e163e']]) {
    act(c, 'parking');
    assert.match(act(c, 'recover', id), /^Delivered/);
    for (let n = 0; n < 3; n++) act(c, 'rush', id);
    assert.equal(c.S.builds[id].paint.body, colour);
    assert.equal(act(c, 'recover', id), 'Listing expired');
  }
}
{
  // An existing project keeps its place, order and paint after the
  // transition. Selling it cannot award a replacement project as well.
  const old = market(false);
  for (const id of ['celica', 'escort']) {
    act(old, 'parking');
    act(old, 'recover', id);
    act(old, 'rush', id);
    act(old, 'rush', id);
    assert.equal(act(old, 'restore', id), 'Parts ordered');
  }
  const c = market(true, old);
  assert.deepEqual(barnList(c).slice(0, 2).map(x => [x.id, x.claimed]),
    [['celica', true], ['escort', true]]);
  for (let n = 0; n < 50; n++)
    for (const kind of ['auction', 'used'])
      assert(listings(c, start + n * 5 * minute, kind).every(o => !c.retired.has(o.id)));
  const due = Math.max(...Object.values(c.city.business.orders).map(o => o.due));
  offline(c, due);
  assert.equal(c.S.cash, old.S.cash);
  assert.equal(c.S.builds.celica.paint.body, '#235844');
  assert.equal(c.S.builds.escort.paint.body, '#6e163e');
  for (const id of ['celica', 'escort']) {
    assert(c.city.fleet[id].used.restored);
    act(c, 'sell', id, due - start);
    assert(!c.S.builds[id]);
  }
  const sold = market(true, c);
  for (const id of ['tt', 'mustang']) assert.equal(act(sold, 'recover', id, due - start), 'Listing expired');
}
{
  // A valid bid on a model still in production keeps its place in the auction.
  const old = market(false);
  act(old, 'parking');
  const item = listings(old, start, 'auction')[0];
  act(old, 'bid', item.uid, 299000);
  assert(old.city.business.lots[item.uid].held);
  const c = market(true, old);
  offline(c, start + 300000);
  assert(c.S.builds[item.id]);
  assert.equal(c.S.cash, old.S.cash);
}
for (const expanded of [false, true]) {
  for (const id of discontinued) {
    const old = market(false, null, expanded);
    act(old, 'parking');
    const cash = old.S.cash;
    let item, t = 0;
    for (; t < 200 * 5 * minute; t += 5 * minute) {
      item = listings(old, start + t, 'auction').find(x => x.id === id);
      if (item) break;
    }
    assert(item, id);
    act(old, 'bid', item.uid, t);
    assert.equal(old.S.cash, cash - item.price);
    const invalid = market(true, old);
    const lot = invalid.city.business.lots[item.uid];
    lot.bid = lot.held = lot.o.estimate = 1000000;
    offline(invalid, start + t);
    assert.equal(invalid.S.cash, old.S.cash);
    const c = market(true, old);
    offline(c, start + t);
    assert.equal(c.S.cash, cash);
    assert(!c.city.business.lots[item.uid]);
    for (const cmd of ['bid', 'out']) assert.equal(act(c, cmd, item.uid, t), 'Lot closed');
    const again = market(true, c);
    offline(again, start + t + 5 * minute);
    assert.equal(again.S.cash, cash);
    assert(!again.S.builds[id]);
  }
}
console.log(
  'Workshop, payroll, parking, equipment, recovery, deals, barn finds, auction escrow, retired cars, reload and offline cap passed.',
);
