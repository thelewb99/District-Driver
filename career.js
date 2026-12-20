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
