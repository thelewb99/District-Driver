// The storage key is stable across releases. Catalog version is independent of
// the career schema so that the original body-kit migration only runs once.
const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
function decode(raw) {
  try {
    const value = JSON.parse(raw);
    if (plain(value) && Number.isFinite(value.cash) && value.cash >= 0)
      return value;
  } catch {}
  return null;
}
export function loadCareer(key) {
  try {
    const current = decode(localStorage.getItem(key));
    if (current) return current;
    const previous = decode(localStorage.getItem(key + ".backup"));
    if (previous) {
      console.warn("Loading the last valid garage backup.");
      // Preserve the known-good rollback copy. Storage can be readable
      // even when the device has no room to write the primary slot.
      try {
        localStorage.setItem(key, JSON.stringify(previous));
      } catch {
        console.warn("Using the recovered garage in memory until storage is writable.");
      }
    }
    return previous;
  } catch {
    return null;
  }
}
export function storeCareer(key, value, reset = false) {
  const raw = JSON.stringify(value);
  if (!decode(raw)) throw new Error("Rejected invalid career");
  const prev = localStorage.getItem(key);
  if (prev !== raw && decode(prev) && !reset) {
    try {
      localStorage.setItem(key + ".backup", prev);
    } catch {}
  }
  localStorage.setItem(key, raw);
  if (reset) localStorage.removeItem(key + ".backup");
  return raw;
}
// Parked copies of a model can become the active car without a page reload.
// Use the same timing rules for every chassis before it can be selected.
export function repairStripBests(rec) {
  return Object.fromEntries(
    ["quarter", "half"]
      .filter((k) => Number.isFinite(rec?.[k]) && rec[k] > 0)
      .map((k) => [k, rec[k]]),
  );
}
export function repairCareer(s, vehicles, bots) {
  s.schemaVersion = 4;
  for (const k of ["tier", "wins", "losses", "meets", "notoriety", "sponsorGifts"])
    if (!Number.isSafeInteger(s[k]) || s[k] < 0) s[k] = 0;
  s.tier = Math.min(s.tier, bots.length);
  if (!(Number.isFinite(s.best) && s.best > 0)) s.best = null;
  if (!Number.isInteger(s.invite) || !bots[s.invite]) s.invite = null;
  if (!Number.isInteger(s.lastInvite) || s.lastInvite > s.wins)
    s.lastInvite = -1;
  // Old rev-battle results stay in existing saves as history only.
  delete s.meetBoost;
  if (!plain(s.builds)) s.builds = null;
  s.stripBests = Object.fromEntries(
    vehicles.map(([id]) => [id, repairStripBests(s.stripBests?.[id])]),
  );
}
export function repairPaint(build, stock) {
  // Only known paint keys, finish names and valid colour values enter styles.
  const finishes = new Set([
    "Gloss",
    "Metallic",
    "Pearl",
    "Satin",
    "Matte",
    "Forged carbon",
    "Woven carbon",
    "Chrome",
    "Brushed metal",
    "Chameleon",
  ]);
  const clean = Object.keys(stock.paint);
  for (const k of clean)
    if (
      !/^#[a-f0-9]{6}$/i.test(build.paint[k]) &&
      !(stock.paint[k] == null && build.paint[k] == null)
    )
      build.paint[k] = stock.paint[k];
  build.finish = Object.fromEntries(
    clean
      .filter((k) => finishes.has(build.finish?.[k]))
      .map((k) => [k, build.finish[k]]),
  );
  for (const key of ["paintOwned", "finishOwned"]) {
    const list = Array.isArray(build[key]) ? build[key] : [];
    build[key] = Array.from(new Set(list.filter((x) => typeof x === "string")));
  }
}

// Prices belong to the chassis, not the driver. Crew terms can change and
// the same exhaust grade can have a different price after an engine swap.
const priced = n => Number.isSafeInteger(n) && n > 0;
export const resaleValue = cost => priced(cost) ? Math.round(cost * .6) : 0;

export function acquirePart(build, key, index, cost, gift = false) {
  if (build.owned[key].includes(index)) return;
  build.owned[key].push(index);
  (build.partReceipts ??= {})[key + ":" + index] = gift ? { gift: cost } : cost;
}

export function repairReceipts(build) {
  const receipts = build.partReceipts;
  build.partReceipts = {};
  if (!plain(receipts)) return;
  for (const [key, indices] of Object.entries(build.owned)) {
    if (!Array.isArray(indices)) continue;
    for (const index of indices) {
      const id = key + ":" + index;
      const receipt = receipts[id];
      if (priced(receipt)) build.partReceipts[id] = receipt;
      else if (priced(receipt?.gift)) build.partReceipts[id] = { gift: receipt.gift };
    }
  }
}

export function partOffers(build, catalogue, stock) {
  const offers = [];
  for (const [key, category, , names, prices] of catalogue) {
    for (const index of new Set(build.owned[key])) {
      // Stock can include more than one option, such as both R33 boot lids.
      if (!Number.isInteger(index) || index <= 0 || !names[index] ||
          stock.owned[key].includes(index) || !priced(prices[index])) continue;
      const id = key + ":" + index, receipt = build.partReceipts?.[id];
      const gift = priced(receipt?.gift), paid = priced(receipt);
      // Older saves, prize cars and district rewards have no receipt.
      const cost = gift ? receipt.gift : paid ? receipt : prices[index];
      offers.push({
        id, key, index, category, name: names[index], gift, paid, cost,
        value: resaleValue(cost), fitted: build.parts[key] === index,
        replacement: names[stock.parts[key]],
      });
    }
  }
  return offers.sort((a, b) => b.gift - a.gift || a.fitted - b.fitted);
}

export function sellPart(build, catalogue, stock, quote) {
  // Recheck the offer on confirmation. A removed item cannot pay out twice.
  const current = partOffers(build, catalogue, stock).find(o => o.id === quote.id);
  if (!current || current.value !== quote.value || current.fitted !== quote.fitted ||
      !Number.isSafeInteger(build.cash + current.value)) return false;
  const { key, index, fitted, value } = current;
  if (fitted) build.parts[key] = stock.parts[key];
  if ((key === "system" && fitted) ||
      (key === "exhaust" && build.parts.legacyPipe === index)) delete build.parts.legacyPipe;
  build.owned[key] = build.owned[key].filter(n => n !== index);
  if (build.partReceipts) delete build.partReceipts[current.id];
  build.cash += value;
  return true;
}

export function milestones(s, vehicles) {
  const owned = vehicles.filter(([id]) => s.builds[id]);
  const records = s.stripBests[s.carId] || {};
  const entries = [
    ["First win", s.wins, 1],
    ["Crowd favourite", s.notoriety, 100],
    ["Collector", owned.length, 5],
    ["District champion", s.tier, 12],
  ];
  const time = (v) => (v ? v.toFixed(3) + " s" : "—");
  return `<div class="personal"><h3>${owned.find(([id]) => id === s.carId)[2]}</h3>
    <div class="records"><div>¼ mile <b>${time(records.quarter)}</b></div><div>½ mile <b>${time(records.half)}</b></div></div>
    <details><summary>Achievements <b>${entries.filter(([, n, total]) => n >= total).length} / ${entries.length}</b></summary>
    ${entries.map(([label, n, total]) => `<div>${label}<strong>${n >= total ? "✓ Earned" : n + " / " + total}</strong></div>`).join("")}</details>
    <details><summary>Collection <b>${owned.length} / ${vehicles.length}</b></summary>
    ${owned.map(([id, , name]) => `<div>${name} <button class="secondary" data-fleet="${id}">${s.carId === id ? "Garage" : "Drive"}</button></div>`).join("")}</details>
  </div>`;
}
