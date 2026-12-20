// Driver hub. The original phone save key and route preserve previous careers.
// Only completed events settle race bonuses. Browsing the hub never pays.
import { rank, districts, eventsFor, replayMultiplier } from "./world.js";
import { fittedValue } from "./engineering.js";
import { districtName, mastered } from "./progression.js";

const dict = (v) => v && typeof v === "object" && !Array.isArray(v);
const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        s
      ],
  );
const count = (o) => Object.keys(o).length;
const score = (v) => Math.max(0, Math.min(10, Math.round(v)));
const fmt = (n) => Math.floor(num(n)).toLocaleString("en-GB");
const title = (ctx) => ctx.getCar(ctx.S.carId)[2];
const time = (t) =>
  new Date(num(t)).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
function state(ctx) {
  const c = ctx.city;
  if (!dict(c.phone)) c.phone = {};
  const p = c.phone;
  for (const k of [
    "trophies",
    "best",
    "signed",
    "completed",
    "settled",
    "pins",
    "seen",
    "bonus",
    "threads",
  ])
    if (!dict(p[k])) p[k] = {};
  for (const k of ["sponsorIncome", "showIncome", "opened"]) p[k] = num(p[k]);
  const deal = p.contract,
    offer = dict(deal) && byId(deal.id);
  if (!offer || !Number.isSafeInteger(deal.left) || deal.left <= 0)
    p.contract = null;
  else {
    // Older or partially restored contracts may have missing totals or
    // duplicated event IDs. Neither can count as extra qualifying races.
    p.signed[deal.id] = true;
    deal.left = Math.min(deal.left, offer.rounds);
    deal.wins = Math.min(Math.floor(num(deal.wins)), offer.rounds - deal.left);
    const ids = Array.isArray(deal.unique) ? deal.unique : [];
    deal.unique = [...new Set(ids.filter((id) => typeof id === "string" && id))]
      .slice(0, deal.wins);
  }
  return p;
}
// Lifetime signing, challenge and prize schemes. Contracts may be renewed for race pay.
export const sponsors = [
  [
    "vector",
    "Vector 07",
    "Tyres",
    "tyres",
    0,
    80,
    115,
    4,
    "#1acea7",
    "#262f43",
  ],
  [
    "apex",
    "Apex Film",
    "Engine oil",
    "engine",
    250,
    150,
    175,
    4,
    "#f6c436",
    "#202b37",
  ],
  [
    "halo",
    "Halo Works",
    "Wheels",
    "wheels",
    550,
    180,
    230,
    5,
    "#ebffbc",
    "#075641",
  ],
  [
    "rebound",
    "Rebound 23",
    "Suspension",
    "suspension",
    1000,
    210,
    325,
    5,
    "#8278fa",
    "#eaeaef",
    1,
  ],
  [
    "tunnel",
    "Tunnel Tone",
    "Exhaust systems",
    "system",
    1800,
    300,
    440,
    5,
    "#e45a43",
    "#272947",
    1,
  ],
  [
    "cut",
    "Late Cut",
    "Automotive clothing",
    "weight",
    2800,
    400,
    560,
    6,
    "#3f6179",
    "#cbe7ed",
    2,
  ],
  [
    "spark",
    "Spark 07",
    "Energy drinks",
    "nitrous",
    4200,
    500,
    725,
    6,
    "#c1fa37",
    "#351832",
    2,
  ],
  [
    "impeller",
    "Impeller",
    "Airflow upgrades",
    "turbo",
    6000,
    630,
    1050,
    7,
    "#328cf5",
    "#29405b",
    3,
  ],
  [
    "arc",
    "Arc Lab",
    "Engine management",
    "ecu",
    8500,
    950,
    1500,
    8,
    "#221730",
    "#ceab59",
    3,
    true,
  ],
].map(
  ([id, name, category, part, xp, sign, pay, rounds, body, rim, district = 0, mastery = false]) => ({
    id,
    name,
    category,
    part,
    xp,
    sign,
    pay,
    rounds,
    body,
    rim,
    district,
    mastery,
    goal: Math.ceil(rounds / 2),
  }),
);
const byId = (id) => sponsors.find((x) => x.id === id);
// A live or completed deal also proves a signing on older saves without
// the full ledger. Keep renewals open and never repeat the signing fee.
function signed(p, id) {
  return !!(p?.signed?.[id] || p?.completed?.[id] || p?.bonus?.[id] || (p?.contract?.id === id && p.contract.left > 0));
}
export function sponsorRequirements(city, o) {
  if (signed(city.phone, o.id)) return [];
  const goals = [];
  if (num(city.unlocked) < o.district) goals.push("Reach " + districtName(o.district));
  if (num(city.xp) < o.xp) goals.push("Earn " + fmt(o.xp - num(city.xp)) + " more XP");
  if (o.mastery && !mastered(city))
    goals.push("Win the same event on Normal, Hard and Driver");
  return goals;
}
const hasPart = (ctx, o) => num(ctx.S.parts[o.part]) > 0 ||
  (o.id === "tunnel" && num(ctx.S.parts.exhaust)>0);
function pay(ctx, amount, ledger) {
  const p = state(ctx);
  ctx.S.cash += amount;
  ctx.city.earned = num(ctx.city.earned) + amount;
  p[ledger] += amount;
}
export function signDeal(ctx, id) {
  const p = state(ctx),
    o = byId(id);
  if (!o || p.contract || sponsorRequirements(ctx.city, o).length || !hasPart(ctx, o)) return false;
  const bonus = signed(p, id) ? 0 : o.sign;
  // A late race callback from before signing can never count towards this term.
  for (const [event, record] of Object.entries(ctx.city.records || {}))
    p.settled[event] = Math.max(num(p.settled[event]), num(record?.attempts));
  p.signed[id] = true;
  p.contract = { id, left: o.rounds, wins: 0, unique: [] };
  pay(ctx, bonus, "sponsorIncome");
  ctx.log(
    o.name +
      " · Contract signed for " +
      o.rounds +
      " races." +
      (bonus ? " " + ctx.money(bonus) + " paid." : "") +
      " Keep the required part fitted to earn race fees.",
  );
  ctx.save();
  return true;
}
// Caller adds returned bonus to the race receipt, then saves the entire transaction.
export function sponsorPay(ctx, e, result) {
  const p = state(ctx),
    deal = p.contract,
    attempt = ctx.city.records?.[e.id]?.attempts;
  if (
    typeof result?.win !== "boolean" ||
    !Number.isSafeInteger(attempt) ||
    attempt < 1 ||
    num(p.settled[e.id]) >= attempt
  )
    return 0;
  p.settled[e.id] = attempt;
  p.bestStreak = Math.max(num(p.bestStreak), num(ctx.city.streak));
  ctx.log(
    (result.win ? "Win" : "Loss") +
      " · " +
      e.name +
      (result.win && ctx.city.streak > 1
        ? " · " + ctx.city.streak + " in a row."
        : "."),
  );
  if (!deal) return 0;
  const o = byId(deal.id);
  const valid = hasPart(ctx, o);
  let bonus = 0;
  if (result.win && valid) {
    bonus = Math.round(o.pay * replayMultiplier(e));
    deal.wins = num(deal.wins) + 1;
    if (!deal.unique.includes(e.id)) deal.unique.push(e.id);
    if (deal.wins >= o.goal && !p.completed[o.id]) {
      p.completed[o.id] = true;
      ctx.log(o.name + " · Target met. Your signature colours are in Rewards.");
    }
    if (deal.unique.length >= o.goal && !p.bonus[o.id]) {
      p.bonus[o.id] = true;
      bonus += o.pay;
      ctx.log(
        o.name +
          " · Variety challenge complete. Extra " +
          ctx.money(o.pay) +
          " earned.",
      );
    }
    p.sponsorIncome += bonus;
    ctx.log(o.name + " · " + ctx.money(bonus) + " for " + e.name + ".");
  } else if (!valid)
    ctx.log(o.name + " · No race fee. Check your fitted part.");
  deal.left = num(deal.left) - 1;
  if (deal.left <= 0) {
    ctx.log(
      o.name +
        " · Contract ended with " +
        num(deal.wins) +
        " qualifying wins. New offers are available.",
    );
    p.contract = null;
  }
  return bonus;
}

export const shows = [
  ["jdm", "Best JDM", 45, 540, 120, "#fd5251", "#f7f7f9"],
  ["euro", "Best European", 45, 540, 120, "#4264aa", "#d7dce1"],
  ["usa", "Best American", 45, 540, 120, "#346a8e", "#feb856"],
  ["sleeper", "Best sleeper", 48, 720, 145, "#545e67", "#13181c"],
  ["restored", "Best restoration", 38, 1350, 260, "#f1e8cd", "#ad6534"],
  ["wide", "Best widebody", 57, 930, 180, "#ff7b36", "#1c2047"],
  ["classic", "Best classic", 39, 560, 110, "#20573c", "#e3dbc4"],
  ["engine", "Best engine bay", 55, 890, 175, "#902638", "#efbbbb"],
  ["budget", "Best budget build", 37, 430, 90, "#e4eee7", "#ae3127"],
  ["overall", "Best overall", 78, 2100, 410, "#48225a", "#d5ae62"],
].map(([id, name, target, cash, xp, body, rim]) => ({
  id,
  name,
  target,
  cash,
  xp,
  body,
  rim,
}));
const rubric = [
  ["Paint finish", "Respray the body, change the finish or match more panels."],
  ["Wheel fitment", "Combine wheels, tyres, brakes and rim size."],
  ["Bodywork", "Fit aero and body panels."],
  ["Stance", "Match suspension, arches and skirts."],
  ["Interior", "Lighten the cabin and tint the glass."],
  ["Engine bay", "Add intake, cooling, engine and manifold upgrades."],
  ["Rarity", "Higher-tier cars and restored finds stand out."],
  ["Detail", "Coordinate lights, calipers, exhaust and trim."],
  [
    "Build theme",
    "Repeat colours and match your aero or keep the body discreet.",
  ],
];
function spend(ctx) {
  const { S: s } = ctx;
  const stock = ctx.newBuild(s.carId);
  return (
    ctx
      .catalog(s.carId)
      .reduce(
        (sum, [key, , , , cost]) =>
          sum +
          (stock.parts[key] === s.parts[key] ? 0 : num(cost[s.parts[key]])),
        0,
      ) +
    fittedValue(s.carId, ctx.city.fleet[s.carId]) +
    Object.values(s.finish).filter((x) => x !== "Gloss").length * 75
  );
}
export function judge(ctx, id) {
  const show = shows.find((x) => x.id === id);
  if (!show) return null;
  const { S: s, city: c } = ctx,
    v = ctx.getCar(s.carId),
    stock = ctx.newBuild(s.carId),
    parts = s.parts;
  const flags = (...keys) =>
    keys.filter((k) => parts[k] && parts[k] !== stock.parts[k]).length;
  const paint = Object.keys(s.paint).filter(
    (k) => s.paint[k] && s.paint[k] !== stock.paint[k],
  );
  const finishes = Object.values(s.finish).filter(
    (f) => f && f !== "Gloss",
  ).length;
  const bodywork = flags(
    "front",
    "rear",
    "hood",
    "skirts",
    "splitter",
    "diffuser",
    "fenders",
    "spoiler",
  );
  const f = c.fleet[s.carId] || {};
  const hardware = Number(!!f.swap);
  const engine = hardware + flags(
    "engine",
    "intake",
    "turbo",
    "manifold",
    "intercooler",
    "compressor",
    "fuel",
    "ecu",
  );
  const loud = bodywork + flags("underglow");
  const restored = !!c.fleet[s.carId]?.used?.restored;
  const cost = spend(ctx),
    year = parseInt(v[3], 10);
  const requirements = {
    jdm: [v[1] === "Japan", "Japanese car"],
    euro: [["France", "Germany", "UK"].includes(v[1]), "European car"],
    usa: [v[1] === "USA", "American car"],
    sleeper: [
      engine >= 2 && loud <= 1,
      "Two engine bay upgrades and at most one aero or underglow change",
    ],
    restored: [restored, "Completed restoration"],
    wide: [!!parts.fenders, "Widebody or replacement fenders"],
    classic: [year <= 2000, "Generation introduced in 2000 or earlier"],
    engine: [engine >= 3, "Three engine bay upgrades"],
    budget: [
      cost <= 1800,
      "Installed parts and engine swaps up to £1,800, including £75 per custom finish. Paint colours are excluded",
    ],
    overall: [true, "Open class"],
  };
  const [eligible, rule] = requirements[id];
  const matched = paint.length - new Set(paint.map((k) => s.paint[k])).size;
  const breakdown = [
    3 + Math.min(3, paint.length) + Math.min(4, finishes * 3),
    2 + flags("wheels") * 3 + flags("tyres", "brakes", "rimSize") * 2,
    2 + bodywork * 2,
    2 + flags("suspension") * 4 + flags("fenders", "skirts") * 2,
    3 + flags("weight") * 4 + flags("tint") * 3,
    2 + engine * 2,
    2 + num(v[6]) + Number(restored) * 5,
    1 +
      flags("headlights", "system", "exhaust", "brakes", "mirrors") * 2 +
      (paint.includes("caliper") ? 2 : 0),
    2 +
      Math.min(matched, 2) * 2 +
      Number(finishes > 1) * 2 +
      (bodywork >= 3 ? 3 : 0) +
      (loud <= 1 && engine >= 2 ? 5 : 0),
  ].map(score);
  const focus = {
    sleeper: 8,
    wide: 2,
    restored: 6,
    classic: 0,
    engine: 5,
    jdm: 1,
    euro: 3,
    usa: 2,
    budget: 7,
  }[id];
  const extra =
    focus === undefined
      ? score(breakdown.reduce((a, b) => a + b, 0) / 9)
      : breakdown[focus];
  const total = breakdown.reduce((a, b) => a + b, extra);
  return { show, eligible, rule, total, breakdown, extra, focus, cost };
}
export function enterShow(ctx, id) {
  const p = state(ctx),
    r = judge(ctx, id);
  if (!r?.eligible || p.trophies[id]) return false;
  p.best[id] = Math.max(r.total, num(p.best[id]));
  const win = r.total >= r.show.target;
  if (win) {
    p.trophies[id] = { car: ctx.S.carId, points: r.total };
    pay(ctx, r.show.cash, "showIncome");
    ctx.city.xp += r.show.xp;
    ctx.log(
      r.show.name +
        " trophy · " +
        title(ctx) +
        " won " +
        ctx.money(r.show.cash) +
        " and " +
        r.show.xp +
        " XP. Colours unlocked in Rewards.",
    );
  }
  ctx.save();
  return win;
}
export function useColours(ctx, id) {
  const p = state(ctx),
    scheme = [...shows, ...sponsors].find((s) => s.id === id);
  if (!scheme || (!p.trophies[id] && !p.completed[id])) return false;
  const s = ctx.S;
  for (const panel of ["body", "rim"]) {
    s.paint[panel] = scheme[panel];
    if (!s.paintOwned.includes(panel + scheme[panel]))
      s.paintOwned.push(panel + scheme[panel]);
  }
  ctx.log(scheme.name + " · Prize colours applied to " + title(ctx) + ".");
  ctx.save();
  return true;
}

const sections = {
  messages: "Messages",
  contacts: "Rivals",
  chat: "Rival",
  invites: "Race invites",
  parts: "Parts",
  bank: "Bank",
  sponsors: "Sponsors",
  shows: "Car shows",
  achievements: "Badges",
  profile: "Driver stats",
  stats: "Career stats",
  weather: "Track conditions",
  deliveries: "Deliveries",
  rewards: "Rewards",
  audio: "Audio",
  meet: "Underground meet",
};
const external = new Set([
  "profile",
  "market",
  "workshop",
  "meet",
  "sponsors",
  "shows",
  "auction",
  "audio",
  "map",
  "swaps",
  "garage",
  "dyno",
]);
const btn = (action, label, cls = "secondary", disabled = false) =>
  '<button type="button" class="' +
  cls +
  '" data-pulse="' +
  esc(action) +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  esc(label) +
  "</button>";
const line = (key, val) =>
  '<div class="ph-line"><span>' +
  esc(key) +
  "</span><b>" +
  esc(val) +
  "</b></div>";
const meter = (value) =>
  '<div class="ph-meter"><i style="width:' +
  Math.min(100, Math.round(num(value) * 100)) +
  '%"></i></div>';
const block = (title, body) =>
  '<article class="ph-card"><h3>' + esc(title) + "</h3>" + body + "</article>";
const sub = (text) => "<p>" + esc(text) + "</p>";
const lead = (text) => '<div class="ph-label">' + esc(text) + "</div>";
const opening = (key, text = "") =>
  '<div class="ph-open">' +
  btn("home", "Driver hub") +
  "<h2>" +
  esc(text || sections[key]) +
  "</h2></div>";
const paintChips = (scheme) =>
  '<span class="ph-chips" aria-hidden="true"><i style="background:' +
  scheme.body +
  '"></i><i style="background:' +
  scheme.rim +
  '"></i></span>';
const ownerRows = (ctx) => ctx.vehicles.filter((v) => ctx.S.builds[v[0]]);
const collection = (ctx) =>
  ctx.entries?.() ?? ownerRows(ctx).map(([id]) => ({
    id, build: ctx.S.builds[id], fleet: ctx.city.fleet[id],
  }));
const valueOf = (ctx, { id, build, fleet }) => {
  const stock = ctx.newBuild(id).parts, parts = build.parts;
  return (
    ctx.getCar(id)[5] +
    fittedValue(id, fleet) +
    ctx.catalog(id).reduce(
      (a, [key, , , , prices]) =>
        a + (parts[key] === stock[key] ? 0 : num(prices[parts[key]])),
      0,
    )
  );
};
// Take one snapshot and value each chassis once, even in a full garage.
function holdings(ctx) {
  const cars = collection(ctx).map((car) => ({ car, value: valueOf(ctx, car) }));
  return { cars, total: cars.reduce((sum, row) => sum + row.value, 0) };
}
function levelCard(ctx) {
  const { city: c } = ctx,
    level = rank(c.xp);
  return (
    '<div class="ph-level">' +
    lead("Level " + level.level + "  /  " + fmt(c.xp) + " XP") +
    "<strong>" +
    esc(level.name) +
    "</strong>" +
    meter(level.progress) +
    sub(
      level.next > c.xp
        ? fmt(level.next - c.xp) + " XP to the next level"
        : "Top rank reached",
    ) +
    "</div>"
  );
}
function facts(ctx) {
  const { city: c, S: s } = ctx,
    p = state(ctx);
  return [
    ["First light", c.wins, 1, "Win a city race"],
    [
      "Untouchable",
      Math.max(num(c.streak), num(p.bestStreak)),
      5,
      "Win five races in a row",
    ],
    ["First signature", count(p.signed), 1, "Sign a sponsor"],
    [
      "Full grid",
      count(p.completed),
      sponsors.length,
      "Meet all sponsor targets",
    ],
    ["Car collector", count(p.seen), 5, "Own five different models"],
    ["Crowd pleaser", num(s.notoriety), 1, "Earn notoriety at C2"],
    ["On display", count(p.trophies), 1, "Win a show"],
    ["Best in class", count(p.trophies), shows.length, "Win every show"],
    [
      "District royalty",
      Object.values(c.bosses).filter(Boolean).length,
      districts.length,
      "Beat every district boss",
    ],
    ["Six figures", c.earned, 100000, "Earn £100,000 in the city"],
  ];
}
function updates(ctx) {
  const p = state(ctx),
    { S: s } = ctx,
    previous = JSON.stringify(p);
  for (const [id, , name] of ownerRows(ctx)) {
    if (!p.seen[id]) {
      p.seen[id] = true;
      ctx.log("Garage · " + name + " added to your collection.");
    }
  }
  const serial = ctx.city.fleet[s.carId]?.serial;
  const build =
    Object.values(s.parts).join("/") + JSON.stringify([s.paint, s.finish]);
  if (p.car === s.carId && p.serial === serial && p.build !== build)
    ctx.log(
      "Studio · Changes saved on your " +
        title(ctx) +
        ". Try your build at a show.",
    );
  p.car = s.carId;
  p.serial = serial;
  p.build = build;
  for (const [name, n, total] of facts(ctx)) {
    if (n >= total && !p.pins[name]) {
      p.pins[name] = true;
      ctx.log("Badge earned · " + name + ".");
    }
  }
  if (previous !== JSON.stringify(p)) ctx.save();
}
function home(ctx) {
  const p = state(ctx), c = ctx.city;
  const deal = p.contract && byId(p.contract.id);
  const offers = sponsors.filter(o => !sponsorRequirements(c, o).length);
  const unlock = (key, note) => {
    const level = ctx.locked?.(key);
    return level ? "Unlock at " + fmt(level) + " XP" : note;
  };
  const group = (name, links) =>
    '<section class="ph-group"><h2>' + esc(name) + '</h2><div>' +
    links.map(([key, note]) =>
      '<button class="ph-row" data-pulse="' + key + '"><b>' +
      esc(sections[key]) + '</b><small>' + esc(note) +
      '</small><span aria-hidden="true">›</span></button>',
    ).join("") + "</div></section>";
  return (
    '<div class="ph-hub">' +
    group("Career", [
      ["messages", c.inbox.some(x => num(x.at) > p.opened) ? "Unread" : "All caught up"],
      ["contacts", districts[c.unlocked]?.boss || ""],
      ["invites", districts[c.unlocked]?.name || ""],
      ...(Number.isInteger(ctx.S.invite) ? [["meet", "Join at C2"]] : []),
    ]) +
    group("Competition", [
      ["sponsors", unlock("sponsors", deal?.name || offers.length + " / " + sponsors.length + " unlocked")],
      ["shows", unlock("shows", count(p.trophies) + " / " + shows.length + " won")],
      ["rewards", count(p.completed) + count(p.trophies) + " unlocked"],
    ]) +
    group("Driver", [
      ["profile", "Drag · C2 · Personal bests"],
      ["stats", "Level " + rank(c.xp).level + " · " + fmt(c.xp) + " XP"],
      ["achievements", count(p.pins) + " / " + facts(ctx).length + " earned"],
      ["bank", ctx.money(ctx.S.cash)],
      ["audio", "Volume levels"],
    ]) + "</div>"
  );
}
const weather = {
  dry: ["Dry", "A clean surface for launches."],
  rain: ["Rain", "Ease into the throttle to reduce wheelspin."],
  heavy: ["Heavy rain", "Grip is limited. Fit wet-friendly rubber."],
  cold: ["Cold", "Cold tyres need a gentler start."],
  snow: ["Snow", "Plan for low grip and longer stops."],
  heat: ["Heat", "Watch your cooling and boost."],
  street: ["Street", "A loose surface rewards smooth inputs."],
  strip: ["Prepared strip", "More grip for aggressive launches."],
};
function invitations(ctx, d, forecast) {
  const all = eventsFor(ctx, d).filter(
    (e) => !e.hidden && !e.boss && e.mode !== "pink",
  );
  return (
    (!forecast ? btn("weather", "Check track conditions") : "") +
    '<div class="ph-rail">' +
    districts
      .slice(0, ctx.city.unlocked + 1)
      .map((x) =>
        btn("district:" + x.i, x.name, d === x.i ? "primary" : "secondary"),
      )
      .join("") +
    "</div>" +
    all
      .filter((e) => forecast || !e.locked)
      .map((e) => {
        const w = weather[e.weather] || weather.dry;
        return block(
          e.name,
          lead(forecast ? w[0] : e.opponent + " · " + e.mode) +
            sub(forecast ? w[1] : e.car + " · " + e.hp + " hp · " + w[0]) +
            (e.locked
              ? sub(e.locked)
              : btn(
                  "race:" + e.id,
                  forecast
                    ? "View event"
                    : "View invite · " +
                        (e.fee ? ctx.money(e.fee) + " entry" : "free entry"),
                )),
        );
      })
      .join("")
  );
}
function contactList(ctx) {
  return (
    districts
      .slice(0, ctx.city.unlocked + 1)
      .map(
        (d) =>
          '<button class="ph-contact" data-pulse="talk:' +
          d.i +
          '"><span><b>' +
          esc(d.boss) +
          "</b><small>" +
          esc(d.title + " · " + d.name) +
          "</small></span><strong>›</strong></button>",
      )
      .join("") + (ctx.city.unlocked < districts.length - 1 ? sub("Beat a district boss to meet the next rival.") : "")
  );
}
function dialogue(ctx, index) {
  const d = districts[index],
    boss = eventsFor(ctx, index)[13],
    p = state(ctx),
    c = ctx.city;
  const options = [
    [
      "What’s under the bonnet?",
      ctx.getCar(d.carId)[2] +
        " with " +
        d.mods.toLowerCase() +
        ". Around " +
        boss.hp +
        " hp.",
    ],
    [
      "Any races going?",
      d.landmark + " is running now. I’ll send you the entry list.",
    ],
    [
      "Think I’m ready?",
      c.bosses[index]
        ? "You took my crown. Fancy a rematch?"
        : boss.locked ||
          "You’ve qualified. Let’s see your " + title(ctx) + " in action.",
    ],
  ];
  const answer = options[p.threads[index]];
  return (
    lead(d.title) +
    '<div class="ph-bubble">' +
    esc(d.quote) +
    "</div>" +
    (answer
      ? '<div class="ph-bubble ph-out">' +
        esc(answer[0]) +
        '</div><div class="ph-bubble">' +
        esc(answer[1]) +
        "</div>"
      : "") +
    '<div class="ph-answers">' +
    options.map(([q], i) => btn("reply:" + i, q)).join("") +
    btn("invites", "View races") +
    btn("race:d" + index + "-boss", "View boss series", "primary") +
    btn("contacts", "All rivals") +
    "</div>"
  );
}
function stats(ctx) {
  const { city: c, S: s } = ctx,
    p = state(ctx),
    garage = holdings(ctx);
  const wins = c.wins,
    attempts = wins + c.losses;
  const times = Object.values(c.records)
    .filter((r) => r?.attempts > 0)
    .map((r) =>
      line(
        r.name || r.mode || "Event",
        (num(r.best) ? r.best.toFixed(3) + " s" : "") +
          (num(r.trap) ? " · " + Math.round(r.trap) + " mph" : "") +
          (num(r.score) ? " · " + fmt(r.score) + " pts" : "") ||
          num(r.wins) + " wins",
      ),
    )
    .join("");
  return (
    levelCard(ctx) +
    block(
      "City record",
      line("Wins / losses", wins + " / " + c.losses) +
        line(
          "Win rate",
          attempts ? Math.round((100 * wins) / attempts) + "%" : "—",
        ) +
        line("Current streak", c.streak) +
        line("Longest streak", Math.max(num(c.streak), num(p.bestStreak))) +
        line(
          "Bosses defeated",
          Object.values(c.bosses).filter(Boolean).length + " / 8",
        ) +
        line("City earnings", ctx.money(c.earned)) +
        line("Models collected", count(p.seen) + " / " + ctx.vehicles.length) +
        line("Cars in garage", garage.cars.length) +
        line("Garage build value", ctx.money(garage.total)) +
        line("Show trophies", count(p.trophies) + " / 10"),
    ) +
    block(
      "C2 underground meets",
      line("Meets attended", fmt(s.meets)) +
        line("Lifetime notoriety", fmt(s.notoriety)) +
        line("Sponsor gifts", fmt(s.sponsorGifts)) +
        sub("Hang out or rev to draw a crowd and get noticed by sponsors.") +
        (Number.isInteger(s.invite) ? btn("meet", "Join at C2") : ""),
    ) +
    block(
      "District progress",
      districts
        .map((d) => {
          const n =
            Array.from(
              { length: 12 },
              (_, i) => c.records["d" + d.i + "-" + i]?.wins > 0,
            ).filter(Boolean).length + Number(!!c.bosses[d.i]);
          return line(d.name, n + " / 13") + meter(n / 13);
        })
        .join(""),
    ) +
    block(
      "Personal records",
      times || sub("Finish a city event to set your first record."),
    )
  );
}
function inbox(ctx, delivery) {
  const c = ctx.city,
    p = state(ctx);
  const lastRead = p.opened;
  if (!delivery) {
    p.opened = Date.now();
    c.read = c.inbox.length;
    ctx.save();
  }
  const list = c.inbox.filter(
    (x) =>
      !delivery ||
      /deliver|restor|garage ·|purchas|acquir|arriv|auction/i.test(x.text),
  );
  const orders = Object.keys(c.business?.orders || {}).filter((id) =>
    ownerRows(ctx).some((v) => v[0] === id),
  );
  return (
    (!delivery ? btn("deliveries", "View deliveries") : "") +
    (delivery && orders.length
      ? block(
          "Projects",
          orders.map((id) => line(ctx.getCar(id)[2], "In progress")).join("") +
            btn("workshop", "Workshop"),
        )
      : "") +
    (list
      .map(
        (x) =>
          '<article class="ph-card">' +
          lead(time(x.at)) +
          (num(x.at) > lastRead ? '<span class="rl-new-message">New</span>' : "") +
          sub(x.text) +
          "</article>",
      )
      .join("") ||
      sub(
        delivery
          ? "Your vehicle arrivals will appear here."
          : "No messages yet.",
      )) +
    btn(
      delivery ? "market" : "contacts",
      delivery ? "Browse used cars" : "Rivals",
    )
  );
}
function bank(ctx) {
  const { S: s, city: c } = ctx,
    p = state(ctx),
    garage = holdings(ctx);
  return (
    block(
      "Available balance",
      '<strong class="ph-amount">' +
        esc(ctx.money(s.cash)) +
        "</strong>" +
        line("City earnings", ctx.money(c.earned)) +
        line("Parts courier", ctx.money(num(c.courier?.total))) +
        line("From sponsors", ctx.money(p.sponsorIncome)) +
        line("From shows", ctx.money(p.showIncome)),
    ) +
    block(
      "Garage build value",
      garage.cars
        .map(({ car: v, value }) =>
          line(
            (v.fleet?.nickname || ctx.getCar(v.id)[2]) +
              (v.serial ? " · #" + String(v.serial).padStart(2, "0") : ""),
            ctx.money(value),
          ),
        )
        .join("") +
        line("Total", ctx.money(garage.total)) +
        sub(
          "List price plus fitted parts and engine swaps. Sale offers depend on condition.",
        ),
    ) +
    block(
      "Recent activity",
      c.inbox
        .filter((x) => /£/.test(x.text))
        .slice(0, 12)
        .map((x) => sub(x.text))
        .join("") || sub("Cash messages will appear here."),
    )
  );
}
function partsApp(ctx) {
  return (
    lead(title(ctx)) +
    sub("Compare fitted hardware and preview upgrades in the garage.") +
    ctx
      .catalog(ctx.S.carId)
      .map(([k, name, , opts, costs]) => {
        const selected = ctx.S.parts[k],
          upgrade = costs.find((v, i) => i > selected && v > 0);
        return (
          '<button class="ph-part" data-pulse="part:' +
          esc(k) +
          '"><span><b>' +
          esc(name) +
          "</b><small>" +
          esc(opts[selected]) +
          "</small></span><strong>" +
          esc(upgrade ? ctx.money(upgrade) : "View") +
          " ›</strong></button>"
        );
      })
      .join("")
  );
}
function badges(ctx) {
  const p = state(ctx);
  return facts(ctx)
    .map(([name, current, max, task]) =>
      block(
        name,
        sub(task) +
          line(
            p.pins[name] ? "Unlocked" : "Progress",
            fmt(p.pins[name] ? max : current) + " / " + fmt(max),
          ) +
          meter(p.pins[name] ? 1 : current / max),
      ),
    )
    .join("");
}
function rewards(ctx) {
  const p = state(ctx);
  const options = [
    ...shows.filter((s) => p.trophies[s.id]),
    ...sponsors.filter((s) => p.completed[s.id]),
  ];
  return (
    sub(
      "Prize palettes replace body and wheel colours for free. They preserve your current finish.",
    ) +
    (options
      .map((s) =>
        block(
          s.name,
          paintChips(s) + btn("apply:" + s.id, "Apply to " + title(ctx)),
        ),
      )
      .join("") ||
      sub(
        "Win a show or meet a sponsor target to unlock a signature scheme.",
      )) +
    '<div class="ph-actions">' +
    btn("shows", "Shows") +
    btn("sponsors", "Sponsors") +
    "</div>"
  );
}

function offers(ctx) {
  const p = state(ctx),
    d = p.contract,
    active = d && byId(d.id);
  const partName = (o) => o.id === "tunnel" ? "Exhaust system or tailpipes" :
    ctx.catalog(ctx.S.carId).find((row) => row[0] === o.part)?.[1] || o.part;
  const current = active
    ? block(
        active.name,
        lead(d.left + " races left · " + ctx.money(active.pay) + " per first win") +
          meter(d.wins / active.goal) +
          line("Qualifying wins", d.wins + " / " + active.goal) +
          line(
            "Different events",
            num(d.unique?.length) + " / " + active.goal,
          ) +
          line(
            partName(active),
            hasPart(ctx, active) ? "Fitted" : "Upgrade required",
          ) +
          sub(
            "Every city race counts towards the term. Win with the required part fitted to earn a fee. Replay rates also apply to sponsor fees.",
          ) +
          '<div class="ph-actions">' +
          (!hasPart(ctx, active)
            ? btn("part:" + active.part, "Find part")
            : "") +
          (hasPart(ctx, active) ? btn("map", "Choose race", "primary") : "") +
          btn("end", "End deal") +
          "</div>",
      )
    : "";
  return (
    current +
    sub(
      "One contract at a time. Signing pays once per sponsor. Replays pay less. Win on different events for a one-off extra race fee. Meet the win target to unlock the team colours.",
    ) +
    sponsors
      .map((o) => {
        const requirements = sponsorRequirements(ctx.city, o),
          ok = hasPart(ctx, o);
        return (
          '<article class="ph-card" data-offer="' +
          o.id +
          '">' +
          paintChips(o) +
          lead(o.category) +
          "<h3>" +
          o.name +
          "</h3>" +
          line(
            "Signing / first win",
            ctx.money(signed(p, o.id) ? 0 : o.sign) + " / " + ctx.money(o.pay),
          ) +
          line("Target", o.goal + " wins in " + o.rounds + " races") +
          line(partName(o), ok ? "Fitted" : "Upgrade required") +
          sub(
            (p.completed[o.id] ? "Colours earned" : "Team colours available") +
              " · " +
              (p.bonus[o.id]
                ? "Challenge paid"
                : o.goal + " distinct wins for " + ctx.money(o.pay) + " extra"),
          ) +
          (requirements.length
            ? '<div class="ph-goals"><b>Unlock in Career</b><ul>' +
              requirements.map(goal => "<li>" + esc(goal) + "</li>").join("") +
              "</ul></div>"
            : d
              ? lead(
                  d.id === o.id
                    ? "Active contract"
                    : "Available after current deal",
                )
              : ok
                ? btn(
                    "sign:" + o.id,
                    signed(p, o.id) ? "Renew contract" : "Sign contract",
                    "primary",
                  )
                : btn("part:" + o.part, "Find " + partName(o))) +
          "</article>"
        );
      })
      .join("")
  );
}
function showroom(ctx, id, submitted) {
  const p = state(ctx),
    r = judge(ctx, id);
  const header =
    '<div class="ph-stage" aria-label="Show car" role="region"></div>' +
    lead(title(ctx));
  if (!r)
    return (
      header +
      sub(
        "Enter for free. Each class awards its trophy, prize money, XP and matching paint scheme once per career.",
      ) +
      btn("rewards", "My colours · " + count(p.trophies) + " trophies") +
      shows
        .map((o) => {
          const g = judge(ctx, o.id);
          return (
            '<button class="ph-part" data-pulse="class:' +
            o.id +
            '"><span><b>' +
            o.name +
            "</b><small>" +
            esc(
              p.trophies[o.id]
                ? "Trophy won"
                : g.eligible
                  ? "Target " + o.target + " · " + o.xp + " XP"
                  : g.rule,
            ) +
            "</small></span><strong>" +
            esc(p.trophies[o.id] ? "Won" : ctx.money(o.cash)) +
            " ›</strong></button>"
          );
        })
        .join("")
    );
  const s = r.show,
    won = p.trophies[id];
  const marks = r.breakdown.map((n, i) => ({ n, i })).sort((a, b) => a.n - b.n);
  return (
    header +
    block(
      s.name,
      paintChips(s) +
        lead("Prize " + ctx.money(s.cash) + " · " + s.xp + " XP") +
        sub(
          r.rule + (id === "budget" ? " · Current " + ctx.money(r.cost) : ""),
        ) +
        (won
          ? sub(
              "Trophy won with " +
                (ctx.vehicles.find((v) => v[0] === won.car)?.[2] ||
                  "your car") +
                " · " +
                won.points +
                "/100",
            ) + btn("rewards", "Prize colours", "primary")
          : (submitted
              ? lead("Result · " + r.total + " / 100")
              : lead("Live estimate · " + r.total + " / 100")) +
            meter(r.total / 100) +
            line("Target", s.target + " / 100") +
            (p.best[id] ? line("Personal best", p.best[id] + " / 100") : "") +
            (r.eligible
              ? submitted
                ? sub("Below target. Improve your build and try again.")
                : btn("enter:" + id, "Enter " + s.name, "primary")
              : sub("This build does not qualify."))) +
        '<div class="ph-actions">' +
        btn("garage", "Customise") +
        btn("shows", "All classes") +
        "</div>",
    ) +
    block(
      "Judging card",
      rubric
        .map(([label], i) => line(label, r.breakdown[i] + " / 10"))
        .join("") +
        line(
          r.focus === undefined
            ? "Overall balance"
            : "Bonus · " + rubric[r.focus][0],
          r.extra + " / 10",
        ),
    ) +
    block(
      "Judges’ notes",
      marks
        .filter((o) => o.n < 10 && o.i !== 6)
        .slice(0, 3)
        .map((o) => sub(rubric[o.i][1]))
        .join("") || sub("Every upgradable category is at the limit."),
    )
  );
}
function hubScreen(host, ctx, app, region = ctx.city.unlocked) {
  updates(ctx);
  let selected = "",
    submitted = false,
    ending = false;
  function draw(top = true) {
    let content = "";
    if (app === "home") content = home(ctx);
    else {
      content = opening(
        app,
        app === "chat"
          ? districts[region].boss
          : app === "sponsors"
            ? "Contracts"
            : app === "shows"
              ? "Car shows"
              : "",
      );
      switch (app) {
        case "contacts":
          content += contactList(ctx);
          break;
        case "chat":
          content += dialogue(ctx, region);
          break;
        case "weather":
        case "invites":
          content += invitations(ctx, region, app === "weather");
          break;
        case "messages":
        case "deliveries":
          content += inbox(ctx, app === "deliveries");
          break;
        case "parts":
          content += partsApp(ctx);
          break;
        case "bank":
          content += bank(ctx);
          break;
        case "achievements":
          content += badges(ctx);
          break;
        case "stats":
          content += stats(ctx);
          break;
        case "rewards":
          content += rewards(ctx);
          break;
        case "sponsors":
          content += ending
            ? block(
                "End this contract?",
                sub(
                  "The current win tally will reset. You keep any rewards already earned.",
                ) +
                  btn("confirm", "End contract", "primary") +
                  btn("keep", "Keep contract"),
              )
            : offers(ctx);
          break;
        case "shows":
          content += showroom(ctx, selected, submitted);
          break;
      }
    }
    host.innerHTML = '<section class="ph-wrap">' + content + "</section>";
    if (top) host.scrollTop = 0;
    const activeDistrict = host.querySelector(".ph-rail .primary");
    if (activeDistrict) {
      const rail = activeDistrict.parentElement;
      rail.scrollLeft = activeDistrict.offsetLeft - rail.offsetLeft - 8;
    }
    const stage = host.querySelector(".ph-stage");
    if (stage)
      Promise.resolve(ctx.mount(stage)).catch(() => {
        if (stage.isConnected) stage.textContent = "Could not load this car.";
      });
  }
  function click(ev) {
    const b = ev.target.closest("button[data-pulse]");
    if (!b || b.disabled || !host.contains(b)) return;
    const [k, key] = b.dataset.pulse.split(":");
    const p = state(ctx);
    if (k === "home") return ctx.go("phone", "home", true);
    if (external.has(k)) return ctx.go(k);
    if (k === "part") return ctx.go("garage", { part: key });
    if (k === "race") {
      const event = eventsFor(ctx, region).find((e) => e.id === key);
      if (event) return ctx.event(event);
      return;
    }
    if (k === "talk") return ctx.go("phone", "chat:" + key);
    if (k === "reply") {
      p.threads[region] = +key;
      ctx.save();
    } else if (k === "district")
      return ctx.go("phone", app + ":" + key, true);
    else if (k === "class") {
      selected = key;
      submitted = false;
    } else if (k === "enter") {
      submitted = true;
      if (enterShow(ctx, key)) {
        ctx.notify("Trophy won · " + ctx.money(judge(ctx, key).show.cash));
        updates(ctx);
      }
    } else if (k === "sign") {
      if (signDeal(ctx, key)) {
        ctx.notify("Contract signed");
        updates(ctx);
      }
    } else if (k === "end") ending = true;
    else if (k === "keep") ending = false;
    else if (k === "confirm" && ending) {
      ending = false;
      p.contract = null;
      ctx.save();
    } else if (k === "apply") {
      if (useColours(ctx, key)) return ctx.go("garage");
    } else {
      // Route app changes through the city history. Back should return to
      // this contact or district even after opening an event elsewhere.
      return ctx.go("phone", k === "invites" || k === "weather" ? k + ":" + region : k);
    }
    draw();
  }
  const resume = () => {
    if (["home", "bank", "messages"].includes(app)) draw(false);
  };
  host.addEventListener("click", click);
  host.addEventListener("resume-trade", resume);
  draw();
  return () => {
    host.removeEventListener("click", click);
    host.removeEventListener("resume-trade", resume);
  };
}
export function phoneScreen(host, ctx, param) {
  const [name, zone] = String(param || "").split(":");
  const region = Number.isInteger(+zone) && +zone >= 0 && +zone <= ctx.city.unlocked
    ? +zone : ctx.city.unlocked;
  const app =
    Object.hasOwn(sections, name) && !external.has(name) ? name : "home";
  return hubScreen(host, ctx, app, region);
}
export function sponsorsScreen(host, ctx) {
  return hubScreen(host, ctx, "sponsors");
}
export function showsScreen(host, ctx) {
  return hubScreen(host, ctx, "shows");
}
