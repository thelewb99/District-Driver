import { initGuide, guideScreen } from "./guide.js";
// The existing garage owns the active build. Only the engineering history and
// the city's ledger live alongside it. Changing vehicles always uses equipCar.
import { mapScreen, eventScreen, eventsFor, settle, rank } from "./world.js";

import { raceScreen, forecast } from "./modes.js";
import { engineeringScreen, stats, wear } from "./engineering.js";
import {
  marketScreen,
  workshopScreen,
  auctionScreen,
  space,
  benefits,
  offline,
} from "./business.js";
import {
  phoneScreen,
  sponsorsScreen,
  showsScreen,
  sponsorPay,
} from "./phone.js";
import { dynoScreen, audioScreen } from "./dyno.js";
import { drivetrain } from "./physics.js";
import { mount, roll, preset } from "./showroom.js";
import { collectionScreen, attachCollection } from "./collection.js";
import { settings } from "./settings.js";
import { availableCrewChapter, crewStoryScreen } from "./crew_story.js";

const screens = {
  guide: guideScreen,
  collection: collectionScreen,
  map: mapScreen,
  event: eventScreen,
  run: raceScreen,
  engineering: engineeringScreen,
  market: marketScreen,
  workshop: workshopScreen,
  auction: auctionScreen,
  phone: phoneScreen,
  sponsors: sponsorsScreen,
  shows: showsScreen,
  story: (host, ctx, arg) => crewStoryScreen(host, ctx, {
    id: arg?.id,
    onOpen: (id) => ctx.go("story", { ...arg, id }, true),
    onClose: () => ctx.go(arg?.returnTo ?? "map", arg?.returnArg, true),
  }),
  dyno: dynoScreen,
  audio: audioScreen,
};
const titles = {
  guide: "Game guide",
  collection: "My builds",
  map: "City map",
  event: "Event",
  engineering: "Engineering",
  market: "Used cars",
  workshop: "Workshop",
  auction: "Auctions",
  phone: "Driver hub",
  sponsors: "Sponsors",
  shows: "Show ground",
  story: "Switchyard crew",
  dyno: "Rolling road",
  audio: "Audio",
  slip: "Race report",
};
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const obj = (v) => v && typeof v === "object" && !Array.isArray(v);
const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const routes = ["dealer", "garage", "opponents", "profile"];
export function migrateCity(S) {
  const city = (S.city = obj(S.city) ? S.city : {});
  city.v = 2;
  for (const key of [
    "xp",
    "wins",
    "losses",
    "earned",
    "streak",
    "unlocked",
    "runs",
  ])
    city[key] = num(city[key]);
  city.unlocked = Math.min(city.unlocked, 7);
  // A partial save may retain the last settlement but lose its run counter.
  // The next race must still receive a fresh number.
  city.runs = Math.max(city.runs, num(city.settled));
  for (const key of ["records", "bosses", "fleet", "full"])
    if (!obj(city[key])) city[key] = {};
  for (const id of Object.keys(S.builds))
    if (!obj(city.fleet[id])) city.fleet[id] = {};
  city.inbox = Array.isArray(city.inbox)
    ? city.inbox
        .filter((i) => obj(i) && typeof i.text === "string")
        .slice(0, 40)
    : [];
  for (const [id, rec] of Object.entries(city.records)) {
    if (!obj(rec)) {
      delete city.records[id];
      continue;
    }
    rec.attempts = num(rec.attempts);
    rec.wins = num(rec.wins);
    // Keep wins, medals and valid times if just one record was damaged.
    for (const key of ["best", "score", "trap"])
      if (!Number.isFinite(rec[key]) || rec[key] < 0) delete rec[key];
    if (!obj(rec.classes)) delete rec.classes;
    else
      for (const [key, time] of Object.entries(rec.classes))
        if (!Number.isFinite(time) || time <= 0) delete rec.classes[key];
  }
  if (!obj(city.series)) city.series = {};
  for (const [district, s] of Object.entries(city.series))
    if (!obj(s) || ![0, 1].includes(s.wins) || ![0, 1].includes(s.losses))
      delete city.series[district];
  if (!Array.isArray(city.recentRuns)) city.recentRuns = [];
  if (!obj(city.business)) {
    const count = Object.keys(S.builds).length;
    city.business = {
      property: Math.max(
        0,
        [1, 2, 5, 10, 25, 50].findIndex((n) => n >= count),
      ),
    };
  }
  return city;
}
export function startCity(api) {
  const { S, vehicles, newBuild, getCar, money, save } = api;
  const city = migrateCity(S);
  const valid = (id) => vehicles.some((v) => v[0] === id);
  const owned = (id) => valid(id) && !!S.builds[id];
  let origin = "garage";
  let page = null,
    route = "",
    param,
    dispose,
    parents = [],
    run,
    epoch = 0,
    toastTimer,
    spinTime = 0,
    angle = 0;
  const log = (text) => {
    city.inbox.unshift({ text: String(text), at: Date.now() });
    city.inbox.length = Math.min(40, city.inbox.length);
  };
  function notify(text) {
    // Keep trading and unlock notices clear of time-critical controls.
    if (route === "run" || ["race", "meet"].includes(api.current?.())) return;
    let el = document.getElementById("city-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "city-toast";
      el.role = "status";
      document.body.append(el);
    }
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 3700);
  }
  const build = (id) =>
    id === S.carId ? api.snapshot() : S.builds[id] || newBuild(id);
  function mods(id) {
    const f = city.fleet[id] || {};
    return {
      ...build(id).parts,
      swap: f.swap,
      tune: f.tune,
      powerStage: f.powerStage,
    };
  }
  const ctx = {
    ...api,
    city,
    log,
    notify,
    go,
    build,
    roll,
    mods,
    base(id = S.carId) {
      return drivetrain(id, getCar(id)[4], build(id).parts);
    },
    stats(id = S.carId, weather = "dry", tune) {
      const s = stats(ctx, id, weather, tune);
      if (run?.crowd && id === S.carId && route === "run")
        return { ...s, hp: s.hp * 1.05, torque: s.torque * 1.05 };
      return s;
    },
    buildStats(id, body, fleet) {
      return stats(
        {
          ...ctx,
          build: () => body,
          base: () => drivetrain(id, getCar(id)[4], body.parts),
          city: { ...city, fleet: { [id]: fleet } },
        },
        id,
      );
    },
    benefits: () => benefits(ctx),
    space: () => space(ctx),
    forecast(e) {
      const s = ctx.stats(S.carId, e.weather);
      return forecast(
        S.meetBoost ? { ...s, hp: s.hp * 1.05, torque: s.torque * 1.05 } : s,
        e,
      );
    },
    event: (e) => go("event", e),
    equip(id) {
      if (!owned(id)) return false;
      api.equipCar(id);
      return true;
    },
    config(id = S.carId) {
      return { ...api.config(null, "garage", id, build(id)), mods: mods(id) };
    },
    mount(host, role = "garage", id = S.carId) {
      if (!host?.isConnected || !valid(id)) return Promise.resolve(false);
      return mount([
        api.config(host, route === "dyno" ? "player" : role, id, build(id)),
      ]);
    },
    side() {
      preset("side");
    },
    spin(rpm) {
      const t = performance.now() / 1000;
      angle += (Math.max(0, Math.min(0.06, t - spinTime)) * rpm * Math.PI) / 30;
      spinTime = t;
      roll(t, angle / 29, angle / 29);
    },
    raceView(a, b, id) {
      if (!valid(id)) id = "350z";
      const other = newBuild(id);
      other.paint.body = "#769aff";
      other.parts.wheels = 2;
      return mount([
        api.config(a, "player", S.carId, S),
        api.config(b, "rival", id, other),
      ]);
    },
    get sound() {
      return settings().sound;
    },
  };
  attachCollection(ctx);
  ctx.firstRace = () => ctx.event(eventsFor(ctx, 0)[0]);
  initGuide(ctx, api.existing);
  // A reload with a pink slip outstanding forfeits only the staked vehicle.
  const pending = city.stake;
  if (pending) {
    delete city.stake;
    if (owned(pending.id) && ctx.remove(pending.id)) {
      city.losses++;
      city.streak = 0;
      const msg =
        "Unfinished pink slip. You lost the " + getCar(pending.id)[2] + ".";
      log(msg);
      notify(msg);
    }
    save();
  }
  if (!city.welcomed) {
    city.welcomed = true;
    log(
      "Your first invite is waiting in the Backstreets. Open Career to choose an event. The original ladder is in Drag.",
    );
  }
  const summary = offline(ctx);
  if (summary) notify(summary);
  // Write the migrated save once. Subsequent idle visits should not replace a good backup.
  if (summary || api.upgraded) save();
  function release() {
    clearTimeout(toastTimer);
    document.getElementById("city-toast")?.remove();
    epoch++;
    const fn = dispose;
    dispose = null;
    if (typeof fn === "function") fn();
    page = null;
  }
  function back() {
    const last = parents.pop();
    if (last) go(last[0], last[1], true);
    else go(origin);
  }
  function go(to, arg, replace = false) {
    if (!route && routes.includes(api.current?.())) origin = api.current();
    if (ctx.locked(to)) {
      notify(
        "Earn " +
          (ctx.locked(to) - city.xp) +
          " more XP in Career to open " +
          titles[to] +
          ".",
      );
      return;
    }
    if (to === "run") {
      begin(arg);
      return;
    }
    if (to === "meet" && !Number.isInteger(S.invite)) {
      notify("Win a race to earn a C2 invitation.");
      return;
    }
    // A duplicate start or rejected destination must never discard the
    // current race or turn a pink slip into an unintended forfeit.
    if (!routes.includes(to) && to !== "meet" && !screens[to] && to !== "slip")
      return;
    if (route === "run" && run) {
      if (run.e.mode === "pink") {
        finish({ win: false, reason: "Forfeited", details: [], stress: 0 });
        return;
      }
      run = null;
    }
    if (routes.includes(to) || to === "meet") {
      release();
      route = "";
      parents = [];
      api.leave(to, arg);
      return;
    }
    if (to === "event" && arg) {
      arg = eventsFor(ctx, arg.district).find((v) => v.id === arg.id) || arg;
    }
    if (to === "phone" && (!arg || arg === "home")) {
      while (parents.at(-1)?.[0] === "phone") parents.pop();
      if (route === "phone") replace = true;
    }
    if (
      !replace &&
      route &&
      (route !== to || (to === "phone" && arg && arg !== param)) &&
      route !== "run" &&
      route !== "slip"
    ) {
      if (to === "map") parents = [];
      else parents = [...parents.slice(-5), [route, param]];
    }
    draw(to, arg);
  }
  function draw(to, arg) {
    release();
    route = to;
    param = arg;
    api.enter(to);

    const app = document.getElementById("app");
    const arena = to === "run";
    app.innerHTML =
      (arena
        ? ""
        : `<div class="city-top"><button aria-label="Back" data-ct="back">‹</button><strong>${titles[to]}</strong><span id="ct-cash">${money(S.cash)}</span>${to === "guide" ? "" : ctx.guideButton()}</div>`) +
      '<div class="city-host"></div>' +
      (arena ? "" : api.nav(to));
    page = app.querySelector(".city-host");
    if (!arena)
      app.querySelector(".city-top").onclick = (ev) => {
        const k = ev.target.closest("button")?.dataset.ct;
        if (k === "back") {
          if (to === "story") go(arg?.returnTo ?? "map", arg?.returnArg, true);
          else back();
        }
        if (ev.target.closest("[data-cityto=guide]")) go("guide");
      };
    window.scrollTo(0, 0);
    mount([]);
    if (arena) page.setAttribute("data-gameplay", "");
    if (to === "slip") {
      report(page, arg);
      return;
    }
    const own = epoch;
    const stop = screens[to](
      page,
      {
        ...ctx,
        finish: (r) => {
          if (epoch === own) finish(r);
        },
      },
      arg,
    );
    if (own === epoch) {
      dispose = stop;
      if (to === "map") {
        const crew = document.createElement("button");
        crew.type = "button";
        crew.className = "new-menu";
        const next = availableCrewChapter(city);
        crew.textContent = next ? "Switchyard · " + next.title + " →" : "Switchyard · Crew files →";
        crew.addEventListener("click", () => go("story", {
          id: next?.id,
          returnTo: "map",
          returnArg: arg,
        }));
        page.prepend(crew);
      }
      if (to !== "phone" || !arg || arg === "home") ctx.openTip(page, to);
    } else if (typeof stop === "function") stop();
  }
  function begin(e) {
    if (run || route !== "event" || !e || e.id !== param?.id || e.locked)
      return;
    if (S.cash < e.fee) {
      notify("Entry fee exceeds your balance.");
      return;
    }
    const stake = e.mode === "pink";
    if (stake) {
      if (ctx.countCars() < 2) {
        notify("Keep a second car before risking this one.");
        return;
      }
      if (
        !valid(e.carId) ||
        city.business.orders?.[S.carId] ||
        city.business.orders?.[e.carId]
      ) {
        notify("Finish repairs before entering a pink slip.");
        return;
      }
      if (!space(ctx)) {
        notify("Add a parking space at the workshop first.");
        return;
      }
      if (
        !confirm(
          "Pink slip • permanent stakes\n\nRisk your " +
            getCar(S.carId)[2] +
            " (stock value " +
            money(getCar(S.carId)[5]) +
            ") for " +
            getCar(e.carId)[2] +
            "?\nEstimated chance " +
            Math.round(ctx.forecast(e).chance * 100) +
            "%. Losing, quitting or reloading forfeits your car.",
        )
      )
        return;
      city.stake = { id: S.carId, event: e.id };
    }
    S.cash -= num(e.fee);
    city.runs++;
    run = { e, seq: city.runs, crowd: !!S.meetBoost, car: S.carId };
    S.meetBoost = false;
    S.invite = null;
    save();
    parents = [];
    draw("run", e);
  }
  function finish(r) {
    if (!run || route !== "run") return;
    const { e, car, seq } = run;
    run = null;
    if (city.settled === seq) return;
    city.settled = seq;
    const oldXP = city.xp;
    const earned = settle(ctx, e, r);
    const opened = ctx.unlocks(oldXP);
    const bonus = sponsorPay(ctx, e, r) || 0;
    if (bonus > 0) {
      S.cash += bonus;
      city.earned += bonus;
    }
    const notes = wear(ctx, e, r) || [];
    if (e.mode === "pink") {
      delete city.stake;
      if (r.win) {
        const prize = newBuild(e.carId);
        prize.parts.wheels = 2;
        prize.owned.wheels = [...new Set([...prize.owned.wheels, 2])];
        prize.paint.body = "#769aff";
        if (ctx.deliver(e.carId, prize))
          notes.unshift(getCar(e.carId)[2] + " added to your collection.");
        else notes.unshift("Your garage is full. No transfer was made.");
      } else if (!r.win && ctx.remove(car))
        notes.unshift(
          "Pink slip lost. Your " + getCar(car)[2] + " left the garage.",
        );
    }
    if (r.win && (!city.nextInvite || city.wins >= city.nextInvite)) {
      S.invite = Math.min(11, e.district);
      city.nextInvite = city.wins + 2 + Math.floor(Math.random() * 3);
      city.host = e.opponent;
      log(e.opponent + " invited you to C2. Drop by before your next race.");
    }
    save();
    draw("slip", { e, r, earned, notes, bonus, car, opened });
  }
  function report(el, result) {
    const { e, r, earned, notes, bonus, car, opened } = result;
    const nextCrew = availableCrewChapter(city);
    const list = (items) =>
      items
        .map((v) =>
          Array.isArray(v)
            ? `<div class="ct-row"><span>${escape(v[0])}</span><b>${escape(v[1])}</b></div>`
            : `<p>${escape(v)}</p>`,
        )
        .join("");
    el.innerHTML = `<div class="ct-page ct-results"><div class="ct-tag">${escape(e.name)} · ${escape(getCar(car)[2])}</div>
   <h1>${escape(earned.headline || (r.win ? "Victory" : "Defeat"))}</h1><p>${escape(r.reason)}</p>
   <div class="ct-card"><div class="ct-row"><b class="ct-price">${money(earned.cash + bonus)}</b><b>+${earned.xp} XP</b></div>
   ${list(earned.lines || [])}${bonus ? "<p>Sponsor payment +" + money(bonus) + "</p>" : ""}
   ${e.fee ? "<p>Entry paid " + money(e.fee) + "</p>" : ""}<p>${escape(earned.message)}</p></div>
   ${nextCrew ? '<button class="new-menu" data-next="story">Switchyard · ' + escape(nextCrew.title) + ' →</button>' : ""}
   ${opened.map(([key, , name]) => `<button class="new-menu" data-next="${key}">Unlocked · ${name} →</button>`).join("")}
   ${Number.isInteger(S.invite) ? '<button class="primary" data-next="meet">Join ' + escape(e.opponent) + " at C2</button>" : ""}
   <div class="ct-grid"><button class="primary" data-next="map">City map</button><button class="secondary" data-next="event">${(e.tour || e.mode === "pink") && r.win ? "View record" : e.boss ? "Championship" : "Race again"}</button></div>
   <section class="ct-card"><h3>Race analysis</h3>${list(r.details || [])}</section>
   <section class="ct-card"><h3>Mechanical report</h3>${list(notes)}<button class="secondary" data-next="engineering">Inspect components</button></section></div>`;
    el.onclick = (ev) => {
      const key = ev.target.closest("button")?.dataset.next;
      if (key === "story" && nextCrew) {
        go("story", { id: nextCrew.id, returnTo: "slip", returnArg: result });
        return;
      }
      if (key)
        go(key, key === "event" ? e : key === "map" ? e.district : undefined);
    };
  }
  return {
    go,
    ctx,
    release,
    resume() {
      const message = offline(ctx);
      if (page && ["market", "workshop", "auction"].includes(route))
        page.dispatchEvent(new Event("resume-trade"));
      if (message) {
        notify(message);
        save();
      }
    },
    get route() {
      return route;
    },
    rank: () => rank(city.xp),
    update() {
      const el = document.getElementById("ct-cash");
      if (el) el.textContent = money(S.cash);
    },
  };
}
