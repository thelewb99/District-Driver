import { hourlyRate } from "./courier.js";
import { fleetSpecs } from "./fleet.js";
import { fittedValue } from "./engineering.js";
import { acquirePart, resaleValue } from "./career.js";
import { carLock } from "./progression.js";
// Workshop economics and time-based settlement use local career time. No network services.
const minute = 60000,
  rotation = 5 * minute,
  hour = 60 * minute;
const properties = [
  ['Residential garage', 1, 0],
  ['Double garage', 2, 5000],
  ['Small workshop', 5, 25000],
  ['Industrial unit', 10, 100000],
  ['Performance centre', 25, 500000],
  ['Private showroom', 50, 2000000],
];
const equipment = {
  lift: ['Vehicle lift', 620, 'Faster repairs & brake work'],
  stand: ['Engine stand', 1400, 'Engine rebuilds'],
  dyno: ['Rolling road', 3800, 'Performance conversions'],
  booth: ['Paint booth', 1900, 'Restoration work'],
  fabrication: ['Fabrication bench', 2300, 'Reduced fabrication costs'],
  tyres: ['Tyre machine', 480, 'Faster tyre and brake work'],
  diagnostics: ['Advanced diagnostics', 760, 'Free used-car inspection'],
  ecu: ['ECU programming tools', 1100, 'Remapping contracts'],
  lights: ['Studio lights', 520, 'Faster jobs and illuminated bays'],
  display: ['Display platform', 2600, 'Better sale offers'],
};
const employees = {
  mechanic: ['General mechanic', 200, 17, 'Reduced repair costs'],
  engine: ['Engine specialist', 620, 33, 'Reliability'],
  tuner: ['ECU tuner', 450, 25, 'Tuning and remaps'],
  engineer: ['Race engineer', 790, 39, 'Race preparation'],
  fabricator: ['Fabricator', 690, 31, 'Cheaper fabrication'],
  body: ['Bodywork specialist', 380, 25, 'Faster restorations'],
  paint: ['Paint specialist', 350, 21, 'Higher collector offers'],
  manager: ['Workshop manager', 950, 48, 'One more job slot'],
};
// Work order, base seconds, margin before payroll, specialist equipment.
export const jobs = [
  ['Oil change', 45, 90],
  ['Brake replacement', 105, 185, 'lift'],
  ['Turbo installation', 185, 340, 'lift'],
  ['Engine rebuild', 480, 910, 'stand'],
  ['Performance conversion', 700, 1380, 'dyno'],
  ['ECU remap', 210, 420, 'ecu'],
  ['Full restoration', 1100, 2600, 'booth'],
];
const conditions = ['engine', 'clutch', 'shafts', 'tyres', 'radiator'];
const spares = [
  ['Street wheel set', 'wheels', 1, 325],
  ['Smoked glass', 'tint', 1, 90],
  ['Amber show kit', 'underglow', 5, 150],
];
const colours = ['#cd8733', '#89a8c0', '#a7fb51', '#db5557', '#b0a0fa', '#5cc4d7'];
const round = Math.round,
  clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const loaded = new WeakSet();
const record = (x) => x && typeof x === 'object' && !Array.isArray(x);
const natural = (x) => Number.isSafeInteger(x) && x >= 0;
const buyoutPrice = (estimate) => round(estimate * 1.08);
// The oldest loose parts may predate receipts. Consume those first, then
// use each auction's actual winning bid, including buy-now purchases.
function spareCost(b, n) {
  const receipts = b.spareReceipts[n];
  return receipts && receipts.length === b.spares[n] ? receipts[0] : spares[n][3];
}
// Check persisted queues once when a career is loaded. Invalid entries must
// neither block the remaining jobs nor produce rewards from damaged records.
function state(ctx) {
  if (!record(ctx.city.business)) ctx.city.business = {};
  const b = ctx.city.business;
  if (loaded.has(b)) return b;
  b.property = clamp(Math.trunc(+b.property || 0), 0, 5);
  b.parking = clamp(Math.trunc(+b.parking || 0), 0, 10);
  b.tint = clamp(Math.trunc(+b.tint || 0), 0, colours.length - 1);
  for (const k of ['staff', 'gear', 'claimed', 'offers', 'orders', 'spares', 'spareReceipts', 'sales', 'lots', 'seen'])
    if (!b[k] || typeof b[k] !== 'object' || Array.isArray(b[k])) b[k] = {};
  b.remainder = natural(b.remainder) ? b.remainder % hour : 0;
  if (!natural(b.serial)) b.serial = 0;
  if (!natural(b.last)) delete b.last;
  for (const [key, member] of Object.entries(b.staff)) {
    if (!Object.hasOwn(employees, key) || !record(member) || !natural(member.level) || !member.level) {
      delete b.staff[key];
      continue;
    }
    member.level = Math.min(5, member.level);
    member.xp = natural(member.xp) ? Math.min(20, member.xp) : 0;
  }
  for (const [key, o] of Object.entries(b.orders))
    if (
      !record(o) ||
      !natural(o.ticket) ||
      !natural(o.due) ||
      !natural(o.arrival) ||
      ![1, 2, 3].includes(o.stage)
    )
      delete b.orders[key];
  for (const [key, v] of Object.entries(b.seen)) if (!record(v)) delete b.seen[key];
  for (const [key, v] of Object.entries(b.spares)) if (!natural(v)) delete b.spares[key];
  for (const [key, receipts] of Object.entries(b.spareReceipts)) {
    if (!Array.isArray(spares[key]) || !b.spares[key] || !Array.isArray(receipts) || receipts.length > b.spares[key]) {
      delete b.spareReceipts[key];
      continue;
    }
    const retail = spares[key][3];
    b.spareReceipts[key] = receipts.map((cost) =>
      natural(cost) && cost > 0 && cost <= buyoutPrice(retail) ? cost : retail,
    );
  }
  b.jobs = (Array.isArray(b.jobs) ? b.jobs : [])
    .filter(
      (j) =>
        record(j) &&
        natural(j.index) &&
        jobs[j.index] &&
        natural(j.due) &&
        natural(j.reward) &&
        j.reward <= jobs[j.index][2] * 2,
    )
    .slice(0, 4);
  for (const [key, sale] of Object.entries(b.sales))
    if (
      !record(sale) ||
      !natural(sale.end) ||
      !Array.isArray(sale.offers) ||
      sale.offers.length !== 3 ||
      !sale.offers.every((n) => natural(n) && n <= 10000000)
    )
      delete b.sales[key];
  for (const [key, l] of Object.entries(b.lots)) {
    if (
      !record(l) ||
      !natural(l.end) ||
      !l.end ||
      !natural(l.held) ||
      !natural(l.bid) ||
      !natural(l.next) ||
      !Array.isArray(l.history) ||
      !l.history.every((h) => Array.isArray(h) && natural(h[1])) ||
      !Array.isArray(l.schedule) ||
      !l.schedule.every((o) => record(o) && natural(o.at) && natural(o.limit))
    ) {
      delete b.lots[key];
      continue;
    }
    // Restore item specs from the original stock rotation. Ignore arbitrary
    // modification and price fields coming from imported saves.
    const o = listings(ctx, l.end - 1, 'auction').find((o) => o.uid === key);
    if (ctx.retired?.has('xk8') && !b.escortRoster && l.o?.id && (!o || oldPrices[o.id])) {
      // An auction can be open across a model change. Return a valid old
      // bid once, rather than charging for a different car or losing it.
      const old = previousLot(ctx, key, l.end - 1);
      if (old && !l.done && l.held && l.held === l.bid && l.held <= buyout({ o: old })) {
        ctx.S.cash += l.held;
        ctx.log('Bid refunded · car list updated');
      }
      delete b.lots[key];
      continue;
    }
    // A bid can leave rotation when models are added or retired. Check the
    // original stock and price before refunding, then drop the stale lot.
    const retiredBid = formerStarters.includes(l.o?.id) && ctx.retired?.has(l.o.id);
    if (!o && (!b.fleet28 || retiredBid) && !l.done && l.held && l.held === l.bid) {
      const vehicles = previousStock(ctx).filter(v => b.fleet28 || !fleetSpecs[v[0]]);
      const old = listings({vehicles, getCar: ctx.getCar}, l.end - 1, 'auction')
        .find(item => item.uid === key);
      if (old && l.held <= buyout({o: old})) {
        ctx.S.cash += l.held;
        ctx.log('Bid refunded · car list updated');
      }
    }
    if (!o || l.held > buyoutPrice(o.estimate) || (l.held && l.held !== l.bid)) {
      delete b.lots[key];
      continue;
    }
    l.o = o;
  }
  if (ctx.retired?.has('xk8')) b.escortRoster = true;
  if (ctx.vehicles.some(v => fleetSpecs[v[0]])) b.fleet28 = true;
  loaded.add(b);
  return b;
}
const level = (b, k) => clamp(Math.trunc(b.staff[k]?.level || 0), 0, 5);
export function benefits(ctx) {
  const b = state(ctx),
    e = b.gear;
  return {
    repair: 1 - level(b, 'mechanic') * 0.05 - (e.lift ? 0.1 : 0),
    fabrication: 1 - level(b, 'fabricator') * 0.04 - (e.fabrication ? 0.1 : 0),
    reliability: level(b, 'engine') * 0.01,
    prep: level(b, 'engineer') * 0.006,
    tuning: !!(e.ecu || level(b, 'tuner')),
    equipment: e,
    capacity: properties[b.property][1] + b.parking,
    slots: 1 + Math.floor(b.property / 2) + (level(b, 'manager') ? 1 : 0),
  };
}
export function space(ctx) {
  return Math.max(0, benefits(ctx).capacity - (ctx.countCars?.() ?? Object.keys(ctx.S.builds).length) - (ctx.city.stake ? 1 : 0));
}
export function barnList(ctx) {
  const b = state(ctx);
  // Completed discoveries keep their original car and heritage paint scheme.
  // Only unclaimed leads switch to the current line-up.
  const lead = (...ids) => ids.find(id => b.claimed[id]) || ids.find(id => !ctx.retired?.has(id));
  const classic = lead('mgb', 'celica', 'tt');
  const ford = lead('xk8', 'escort', 'mustang');
  return [classic, ford, 'r33', 'vantage'].map((id, i) => {
    const found = ctx.city.unlocked >= 2 * i && ctx.city.wins >= 2 * i + 2;
    const requirement = found && !b.claimed[id] ? marketLock(ctx, { id }) : '';
    return {
      id, name: ctx.getCar(id)[2], district: 2 * i,
      unlocked: found && !requirement, requirement, claimed: !!b.claimed[id],
    };
  });
}
function seed(code) {
  let n = 2166136261;
  for (const c of String(code)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return (n >>> 0) / 4294967296;
}
const bucket = (t) => Math.floor(t / rotation);
const cashIn = (ctx, n) => {
  ctx.S.cash += n;
  ctx.city.earned = (ctx.city.earned || 0) + n;
};
function data(ctx, id) {
  return (ctx.city.fleet[id] ??= {});
}
const condition = (f, k) => clamp(Number(f.condition?.[k] ?? 100), 0, 100);
const health = (f) => round(conditions.reduce((n, k) => n + condition(f, k), 0) / conditions.length);
const demand = (id, t) => 0.91 + seed(id + ':' + Math.floor(t / (30 * minute))) * 0.2;
function value(ctx, id, t, f, parts) {
  const v = ctx.getCar(id),
    miles = f.used?.miles ?? 30000;
  const vWear = health(f) * 0.006 + condition(f, 'engine') * 0.002 + 0.2;
  const rarity = (v[6] > 0 ? 0.06 : 0) + (f.used?.barn ? 0.12 : 0);
  const mods = Math.min(
    850,
    Object.values(parts).reduce((s, n) => s + Math.min(3, +n || 0) * 14, 0),
  );
  const retail = v[5] * (0.91 + rarity - Math.min(0.26, miles / 580000)) * vWear * demand(id, t);
  return round(Math.min(v[5] * 0.94, retail) + mods);
}
const owned = (ctx, id) => Object.hasOwn(ctx.S.builds, id) && !!ctx.S.builds[id];
export function appraisal(ctx, id, t = Date.now()) {
  return buildAppraisal(ctx, { id, fleet: data(ctx, id), build: ctx.S.builds[id] }, t);
}
// A parked duplicate can have a different engine, condition and mileage
// from the primary build of the same model. Quote the actual chassis.
export function buildAppraisal(ctx, { id, fleet: f, build }, t = Date.now()) {
  const b = state(ctx);
  const hardware = fittedValue(id, f) * 0.22 * (health(f)/100);
  const worth = value(ctx, id, Math.max(t, b.last || 0), f, build.parts) + hardware;
  return round(worth * (0.9 + (b.gear.display ? 0.02 : 0) + level(b, 'paint') * 0.006));
}
function order(ctx, t, kind, id) {
  const v = ctx.getCar(id);
  const uid = kind + '-' + (kind === 'barn' ? 0 : bucket(t)) + '-' + id;
  const r = (n, max) => Math.floor(seed(uid + '#' + n) * max);
  const project = kind === 'barn',
    auction = kind === 'auction';
  const condition = {},
    base = project ? 37 : auction ? 84 : 57 + r(0, 32);
  for (const [i, k] of conditions.entries()) condition[k] = clamp(base + r(i + 1, 24) - 10, 15, 100);
  const engine = condition.engine;
  const fault = project ? 'engine' : r(21, 3) === 0 ? conditions[r(22, conditions.length)] : null;
  const year = v[3].match(/\d{4}/g)?.map(Number) ?? [2000];
  const mods = auction
    ? { wheels: 1 + r(39, 4), engine: 1 + r(29, 3) }
    : project
      ? {}
      : [{}, { wheels: 1 }, { tint: 2 }, { intake: 1 }][r(25, 4)];
  const used = {
    year: year[0] + r(40, (year[1] || year[0]) - year[0] + 1),
    miles: 22000 + r(18, 126000),
    history: ['Full', 'Partial', 'Receipts only', 'No record'][project ? 3 : r(19, 4)],
    owners: 1 + r(20, 6),
    barn: project,
  };
  const estimate = value(ctx, id, t, { used, condition }, mods);
  if (fault) condition[fault] = project ? 8 : 26;
  if (project) {
    condition.clutch = 0;
    condition.tyres = 0;
  }
  const price = round(estimate * (auction ? 0.66 : project ? 0.25 : 0.76 + r(32, 20) / 100));
  return {
    id,
    uid,
    kind,
    name: v[2],
    used,
    condition,
    estimate,
    price,
    engine,
    health: health({ condition }),
    fault,
    mods,
    discount: r(30, 10),
    seller: [
      'Moving abroad. Open to sensible offers.',
      'Weekend car, stored under cover.',
      'Selling to fund a track build.',
      'Needs a new home. Priced for a quick sale.',
    ][r(31, 4)],
  };
}
// Unowned retired cars are absent from ctx.vehicles. Recover their catalogue
// rows only to verify escrow, never to populate a live market.
const formerStarters = ['celica', 'mini', 'escort'];
function previousStock(ctx) {
  const vehicles = ctx.vehicles.filter(v => !ctx.retired?.has(v[0]));
  for (const id of formerStarters) {
    if (!ctx.retired?.has(id)) continue;
    const row = ctx.getCar(id);
    if (row?.[0] === id) vehicles.push(row);
  }
  return vehicles;
}
// Recreate the previous five-minute rotation from trusted catalogue prices
// when checking a bid carried by a pre-Escort save.
const oldPrices = { mustang: 6500, camaro: 7200, mini: 4800, xk8: 7400 };
function previousLot(ctx, key, time) {
  const vehicles = previousStock(ctx).filter(v => v[0] !== 'escort' && !fleetSpecs[v[0]]);
  vehicles.push(['xk8']);
  const getCar = id => {
    const row = ctx.getCar(id);
    if (!Object.hasOwn(oldPrices, id)) return row;
    const previous = row.slice();
    previous[5] = oldPrices[id];
    return previous;
  };
  return listings({ vehicles, getCar }, time, 'auction').find(item => item.uid === key);
}
export function listings(ctx, t, kind) {
  const ids = ctx.vehicles
    .filter(v=>!ctx.retired?.has(v[0]))
    .map((v) => v[0])
    .sort((a, b) => seed(kind + bucket(t) + a) - seed(kind + bucket(t) + b));
  if (kind === 'auction') {
    const rare = ids.find((id) => ctx.getCar(id)[6] > 0);
    const offerings = [...new Set([rare, ...ids])]
      .filter(Boolean)
      .slice(0, 3)
      .map((id) => order(ctx, t, kind, id));
    const i = bucket(t) % spares.length,
      [name, , , retail] = spares[i];
    return offerings.concat({
      name,
      part: i,
      price: round(retail * 0.48),
      estimate: retail,
      uid: 'spare-' + bucket(t),
    });
  }
  // Keep a starter in every rotation, even if all six draws were premium cars.
  // The selection depends on the catalogue, never on the player's progress.
  const stock = ids.slice(0, 6);
  if (kind === 'used' && stock.length === 6 && stock.every(id => ctx.getCar(id)[6] > 0)) {
    const starter = ids.find(id => ctx.getCar(id)[6] === 0);
    if (starter) stock[5] = starter;
  }
  return stock.map((id) => order(ctx, t, kind, id));
}
function crew(b) {
  let wages = 0,
    takings = 0;
  for (const id of Object.keys(employees)) {
    const n = level(b, id);
    if (n) {
      wages += employees[id][2];
      takings += employees[id][2] + 18 + n * 11;
    }
  }
  return { wages, takings, net: takings - wages };
}
export function jobInfo(b, i) {
  const [name, time, reward, tool] = jobs[i];
  const ready = !tool || !!b.gear[tool] || (tool === 'ecu' && !!b.staff.tuner);
  const skill = Object.values(b.staff).reduce((s, x) => s + (x.level || 0), 0);
  const speed =
    1 +
    Math.min(0.8, skill * 0.025) +
    (b.gear.lights ? 0.1 : 0) +
    (i === 1 && b.gear.tyres ? 0.25 : 0) +
    (i === 6 ? level(b, 'body') * 0.14 : 0);
  return {
    name,
    ready,
    reward: round(reward * (1 + Math.min(0.4, skill * 0.012))),
    seconds: Math.ceil(time / speed),
    tool,
  };
}
function install(build, key, num, paid) {
  build.parts[key] = num;
  build.owned[key] ??= [0];
  if (paid !== undefined) acquirePart(build, key, num, paid);
  else if (!build.owned[key].includes(num)) build.owned[key].push(num);
}
function acquire(ctx, o, paid) {
  if (!o.id) {
    const b = state(ctx);
    b.spares[o.part] = (b.spares[o.part] || 0) + 1;
    (b.spareReceipts[o.part] ??= []).push(paid);
    return true;
  }
  if (!space(ctx)) return false;
  const build = ctx.newBuild(o.id);
  for (const [k, v] of Object.entries(o.mods))
    if (Object.hasOwn(build.parts, k)) install(build, k, v);
  if (ctx.deliver) {
    const delivered = ctx.deliver(o.id,build,{used:{...o.used,paid},condition:{...o.condition}});
    return !!delivered;
  }
  if (!ctx.add(o.id, build)) return false;
  const f = data(ctx, o.id);
  f.used = { ...o.used, paid };
  f.condition = { ...o.condition };
  return true;
}

// Every lot snapshots its condition, reserve and AI ceilings when first viewed.
// A bid is held in escrow and refunded once if outbid, or if delivery fails.
function lot(ctx, b, o, t) {
  const uid = o.uid;
  if (!b.lots[uid]) {
    const end = (bucket(t) + 1) * rotation;
    b.lots[uid] = {
      o,
      end,
      bid: 0,
      held: 0,
      history: [],
      next: 0,
      schedule: ['Arlo', 'Eve', 'Kade', 'Mia', 'Leo'].map((name, n) => ({
        name,
        at: end - (5 - n) * 49000,
        limit: round(o.estimate * (0.6 + seed(uid + name) * 0.4)),
      })),
    };
    updateLot(ctx, b.lots[uid], t, []);
  }
  return b.lots[uid];
}
const bidPrice = (l) => (l.bid ? l.bid + Math.max(10, round(l.o.price * 0.075)) : l.o.price);
const buyout = (l) => buyoutPrice(l.o.estimate);
function updateLot(ctx, l, t, notes) {
  if (l.done) return;
  while (l.schedule[l.next]?.at <= t) {
    const ai = l.schedule[l.next++],
      n = bidPrice(l);
    if (n > ai.limit) continue;
    if (l.held) {
      ctx.S.cash += l.held;
      l.held = 0;
      notes.push('Outbid on ' + l.o.name + ' · bid refunded');
    }
    l.bid = n;
    l.history.push([ai.name, n]);
  }
  if (t >= l.end) {
    l.done = true;
    if (l.held) {
      if (acquire(ctx, l.o, l.held)) {
        l.won = true;
        notes.push('Delivered ' + l.o.name + ' · auction won');
      } else {
        ctx.S.cash += l.held;
        notes.push('Auction refunded · full garage');
      }
      l.held = 0;
    } else if (l.watch) notes.push('Watchlist closed · ' + l.o.name);
  }
}
function complete(ctx, b, id, stage) {
  const f = data(ctx, id);
  const keys =
    stage === 1
      ? ['engine', 'radiator']
      : stage === 2
        ? ['shafts', 'clutch', 'tyres']
        : conditions;
  f.condition ??= {};
  for (const k of keys) f.condition[k] = 100;
  if (keys.includes('engine')) f.oil = f.filter = 100;
  if (keys.includes('tyres')) delete f.tyreHealth;
  f.used.stage = stage;
  if (stage === 3) {
    f.used.restored = true;
    if (f.used.barn) {
      const build = ctx.S.builds[id];
      const i = barnList(ctx).findIndex((x) => x.id === id);
      build.paint.body = ['#235844', '#6e163e', '#2440b4', '#769287'][i];
      if (id === ctx.S.carId) {
        ctx.S.paint.body = build.paint.body;
      }
    }
  }
}
function restoration(ctx, b, id) {
  const f = data(ctx, id),
    stage = f.used?.barn ? (f.used.stage || 0) + 1 : 3;
  const costs = ['', 'Rebuild engine', 'Replace running gear', 'Restore body & trim'];
  const price = Math.max(
    60,
    round(
      ctx.getCar(id)[5] * (f.used?.barn ? 0.041 : 0.0017 * (100 - health(f))) * benefits(ctx).repair,
    ),
  );
  return {
    stage,
    name: f.used?.barn ? costs[stage] : 'Full reconditioning',
    price,
    seconds: Math.ceil(
      120 / (1 + level(b, 'mechanic') * 0.18 + Number(!!b.gear.lift) * 0.35 + level(b, 'body') * 0.1),
    ),
  };
}
function settle(ctx, t) {
  const b = state(ctx),
    notes = [];
  const last = Number.isSafeInteger(b.last) && b.last > 0 ? b.last : t;
  const now = Math.max(t, last);
  const elapsed = Math.min(now - last, 8 * hour);
  const pay = (b.remainder || 0) + crew(b).net * elapsed;
  const wages = Math.floor(pay / hour);
  b.remainder = pay % hour;
  b.last = now;
  if (wages) {
    cashIn(ctx, wages);
    notes.push('Workshop net ' + ctx.money(wages) + (now - last > 8 * hour ? ' · 8h cap' : ''));
  }
  b.jobs = b.jobs.filter((j) => {
    if (j.due > now) return true;
    cashIn(ctx, j.reward);
    // The queue is consumed on settlement. Keep just the last completed
    // booking per job type so its card can still be found after a reload.
    if (!record(b.jobNews)) b.jobNews = {};
    b.jobNews[j.index] = { due: j.due, reward: j.reward };
    notes.push(jobs[j.index][0] + ' +' + ctx.money(j.reward));
    for (const person of Object.values(b.staff)) {
      person.xp++;
      if (person.xp >= person.level * 4 && person.level < 5) {
        person.level++;
        person.xp = 0;
      }
    }
    return false;
  });
  for (const [id, o] of Object.entries(b.orders)) {
    const f = ctx.city.fleet[id];
    if (!owned(ctx, id) || !f?.used || f.used.ticket !== o.ticket) {
      delete b.orders[id];
      continue;
    }
    if (now >= o.arrival && !o.arrived) {
      o.arrived = true;
      notes.push('Delivered parts for ' + ctx.getCar(id)[2]);
    }
    if (now >= o.due) {
      complete(ctx, b, id, o.stage);
      f.used.completedTicket = o.ticket;
      delete b.orders[id];
      notes.push('Restoration complete · ' + ctx.getCar(id)[2]);
    }
  }
  // Jobs and restoration orders already point to the right card in Cars.
  // Keep their receipts in Messages without a second alert on Driver.
  const receipts = notes.length;
  for (const [key, l] of Object.entries(b.lots)) {
    updateLot(ctx, l, now, notes);
    if (l.done && now - l.end > rotation) delete b.lots[key];
  }
  for (const [key, l] of Object.entries(b.sales)) {
    if (now >= l.end) {
      const final = l.offers.at(-1);
      cashIn(ctx, final);
      notes.push('Sold ' + l.name + ' · ' + ctx.money(final));
      delete b.sales[key];
    }
  }
  for (const uid of Object.keys(b.seen)) {
    if (!uid.startsWith('barn-') && Number(uid.split('-')[1]) !== bucket(now)) delete b.seen[uid];
  }
  notes.forEach((note, i) => ctx.log(note, {quiet:i < receipts}));
  return notes.join(' · ');
}
export function offline(ctx, now = Date.now()) {
  return settle(ctx, now);
}
// Gate new purchases, not delivery. A bid already held in escrow on an
// older save must still settle, and a legacy owner can buy a second build.
function marketLock(ctx, item) {
  if (!item.id || owned(ctx, item.id)) return '';
  const requirement = carLock(ctx.city, item.id);
  if (requirement) return requirement;
  if (item.kind === 'auction' && ctx.getCar(item.id)[6] > 0 && !ctx.city.wins)
    return 'Win a career race to enter rare vehicle auctions';
  return '';
}
function canPurchase(ctx, item) {
  return marketLock(ctx, item) || (item.id && !space(ctx) ? 'Add parking in Workshop first' : '');
}
function sale(ctx, b, name, base, t) {
  const key = 'sale' + (b.serial = (b.serial || 0) + 1);
  b.sales[key] = {
    name,
    end: t + 3 * minute,
    offers: [0.85, 0.96, 1 + seed(key + name) * 0.11].map((m) => round(m * base)),
  };
}
function ask(b, item) {
  return round(item.price * (b.seen[item.uid]?.haggled ? 1 - item.discount / 100 : 1));
}
function find(ctx, id, t) {
  const project = barnList(ctx).find((x) => x.id === id);
  return project?.unlocked && !project.claimed ? order(ctx, t, 'barn', id) : null;
}
function execute(ctx, cmd, key, t) {
  const b = state(ctx),
    S = ctx.S;
  function spend(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > S.cash) return false;
    S.cash -= amount;
    return true;
  }
  const no = 'Not enough cash';
  const n = Number(key);
  if (cmd === 'parking') {
    if (b.parking >= 10) return 'Parking limit reached';
    if (!spend(1200 + 850 * b.parking)) return no;
    b.parking++;
    return 'Added a parking space';
  }
  if (cmd === 'property') {
    if (n !== b.property + 1 || !properties[n]) return 'Property unavailable';
    if (!spend(properties[n][2])) return no;
    b.property = n;
    return properties[n][0] + ' unlocked';
  }
  if (cmd === 'gear' && Object.hasOwn(equipment, key)) {
    if (b.gear[key]) return 'Already installed';
    if (!spend(equipment[key][1])) return no;
    b.gear[key] = true;
    return equipment[key][0] + ' installed';
  }
  if (cmd === 'style' && colours[n]) {
    b.tint = n;
    return 'Workshop colour changed';
  }
  if ((cmd === 'hire' || cmd === 'train') && Object.hasOwn(employees, key)) {
    const lv = level(b, key);
    if ((cmd === 'hire' && lv) || (cmd === 'train' && (!lv || lv >= 5))) return 'Unavailable';
    if (!spend(lv ? lv * 300 : employees[key][1])) return no;
    b.staff[key] = { level: lv + 1, xp: 0 };
    return employees[key][0] + ' · level ' + (lv + 1);
  }
  if (cmd === 'job' && jobs[n]) {
    const j = jobInfo(b, n);
    if (!j.ready) return 'Equipment required';
    if (b.jobs.length >= benefits(ctx).slots) return 'All bays occupied';
    if (b.jobs.some((x) => x.index === n)) return 'Already in progress';
    const reward = round(j.reward * (Math.floor(t / hour) % jobs.length === n ? 1.25 : 1));
    b.jobs.push({ index: n, due: t + 1000 * j.seconds, reward });
    return 'Job accepted · ' + ctx.money(reward);
  }
  if (cmd === 'help') {
    if (S.cash >= 300 || b.help === ctx.city.wins) return 'Win a race or take a job';
    b.help = ctx.city.wins;
    cashIn(ctx, 300);
    return 'Recovery delivery · +£300';
  }
  if (['inspect', 'haggle', 'buy', 'recover'].includes(cmd)) {
    const o =
      cmd === 'recover' ? find(ctx, key, t) : listings(ctx, t, 'used').find((x) => x.uid === key);
    if (!o) return (cmd === 'recover' && barnList(ctx).find(x => x.id === key)?.requirement) || 'Listing expired';
    const requirement = marketLock(ctx, o);
    if (requirement) return requirement;
    const record = (b.seen[o.uid] ??= {});
    if (record.sold) return 'Sold';
    if (cmd === 'inspect') {
      if (record.inspected) return 'Already checked';
      if (!spend(b.gear.diagnostics ? 0 : 35)) return no;
      record.inspected = true;
      return o.fault ? 'Fault found · ' + o.fault : 'No hidden fault detected';
    }
    if (cmd === 'haggle') {
      record.haggled = true;
      return o.discount ? 'Seller accepts ' + ctx.money(ask(b, o)) : 'Seller declined';
    }
    if (!space(ctx)) return 'Add parking in Workshop first';
    const price = ask(b, o);
    if (!spend(price)) return no;
    if (!acquire(ctx, o, price)) {
      S.cash += price;
      return 'Delivery failed · refunded';
    }
    record.sold = true;
    if (cmd === 'recover') b.claimed[o.id] = true;
    return 'Delivered ' + o.name;
  }
  if (['restore', 'rush'].includes(cmd) && owned(ctx, key)) {
    const f = data(ctx, key);
    if (!f.used || f.used.restored || b.orders[key]) return 'No work available';
    const { price, stage, seconds } = restoration(ctx, b, key);
    const cost = cmd === 'rush' ? Math.ceil(price * 1.25) : price;
    if (!spend(cost)) return no;
    f.used.paid += cost;
    if (cmd === 'rush') {
      complete(ctx, b, key, stage);
      return 'Restored · ' + ctx.getCar(key)[2];
    }
    f.used.ticket = b.serial = (b.serial || 0) + 1;
    b.orders[key] = {
      ticket: f.used.ticket,
      stage,
      arrival: t + seconds * 400,
      due: t + seconds * 1000,
    };
    return 'Parts ordered';
  }
  if (cmd === 'sell' || cmd === 'consign' || cmd === 'sell-build') {
    const specific = cmd === 'sell-build';
    const id = specific ? key?.id : key;
    if (!owned(ctx, id) || (ctx.countCars?.() ?? Object.keys(S.builds).length) < 2) return 'Keep at least one car';
    const row = specific && ctx.entries().find(x => x.serial === key.serial && x.id === id);
    if (specific && (!row || row.serial === ctx.city.fleet[S.carId].serial || ctx.city.stake))
      return 'This build is unavailable';
    if (b.orders[id] && (!row || ctx.city.fleet[id].serial === row.serial)) return 'Finish repairs first';
    const base = row ? buildAppraisal(ctx, row, t) : appraisal(ctx, id, t);
    if (row && key.price !== base) return 'Offer changed. Check the new price before selling.';
    const name = ctx.getCar(id)[2] + (row ? ' #' + String(row.serial).padStart(2, '0') : '');
    if (!ctx.remove(id, row?.serial)) return 'Cannot transfer vehicle';
    if (!S.builds[id]) delete ctx.city.fleet[id];
    if (cmd !== 'consign') {
      cashIn(ctx, base);
      return 'Sold ' + name + ' · ' + ctx.money(base);
    }
    sale(ctx, b, name, base, t);
    return name + ' listed for three minutes';
  }
  if (['watch', 'check', 'bid', 'out'].includes(cmd)) {
    const o = listings(ctx, t, 'auction').find((x) => x.uid === key);
    if (!o) return 'Lot closed';
    const l = lot(ctx, b, o, t);
    if (l.done) return 'Lot closed';
    if (cmd === 'watch') {
      l.watch = !l.watch;
      return l.watch ? 'Added to watchlist' : 'Removed from watchlist';
    }
    if (cmd === 'check') {
      l.checked = true;
      return 'Inspection complete';
    }
    const err = canPurchase(ctx, o);
    if (err) return err;
    if (l.held && cmd === 'bid') return 'You lead';
    const amount = cmd === 'out' ? buyout(l) : bidPrice(l);
    if (amount >= buyout(l) && cmd === 'bid') return 'Use buy now';
    if (!spend(amount - l.held)) return no;
    if (cmd === 'out') {
      if (!acquire(ctx, l.o, amount)) {
        S.cash += amount - l.held;
        return 'Refunded';
      }
      l.done = l.won = true;
      l.held = 0;
    } else l.held = amount;
    l.bid = amount;
    l.history.push(['You', amount]);
    return l.done ? 'Delivered ' + l.o.name : 'Bid placed · funds held';
  }
  if (['fit', 'list', 'sell-spare'].includes(cmd) && String(key) === String(n) && spares[n] && b.spares[n] > 0) {
    const [name, k, i, price] = spares[n];
    const cost = spareCost(b, n);
    const payout = resaleValue(cost);
    if (cmd === 'fit') {
      if (S.owned[k]?.includes(i)) return 'Your current car already owns this part';
      install(S, k, i, cost);
      install(S.builds[S.carId], k, i, cost);
    } else if (cmd === 'list') sale(ctx, b, name, price * 0.89, t);
    else cashIn(ctx, payout);
    if (b.spareReceipts[n]?.length === b.spares[n]) b.spareReceipts[n].shift();
    b.spares[n]--;
    if (cmd === 'sell-spare') return 'Sold ' + name + ' · ' + ctx.money(payout);
    return cmd === 'fit' ? 'Fitted ' + name : 'Part listed';
  }
  return 'Unavailable';
}
export function trade(ctx, cmd, key, t = Date.now()) {
  settle(ctx, t);
  const msg = execute(ctx, cmd, key, state(ctx).last);
  if (msg.startsWith('Delivered') || msg.startsWith('Sold') || msg.includes('listed')) ctx.log(msg, {quiet:true});
  ctx.save();
  return msg;
}

// Screen helpers. Only static strings and escaped game fields enter markup.
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const button = (label, cmd, key = '', primary = false, disabled = false) =>
  `<button type="button" class="${primary ? 'primary' : 'secondary'}" data-trade="${cmd}" data-key="${esc(key)}" ${disabled ? 'disabled' : ''}>${esc(label)}</button>`;
const card = (body, extra = '') => `<article class="ct-card ${extra}">${body}</article>`;
const muted = (text) => `<p class="ct-muted">${text}</p>`;
const accessHint = (text) => `<p class="car-access"><b>Career</b> ${esc(text)}</p>`;
const title = (title, right = '') =>
  `<div class="ct-row"><h3>${esc(title)}</h3><strong class="ct-price">${esc(right)}</strong></div>`;
const controls = (...buttons) => `<div class="bz-actions">${buttons.join('')}</div>`;
const meter = (value, label) =>
  `<div class="bz-meter"><div class="ct-row"><b>${esc(label)}</b><span>${round(value)}%</span></div><i><u style="width:${clamp(round(value), 0, 100)}%;background:${value < 45 ? '#ff8167' : value < 70 ? '#ffc172' : '#ff6976'}"></u></i></div>`;
const timer = (t) => `<time data-deadline="${t}"></time>`;
const clock = (n) => {
  const secs = Math.max(0, Math.ceil(n / 1000));
  return Math.floor(secs / 60) + 'm ' + String(secs % 60).padStart(2, '0') + 's';
};
const thumb = (id) =>
  `<img class="bz-thumb" loading="lazy" alt="" src="./models/cards/${esc(id)}.webp?v=26">`;
const views = {
  market: [
    ['used', 'Buy'],
    ['sell', 'My cars'],
    ['barn', 'Barn finds'],
  ],
  workshop: [
    ['jobs', 'Jobs'],
    ['garage', 'Property'],
    ['gear', 'Equipment'],
    ['crew', 'Team'],
  ],
  auction: [
    ['lots', 'Lots'],
    ['saved', 'Watching'],
    ['seller', 'List & track'],
  ],
};
const names = { market: 'Motor exchange', workshop: 'Workshop', auction: 'Auction house' };
function header(ctx, route, view, b) {
  const t = views[route];
  const slots = benefits(ctx).capacity;
  return `<div class="bz-header"><div class="ct-tag">${properties[b.property][0]}</div><div class="ct-row"><h2>${names[route]}</h2><span>${ctx.countCars?.() ?? Object.keys(ctx.S.builds).length} / ${slots} cars</span></div>
 <div class="bz-tabs">${t.map(([v, n]) => button(n, 'tab', v, v === view)).join('')}</div></div>`;
}
function report(o, checked) {
  const mods = Object.keys(o.mods).join(', ') || 'Factory spec';
  return (
    muted(
      `${o.used.year} · ${o.used.miles.toLocaleString('en-GB')} miles · ${o.used.owners} previous keepers<br>${o.used.history} service history · ${mods}`,
    ) +
    meter(checked ? o.condition.engine : o.engine, 'Engine') +
    meter(o.health, 'Mechanical') +
    muted(
      checked
        ? o.fault
          ? `<strong class="bz-bad">Fault · ${o.fault} ${o.condition[o.fault]}%</strong>`
          : 'Inspection passed'
        : 'Seller figures · hidden faults possible',
    )
  );
}
function usedListings(ctx, b, t) {
  const money = ctx.money;
  return (
    muted(
      'New listings in ' +
        timer((bucket(t) + 1) * rotation) +
        ' · Stock photos. Check modifications before purchase.',
    ) +
    listings(ctx, t, 'used')
      .map((o) => {
        const x = b.seen[o.uid] || {},
          sold = x.sold;
        const price = ask(b, o), requirement = marketLock(ctx, o);
        if (sold) return card(title(o.name, owned(ctx, o.id) ? 'Owned' : 'Sold'));
        if (requirement)
          return card(thumb(o.id) + title(o.name, money(price)) + accessHint(requirement));
        return card(
          thumb(o.id) +
            title(o.name, money(price)) +
            muted('“' + o.seller + '”') +
            report(o, x.inspected) +
            `<div class="ct-row"><small>Market estimate</small><b>${money(o.estimate)}</b></div>` +
            controls(
              button(
                x.inspected ? 'Inspected' : b.gear.diagnostics ? 'Inspect free' : 'Inspect · £35',
                'inspect',
                o.uid,
                false,
                x.inspected,
              ),
              button(
                x.haggled ? (o.discount ? o.discount + '% off' : 'Firm price') : 'Negotiate',
                'haggle',
                o.uid,
                false,
                x.haggled,
              ),
            ) +
            controls(
              !space(ctx)
                ? button('Add parking', 'go', 'workshop:garage', true)
                : button('Buy · ' + money(price), 'buy', o.uid, true, price > ctx.S.cash),
            ),
        );
      })
      .join('')
  );
}
function projects(ctx, b, t) {
  return (
    muted('Explore districts and win career events to follow local leads.') +
    barnList(ctx)
      .map((x, i) => {
        if (x.requirement) return card(title(x.name, 'Locked') + accessHint(x.requirement));
        if (!x.unlocked)
          return card(
            title('Lead ' + (i + 1) + ' · Unconfirmed') +
              muted(
                'Reach district ' + (x.district + 1) + ' and score ' + (i * 2 + 2) + ' career wins.',
              ),
          );
        if (x.claimed)
          return card(
            title(x.name, 'Recovered') +
              muted(
                owned(ctx, x.id)
                  ? 'See My cars to complete restoration.'
                  : 'This discovery has already been recovered.',
              ),
          );
        const o = find(ctx, x.id, t);
        return card(
          thumb(x.id) +
            title(x.name, 'District ' + (x.district + 1)) +
            muted(
              'Unverified engine, missing clutch and tyres. Restore all three stages to unlock a heritage paint scheme.',
            ) +
            controls(
              !space(ctx)
                  ? button('Add parking', 'go', 'workshop:garage')
                  : button(
                      'Recover · ' + ctx.money(o.price),
                      'recover',
                      x.id,
                      true,
                      o.price > ctx.S.cash,
                    ),
            ),
        );
      })
      .join('')
  );
}
function myCars(ctx, b, t, auction) {
  const { S, money } = ctx,
    ids = Object.keys(S.builds), total = ctx.countCars?.() ?? ids.length;
  return (
    (total > ids.length ? controls(button('View parked builds', 'go', 'collection')) +
       muted('Sell a parked car directly in My builds. Switch to it first for restoration or auction.') : '') +
    (total === 1
      ? muted('Keep one car to race. Acquire another before selling.')
      : muted(
          auction
            ? 'Listing transfers the car immediately. Highest bid pays in three minutes.'
            : 'Local demand moves every 30 minutes. Sale quotes reflect fitted parts, condition and mileage.',
        )) +
    ids
      .map((id) => {
        const f = data(ctx, id),
          u = f.used,
          price = appraisal(ctx, id, t),
          ongoing = b.orders[id],
          locked = total === 1 || ongoing;
        const profit = u ? price - u.paid : 0;
        const stage = u?.stage || 0,
          fix = u && !u.restored ? restoration(ctx, b, id) : null;
        const priceInfo = `${demand(id, t) > 1 ? 'Rising' : 'Quiet'} demand · ${round(ctx.stats(id).hp)} hp · ${health(f)}% condition`;
        const cashflow = u
          ? `<br>${Number(u.miles).toLocaleString('en-GB')} miles · ${money(u.paid)} purchase & workshop · ${profit < 0 ? '−' : '+'}${money(Math.abs(profit))} vs offer`
          : '';
        let body = title(ctx.getCar(id)[2] + (f.serial ? " #"+String(f.serial).padStart(2,"0") : ""), money(price)) + muted(priceInfo + cashflow);
        if (auction)
          return card(body + controls(button('List at auction', 'consign', id, false, locked)));
        if (u?.barn)
          body += meter(
            (stage * 100) / 3,
            stage === 3 ? 'Heritage finish applied' : 'Barn restoration',
          );
        if (ongoing)
          body += muted(
            ongoing.arrived
              ? 'Fitting parts · ' + timer(ongoing.due)
              : 'Parts arriving in ' + timer(ongoing.arrival),
          );
        else if (fix)
          body +=
            `<strong>${fix.name}</strong>` +
            controls(
              button(
                clock(fix.seconds * 1000) + ' · ' + money(fix.price),
                'restore',
                id,
                false,
                S.cash < fix.price,
              ),
              button(
                'Now · ' + money(Math.ceil(fix.price * 1.25)),
                'rush',
                id,
                false,
                S.cash < Math.ceil(fix.price * 1.25),
              ),
            );
        body += controls(
          button('Car condition', 'service', id),
          button('Sell · ' + money(price), 'sell', id, false, locked),
        );
        return card(thumb(id) + body);
      })
      .join('')
  );
}
function jobsScreen(ctx, b, t) {
  const { money } = ctx,
    net = crew(b).net;
  const feature = Math.floor(t / hour) % jobs.length;
  const shift = ctx.city.courier;
  let content = card(
    title('Parts courier', money(hourlyRate) + '/h') +
    muted('Earn £1 every 4 minutes while Revline is closed or in the background. No bay needed.') +
    (shift?.last ? '<div class="ct-row bz-pay"><b>Last shift +' + money(shift.last) +
      '</b><span>' + money(shift.total) + ' earned</span></div>' : ''),
    'bz-courier',
  ) + card(
    title('Customer bays', b.jobs.length + ' / ' + benefits(ctx).slots) +
      muted(
        'Jobs finish automatically, including while away. Staff income is capped at eight hours per visit. You can race while the crew works.',
      ) +
      b.jobs
        .map(
          (j) =>
            `<div class="bz-job ct-row">${jobs[j.index][0]} · ${money(j.reward)} ${timer(j.due)}</div>`,
        )
        .join('') +
      (net ? muted('Other bookings after payroll · ' + money(net) + '/h') : ''),
  );
  if (ctx.S.cash < 300 && b.help !== ctx.city.wins)
    content += card(
      title('Emergency delivery', '+£300') +
        muted('Complete a parts run. Available once per career win while funds are low.') +
        controls(button('Deliver now', 'help', '', true)),
    );
  const busy = b.jobs.length >= benefits(ctx).slots;
  return (
    content +
    jobs
      .map((_, i) => {
        const j = jobInfo(b, i),
          covered = b.jobs.some((x) => x.index === i),
          bonus = i === feature;
        return card(
          title(j.name, money(round(j.reward * (bonus ? 1.25 : 1)))) +
            muted(clock(j.seconds * 1000) + (bonus ? ' · Hourly feature +25%' : '')) +
            controls(
              !j.ready
                ? button('Needs ' + equipment[j.tool][0], 'tab', 'gear')
                : button(
                    covered ? 'In progress' : busy ? 'Bays full' : 'Accept job',
                    'job',
                    i,
                    !busy,
                    covered || busy,
                  ),
            ),
        );
      })
      .join('')
  );
}
function propertyScreen(ctx, b) {
  const [label, slots] = properties[b.property],
    next = properties[b.property + 1],
    accent = colours[b.tint];
  const cost = 1200 + b.parking * 850;
  const scenes = [
    'Brick lane',
    'Twin doors',
    'Service bays',
    'Steel rafters',
    'Glass atrium',
    'Collector lounge',
  ];
  return (
    card(
      `<div class="bz-room bz-room-${b.property} ${b.gear.lights ? 'lit' : ''}" style="--accent:${accent}"><div class="bz-lamps"></div>${thumb(ctx.S.carId)}<strong>${scenes[b.property]}</strong></div>` +
        title(label, slots + b.parking + ' spaces') +
        muted('Choose the accent colour for this workshop.') +
        `<div class="bz-colours">${colours.map((c, i) => `<button data-trade="style" data-key="${i}" style="--accent:${c}" aria-label="Accent ${i + 1}" aria-pressed="${i === b.tint}"></button>`).join('')}</div>` +
        controls(
          button(
            b.parking < 10 ? 'Extra space · ' + ctx.money(cost) : 'Maximum parking',
            'parking',
            '',
            false,
            b.parking >= 10 || cost > ctx.S.cash,
          ),
        ),
    ) +
    (next
      ? card(
          title(next[0], ctx.money(next[2])) +
            muted(next[1] + ' vehicle bays plus all your additional parking.') +
            controls(button('Move workshop', 'property', b.property + 1, true, ctx.S.cash < next[2])),
        )
      : '') +
    `<details class="ct-card"><summary>Property ladder</summary>${properties.map(([name, count, p]) => muted(name + ' · ' + count + ' spaces · ' + ctx.money(p))).join('')}</details>`
  );
}
function gearScreen(ctx, b) {
  return Object.entries(equipment)
    .map(([k, [name, cost, description]]) =>
      card(
        title(name, b.gear[k] ? 'Installed' : ctx.money(cost)) +
          muted(description) +
          (b.gear[k] ? '' : controls(button('Install', 'gear', k, false, cost > ctx.S.cash))),
      ),
    )
    .join('');
}
function crewScreen(ctx, b) {
  const c = crew(b),
    money = ctx.money;
  return (
    card(
      title('Net bookings', money(c.net) + '/h') +
        muted(
          money(c.takings) +
            ' gross · ' +
            money(c.wages) +
            ' payroll each hour. Pay is deducted only from bookings. Staff earn experience from customer jobs.',
        ),
    ) +
    Object.entries(employees)
      .map(([k, [name, cost, salary, description]]) => {
        const lv = level(b, k);
        return card(
          title(name, lv ? 'Level ' + lv : money(cost)) +
            muted(description + ' · ' + money(salary) + '/h salary') +
            (lv && lv < 5 ? meter((b.staff[k].xp / (lv * 4)) * 100, 'Experience') : '') +
            controls(
              lv
                ? button(
                    lv === 5 ? 'Fully trained' : 'Train · ' + money(lv * 300),
                    'train',
                    k,
                    false,
                    lv === 5 || lv * 300 > ctx.S.cash,
                  )
                : button('Hire', 'hire', k, false, cost > ctx.S.cash),
            ),
        );
      })
      .join('')
  );
}

function auction(ctx, b, t, watch) {
  const stock = listings(ctx, t, 'auction').map((o) => lot(ctx, b, o, t));
  const lots = stock.filter((l) => !watch || l.watch);
  const live = lots
    .map((l) => {
      const o = l.o,
        requirement = marketLock(ctx, o),
        price = bidPrice(l),
        fixed = buyout(l),
        remaining = fixed - l.held;
      if (l.done) return card(title(o.name, l.won ? 'Delivered' : 'Closed'));
      const history = l.history
        .map(([name, p]) => `<li>${esc(name)} <strong>${ctx.money(p)}</strong></li>`)
        .join('');
      const detail = o.id
        ? report(o, l.checked)
        : muted('Discontinued part · applies once to your current build or can be relisted.');
      return card(
        (o.id ? thumb(o.id) : '') +
          title(o.name, ctx.money(l.bid || o.price)) +
          muted(
            (l.bid ? (l.held ? 'Your bid leads' : 'Current high bid') : 'Starting price') +
              ' · ' +
              timer(l.end),
          ) +
          detail +
          controls(
            button(l.watch ? 'Unwatch' : 'Watch', 'watch', o.uid),
            o.id ? button(l.checked ? 'Inspected' : 'Inspect', 'check', o.uid, false, l.checked) : '',
          ) +
          (requirement
            ? accessHint(requirement)
            : o.id && !space(ctx)
            ? controls(button('Add parking', 'go', 'workshop:garage', true))
            : controls(
                button(
                  l.held ? 'Leading' : 'Bid ' + ctx.money(price),
                  'bid',
                  o.uid,
                  true,
                  !!l.held || price > ctx.S.cash || price >= fixed,
                ),
                button('Buy ' + ctx.money(fixed), 'out', o.uid, false, remaining > ctx.S.cash),
              )) +
          `<details data-history="${esc(o.uid)}"><summary>Bid history · ${l.history.length}</summary><ul>${history || 'No bids yet'}</ul></details>`,
      );
    })
    .join('');
  return (
    muted(
      'Simulated bidders · Your highest bid is held until outbid or delivery. Unavailable spaces and duplicates are refunded.',
    ) + (live || card(title('No watched lots') + muted('Watch a vehicle or part to track bids here.')))
  );
}
function consignments(ctx, b, t) {
  const sales = Object.values(b.sales)
    .map((l) => {
      const available = l.offers.slice(
        0,
        Math.min(3, Math.ceil((t - l.end + 3 * minute + 1) / minute)),
      );
      const current = available.at(-1) || l.offers[0];
      return card(
        title(l.name, ctx.money(current)) +
          muted('Current offer · closes in ' + timer(l.end)) +
          muted('Bids · ' + available.map((n) => ctx.money(n)).join(' → ')),
      );
    })
    .join('');
  const sp = spares
    .map(([name], i) =>
      b.spares[i]
        ? card(
            title(name, '×' + b.spares[i]) +
              controls(
                button('Fit to ' + ctx.getCar(ctx.S.carId)[2], 'fit', i),
                button('List part', 'list', i),
                button('Sell · ' + ctx.money(resaleValue(spareCost(b, i))), 'sell-spare', i),
              ),
          )
        : '',
    )
    .join('');
  return sales + sp + myCars(ctx, b, t, true);
}
function screen(host, ctx, route, initial) {
  const b = state(ctx);
  let view = views[route].find(([id]) => id === initial)?.[0] || views[route][0][0];
  let lastBucket = 0,
    lastCount = 0;
  function render(reset = false) {
    const now = Math.max(b.last || 0, Date.now());
    lastBucket = bucket(now);
    lastCount = Math.floor(now / minute);
    const open = Array.from(host.querySelectorAll('details[open]'), (e) => e.dataset.history);
    const pos = host.scrollTop;
    const screens = {
      used: () => usedListings(ctx, b, now),
      sell: () => myCars(ctx, b, now, false),
      barn: () => projects(ctx, b, now),
      jobs: () => jobsScreen(ctx, b, now),
      garage: () => propertyScreen(ctx, b),
      gear: () => gearScreen(ctx, b),
      crew: () => crewScreen(ctx, b),
      lots: () => auction(ctx, b, now, false),
      saved: () => auction(ctx, b, now, true),
      seller: () => consignments(ctx, b, now),
    };
    const body = screens[view]();
    const more = Object.keys(views)
      .filter((k) => k !== route)
      .map((k) => button(names[k], 'go', k))
      .join('');
    host.innerHTML = `<section class="ct-page bz">${header(ctx, route, view, b)}${body}${controls(more)}</section>`;
    for (const el of host.querySelectorAll('details[data-history]'))
      if (open.includes(el.dataset.history)) el.open = true;
    host.scrollTop = reset ? 0 : pos;
    clockTick(now);
    ctx.badges?.(route, view);
    const wallet = document.getElementById('ct-cash');
    if (wallet) wallet.textContent = ctx.money(ctx.S.cash);
  }
  function clockTick(now) {
    for (const el of host.querySelectorAll('[data-deadline]'))
      el.textContent = clock(Number(el.dataset.deadline) - now);
  }
  function transact(e) {
    const node = e.target.closest('button[data-trade]');
    if (!node || node.disabled || !host.contains(node)) return;
    const { trade: cmd, key } = node.dataset;
    if (cmd === 'tab') {
      view = key;
      render(true);
      return;
    }
    if (cmd === 'go') {
      ctx.go(...key.split(':'));
      return;
    }
    if (cmd === 'service') {
      if (ctx.equip(key)) {
        ctx.save();
        ctx.go('service');
      }
      return;
    }
    if (
      (cmd === 'sell' || cmd === 'consign') &&
      !confirm('Transfer your ' + ctx.getCar(key)[2] + ' with all fitted parts? This cannot be undone.')
    )
      return;
    if (cmd === 'list' && !confirm('Transfer this part to the auction?')) return;
    if (cmd === 'sell-spare') {
      if (!b.spares[key] || !spares[key]) return;
      const cost = spareCost(b, key);
      if (!confirm('Sell ' + spares[key][0] + ' for ' + ctx.money(resaleValue(cost)) +
        ' (60% of ' + ctx.money(cost) + ')? This cannot be undone.')) return;
    }
    // Revalidate stale screens before spending any money. In particular an AI
    // bid can arrive while the tab is in the background or on an old offer.
    const now = Math.max(b.last || 0, Date.now());
    if (bucket(now) !== lastBucket) {
      settle(ctx, now);
      ctx.save();
      render();
      ctx.notify('Listings refreshed. Review the new prices.');
      return;
    }
    const live = b.lots[key];
    if (cmd === 'bid' && live && live.schedule[live.next]?.at <= now) {
      settle(ctx, now);
      ctx.save();
      render();
      ctx.notify('Bids updated. Review the current price.');
      return;
    }
    const msg = trade(ctx, cmd, key, now);
    if (cmd === 'recover' && msg.startsWith('Delivered')) {
      view = 'sell';
      render(true);
    } else render();
    ctx.notify(msg);
  }
  const summary = settle(ctx, Date.now());
  if (summary) ctx.notify(summary);
  ctx.save();
  render();
  host.addEventListener('click', transact);
  const resume = () => render();
  host.addEventListener('resume-trade', resume);
  const interval = setInterval(() => {
    if (document.hidden || !host.isConnected) return;
    const now = Math.max(b.last || 0, Date.now());
    const changed =
      bucket(now) !== lastBucket ||
      lastCount !== Math.floor(now / minute) ||
      b.jobs.some((j) => j.due <= now) ||
      Object.values(b.orders).some((o) => o.due <= now || (!o.arrived && o.arrival <= now)) ||
      Object.values(b.sales).some((s) => s.end <= now) ||
      Object.values(b.lots).some((l) => !l.done && (l.end <= now || l.schedule[l.next]?.at <= now));
    if (!changed) {
      clockTick(now);
      return;
    }
    const summary = settle(ctx, now);
    if (summary) ctx.notify(summary);
    ctx.save();
    render();
  }, 1000);
  return () => {
    clearInterval(interval);
    host.removeEventListener("resume-trade", resume);
    host.removeEventListener('click', transact);
  };
}
export const marketScreen = (host, ctx, param) => screen(host, ctx, 'market', param);
export const workshopScreen = (host, ctx, param) => screen(host, ctx, 'workshop', param);
export const auctionScreen = (host, ctx, param) => screen(host, ctx, 'auction', param);
