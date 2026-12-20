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

// Run the same drivetrain and launch clock as the live opponent. The player's
// car cannot affect a target, so each fixed rival needs only one timing pass.
const targets = new Map();
export function rivalTime(index, id, hp) {
  const key = [index, id, hp].join("/");
  if (!targets.has(key)) {
    const d = rivalBuild(index, id, hp);
    const split = index < 8 ? "quarter" : "half";
    while (!d.times[split] && d.clock < 60) rivalStep(d);
    targets.set(key, d.times[split] + Math.ceil(d.reaction / step) * step);
  }
  return targets.get(key);
}

function requirement(n) {
  return "Win " + n + " more Career event" + (n === 1 ? "" : "s");
}

export function ladder(state, bots, ids, getCar, money, pay) {
  const wins = careerProgress(state.city);
  const active = Math.min(state.tier, bots.length - 1);
  const order = [active, ...bots.keys()].filter((i, pos) => pos === 0 || i !== active);
  const rows = order.map(i => {
    const rival = bots[i], id = ids[i], won = i < state.tier;
    const ready = canRace(state, i), current = i === active;
    const needed = Math.max(0, careerRequired[i] - wins);
    const status = won ? "Defeated" : ready ? "Next race" : current ? requirement(needed)
      : needed ? careerRequired[i] + (careerRequired[i] === 1 ? " Career win required" : " Career wins required") : "Beat " + bots[i - 1].name;
    const button = ready
      ? `<button class="primary" data-rival="${i}" aria-label="${won ? "Replay" : "Race"} ${rival.name}">${won ? "Replay" : "Race"}</button>`
      : current ? '<button class="primary" data-cityto="map">Career</button>' : "";
    return `<div class="opp${current ? " active" : ""}${won ? " won" : ready ? "" : " locked"}">
      <div class="num">${String(i + 1).padStart(2, "0")}</div>
      <div class="dragName"><h3>${rival.name}</h3><small>${rival.car}</small></div>
      <div class="reward">${money(pay(i))}</div>
      <small class="dragPace">${i < 8 ? "¼" : "½"} mi · ${rivalTime(i, id, getCar(id)[4]).toFixed(3)} s</small>
      <small class="dragState">${status}</small>
      ${current ? `<img class="dragCar" src="${card(id)}" alt="" draggable="false">` : ""}${button}
    </div>`;
  });
  const done = state.tier >= bots.length;
  return `<div class="panel section dragLadder">
    <div class="kicker">${done ? "LADDER COMPLETE" : "QUARTER &amp; HALF MILE"}</div>
    <h2>Drag ladder</h2>
    <div class="dragSummary"><span><b>${state.tier} / ${bots.length}</b> Rivals beaten</span><span><b>${wins}</b> Career event${wins === 1 ? "" : "s"} won</span></div>
    <p>${done ? "" : "Win different Career events and beat each rival in order. "}Targets include reaction. Aim for blue. Late or early shifts slip the clutch. Replays pay 10%.</p>
    <div class="oppgrid">${rows.join("")}</div></div>`;
}

export function nextDrag(state, race, demo) {
  const done = state.tier >= careerRequired.length;
  if (race.win && !done && !canRace(state, state.tier, demo)) {
    const left = careerRequired[state.tier] - careerProgress(state.city);
    return `<p>${requirement(left)} to unlock the next rival.</p>
      <button class="primary" data-tab="map">Go to Career</button>
      <button class="secondary" data-tab="opponents">Drag ladder</button>`;
  }
  const label = !race.win ? "TRY AGAIN" : done ? "REPLAY DISTRICT KING" : "RACE NEXT RIVAL";
  return `<button class="primary" data-action="race">${label}</button>`;
}
