// A bit per difficulty keeps a Driver-only win distinct from three wins.
// Old saves retain cleared events on Normal, including legacy titles.
export const levelNames = ["Normal", "Hard", "Driver"];
export const levelIndex = n => n === 1 || n === 2 ? n : 0;
export function medals(record, title = false) {
  return (Number.isInteger(record?.levels) && record.levels > 0 && record.levels <= 7)
    ? record.levels : record?.wins || title ? 1 : 0;
}
export function mastered(city, from = 0) {
  let count = 0;
  for (const [id, r] of Object.entries(city?.records || {}))
    if (/^d[0-7]-(?:[0-9]|1[012]|boss|tour)$/.test(id) && Number(id[1]) >= from && medals(r) === 7) count++;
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
  compressor:[0,1,1],
  intake:[0,0,0,1,3,5], rods:[0,1,3,5], crank:[0,1,3,5],
  block:[0,1,3,6], valvetrain:[0,1,3,5], carbonPanels:[0,1,3,5],
  intercooler:[0,0,0,1], fuel:[0,0,0,1], ecu:[0,0,0,1],
};
// Each reward needs a different number of sweeps, including one in
// the indicated district or later. Players can earn them in any order.
export const masteryPrizes = [
  ["clutch",3,"Carbon triple plate clutch",0],
  ["nitrous",3,"Twin bottle nitrous",2],
  ["brakes",7,"Carbon ceramic brakes",5],
];
export function masteryRank(city) {
  const count = mastered(city);
  let rank = 0;
  for (const [, , , from] of masteryPrizes) {
    if (count <= rank || (rank >= (city?.priorMastery || 0) && from && !mastered(city, from))) break;
    rank++;
  }
  return rank;
}
function masteryGoal(city, need) {
  if (!need || masteryRank(city) >= need) return "";
  const from = masteryPrizes[need - 1][3];
  const where = from && !mastered(city, from) ? " in " + districtName(from) + " or later" : "";
  const count = mastered(city);
  if (count >= need || need === 1) return "Win all 3 levels on one event" + where;
  return "Win all 3 levels on " + need + " different events" +
    (where ? ", including one" + where : "") + " · " + count + "/" + need;
}
export function masteryHint(city) {
  const rank = masteryRank(city);
  return rank === masteryPrizes.length
    ? mastered(city) + " events mastered · All three performance upgrades unlocked"
    : masteryPrizes[rank][2] + " · " + masteryGoal(city, rank + 1);
}
function requirement(city, district, need) {
  const goals = [];
  if ((city?.unlocked || 0) < district) goals.push("Reach " + districtName(district));
  if (need) goals.push(masteryGoal(city, need));
  return goals.filter(Boolean).join(" · ");
}
export const carLock = (city, id) => requirement(city, carDistricts[id], id === "temerario" ? 3 : 0);
export function partLock(city, key, grade) {
  if ((key === "engine" || key === "turbo") && (grade === 2 || grade === 3) &&
      !city?.unlocked && !city?.bosses?.[0]) {
    const target = grade === 2 ? 2 : 4;
    let wins = 0;
    for (let i = 0; i < 12; i++) if (city?.records?.["d0-" + i]?.wins) wins++;
    if (wins < target) return "Win " + target + " different Backstreets events · " + wins + "/" + target;
  }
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
    const tune = end ? .535 : [0,0,.05,.09,.14,.18,.22,.27,.32,.37,.41,.46][slot];
    hp = stock * (1 + tune + level * .055);
  } else {
    const start = [0,1.46,1.70,1.94,2.20,2.50,2.85,3.12][district];
    const need = [0,100,130,210,370,550,740,1190][district];
    const limit = [0,390,490,590,740,930,1100,1650][district];
    hp = Math.min(Math.max(limit, stock * [0,1.67,1.85,2.03,2.22,2.40,2.55,2.70][district]),
      Math.max(need, stock * (start + fraction * .25)) * (1 + level * .045));
  }
  // The last championship is the reason to save for an Unlimited build.
  // Even an original 75 hp car can reach this target with that engine.
  if (end && district === 7) hp = Math.max(hp, 1600 + 30 * level);
  return Math.max(floor, Math.round(hp));
}
