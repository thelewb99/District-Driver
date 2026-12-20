// A bit per difficulty keeps a Driver-only win distinct from three wins.
// Old saves retain cleared events on Normal, including legacy titles.
export const levelNames = ["Normal", "Hard", "Driver"];
export const levelIndex = n => n === 1 || n === 2 ? n : 0;
export function medals(record, title = false) {
  return (Number.isInteger(record?.levels) && record.levels > 0 && record.levels <= 7)
    ? record.levels : record?.wins || title ? 1 : 0;
}
export function mastered(city) {
  let count = 0;
  for (const [id, r] of Object.entries(city?.records || {}))
    if (/^d[0-7]-(?:[0-9]|1[012]|boss|tour)$/.test(id) && medals(r) === 7) count++;
  return count;
}
const places = ["The Backstreets","Industrial Estate","The Docks","Downtown",
  "Mountain Pass","The Airfield","Midnight Highway","The Underground"];
export const districtName = i => places[i];
const carDistricts = {
  golfr:1, m3:1, corvette:1, r33:2, rs3:2, alpine:2, rs4:2, vantage:3,
  lc500:3, v12vantage:3, m3touring:3, trackhawk:4, trx:4, f12:5,
  gt3rs:5, "812":6, temerario:7,
};
const partDistricts = {
  engine:[0,0,0,0,1,1,2,3,5], turbo:[0,0,0,0,1,1,2],
  gearbox:[0,0,0,0,0,1,2], suspension:[0,0,0,0,0,1,1],
  intercooler:[0,0,0,1], fuel:[0,0,0,1], ecu:[0,0,0,1],
};
export const masteryPrizes = [
  ["clutch",3,"Carbon triple plate clutch"],
  ["nitrous",3,"Twin bottle nitrous"],
  ["brakes",7,"Carbon ceramic brakes"],
];
export function masteryHint(city) {
  const n = mastered(city);
  if (n >= masteryPrizes.length) return n + " events mastered · All three performance upgrades unlocked";
  return "Win all three levels on " + (n+1) + (n ? " different events" : " event") +
    " to unlock " + masteryPrizes[n][2] + " · " + n + "/" + (n+1);
}
function requirement(city, district, need) {
  const goals = [];
  if ((city?.unlocked || 0) < district) goals.push("Reach " + districtName(district));
  if (need && mastered(city) < need)
    goals.push("Win all 3 levels on " + need + (need === 1 ? " event" : " different events"));
  return goals.join(" · ");
}
export const carLock = (city, id) => requirement(city, carDistricts[id], id === "temerario" ? 3 : 0);
export function partLock(city, key, grade) {
  const need = masteryPrizes.findIndex(([k,i]) => k === key && i === grade) + 1;
  return requirement(city, partDistricts[key]?.[grade], need);
}

// Build towards a higher output in each district. The early steps use a
// fraction of factory power so even the 105 hp Escort can get started.
// Once a level has been cleared it remains available as a source of cash.
export function minimumPower(stock, district, slot, level, cleared, cap, floor) {
  // Road tune already has a maximum. A second limit would make some
  // cars chase an exact HP figure that no combination of parts produces.
  if (!stock || cleared || slot === 12 || cap) return floor;
  const end = slot === 13;
  const fraction = end ? 1 : slot / 11;
  let hp;
  if (district === 0) {
    if (slot <= 1 && !level) return 0;
    const tune = end ? .30 : [0,0,.05,.07,.10,.13,.155,.18,.21,.23,.24,.27][slot];
    hp = stock * (1 + tune + level * .055);
  } else {
    const start = [0,1.27,1.58,1.85,2.14,2.45,2.65,2.85][district];
    const need = [0,100,130,210,370,550,740,920][district];
    const limit = [0,390,490,590,740,930,1100,1330][district];
    hp = Math.min(limit, Math.max(need, stock * (start + fraction * .29)) * (1 + level * .045));
  }
  return Math.max(floor, Math.round(hp));
}
