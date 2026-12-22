import { rivalBuild, rivalStep, step } from "./physics.js";
import { card } from "./roster.js";
import { eventId } from "./crew_story.js";

// Each different street event counts once. Old titles can predate event records.
export const careerRequired = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18];
export function careerProgress(city) {
  const wins = new Set();
  for (const [id, rec] of Object.entries(city?.records || {}))
    if (eventId.test(id) && rec?.wins > 0) wins.add(id);
  for (let i = 0; i < 8; i++)
    if (city?.bosses?.[i]) wins.add("d" + i + "-boss");
  return wins.size;
}

export function canRace(state, index, demo = false) {
  if (!Number.isInteger(index) || index < 0 || index >= careerRequired.length) return false;
  if (index < state.tier) return true;
  return index === state.tier && (demo || careerProgress(state.city) >= careerRequired[index]);
}

export const dragLevels = {
  normal: { label: "Normal", bit: 1, percent: 100 },
  hard: { label: "Hard", bit: 2, percent: 135 },
  driver: { label: "Driver", bit: 4, percent: 175 },
};
const choices = Object.entries(dragLevels);
export function dragWins(state, index) {
  const flags = state.city?.dragLevels?.[index];
  // Before difficulty was introduced, each beaten rival paid a Normal purse.
  return Number.isInteger(flags) && flags > 0 && flags <= 7 ? flags : index < state.tier ? 1 : 0;
}
export function dragPrize(state, index, base, level) {
  const wins = dragWins(state, index);
  const { bit, percent } = dragLevels[level];
  const replay = !!(wins & bit);
  const bonus = !replay && (wins | bit) === 7 ? Math.floor(base / 2) : 0;
  return { replay, bonus, payout: Math.floor(base * percent / (replay ? 1000 : 100)) + bonus };
}
export function recordDragWin(state, index, level) {
  const flags = dragWins(state, index) | dragLevels[level].bit;
  const city = state.city ??= {};
  if (!city.dragLevels || typeof city.dragLevels !== "object" || Array.isArray(city.dragLevels))
    city.dragLevels = {};
  city.dragLevels[index] = flags;
  if (index === state.tier) state.tier = Math.min(careerRequired.length, state.tier + 1);
}

// Race the same fixed builds and launch clocks that set the targets.
const targets = new Map();
export function rivalTime(index, id, hp, level = "normal", playerId) {
  const key = [index, id, hp, level, playerId].join("/");
  if (!targets.has(key)) {
    const d = rivalBuild(index, id, hp, level, playerId);
    const split = index < 8 ? "quarter" : "half";
    while (!d.times[split] && d.clock < 60) rivalStep(d);
    targets.set(key, d.times[split] + Math.ceil(d.reaction / step) * step);
  }
  return targets.get(key);
}

function requirement(n) {
  return "Win " + n + " more Career event" + (n === 1 ? "" : "s");
}

function stamps(flags) {
  return `<span class="dragStamps">${choices.map(([, { label, bit }]) =>
    `<span class="${flags & bit ? "cleared" : ""}">${flags & bit ? "✓ " : ""}${label}</span>`).join("")}</span>`;
}

export function ladder(state, bots, ids, getCar, money, level = "normal") {
  const wins = careerProgress(state.city);
  const active = Math.min(state.tier, bots.length - 1);
  const order = [active, ...bots.keys()].filter((i, pos) => pos === 0 || i !== active);
  const rows = order.map(i => {
    const rival = bots[i], id = ids[i], won = i < state.tier;
    const ready = canRace(state, i), current = i === active;
    const needed = Math.max(0, careerRequired[i] - wins);
    const { payout, bonus, replay } = dragPrize(state, i, rival.reward, level);
    const status = won ? stamps(dragWins(state, i)) : ready ? "Next race" : current ? requirement(needed)
      : needed ? careerRequired[i] + (careerRequired[i] === 1 ? " Career win required" : " Career wins required") : "Beat " + bots[i - 1].name;
    const action = replay ? "Replay" : "Race";
    const button = ready
      ? `<button class="primary" data-rival="${i}" aria-label="${action} ${rival.name} on ${dragLevels[level].label}">${action}</button>`
      : current ? '<button class="primary" data-cityto="map">Career</button>' : "";
    return `<div class="opp${current ? " active" : ""}${won ? " won" : ready ? "" : " locked"}">
      <div class="num">${String(i + 1).padStart(2, "0")}</div>
      <div class="dragName"><h3>${rival.name}</h3><small>${rival.car}</small></div>
      <div class="reward">${money(payout)}${bonus ? '<small>Incl. bonus</small>' : ''}</div>
      <small class="dragPace">${i < 8 ? "¼" : "½"} mi · ${rivalTime(i, id, getCar(id)[4], level, state.carId).toFixed(3)} s</small>
      <small class="dragState">${status}</small>
      ${current ? `<img class="dragCar" src="${card(id)}" alt="" draggable="false">` : ""}${button}
    </div>`;
  });
  const done = state.tier >= bots.length;
  return `<div class="panel section dragLadder">
    <div class="kicker">${done ? "LADDER COMPLETE" : "QUARTER &amp; HALF MILE"}</div>
    <h2>Drag ladder</h2>
    <div class="dragSummary"><span><b>${state.tier} / ${bots.length}</b> Rivals beaten</span><span><b>${wins}</b> Career event${wins === 1 ? "" : "s"} won</span></div>
    <p>Beat each rival on all three levels for a bonus worth half the Normal prize. Repeat wins pay 10%. Targets include reaction. Early rivals match your stock car, so upgrades give you an edge. From Nitro onwards everyone faces the same field. The final four half-mile rivals run competition hardware on Hard and Driver; the quickest builds and precise shifts matter most.</p>
    <div class="dragLevels" role="group" aria-label="Drag difficulty">${choices.map(([key, { label, percent }]) =>
      `<button data-drag-level="${key}" aria-pressed="${level === key}">${label}<small>${percent === 100 ? "Wider shifts" : "+" + (percent - 100) + "% prize"}</small></button>`).join("")}</div>
    <div class="oppgrid">${rows.join("")}</div></div>`;
}

export function nextDrag(state, race, demo) {
  const done = state.tier >= careerRequired.length;
  const missing = race.win && race.bot && choices.find(([, { bit }]) => !(dragWins(state, race.tier) & bit));
  const challenge = missing ? `<button class="secondary" data-drag-challenge="${missing[0]}">Try ${race.bot.name} on ${missing[1].label}</button>` : "";
  if (race.win && !done && !canRace(state, state.tier, demo)) {
    const left = careerRequired[state.tier] - careerProgress(state.city);
    return `<p>${requirement(left)} to unlock the next rival.</p>
      <button class="primary" data-tab="map">Go to Career</button>${challenge}
      <button class="secondary" data-tab="opponents">Drag ladder</button>`;
  }
  const label = !race.win ? "TRY AGAIN" : done ? "REPLAY DISTRICT KING" : "RACE NEXT RIVAL";
  return `<button class="primary" data-action="race">${label}</button>${challenge}
    <button class="secondary" data-tab="opponents">Drag ladder</button>`;
}
