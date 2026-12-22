import { levelNames, levelIndex, medals, masteryRank, masteryHint, masteryPrizes, minimumPower } from "./progression.js";
import { streetRoute } from "./street-route.js";
import { gridRoster } from "./modes.js";
import { crewPurse, crewTerms, recordCrewWin } from "./crew_story.js";
// Career content stays independent from the renderer and race clock.
const rows = [
  [
    "The Backstreets",
    80,
    180,
    250,
    750,
    100,
    0,
    "Juno",
    "The Night Porter",
    "tt",
    155,
    "Hospital courier. Nobody knows the short streets better.",
    "I take my first shift before the lights have cooled.",
    "Short final drive · launch map",
    "sprint drag bracket",
    "clutch",
    1,
    "Street clutch",
    "Satin",
    "#ff5363",
    "Orchard Row",
    1,
    2,
  ],
  [
    "Industrial Estate",
    180,
    300,
    620,
    1450,
    400,
    300,
    "Forge",
    "The Fabricator",
    "e46",
    255,
    "A welder who built a turbo kit on the factory night shift.",
    "Hear the wastegate? That's your cue to catch up.",
    "Hybrid turbo · helical differential",
    "drag trap roll",
    "intercooler",
    2,
    "Bar and plate cooler",
    "Brushed metal",
    "#ffc061",
    "Pressworks",
    2,
    1,
  ],
  [
    "The Docks",
    300,
    450,
    1100,
    2500,
    1600,
    650,
    "Rico",
    "The Dockyard King",
    "350z",
    447,
    "Former crane operator. His twin-turbo Z never misses a shift.",
    "You bought the turbo. Did you budget for the internals?",
    "Forged V6 · twin turbos · sequential box",
    "drag roll circuit",
    "fenders",
    2,
    "Wide arches",
    "Pearl",
    "#58e3ff",
    "Breakwater",
    2,
    2,
  ],
  [
    "Downtown",
    450,
    600,
    1650,
    3600,
    3800,
    1100,
    "Vesper",
    "The Architect",
    "m3",
    556,
    "Designs skyscrapers by day and studies apexes at night.",
    "Speed gets you to the corner. It's the exit that matters.",
    "Adjustable dampers · big brake kit",
    "time sprint circuit",
    "brakes",
    4,
    "Four-pot brakes",
    "Metallic",
    "#fd86ce",
    "Civic Square",
    1,
    1,
  ],
  [
    "Mountain Pass",
    600,
    800,
    2300,
    5000,
    7200,
    1650,
    "Mika",
    "The Navigator",
    "r33",
    720,
    "A former rally navigator who memorised every blind crest.",
    "The second hairpin opens up. The third one doesn't.",
    "Active AWD · close ratios · road tyres",
    "hill drift time",
    "differential",
    3,
    "Race LSD",
    "Matte",
    "#ff8d64",
    "Ridge Road",
    0,
    0,
  ],
  [
    "The Airfield",
    800,
    1000,
    3200,
    6800,
    12500,
    2400,
    "Jet",
    "The Test Pilot",
    "corvette",
    926,
    "A flight engineer chasing runway speed records after hours.",
    "There's a mile of concrete between you and my title.",
    "Long final drive · high-lift cams",
    "trap drag mile",
    "manifold",
    3,
    "Race manifold upgrade",
    "Forged carbon",
    "#84baff",
    "Runway Nine",
    0,
    1,
  ],
  [
    "Midnight Highway",
    1000,
    1500,
    4750,
    9900,
    19500,
    3600,
    "Sol",
    "The Ghost",
    "vantage",
    1280,
    "A bridge inspector whose car used to be a motorway rumour.",
    "Keep an eye on your mirrors through the tunnel.",
    "Twin-scroll turbos · high-flow fuel system",
    "roll endurance mile",
    "fuel",
    3,
    "Competition fuel system",
    "Chrome",
    "#c799ff",
    "Signal Bridge",
    1,
    0,
  ],
  [
    "The Underground",
    1500,
    2000,
    7000,
    15200,
    30000,
    5500,
    "Zero",
    "The Last Signal",
    "challenger",
    1650,
    "The founder of the first midnight run. Their black car has changed engines seven times.",
    "Eight districts. One name on the crown. Make it yours.",
    "Prototype engine · race gearbox · nitrous",
    "mile circuit endurance",
    "nitrous",
    2,
    "Competition nitrous",
    "Chameleon",
    "#ff836b",
    "The Vault",
    2,
    0,
  ],
];
export const districts = rows.map(
  (
    [
      name,
      min,
      max,
      low,
      high,
      xp,
      fee,
      boss,
      title,
      carId,
      hp,
      bio,
      quote,
      mods,
      series,
      part,
      item,
      prize,
      finish,
      color,
      landmark,
      x,
      y,
    ],
    i,
  ) => ({
    name,
    min,
    max,
    low,
    high,
    xp,
    fee,
    boss,
    title,
    carId,
    hp,
    bio,
    quote,
    mods,
    series: series.split(" "),
    part,
    item,
    prize,
    finish,
    color,
    landmark,
    x,
    y,
    i,
  }),
);
// New sports starters use their own opening brackets. Existing
// garage saves retain the original class caps, power targets and career gates.
const sportsField = [
  [200, 280, 245],
  [280, 390, 355],
  [390, 510, 465],
  [510, 650, 605],
  [650, 800, 720],
];
const sportDistricts = districts.map((d, i) => {
  if (!sportsField[i]) return d;
  const [min, max, hp] = sportsField[i];
  return { ...d, min, max, hp };
});
const regions = (c) => (c?.sportStart ? sportDistricts : districts);
const calendars = [
  "drag sprint drag bracket trap time circuit roll sprint hill drift drag",
  "drag roll sprint trap bracket circuit time drag drift hill roll mile",
  "drag trap roll mile sprint circuit time endurance drift bracket roll drag",
  "sprint time circuit trap drag drift roll bracket endurance hill sprint circuit",
  "hill time drift drag circuit hill trap endurance bracket roll drift time",
  "drag mile trap sprint roll time bracket drag endurance circuit trap mile",
  "roll trap drag mile time roll endurance sprint bracket drift mile roll",
  "drag roll circuit time trap drift mile bracket hill sprint endurance circuit",
].map((s) => s.split(" "));
const labels = {
  drag: "Street dash",
  sprint: "Junction sprint",
  roll: "Rolling start",
  trap: "Speed trap",
  mile: "City mile",
  time: "Time attack",
  endurance: "Endurance",
  drift: "Drift",
  hill: "Hill climb",
  circuit: "Circuit",
  bracket: "Handicap",
  pink: "Pink slip",
};
export const conditions = {
  dry: "Dry",
  rain: "Rain",
  heavy: "Heavy rain",
  snow: "Snow",
  cold: "Cold night",
  heat: "Heatwave",
  street: "Unprepared road",
  strip: "Prepared road",
};
const descriptions = {
  drag: "First around the block wins. Get clear before the first corner.",
  sprint: "Race between junctions. A stop leaves little time to catch the pack.",
  roll: "All six cars start at speed. Watch your gap before easing off.",
  trap: "Fastest across the speed trap wins. Save power for the final exit.",
  mile: "Race a mile through the city from a standing start. Watch the cooling system.",
  time: "Set the fastest time. Carry speed through the corners to gain on the field.",
  endurance: "Six laps through the city. Check the gap before committing to a repair.",
  drift: "Hold Drift approaching a bend, then release and feather to keep the angle in green. Timing and chassis setup decide your points; extra horsepower has only a small effect.",
  hill: "Beat the field on the climb. Protect your tyres through the hairpins.",
  circuit: "First to the flag wins. Watch tyre wear as the laps go by.",
  bracket: "Everyone starts together. Rivals run at a pace matched to your build. First across the line wins.",
  pink: "Finish first out of six to take the champion’s car. Any other result costs you yours.",
};
const classes = [
  "Local",
  "Club",
  "Street",
  "Sport",
  "Pro",
  "Apex",
  "Elite",
  "Legend",
];
const rankNames = [
  "Unknown",
  "Local talent",
  "Street regular",
  "Rising star",
  "Contender",
  "District ace",
  "Night champion",
  "City icon",
  "Underground legend",
];
const rankXP = [0, 120, 500, 1400, 3500, 7000, 14000, 25000, 42000];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        s
      ],
  );
const fmt = (n) => Number(n || 0).toLocaleString("en-GB");
const pad = (n) => String(n).padStart(2, "0");
export function rank(xp = 0) {
  const i = Math.max(0, rankXP.filter((n) => xp >= n).length - 1),
    min = rankXP[i],
    next = rankXP[i + 1] ?? min;
  return {
    name: rankNames[i],
    level: i + 1,
    min,
    next,
    progress: min === next ? 1 : clamp((xp - min) / (next - min), 0, 1),
  };
}
const crew = [
  "Nico",
  "Ivy",
  "Suki",
  "Beck",
  "Tess",
  "Mo",
  "Teo",
  "Axel",
  "Belle",
  "Kade",
  "Marnie",
  "Finn",
];
const grid = [
  "tt",
  "e46",
  "mustang",
  "camaro",
  "350z",
  "challenger",
  "m3",
  "corvette",
  "r33",
  "alpine",
  "vantage",
  "golfr", "rs3", "rs4", "lc500", "m3touring", "trackhawk",
  "v12vantage", "trx", "gt3rs", "f12", "812", "temerario",
];
const runs = [
  "First light",
  "Switchback",
  "Overdrive",
  "Off the clock",
  "Fast lane",
  "After hours",
  "Crossfire",
  "Last call",
  "Frost line",
  "Dead heat",
  "Showdown",
  "Blackout",
];
const conditionsList = [
  "dry",
  "street",
  "strip",
  "dry",
  "cold",
  "rain",
  "dry",
  "heat",
  "street",
  "dry",
  "heavy",
  "cold",
];
const lengths = {
  drag: 402.336,
  trap: 500,
  roll: 804.672,
  mile: 1609.344,
  bracket: 402.336,
  sprint: 160,
  hill: 2800,
  time: 2100,
  drift: 1250,
  endurance: 18000,
  circuit: 6300,
  pink: 402.336,
};
const courseVersion = 1;
const series = (c, i) => c.series?.[i] || { wins: 0, losses: 0 };
function tally(c, i) {
  const events = calendars[i].filter(
    (m, n) => c.records["d" + i + "-" + n]?.wins > 0,
  );
  return {
    count: events.length,
    types: new Set(events).size,
    percent: Math.round(((events.length + (c.bosses[i] ? 1 : 0)) / 13) * 100),
  };
}
const lookup = (ctx, id) => ctx.getCar(id)?.[2] || id;
// A completed career opens a repeatable, eight-stop title defence. There
// are only eight extra records. Each season changes the surface and grid.
const tourModes = [
  "sprint",
  "drag",
  "roll",
  "time",
  "drift",
  "trap",
  "mile",
  "endurance",
];
const tourWeather = [
  ["dry", "street", "cold", "rain", "dry", "strip", "heat", "dry"],
  ["cold", "dry", "rain", "heat", "street", "dry", "strip", "cold"],
  ["rain", "strip", "dry", "cold", "dry", "heat", "cold", "street"],
];
const tourPrize = 100000;
const champion = (c) => districts.every((d) => c.bosses[d.i]);
const wonLeg = (t, i) => !!(t.mask & (1 << i));
const legCount = (t) => districts.filter((d) => wonLeg(t, d.i)).length;
function tourState(c) {
  const data = c.defence || {};
  const integer = (value) =>
    Number.isSafeInteger(value) && value > 0 ? value : 0;
  return {
    season: integer(data.season) || 1,
    mask: integer(data.mask) % 255,
    starts: integer(data.starts),
    best: integer(data.best),
  };
}
function titleRace(ctx, d) {
  const t = tourState(ctx.city),
    i = d.i,
    mode = tourModes[i],
    won = wonLeg(t, i),
    hp =
      [1350, 1500, 1470, 940, 1300, 1620, 1420, 1590][i] +
      25 * Math.min(8, t.season - 1);
  return {
    id: "d" + i + "-tour",
    name: "Crown Tour · " + d.landmark,
    opponent: d.boss,
    district: i,
    mode,
    tour: t.season,
    opponentTier: 7,
    carId: d.carId,
    car: lookup(ctx, d.carId),
    hp,
    weather: tourWeather[(t.season - 1) % tourWeather.length][i],
    locked: won ? "Defended this season. Choose another stop on the map." : "",
    repeated: false,
    defended: won,
    boss: false,
    hidden: false,
    round: 0,
    from: mode === "roll" ? 60 : 0,
    to: mode === "roll" ? 150 : 0,
    distance: lengths[mode],
    reward: 40000 + i * 5000,
    xp: 350 + i * 50,
    fee: 0,
    restriction: "Title defence · season " + t.season,
  };
}

// Keep the rating per difficulty. A stint on Normal shouldn't change
// a Driver rematch. Abandoning a race cannot buy an easier next field.
function adaptive(c, level) {
  const value = c.paceForm?.[level];
  return { rank: rank(c.xp).level,
    form: Number.isFinite(value) ? clamp(value, -3, 3) : 0 };
}
export function eventsFor(ctx, index = ctx.city.unlocked, difficulty = 0) {
  const c = ctx.city,
    i = clamp(Math.trunc(+index || 0), 0, 7),
    d = regions(c)[i],
    t = tally(c, i),
    s = series(c, i);
  const result = [];
  for (let n = 0; n < 14; n++) {
    const boss = n === 13,
      pink = n === 12,
      round = s.wins + s.losses;
    const mode = boss ? d.series[round] : pink ? "pink" : calendars[i][n];
    const base = n / 11,
      id = "d" + i + "-" + (boss ? "boss" : n);
    const hidden = n === 11 && t.count < 5;
    const from =
      mode === "roll"
        ? i > 5 && n >= 5
          ? 100
          : i >= 4
            ? 60
            : i >= 1
              ? 40
              : 20
        : 0;
    const hp = boss
      ? d.hp
      : pink
        ? d.max
        : Math.round(d.min + (d.max - d.min) * base);
    // A pink-slip rematch always puts the champion's actual model at stake.
    const carId =
      boss || pink
        ? d.carId
        : grid[(i * 3 + n + (c.sportStart ? 1 : 0)) % grid.length];
    // Older careers can retain the district title without a race record.
    const priorWins = c.records[id]?.wins || (boss && c.bosses[i] ? 1 : 0),
      repeated = !!priorWins;
    // Backload the big purses so the easy middle slots don't pay almost
    // as much as clearing the district. Retain each region's pay range.
    const reward = boss
      ? d.low * (i === 0 ? 10 : 7)
      : pink
        ? 0
        : Math.round(d.low + (d.high - d.low) * (i < 3 ? base : base ** 1.45));
    // A fourth or later replay can pay as little as 0.5 × 0.25. Limit
    // the stake to 80% of the smallest purse so a win covers its entry.
    const replay = replayMultiplier({ repeated, priorWins, boss }),
      entry = d.low * (n > 8 ? 0.32 : 0.14),
      maxEntry = reward * replay * 0.5 * 0.8;
    const w = boss
      ? ["dry", i === 4 ? "cold" : "strip", "dry"][round]
      : i === 4 && n === 8
        ? "snow"
        : conditionsList[n] || "dry";
    let locked =
      i > c.unlocked ? "Win " + districts[i - 1].name + " first." : "";
    if (!locked && boss && !c.bosses[i]) {
      const target = i === 0 ? 6 : 8;
      if (t.count < target || t.types < 3 || c.xp < d.xp)
        locked =
          "Win " +
          target +
          " different events across 3 race types and reach " +
          fmt(d.xp) +
          " XP.";
    }
    if (!locked && pink && !c.bosses[i])
      locked = "Win this district championship first.";
    if (!locked && pink && c.records[id]?.carClaimed)
      locked = "Win the district championship again to earn another pink slip.";
    if (!locked && hidden)
      locked = "Discover this race after five different wins here.";
    if (!locked && n > 3 && n < 11 && t.count < Math.floor((n - 2) / 2))
      locked =
        "Win " + Math.floor((n - 2) / 2) + " different district events first.";
    const levelLocked = boss && round > 0;
    const level = levelIndex(levelLocked ? s.level : difficulty);
    const levels = medals(c.records[id], boss && c.bosses[i]);
    const cap = n === 10 ? Math.round(d.max * 1.45) : 0;
    const floor = boss ? [0, 0, 0, 325, 0, 680, 0, 1200][i] : 0;
    const stock = Number(ctx.getCar(ctx.S.carId)?.[4]) || 0;
    const minimum = minimumPower(stock, i, n, level, levels & (1 << level), cap, floor);
    const distance =
      mode === "drag" && !boss
        ? n === 0
          ? 201.168
          : n >= 7
            ? 804.672
            : 402.336
        : mode === "trap"
          ? 300 + (n % 4) * 220
          : lengths[mode];
    result.push({
      id,
      name: boss
        ? d.title
        : pink
          ? d.boss + " · For keeps"
          : d.landmark + " · " + runs[n],
      district: i,
      opponentTier: c.sportStart && i < 4 ? i + 1 : i,
      mode,
      hp,
      carId,
      car: lookup(ctx, carId),
      opponent: boss || pink ? d.boss : crew[(n + i * 3) % crew.length],
      boss,
      hidden,
      locked,
      round: boss ? round : 0,
      weather: w,
      from,
      to: { 20: 100, 40: 120, 60: 150, 100: 200 }[from] || 0,
      distance,
      reward,
      fee: boss
        ? round
          ? 0
          : d.fee
        : n < 4 || pink
          ? 0
          : Math.floor(Math.min(entry, maxEntry) / 10) * 10,
      xp: boss
        ? Math.round((90 + 65 * i) * 15)
        : Math.round((60 + i * 48) * (1 + base * 0.65)),
      minimum, level, levels, levelLocked,
      adaptive: adaptive(c, level),
      restriction: n === 9
          ? "No nitrous fitted"
          : n === 10
            ? "Road tune · up to " + Math.round(d.max * 1.45) + " hp"
            : "",
      cap,
      noNitrous: n === 9,
      repeated,
      priorWins,
    });
  }
  if (champion(c)) {
    const event = titleRace(ctx, d);
    result.push({ ...event, adaptive:adaptive(c, levelIndex(difficulty)), level:levelIndex(difficulty), levels:medals(c.records[event.id]), minimum:0 });
  }
  return result;
}

const difficulties = [
  [0.9, "Very easy", 0.5, 0.25],
  [0.71, "Easy", 0.75, 0.5],
  [0.43, "Normal", .95, 1],
  [0.25, "Hard", 1.08, 2],
  [0.1, "Extreme", 1.20, 4],
  [0, "Impossible", 1.35, 8],
];
// Freeze the purse on entry, before the winning record changes. An event
// can't be farmed at the long-shot rate by repeatedly refitting a weaker tune.
export function replayMultiplier(e) {
  if (!e.repeated || e.tour) return 1;
  if (e.boss) return 0.28;
  return e.priorWins >= 3 ? 0.25 : e.priorWins >= 2 ? 0.4 : 0.55;
}
function quote(ctx, e) {
  const f = ctx.forecast(e);
  const chance = clamp(Number(f.chance) || 0, 0, 1);
  const [, , cash, xp] = e.boss
    ? [0, "Boss", 10, 15]
    : difficulties.find(([threshold]) => chance >= threshold);
  const level = levelIndex(e.level);
  // A first clear on another difficulty earns a fresh purse, without
  // duplicating district wins, story rewards or boss prize parts.
  const newLevel = !(e.levels & (1 << level));
  const replay = newLevel ? 1 : replayMultiplier(e);
  const capped = !newLevel && !e.boss && !e.tour;
  const multiplier = [1, 1.35, 1.75][level];
  const cashRate = (e.boss ? 1 : capped ? Math.min(1,cash) : cash) * multiplier;
  const xpRate = (e.boss ? 1 : capped ? Math.min(1,xp) : xp) * multiplier;
  // Keep reliable, free-to-enter ways of paying for a car that is stuck.
  // The cash floor applies to replays even on a high-rated car.
  const trainingPurse = !e.boss && e.mode !== "pink" && !e.tour
    ? Math.round([125, 245, 385, 560, 790, 1100, 1610, 2360][e.district] * multiplier) : 0;
  return {
    chance,
    name: levelNames[level],
    xpRate,
    forecast: f,
    replay,
    cash: crewPurse(ctx.city, Math.max(trainingPurse, Math.round(e.reward * cashRate * replay))),
    xp: Math.round(e.xp * xpRate * replay),
  };
}
// After a result, lead to a different local win or the next championship
// round. Open the race card only. Entry fees, parts and stakes are opt-in.
export function nextRace(ctx, previous) {
  if (previous.tour || previous.mode === "pink") return null;
  const c = ctx.city;
  let district = previous.district;
  if (c.bosses[district] && !c.series?.[district]) {
    if (!previous.boss || previous.repeated || district === 7) return null;
    district++;
  }
  const races = eventsFor(ctx, district, previous.level);
  const boss = races.find(e => e.boss);
  if (!boss.locked && (!previous.boss || previous.id !== boss.id || boss.round))
    return boss;
  if (previous.boss && district === previous.district) return null;
  const choices = races.slice(0,12)
    .filter(e => !e.locked && !e.repeated && e.id !== previous.id);
  const hp = ctx.stats().hp;
  // Try an affordable, eligible race first. When a tune is needed, keep
  // the next target in view instead of sending the player back to the map.
  const priority = e => (e.cap && hp > e.cap ? 8 : 0) +
    (e.fee > ctx.S.cash ? 4 : 0) + (e.minimum > hp ? 2 : 0) +
    (c.records[e.id]?.attempts ? 1 : 0);
  return choices.sort((a,b) => priority(a) - priority(b))[0] || null;
}

// Use the actual replay purse and forecast, not a race's headline reward.
// The opening two events always remain available to a running stock car.
export function recoveryRace(ctx, current) {
  for (let i = current.district; i >= 0; i--) {
    const options = eventsFor(ctx, i, 0).slice(0,4)
      .filter(e => e.id !== current.id && !e.fee && !blocked(ctx, e, ctx.stats(ctx.S.carId, e.weather)))
      .map(e => ({e, ...quote(ctx,e)}));
    const best = options.sort((a,b) => b.chance * b.cash - a.chance * a.cash)[0];
    if (best?.chance >= .3 || (best && !i)) return best;
  }
}

function award(S, d) {
  const owned = S.owned?.[d.part];
  if (Array.isArray(owned) && !owned.includes(d.item)) owned.push(d.item);
  S.finishOwned ??= [];
  const key = "body:" + d.finish;
  if (!S.finishOwned.includes(key)) S.finishOwned.push(key);
}
const tierFor = (hp, c) => {
  const t = regions(c).findIndex((d) => hp <= d.max);
  return t < 0 ? 7 : t;
};
const bar = (p, color) =>
  '<span class="sw-bar"><i style="width:' +
  clamp(100 * p, 0, 100) +
  "%;background:" +
  color +
  '"></i></span>';
const pick = (ctx, e) =>
  eventsFor(ctx, e.district, e.level).find((a) => a.id === e.id) || e;
const placeMoney = (purse, place) =>
  Math.round(purse * ([0, 0, .36, .23, .13, .06][place] || 0));
export function settle(ctx, event, r) {
  const { S, city: c } = ctx,
    d = districts[event.district];
  if (!d) return { cash: 0, xp: 0, lines: [], message: "Unknown district" };
  // A queued callback must not award the same race after a screen transition.
  if (event.ticket && c.recentRuns?.includes(event.ticket))
    return { cash: 0, xp: 0, lines: [], message: "Already settled" };
  const e = pick(ctx, event);
  if (
    e.locked ||
    (e.boss && e.round !== event.round) ||
    (event.tour && (!champion(c) || e.tour !== event.tour))
  )
    return { cash: 0, xp: 0, lines: [], message: "Race unavailable" };
  if (event.ticket)
    c.recentRuns = [event.ticket, ...(c.recentRuns || [])].slice(0, 24);
  const q = event.purse || quote(ctx, e),
    lines = [];
  let win = !!r.win,
    complete = true,
    first = false;
  let headline;
  let m = win ? "Victory at " + d.landmark : "Review your setup and try again.";
  const rec = (c.records[e.id] ??= {
    name: e.name,
    mode: e.mode,
    wins: 0,
    levels: e.levels || 0,
    attempts: 0,
  });
  rec.attempts++;
  if (!r.dnf && Number.isInteger(r.place) && r.place >= 1 && r.place <= 6) {
    const form = e.adaptive.form;
    if (!Array.isArray(c.paceForm)) c.paceForm = [0,0,0];
    c.paceForm[e.level] = clamp(form + (win ? 1 : r.place <= 3 ? -1 : -2), -3, 3);
  }
  if (e.tour) {
    c.defence = tourState(c);
    c.defence.starts++;
  }
  const time = Number(r.time) || 0,
    mph = Number(r.speed) || 0,
    score = Number(r.score) || 0;
  // New street circuits have different lengths and braking zones. Keep
  // old PBs separate without resetting medals, unlocks or replay payouts.
  if (!e.boss && !r.dnf && time > 0 && rec.courseVersion !== courseVersion) {
    const previous = {};
    for (const key of ["best", "score", "trap", "classes"]) {
      if (rec[key] != null) previous[key] = rec[key];
      delete rec[key];
    }
    if (Object.keys(previous).length) rec.previousCourse = previous;
    rec.courseVersion = courseVersion;
  }
  const pb =
    rec.courseVersion === courseVersion && !r.dnf && !r.incident &&
    (e.mode === "trap"
      ? rec.trap > 0 && mph > rec.trap
      : e.mode === "drift"
        ? rec.score > 0 && score > rec.score
        : rec.best > 0 && time > 0 && time < rec.best);
  if (!e.boss && time > 0 && !r.dnf) {
    rec.best = Math.min(time, rec.best || Infinity);
    rec.score = Math.max(score, rec.score || 0);
    rec.trap = Math.max(mph, rec.trap || 0);
    const cl = tierFor(ctx.stats().hp, c);
    rec.classes ??= {};
    rec.classes[cl] = Math.min(time, rec.classes[cl] || Infinity);
  }
  if (
    !r.dnf && r.medal &&
    ["", "bronze", "silver", "gold"].indexOf(r.medal) >
      ["", "bronze", "silver", "gold"].indexOf(rec.medal || "")
  )
    rec.medal = r.medal;
  if (win) {
    c.wins++;
    c.streak++;
  } else {
    c.losses++;
    c.streak = 0;
  }
  if (e.boss) {
    c.series ??= {};
    const s = (c.series[d.i] ??= { wins: 0, losses: 0 });
    s.level = e.level;
    if (win) s.wins++;
    else s.losses++;
    complete = s.wins === 2 || s.losses === 2;
    lines.push("Championship · " + s.wins + " – " + s.losses);
    if (complete) {
      win = s.wins === 2;
      delete c.series[d.i];
      m = win ? d.boss + " defeated" : "Series lost. Re-enter to try again.";
      const slip = c.records["d" + d.i + "-12"];
      if (win && slip?.carClaimed) {
        delete slip.carClaimed;
        lines.push(d.boss + " has put another car on the line.");
      }
      if (win && !c.bosses[d.i]) {
        c.bosses[d.i] = true;
        c.unlocked = Math.max(c.unlocked, Math.min(7, d.i + 1));
        award(S, d);
        lines.push(d.prize + " and " + d.finish + " finish earned");
        m =
          d.i === 7
            ? "Eight crowns won. Open the map to defend your title in the Crown Tour."
            : districts[d.i + 1].name + " unlocked";
        if (d.i === 7) {
          headline = "City champion";
          lines.push(
            lookup(ctx, S.carId) + " · " + fmt(c.wins) + " career wins",
          );
          ctx.log(
            "Zero · The city is yours. Eight of us want a rematch. See you on the Crown Tour.",
          );
        } else
          ctx.log(d.boss + " · " + m + ". You've earned a rematch for my car.");
      }
    } else
      m = "Best of three · Next up, " + labels[d.series[s.wins + s.losses]];
  }
  // Only a classified finish in an ordinary race earns place money.
  // Use the frozen purse. No XP, medals, boss progress or sponsor victory.
  if (!win && !r.dnf && !e.boss && !e.tour && e.mode !== "pink" &&
      Number.isInteger(r.place) && r.place >= 2 && r.place <= 5) {
    const cash = placeMoney(q.cash, r.place);
    S.cash += cash;
    c.earned += cash;
    lines.push("P" + r.place + " finish · " + ctx.money(cash));
    return { cash, xp: 0, lines, message: "Finish first to earn the win and XP." };
  }
  if (!win || !complete) return { cash: 0, xp: 0, message: m, lines };
  first = !rec.wins;
  rec.wins++;
  const previousRank = masteryRank(c);
  rec.levels = e.levels | (1 << e.level);
  if (rec.levels !== e.levels) {
    lines.push(levelNames[e.level] + " won · " + levelNames.filter((_,i) => rec.levels & (1 << i)).length + "/3 levels");
    if (rec.levels === 7) {
      const newlyEarned = masteryPrizes.slice(previousRank, masteryRank(c));
      const msg = e.name + " mastered" + (newlyEarned.length
        ? " · " + newlyEarned.map(item => item[2]).join(" and ") + " unlocked in Garage"
        : " · All three wins");
      lines.push(msg);
      ctx.log(msg);
    }
  }
  const progress = recordCrewWin(c, e);
  if (progress) lines.push(progress);
  if (q.cash && crewTerms(c).payout !== 1) lines.push(purseLabel(c));
  if (e.mode === "pink") {
    rec.carClaimed = true;
    lines.push("Win the championship again to unlock another pink slip.");
  }
  const bonusLimit = e.repeated ? 25 : 75;
  let bonus = 0;
  const perk = (test, name, pct) => {
    if (test) {
      bonus += pct;
      lines.push(name + " +" + pct + "%");
    }
  };
  lines.push(
    q.name +
      (q.replay < 1 ? " · Replay " + Math.round(q.replay * 100) + "%" : "") +
      " · " +
      ctx.money(q.cash) +
      " · " +
      fmt(q.xp) +
      " XP",
  );
  if (!e.boss && e.mode !== "pink") {
    perk(first && !e.tour, "First victory", 15);
    perk(r.conserved, "Managed pace", 10);
    perk(r.repaired, "Recovered after a stop", 5);
    perk(!r.usedNitrous, "No nitrous", 10);
    perk(!r.incident, "Clean run", 5);
    perk(pb, "Personal best", 10);
    perk(c.streak % 5 === 0, "Five-win streak", 20);
    // Handicap pacing already compensates for the weaker car.
    if (e.mode !== "bracket") {
      const hp = ctx.stats().hp;
      const rivalHp = q.forecast?.rivalHp || e.hp;
      perk(hp < rivalHp, "Underdog", 25);
      perk(tierFor(hp, c) < tierFor(rivalHp, c), "Lower class", 30);
    }
    if (bonus > bonusLimit) lines.push("Bonuses capped at " + bonusLimit + "%");
  }
  const previous = rank(c.xp);
  let cash = Math.round(q.cash * (1 + Math.min(bonusLimit, bonus) / 100));
  const xp = q.xp;
  if (e.tour) {
    const t = c.defence;
    t.mask |= 1 << d.i;
    const defended = legCount(t);
    lines.push("Crown Tour · " + defended + " / 8 districts defended");
    if (defended === 8) {
      headline = "Title defended";
      cash += tourPrize;
      lines.push("Season " + t.season + " prize · " + ctx.money(tourPrize));
      t.best = Math.min(t.best || Infinity, t.starts);
      lines.push(t.starts + " starts · best season " + t.best);
      S.finishOwned ??= [];
      const part = ["roof", "hood", "mirror", "rim", "spoiler", "body"].find(
        (k) => !S.finishOwned.includes(k + ":Woven carbon"),
      );
      if (part) {
        S.finishOwned.push(part + ":Woven carbon");
        lines.push(
          "Woven carbon earned · " + (part === "hood" ? "bonnet" : part),
        );
      }
      ctx.log(
        "Crown Tour · Season " +
          t.season +
          " won in " +
          t.starts +
          " starts. Finished in your " +
          lookup(ctx, S.carId) +
          ".",
      );
      t.season++;
      t.starts = 0;
      t.mask = 0;
      m =
        "Season " +
        t.season +
        " is open with new conditions. Try for eight wins from eight starts.";
    } else {
      m = d.boss + " beaten. Open the map for your next defence.";
    }
  }
  S.cash += cash;
  c.earned += cash;
  c.xp += xp;
  const t = tally(c, d.i);
  if (first && !e.tour && !e.boss && e.mode !== "pink") {
    if (d.i === 0 && (t.count === 2 || t.count === 4))
      lines.push((t.count === 2 ? "Sport rebuild" : "Forged pistons") + " and new airflow upgrades available in Tuning");
    if (t.count === 3) ctx.log(d.boss + " · " + d.quote);
    if (t.count === 5) {
      ctx.log(d.boss + " · Blackout is open at " + d.landmark + ".");
      lines.push("Hidden race discovered");
    }
    if (t.count === 12) {
      c.full ??= {};
      if (!c.full[d.i]) {
        c.full[d.i] = true;
        S.cash += d.high;
        c.earned += d.high;
        lines.push("All twelve events · " + ctx.money(d.high));
        return {
          cash: cash + d.high,
          xp,
          lines,
          message: "All local events cleared",
        };
      }
    }
  }
  if (rank(c.xp).level > previous.level) {
    lines.push("New rank · " + rank(c.xp).name);
    ctx.log("New rank · " + rank(c.xp).name);
  }
  return { cash, xp, lines, message: m, headline };
}

function distance(e, showLaps = true) {
  const { total, laps } = streetRoute(e);
  const metres = Math.round(total);
  const length = e.mode === "mile" ? "1 mile" :
    metres < 1000 ? metres + " m" : Number((metres / 1000).toFixed(2)) + " km";
  return (showLaps && laps > 1 ? laps + " laps · " : "") + length;
}

// Sample one lap of the very same spline used for the camera and braking.
// Fitting the samples in a fixed frame keeps mirrored districts in proportion.
function routePreview(route) {
  const lap = Array.from({length: 160}, (_, i) => route.at(i / (160 * route.laps)));
  const xs = lap.map(p => p.x), ys = lap.map(p => p.y);
  const left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  const scale = Math.min(102 / width, 66 / height);
  const xy = lap.map(({x,y}) => [
    (60 + (x - left - width / 2) * scale).toFixed(2),
    (43 + (y - top - height / 2) * scale).toFixed(2),
  ]);
  const [x, y] = xy[0];
  const arrow = xy[68], angle = lap[68].angle * 180 / Math.PI;
  const path = "M" + xy.join("L") + "Z";
  return `<svg class="sw-route" viewBox="0 0 120 86" role="img" aria-label="Street circuit layout">
    <path d="${path}" stroke="#080d16" stroke-width="10"/>
    <path d="${path}" stroke="currentColor" stroke-width="4"/>
    <path d="M-4 -4L3 0L-4 4" stroke="white" stroke-width="2.8" transform="translate(${arrow}) rotate(${angle})"/>
    <g transform="translate(${x} ${y})">
      <rect x="-5" y="-6" width="10" height="12" rx="1" fill="white"/>
      <path fill="#121524" d="M-5 -6h5v4h-5zM0 -2h5v4h-5zM-5 2h5v4h-5z"/>
    </g>
  </svg>`;
}
function fieldPreview(ctx, event) {
  const route = streetRoute(event);
  const grid = gridRoster(event, ctx.S.carId, ctx.S.paint?.body);
  return `<section class="sw-grid-preview" aria-label="Course and drivers">
    ${routePreview(route)}
    <div>
      <div class="sw-grid-caption">${grid.length} drivers · ${route.laps} ${route.laps === 1 ? "lap" : "laps"}</div>
      <div class="sw-field">${grid.map(driver => {
        const colour = /^#[a-f0-9]{6}$/i.test(driver.colour) ? driver.colour : "#ff5363";
        return `<span data-driver="${driver.id}" style="--driver:${colour}">${driver.id ? esc(driver.name) : "You"}</span>`;
      }).join("")}</div>
    </div>
  </section>`;
}
function personalBest(r, mode) {
  if (r?.courseVersion !== courseVersion) return "";
  if (mode === "trap") return r.trap && Number(r.trap).toFixed(1) + " mph";
  if (mode === "drift") return r.score && Math.round(r.score) + " pts";
  return r.best && Number(r.best).toFixed(3) + " s";
}
const record = (c, e) => {
  const r = c.records[e.id];
  if (!r) return "No attempts";
  const best = personalBest(r, e.mode);
  return (
    (r.wins || 0) +
    " wins · " +
    r.attempts +
    " starts" +
    (best ? " · PB " + best : "") +
    (r.medal ? " · " + esc(r.medal) : "")
  );
};
function purseLabel(city) {
  const { name, payout } = crewTerms(city);
  const pct = Math.round((payout - 1) * 100);
  return name + " · " + (pct > 0 ? "+" : "−") + Math.abs(pct) + "% included in base prize";
}
function blocked(ctx, e, stats) {
  if (e.locked) return e.locked;
  if (Object.values(stats.condition || {}).some(value => value <= 0))
    return "Open Service to repair broken parts before racing.";
  if (e.minimum && stats.hp < e.minimum)
    return (
      (e.boss ? "This series requires " : "This race requires ") +
      fmt(e.minimum) +
      " hp. Add " + fmt(Math.ceil(e.minimum - stats.hp)) + " hp to enter."
    );
  if (ctx.S.cash < e.fee)
    return "Earn " + ctx.money(e.fee - ctx.S.cash) + " more in a free event.";
  if (e.noNitrous && stats.nitrous > 0)
    return "Remove nitrous to enter this race.";
  if (e.cap && stats.hp > e.cap)
    return "This race allows up to " + fmt(e.cap) + " hp.";
  if (e.mode === "pink") {
    const pending = ctx.city.business?.orders;
    if (pending?.[ctx.S.carId] || pending?.[e.carId])
      return "Finish repairs first.";
    if ((ctx.countCars?.() ?? Object.keys(ctx.S.builds).length) < 2)
      return "Keep a spare car before risking yours.";
    if (ctx.space() < 1) return "Make room for the prize car in your workshop.";
  }
  return "";
}
function target(v, unit) {
  return Number.isFinite(v)
    ? (unit === "s" ? v.toFixed(2) : Math.round(v)) + " " + unit
    : "—";
}
function bossDetails(ctx, e, d) {
  const s = series(ctx.city, d.i),
    t = tally(ctx.city, d.i);
  return (
    '<div class="sw-story"><div class="ct-tag">District ' +
    pad(d.i + 1) +
    " champion</div><h3>" +
    d.boss +
    " · " +
    d.title +
    "</h3><p>" +
    d.bio +
    "</p><blockquote>“" +
    d.quote +
    "”</blockquote><strong>" +
    e.car +
    "</strong> · " +
    e.hp +
    " hp<p>" +
    d.mods +
    "</p>" +
    (e.boss
      ? '<div class="ct-row"><strong>Win two rounds</strong><b>' +
        s.wins +
        " – " +
        s.losses +
        '</b></div><div class="sw-legs">' +
        d.series
          .map(
            (m, i) =>
              '<span class="' +
              (e.round === i ? "active" : "") +
              '">' +
              (i + 1) +
              " · " +
              labels[m] +
              "</span>",
          )
          .join("") +
        "</div><small>Two wins take the series. One entry fee covers up to three rounds.</small>" +
        (ctx.city.bosses[d.i]
          ? ""
          : "<p>" +
            t.count +
            " / " +
            (d.i ? 8 : 6) +
            " events · " +
            t.types +
            " / 3 types · " +
            fmt(ctx.city.xp) +
            " / " +
            fmt(d.xp) +
            " XP</p><p>First win unlocks " +
            d.prize.toLowerCase() +
            ", " +
            d.finish.toLowerCase() +
            " body finish, a pink slip challenge" +
            (d.i === 7
              ? " and the city crown."
              : " and " + districts[d.i + 1].name + ".") +
            "</p>")
      : "") +
    "</div>"
  );
}
function entryOptions(ctx, e, stats) {
  const fit = ctx.quickFit;
  if (!fit) {
    if (e.locked || !e.cap || stats.hp <= e.cap) return "";
    return `<section class="sw-fit"><strong>Over the ${fmt(e.cap)} hp limit</strong>
      <p>Your engine is still over the limit with the available upgrades removed. Choose a lower-powered build.</p>
      <button class="secondary" data-change-car>My builds</button></section>`;
  }
  const kit = ctx.catalog(ctx.S.carId);
  const fitted = fit.changes.some(change => change.key === "compressor")
    ? ctx.catalog(ctx.S.carId, fit.parts) : kit;
  const gas = fit.changes.length === 1 && fit.changes[0].key === "nitrous";
  const title = gas ? (fit.active ? "Nitrous removed" : "No nitrous allowed")
    : (fit.active ? "Legal build applied" : "Suggested legal fit");
  const rows = fit.changes.map(({ key, from, to }) => {
    const row = kit.find(item => item[0] === key);
    const next = fitted.find(item => item[0] === key);
    const name = (part, n) => esc(part?.[3]?.[n] || (n ? "Grade " + n : "Stock"));
    return `<li><b>${esc(row?.[1] || key)}</b><span>${name(row, from)} → ${name(next, to)}</span></li>`;
  }).join("");
  return `<section class="sw-fit${fit.active ? " applied" : ""}" aria-live="polite">
    <div><strong>${title}</strong>${gas ? "" : `<b>${fmt(fit.original)} → ${fmt(fit.hp)} hp</b>`}</div>
    <ul>${rows}</ul>
    <p>Free for this race only. Your garage build stays saved.</p>
    ${fit.active ? '<button class="secondary" data-undo-fit>Undo</button>'
      : `<button class="primary" data-quick-fit>${gas ? "Remove nitrous" : "Apply suggested fit"}</button>`}
    </section>`;
}

const levelCount = (e) => levelNames.filter((_, i) => e.levels & (1 << i)).length;

function levelPicker(city, e) {
  const count = levelCount(e);
  const note = e.levelLocked
    ? "Finish this championship series to change difficulty."
    : masteryHint(city);
  return `<section class="sw-levels">
    <div class="ct-row"><strong>Difficulty</strong><span>${count === 3 ? "All three won" : count + " / 3 won"}</span></div>
    <div class="sw-options" role="group" aria-label="Race difficulty">
      ${levelNames.map((name, i) => {
        const won = !!(e.levels & (1 << i)), active = i === e.level;
        return `<button type="button" data-difficulty="${i}" aria-pressed="${active}"
          ${e.levelLocked && !active ? "disabled" : ""} class="${won ? "won" : ""}">
          <span aria-hidden="true" class="sw-bars"><i></i><i></i><i></i></span>
          ${name}${won ? '<span class="sw-check" aria-label="Won">✓</span>' : ""}
        </button>`;
      }).join("")}
    </div>
    ${note ? `<p>${esc(note)}</p>` : ""}
  </section>`;
}

function powerPlan(ctx, e, hp, tip) {
  if (!e.minimum || e.locked) return "";
  const need = e.minimum - hp;
  return `<section class="sw-power${need > 0 ? " short" : ""}" aria-label="Entry power">
    <div class="ct-row"><strong>${fmt(hp)} hp fitted</strong><b>${fmt(e.minimum)} hp required</b></div>
    ${bar(hp / e.minimum, need > 0 ? "#ffbd73" : "#75daba")}
    ${need > 0 ? `<button data-upgrade-part>
      <span><strong>Add ${fmt(need)} hp to enter</strong>
      <small>${esc(tip?.text || "Open Tuning to upgrade your engine.")}</small></span>
      <b>Garage ›</b>
    </button>` : ""}
  </section>`;
}

export function eventScreen(host, ctx, incoming) {
  const e = pick(ctx, incoming),
    d = regions(ctx.city)[e.district],
    c = ctx.city;
  const stats = ctx.stats(ctx.S.carId, e.weather),
    q = quote(ctx, e),
    f = q.forecast;
  const pink = e.mode === "pink",
    block = blocked(ctx, e, stats),
    price = ctx.money;
  const hp = Math.round(stats.hp);
  const tip = !e.locked && e.minimum > hp ? ctx.powerTip?.(e.minimum, e.cap) : null;
  const service = ctx.serviceQuote?.();
  const risk = clamp(f.risk || 0, 0, 1);
  const condition = service?.broken ? "Repair needed"
    : service?.price ? "Car condition " + Math.floor(service.lowest) + "%" : "Car condition 100%";
  const prizeRule = pink
    ? "One prize car per championship win"
    : e.repeated
      ? (q.replay === 1 ? "Full prize for your first " + q.name + " win" : "Replay rate " + Math.round(q.replay * 100) + "%") +
        (e.boss ? "" : " · bonuses up to 25%")
      : e.boss || e.tour
        ? "Special event"
        : "First win bonus +15%";
  const rivalHp = f.rivalHp || e.hp;
  const recent = c.records[e.id];
  const classIndex = tierFor(hp, c);
  const classBest = recent?.courseVersion === courseVersion && f.unit === "s" &&
    recent.classes?.[classIndex];
  const value = (id) => ctx.getCar(id)?.[5] || 0;
  host.innerHTML = `<section class="ct-page sw-event" style="--zone:${d.color}">
 <div class="ct-row"><button class="sw-return" data-return>‹ ${d.name}</button><b class="sw-grade">${q.name} · ${block ? entryStatus(ctx, e, stats) : Math.round(q.chance * 100) + "% chance"}</b></div>
 <h2>${e.hidden ? "Hidden race" : esc(e.name)}</h2>
 <p class="sw-meta">${labels[e.mode]} &nbsp; / &nbsp; ${distance(e, false)} &nbsp; / &nbsp; ${conditions[e.weather]}</p>
 ${levelPicker(c, e)}
 <div class="sw-prize" aria-live="polite"><div>Entry<strong>${e.fee ? price(e.fee) : "Free"}</strong></div><div>${e.boss ? "Series prize" : "Win"}<strong>${pink ? "Rival car" : price(q.cash)}</strong></div><div>Reputation<strong>+${fmt(q.xp)} XP</strong></div></div>
 ${powerPlan(ctx, e, hp, tip)}
 ${q.cash && crewTerms(c).payout !== 1 ? '<p class="sw-term">'+esc(purseLabel(c))+'</p>' : ""}
 ${fieldPreview(ctx, e)}
 <p>${e.from ? e.from + " mph start. " : ""}${descriptions[e.mode]}</p>
 ${e.boss || pink ? bossDetails(ctx, { ...e, hp:rivalHp }, d) : ""}
 ${e.tour ? '<div class="sw-story"><b>Crown Tour · Season ' + e.tour + "</b><p>Defeat all eight champions in any order to earn " + price(tourPrize) + ". Your progress survives a loss. Win in the fewest starts you can.</p></div>" : ""}
 <div class="sw-match">
  <div><small>Your build</small><strong>${esc(stats.name || lookup(ctx, ctx.S.carId))}</strong><span>${hp} hp · ${Math.round(stats.weight)} kg</span><span>${esc(stats.drive)} · ${Math.round(stats.topSpeed)} mph</span></div>
  <div><small>${e.boss || pink || e.tour ? "Champion" : "Rival"} · ${esc(e.opponent)}</small><strong>${esc(e.car)}</strong><span>${rivalHp} hp · ${1210 + 45 * (e.opponentTier ?? d.i)} kg</span><span>${(e.opponentTier ?? d.i) >= 4 ? "AWD" : "RWD"} · ${Math.round(Math.cbrt(rivalHp * 1530) * 2.13)} mph</span></div>
 </div>
 <div class="ct-row"><strong>${block ? "Full power forecast" : "Win chance at full power"}</strong><b class="sw-highlight">${Math.round(q.chance * 100)}%</b></div>
 ${bar(q.chance, d.color)}
 <p>Forecast ${target(f.estimate, f.unit)} · Target ${target(f.target, f.unit)}</p>
 <p class="sw-adaptive">Lv ${e.adaptive.rank} · ${e.adaptive.form > 0 ? "Faster field after wins" : e.adaptive.form < 0 ? "Field eased after losses" : "Field matched to your power"} · Pace set at the start</p>
 <div class="ct-row"><b>Breakdown risk at full power</b><strong style="color:${risk > .3 ? "#ff947e" : "#e6eefb"}">${risk > 0 && risk < .005 ? "&lt;1" : Math.round(risk * 100)}%</strong></div>
 ${bar(risk, risk > .3 ? "#ff806f" : "#82aacd")}
 ${f.stress >= 1 ? '<p class="sw-warn"><strong>Overheating forecast</strong> · Flat out, you’ll hit a 74% power limit. Lift before the heat peaks, then push for the line.</p>' : ""}
 <button class="sw-service" data-advice aria-label="Service">
   <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M21 5.5a6 6 0 0 1-7 7.7l-7.7 7.6a2.25 2.25 0 0 1-3.2-3.2l7.7-7.7A6 6 0 0 1 18.5 3l-4 4 2.5 2.5z"/></svg>
   <span><strong>Service</strong><small>${condition} · Maintenance</small></span><b>›</b>
 </button>
 <p>${record(c, e)}${classBest ? " · " + classes[classIndex] + " best " + Number(classBest).toFixed(3) + " s" : ""}</p>
 <p>${e.restriction || (e.minimum ? "Minimum " + fmt(e.minimum) + " hp" : "Open class")} · ${prizeRule}</p>
 ${!pink && !e.boss && !e.tour ? '<p>Place money · 2nd ' + price(placeMoney(q.cash,2)) + ' · 3rd ' + price(placeMoney(q.cash,3)) + ' · paid down to 5th</p>' : ""}
 ${entryOptions(ctx, e, stats)}
 ${pink ? '<div class="sw-risk"><strong>Permanent transfer</strong><p>Win the ' + esc(e.car) + " (" + price(value(e.carId)) + " list). Lose, quit or reload and your " + esc(stats.name) + " (" + price(value(ctx.S.carId)) + " list) is gone, including its upgrades.</p></div>" : ""}
 <div class="sw-commit">${block ? '<p class="sw-warn">' + esc(block) + "</p>" : ""}
 <button class="primary" data-world-start ${block ? "disabled" : ""}>${block ? "Entry locked" : pink ? "Review stakes" : e.boss ? "Start round " + (e.round + 1) + (e.fee ? " · " + price(e.fee) : "") : "Simulate race" + (e.fee ? " · " + price(e.fee) : "")}</button></div>
 </section>`;
  const root = host.querySelector(".sw-event");
  let running = false;
  root.onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b || running) return;
    if (b.hasAttribute("data-difficulty")) {
      const level = Number(b.dataset.difficulty);
      if (!e.levelLocked && level !== e.level && levelNames[level]) ctx.setDifficulty(level);
      return;
    }
    if (b.hasAttribute("data-upgrade-part")) {
      if (tip?.part) return ctx.toPart(tip.part, tip.level);
      return ctx.go("garage", {part:"engine"});
    }
    if (b.hasAttribute("data-quick-fit") || b.hasAttribute("data-undo-fit")) return ctx.toggleFit();
    if (b.hasAttribute("data-change-car")) return ctx.go("collection");
    if (b.hasAttribute("data-advice")) return ctx.go("service", e);
    if (b.hasAttribute("data-return")) return ctx.go("map", d.i);
    if (!b.hasAttribute("data-world-start")) return;
    const current = pick(ctx, e),
      why = blocked(ctx, current, ctx.stats(ctx.S.carId, e.weather));
    if (why) {
      ctx.notify(why);
      return;
    }
    running = true;
    b.disabled = true;
    ctx.go("run", {
      ...current,
      purse: q,
      ticket:
        Date.now().toString(36) + "-" + Math.random().toString(36).slice(2),
    });
    if (root.isConnected) {
      running = false;
      b.disabled = false;
    }
  };
}

// Vector cartography. Coordinates share a single space with event pins.
// Streets are drawn once and the browser moves the map as one surface.
const W = 1500,
  H = 1230;
const centre = (d) => [250 + d.x * 500, 205 + d.y * 410];
const way = (path, colour, width) =>
  '<path d="' +
  path +
  '" fill="none" stroke="' +
  colour +
  '" stroke-width="' +
  width +
  '" stroke-linecap="round" stroke-linejoin="round"/>';
function highway(path, colour = "#ffbd67", size = 1) {
  return (
    way(path, "#0a111c", 13 * size) +
    way(path, colour + "38", 10 * size) +
    way(path, colour, 3.1 * size) +
    way(path, "#fff3c6", 0.85 * size)
  );
}
function bridge(path) {
  return (
    way(path, "#0a1223", 24) +
    way(path, "#82b3da", 16) +
    way(path, "#143144", 13) +
    way(path, "#fff6c7", 2)
  );
}
function scenery() {
  let seed = 8191;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const polygon = (p, fill) => '<path d="' + p + '" fill="' + fill + '"/>';
  const box = (x, y, w, h, col, stroke = "none") =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    col +
    '" stroke="' +
    stroke +
    '"/>';
  const cell = (x, y) => '<use href="#sw-towers" x="' + x + '" y="' + y + '"/>';
  const bank =
    "M-80 920 C300 940 380 600 680 840 S960 980 1040 770 S1260 770 1370 540 S1350 310 1560 310";
  const motorway =
    "M-10 580 C230 610 355 574 439 480 S557 130 688 155 S867 360 1000 332 S1135 174 1320 242 L1520 192";
  let s =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>';
  s +=
    '<pattern id="sw-grid" width="85" height="56" patternUnits="userSpaceOnUse">' +
    box(0, 0, 85, 56, "#172534", "#46617b") +
    box(4, 3, 46, 20, "#2b3c4f") +
    box(58, 4, 20, 18, "#213a4e") +
    box(4, 31, 75, 19, "#263549") +
    way("M0 26H85 M54 0V26", "#385679", 1.6) +
    way("M9 7H14 M36 34H47 M68 20H76", "#7391a6", 2) +
    "</pattern>";
  s +=
    '<pattern id="sw-tile" width="106" height="78" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)">' +
    box(0, 0, 106, 78, "#1a2c3b", "#48627b") +
    box(5, 7, 45, 60, "#2b4254", "#3e526b") +
    box(56, 6, 42, 33, "#24394c") +
    box(56, 42, 42, 28, "#304050") +
    way("M5 10H45 M64 42H77 M68 63H89", "#839bb0", 2) +
    "</pattern>";
  s +=
    '<g id="sw-towers">' +
    polygon("M-4 2L-25 -20L-25 -52L-4 -26Z", "#152a43") +
    polygon("M-4 2L14 -6L14 -36L-4 -26Z", "#376182") +
    polygon("M-25 -52L-4 -61L14 -36L-4 -26Z", "#59718b") +
    way(
      "M-22 -49L-3 -27L12 -35 M-21 -38L-4 -18L12 -26 M-19 -29L-4 -12",
      "#7ec8f7",
      2,
    ) +
    "</g>";
  s +=
    '<pattern id="sw-lights" width="192" height="128" patternUnits="userSpaceOnUse">';
  for (let i = 0; i < 38; i++)
    s += box(
      Math.round(rand() * 192),
      Math.round(rand() * 128),
      rand() < 0.7 ? 2 : 5,
      2,
      i % 3 ? "#ffca81" : "#8ee8ff",
    );
  s +=
    "</pattern></defs>" +
    box(0, 0, W, H, "#0b1928") +
    box(0, 0, W, H, "url(#sw-grid)");
  s +=
    box(510, 0, 990, 410, "url(#sw-tile)") +
    box(500, 410, 500, 409, "url(#sw-tile)") +
    box(0, 820, 500, 410, "#0a1d33");
  s += polygon("M0 0H560L473 324L385 430L0 438Z", "#102e33");
  for (let i = 0; i < 15; i++)
    s += way(
      "M0 " +
        i * 26 +
        " C115 " +
        (i * 35 - 115) +
        " 225 " +
        (i * 20 + 60) +
        " 295 " +
        (i * 21 + 20) +
        "S470 " +
        (i * 23 - 50) +
        " 480 " +
        (i * 24 - 25),
      "#22454a",
      2,
    );
  s += highway(
    "M92 0C146 54 39 61 67 124S260 24 300 81S150 152 157 202S408 122 393 211S95 256 148 321S380 265 399 406",
    "#ff9ca6",
    0.85,
  );
  // Runways, taxiways, painted thresholds and cargo stands.
  s +=
    '<g transform="rotate(-19 250 600)">' +
    box(35, 470, 408, 248, "#142c3a", "#7b8998");
  for (const y of [493, 628]) {
    s += box(51, y, 378, 37, "#132031", "#aac2db");
    s +=
      '<path d="M62 ' +
      (y + 18) +
      'h350" stroke="#d2e6ff" stroke-width="3" stroke-dasharray="12 9"/>';
    for (let i = 0; i < 5; i++)
      s +=
        box(56, y + i * 6 + 4, 21, 3, "#b0cee6") +
        box(398, y + i * 6 + 4, 23, 3, "#b0cee6");
  }
  for (let i = 0; i < 7; i++)
    s += box(80 + i * 44, 566, 36, 35, "#546276", "#71849c");
  s += way("M60 550H418V680H62V550", "#e0a85e", 2) + "</g>";
  for (let i = 0; i < 16; i++) {
    const x = 560 + (i % 5) * 87,
      y = 475 + Math.floor(i / 5) * 98;
    s += cell(x, y) + cell(x + 38, y + 28);
  }
  s +=
    way(bank, "#1e4259", 111) +
    way(bank, "#0a1d33", 104) +
    way(bank, "#0c223c", 74);
  for (let i = 0; i < 5; i++) {
    const x = 1090 + i * 74;
    s += box(x, 460, 62, 76, "#324751", "#a97957");
    s += way(
      "M" +
        (x + 10) +
        " 463v69 M" +
        (x + 24) +
        " 463v69 M" +
        (x + 38) +
        " 463v69",
      "#556576",
      5,
    );
  }
  // Quays and container yards.
  s += polygon("M1060 1005H1250V950H1365V816H1500V1230H1045Z", "#0a2039");
  for (let i = 0; i < 5; i++) {
    const x = 1087 + i * 82,
      y = 992 - i * 32;
    s += box(x, y, 56, 178, "#24394a", "#5e93ac");
    for (let j = 0; j < 6; j++)
      s += box(
        x + 8,
        y + 14 + j * 24,
        39,
        15,
        ["#687787", "#9f7059", "#296073"][j % 3],
      );
    s += way("M" + x + " " + (y + 165) + "l30 -26l42 5l-40 7Z", "#ffbc67", 3);
  }
  s += box(0, 0, W, H, "url(#sw-lights)");
  s +=
    highway(motorway) +
    highway(
      "M9 782L390 786 Q540 740 654 600L847 468Q1090 322 1233 387L1495 479",
      "#82c7ff",
    ) +
    highway("M421 1210C660 980 709 1084 860 952S943 546 1101 547L1490 631") +
    highway(
      "M440 20 C680 358 666 575 740 684 S983 753 999 970 L991 1220",
      "#ffaf63",
    ) +
    highway("M-9 742 C308 849 548 1183 819 1128S1160 805 1493 818", "#8cd0ff") +
    highway(
      "M1340 0 C1240 203 1480 377 1428 580 S1160 561 1259 850",
      "#ebadf4",
    ) +
    bridge("M1022 431L1087 544") +
    bridge("M879 914L950 799") +
    bridge("M404 781L536 743") +
    bridge("M1168 552L1330 590");
  for (const p of [
    motorway,
    "M460 20C690 440 688 642 842 730S1000 923 990 1230",
  ]) {
    s +=
      '<path d="' +
      p +
      '" fill="none" stroke="#fffdec" stroke-width="3" stroke-dasharray="5 120 12 208" class="sw-traffic"/>';
  }
  for (const d of districts) {
    const x = d.x * 500,
      y = d.y * 410;
    s +=
      '<rect x="' +
      (x + 4) +
      '" y="' +
      (y + 4) +
      '" width="492" height="402" rx="44" stroke-dasharray="10 8" stroke-width="3" stroke="' +
      d.color +
      '" stroke-opacity=".66" fill="' +
      d.color +
      '" fill-opacity=".045"/>';
  }
  s +=
    '<g transform="translate(210 1050) rotate(-16)" fill="#6085a0" font-family="system-ui" letter-spacing="6" font-size="25"><text text-anchor="middle">KESTREL</text><text y="35" text-anchor="middle">BAY</text></g></svg>';
  return s;
}
const paths = {
  lock: "M6 10H18V21H6ZM8 10V7a4 4 0 018 0v3M12 15v2",
  boss: "M3 6L8 11L12 4L16 11L21 6L19 18H5ZM6 21H18",
  win: "M4 12l5 5L20 6",
  run: "M5 21V4M5 5c6-6 9 6 15 0v9c-6 6-9-6-15 0",
  home: "M3 21V8L12 3L21 8V21H3ZM7 20V11H17V20M7 15H17",
  store: "M4 9H20L18 4H6L4 9V12L8 14L12 12L16 14L20 12V9M6 13V21H18V13",
  tools: "M16 4a5 5 0 00-6 6L3 17l4 4 7-7a5 5 0 006-6l-3 3-4-4Z",
  meet: "M3 16l2-7h14l2 7v3h-3v-2H6v2H3ZM7 13H9M15 13h2",
  flash: "M14 2L4 14H11L10 22L20 10H13Z",
};
const icon = (name) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>';
const places = [
  [584, 1064, "Garage", "garage", "home"],
  [730, 606, "Dealer", "dealer", "store"],
  [1177, 600, "Workshop", "workshop", "tools"],
  [1264, 1030, "C2 meet", "meet", "meet"],
  [777, 166, "Market", "market", "store"],
  [1200, 187, "Auction", "auction", "store"],
  [295, 215, "Show", "shows", "flash"],
  [237, 609, "Dyno", "dyno", "tools"],
  [224, 1000, "Barn finds", "barn", "home"],
];
const pins = [
  [72, 75],
  [188, 67],
  [317, 72],
  [431, 101],
  [115, 158],
  [245, 149],
  [367, 175],
  [68, 249],
  [190, 240],
  [315, 255],
  [431, 270],
  [111, 336],
  [249, 337],
  [389, 350],
  [455, 186],
];
const filters = {
  all: "All races",
  open: "Available",
  new: "Unbeaten",
  partial: "Levels left",
  mastered: "All three won",
  boss: "Boss",
  won: "Won",
  ...labels,
};
const eventWon = (c, e) => (e.tour ? e.defended : !!(e.levels || c.records[e.id]?.wins));
function matchesEvent(ctx, e, filter, stats) {
  return (
    filter === "all" ||
    e.mode === filter ||
    (filter === "open" && !blocked(ctx, e, stats)) ||
    (filter === "boss" && e.boss) ||
    (filter === "partial" && levelCount(e) > 0 && levelCount(e) < 3) ||
    (filter === "mastered" && levelCount(e) === 3) ||
    (filter === "new" && !eventWon(ctx.city, e)) ||
    (filter === "won" && eventWon(ctx.city, e))
  );
}
function levelMarks(e) {
  const count = levelCount(e);
  return `<span class="sw-marks" aria-label="${count} of 3 levels won">
    ${levelNames.map((name, i) => {
      const won = !!(e.levels & (1 << i));
      return `<span class="${won ? "done" : ""}" aria-label="${name}${won ? " won" : " unbeaten"}">${name[0]}</span>`;
    }).join("")}
  </span>`;
}

function entryStatus(ctx, e, stats) {
  if (e.locked) return "Locked";
  if (e.minimum > stats.hp) return "+" + fmt(Math.ceil(e.minimum - stats.hp)) + " hp needed";
  if (ctx.S.cash < e.fee) return ctx.money(e.fee - ctx.S.cash) + " short";
  if ((e.noNitrous && stats.nitrous > 0) || (e.cap && stats.hp > e.cap)) return "Refit needed";
  return blocked(ctx, e, stats) ? "Check entry" : "Ready";
}
function tourCard(ctx, region) {
  const t = tourState(ctx.city);
  const next =
    districts.find((d) => !wonLeg(t, d.i) && d.i >= region) ||
    districts.find((d) => !wonLeg(t, d.i));
  const race = titleRace(ctx, next);
  return `<div class="sw-tour">
    <div class="ct-row"><b>${icon("boss")} City champion</b><strong>${legCount(t)} / 8</strong></div>
    <h2>Crown Tour · Season ${fmt(t.season)}</h2>
    <div class="sw-stops" aria-hidden="true">${districts
      .map(
        (d) =>
          '<i class="' +
          (wonLeg(t, d.i) ? "won" : next === d ? "sw-next" : "") +
          '"></i>',
      )
      .join("")}</div>
    <small>${fmt(t.starts)} starts${t.best ? " · Best season " + fmt(t.best) : ""} · ${ctx.money(tourPrize)} for all eight</small>
    <button data-defence="${next.i}"><span>${next.landmark} · ${race.opponent}<small>${labels[race.mode]} · ${conditions[race.weather]} · ${fmt(race.hp)} hp base</small></span>→</button>
  </div>`;
}
function content(d, ctx, filter, stats) {
  const t = tally(ctx.city, d.i),
    events = eventsFor(ctx, d.i),
    r = rank(ctx.city.xp),
    old = ctx.city.records;
  const show = events.filter((e) => matchesEvent(ctx, e, filter, stats));
  const row = (e) => {
    const q = quote(ctx, e),
      win = eventWon(ctx.city, e),
      best = personalBest(old[e.id], e.mode),
      status = entryStatus(ctx, e, stats),
      selected = e.boss || e.tour;
    return `<button class="sw-entry ${selected ? "sw-boss" : ""}" data-world-event="${e.id}">
      <span class="sw-emblem ${e.locked ? "locked" : win ? "won" : ""}">${icon(selected ? "boss" : e.locked ? "lock" : win ? "win" : e.mode === "pink" ? "flash" : "run")}</span>
      <span class="sw-body"><strong>${e.hidden ? "Hidden route" : esc(e.name)}</strong><small>${e.hidden ? "Win 5 events to reveal" : labels[e.mode] + " · " + distance(e) + " · " + conditions[e.weather]}</small>
      <small class="sw-state ${e.locked ? "" : status === "Ready" ? "ready" : "short"}">${status}${best ? " · PB " + best : ""}</small></span>
      <span class="sw-right">${e.mode === "pink" ? "Pink slip" : ctx.money(q.cash)}<small>${e.fee ? ctx.money(e.fee) + " in" : "Free"}</small>${levelMarks(e)}</span>
    </button>`;
  };
  return `<section class="sw-roster">
    ${champion(ctx.city) ? tourCard(ctx, d.i) : ""}
    ${
      ctx.S.cash < 300 && ctx.city.business?.help !== ctx.city.wins
        ? '<button class="sw-recovery" data-place="workshop">Low on funds? Deliver parts for £300 →</button>'
        : ""
    }
    <div class="sw-info"><div class="ct-row"><b class="sw-index">${pad(d.i + 1)} / 08</b><b>${t.percent}% complete</b></div><h2>${d.name}</h2>
    <div class="ct-row"><span>${d.min}–${d.max} hp base</span><span>${t.count} / 12 wins · ${ctx.city.bosses[d.i] ? "Crowned" : d.boss}</span></div>
    ${bar(t.percent / 100, d.color)}
    <div class="sw-key"><span>Normal · Hard · Driver</span><b>${events.filter(e => levelCount(e) === 3).length} won on all three</b></div>
    ${d.i > ctx.city.unlocked ? '<p class="sw-warn">Defeat ' + districts[d.i - 1].boss + " in " + districts[d.i - 1].name + " to unlock.</p>" : ""}
    </div><div class="sw-filter"><label>Race list <select aria-label="Filter events" data-filter>${Object.entries(
      filters,
    )
      .map(
        ([k, v]) =>
          '<option value="' +
          k +
          '" ' +
          (filter === k ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join(
        "",
      )}</select></label><button data-world-event="d${d.i}-boss">${icon("boss")} ${d.boss}</button></div>
    <div class="sw-lines">${show.map(row).join("") || '<div class="ct-card">No matching events in this district. <button class="secondary" data-clear>Clear filter</button></div>'}</div>
    <div class="ct-card"><span class="ct-tag">Lv ${r.level} · ${r.name}</span><h3>${fmt(ctx.city.xp)} XP</h3>${bar(r.progress, d.color)}<small>${r.level === 9 ? "Top rank reached" : fmt(r.next - ctx.city.xp) + " XP to next rank"} · ${ctx.money(ctx.city.earned)} race earnings</small></div>
  </section>`;
}

export function mapScreen(host, ctx, param) {
  const choice = Number.isInteger(param) ? param : param?.district;
  let district = clamp(choice ?? ctx.city.unlocked, 0, 7);
  let view = choice == null ? "city" : "events",
    filter = "all";
  host.innerHTML = `<section class="sw-map">
  <div class="sw-main">
   <div class="sw-control"><div><b>KESTREL BAY</b><small>City limits</small></div>
    <div class="sw-switch">${["city", "events", "places"].map((v, i) => '<button data-layer="' + v + '">' + ["City", "Races", "Places"][i] + "</button>").join("")}</div></div>
   <div class="sw-chart" role="group" aria-label="Drag or pinch map. Select a district or event."><div class="sw-atlas">${scenery()}</div><div class="sw-pins"></div></div>
   <div class="sw-pan"><div class="sw-dir"><button data-step="-1" aria-label="Previous district">‹</button><select data-region aria-label="Select district">${districts.map((d, i) => '<option value="' + i + '">' + d.name.replace(/^The /, "") + "</option>").join("")}</select><button data-step="1" aria-label="Next district">›</button></div>
   <div class="sw-scale"><button data-zoom="-1" aria-label="Zoom out">−</button><button data-zoom="0" aria-label="Centre map">◎</button><button data-zoom="1" aria-label="Zoom in">+</button></div></div>
  </div>
  <div class="sw-right-panel"></div></section>`;
  const root = host.querySelector(".sw-map"),
    map = root.querySelector(".sw-chart"),
    atlas = root.querySelector(".sw-atlas"),
    pinsLayer = root.querySelector(".sw-pins"),
    deck = root.querySelector(".sw-right-panel");
  const points = new Map();
  let px = W / 2,
    py = H / 2,
    z = 1,
    min = 1,
    max = 3,
    last = 0,
    drag = false,
    x0 = 0,
    y0 = 0,
    anim = 0,
    ready = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let markers = [];
  const camera = () => {
    const w = map.clientWidth,
      h = map.clientHeight;
    px = clamp(
      px,
      Math.min(W / 2, (w * 0.39) / z),
      W - Math.min(W / 2, (w * 0.39) / z),
    );
    py = clamp(
      py,
      Math.min(H / 2, (h * 0.39) / z),
      H - Math.min(H / 2, (h * 0.39) / z),
    );
    const dx = w / 2 - px * z,
      dy = h / 2 - py * z;
    atlas.style.transform =
      "translate3d(" + dx + "px," + dy + "px,0) scale(" + z + ")";
    for (const [btn, x, y] of markers) {
      const a = dx + z * x,
        b = dy + z * y;
      btn.style.transform =
        "translate3d(" + a + "px," + b + "px,0) translate(-50%,-50%)";
      btn.style.visibility =
        a < 0 || b < 0 || a > w || b > h ? "hidden" : "visible";
    }
  };
  const size = () => {
    min = Math.min(map.clientWidth / W, map.clientHeight / H);
    max = min * 8;
  };
  function centreMap(smooth = true) {
    size();
    const [x, y] =
      view === "events" ? centre(districts[district]) : [W / 2, H / 2];
    const zoom =
      view === "events"
        ? Math.min((map.clientWidth - 4) / 500, (map.clientHeight - 4) / 410)
        : min;
    const start = performance.now(),
      a = px,
      b = py,
      c = z;
    cancelAnimationFrame(anim);
    function step(now) {
      const t =
        smooth && !reduce ? 1 - (1 - clamp((now - start) / 310, 0, 1)) ** 3 : 1;
      px = a + (x - a) * t;
      py = b + (y - b) * t;
      z = c + (zoom - c) * t;
      camera();
      if (t < 1) anim = requestAnimationFrame(step);
    }
    step(start);
  }
  function fill(refocus = true) {
    const d = regions(ctx.city)[district],
      stats = ctx.stats();
    root.style.setProperty("--zone", d.color);
    root.querySelector("[data-region]").value = String(district);
    root.querySelector(".sw-control small").textContent =
      view === "city"
        ? "8 districts"
        : view === "events"
          ? "Race locations"
          : "Destinations";
    for (const b of root.querySelectorAll("[data-layer]"))
      b.setAttribute("aria-pressed", String(b.dataset.layer === view));
    pinsLayer.textContent = "";
    markers = [];
    function pin(x, y, key, label, mark, html, color, style = "") {
      const b = document.createElement("button");
      b.setAttribute("aria-label", label);
      b.className = "sw-pin " + style;
      b.setAttribute(key, mark);
      b.style.setProperty("--ink", color);
      b.innerHTML = html;
      pinsLayer.appendChild(b);
      markers.push([b, x, y]);
    }
    if (view === "city") {
      for (const region of districts) {
        const i = region.i,
          locked = i > ctx.city.unlocked,
          crowned = ctx.city.bosses[i];
        const [x, y] = centre(region);
        pin(
          x,
          y,
          "data-district",
          region.name + (locked ? " locked" : ""),
          i,
          "<b>" +
            (locked ? icon("lock") : crowned ? icon("boss") : pad(i + 1)) +
            "</b><span>" +
            region.name.replace(/^The /, "") +
            "</span>",
          region.color,
          (locked ? "locked " : "") + (district === i ? "current" : ""),
        );
      }
    } else if (view === "places") {
      for (const [x, y, name, key, glyph] of places)
        pin(
          x,
          y,
          "data-place",
          name,
          key,
          "<b>" + icon(glyph) + "</b><span>" + name + "</span>",
          "#7fe6ff",
        );
    } else {
      eventsFor(ctx, district).forEach((e, n) => {
        const won = eventWon(ctx.city, e), blockedEntry = blocked(ctx, e, stats);
        if (e.hidden || !matchesEvent(ctx, e, filter, stats)) return;
        pin(
          d.x * 500 + pins[n][0],
          d.y * 410 + pins[n][1],
          "data-pin",
          e.name + " · " + labels[e.mode] + " · " + entryStatus(ctx, e, stats),
          e.id,
          "<b>" +
            (e.boss || e.tour
              ? icon("boss")
              : blockedEntry
                ? icon("lock")
                : won
                  ? icon("win")
                  : e.mode === "pink"
                    ? icon("flash")
                    : pad(n + 1)) +
            "</b>",
          e.boss || e.tour ? "#ffcb71" : d.color,
          "event " + (blockedEntry ? "locked" : e.boss ? "current" : ""),
        );
      });
    }
    deck.innerHTML = content(d, ctx, filter, stats);
    if (ready) ctx.badges?.();
    if (refocus) centreMap(ready);
    else camera();
    ready = true;
  }
  function shift(i) {
    district = (i + 8) % 8;
    filter = "all";
    view = "events";
    fill();
  }
  function zoomAt(x, y, factor) {
    cancelAnimationFrame(anim);
    const next = clamp(z * factor, min, max);
    px += (x - map.clientWidth / 2) * (1 / z - 1 / next);
    py += (y - map.clientHeight / 2) * (1 / z - 1 / next);
    z = next;
    camera();
  }
  function grip() {
    const [a, b] = points.values();
    if (!a) return null;
    return b
      ? [
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        ]
      : [a.x, a.y, 1];
  }
  map.onpointerdown = (e) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(anim);
    if (!points.size) {
      drag = false;
      x0 = e.clientX;
      y0 = e.clientY;
    }
    const b = e.target.closest("button") || map;
    b.setPointerCapture?.(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size > 1) drag = true;
  };
  map.onpointermove = (e) => {
    if (!points.has(e.pointerId)) return;
    if (!drag && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return;
    drag = true;
    const prev = grip();
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const next = grip(),
      rect = map.getBoundingClientRect();
    px -= (next[0] - prev[0]) / z;
    py -= (next[1] - prev[1]) / z;
    zoomAt(next[0] - rect.left, next[1] - rect.top, next[2] / prev[2]);
  };
  map.onpointerup =
    map.onpointercancel =
    map.onlostpointercapture =
      (e) => {
        if (points.delete(e.pointerId) && drag) last = performance.now() + 320;
      };
  map.onwheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = map.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.003));
  };
  root.onchange = (e) => {
    if (e.target.matches("[data-region]")) shift(+e.target.value);
    if (e.target.matches("[data-filter]")) {
      filter = e.target.value;
      fill(false);
    }
  };
  root.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || (map.contains(b) && e.detail && performance.now() < last)) return;
    const data = b.dataset;
    if (data.layer) {
      view = data.layer;
      fill();
      return;
    }
    if (data.district != null) {
      shift(+data.district);
      return;
    }
    if (data.step) {
      shift(district + Number(data.step));
      return;
    }
    if (data.zoom) {
      if (+data.zoom === 0) centreMap();
      else
        zoomAt(
          map.clientWidth / 2,
          map.clientHeight / 2,
          1.43 ** Number(data.zoom),
        );
      return;
    }
    if (data.place) {
      if (data.place === "barn") ctx.go("market", "barn");
      else ctx.go(data.place);
      return;
    }
    if (data.clear != null) {
      filter = "all";
      fill(false);
      return;
    }
    if (data.defence != null && champion(ctx.city)) {
      const next = eventsFor(ctx, +data.defence).find(
        (e) => e.tour && !e.locked,
      );
      if (next) ctx.event(next);
      return;
    }
    if (data.worldEvent || data.pin) {
      const chosen = eventsFor(ctx, district).find(
        (a) => a.id === (data.pin || data.worldEvent),
      );
      if (chosen) ctx.event(chosen);
    }
  };
  fill();
  const observer = new ResizeObserver(() => centreMap(false));
  observer.observe(map);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(anim);
    points.clear();
  };
}
