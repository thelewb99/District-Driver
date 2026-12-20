import { initGuide, guideScreen } from "./guide.js";
// The existing garage owns the active build. Only per-car condition and
// the city's ledger live alongside it. Changing vehicles always uses equipCar.
import { mapScreen, eventScreen, eventsFor, settle, rank } from "./world.js";

import { raceScreen, forecast, gridRoster } from "./modes.js";
import { swapsScreen, stats, wear, serviceQuote, workOrder } from "./engineering.js";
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
import { availableCrewChapter, crewStoryScreen, crewTerms } from "./crew_story.js";

const screens = {
  guide: guideScreen,
  collection: collectionScreen,
  map: mapScreen,
  event: eventScreen,
  run: raceScreen,
  swaps: swapsScreen,
  service: serviceScreen,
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
  swaps: "Engine swaps",
  service: "Car condition",
  market: "Used cars",
  workshop: "Workshop",
  auction: "Auctions",
  phone: "Driver hub",
  sponsors: "Sponsors",
  shows: "Show ground",
  story: "Underground gangs",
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
    return stats(ctx, id).mods;
  }
  const ctx = {
    ...api,
    back,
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
    stats(id = S.carId, weather = "dry") {
      return stats(ctx, id, weather);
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
    serviceQuote: () => serviceQuote(ctx),
    benefits: () => benefits(ctx),
    space: () => space(ctx),
    forecast(e) {
      return forecast(ctx.stats(S.carId, e.weather), e);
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
    streetBuilds(racers) {
      const cars = [];
      for (const { id, car, colour } of racers) {
        // Only the player uses fitted parts and the active engine swap.
        // A rival can share that model, or match another car in the garage.
        const source = id === 0
          ? ctx.config()
          : api.config(null, "garage", car, newBuild(car));
        // The catalogue shares nested geometry arrays. Copy each car
        // separately so a model can be prepared independently of its twin.
        const config = JSON.parse(JSON.stringify(source));
        config.night = false;
        if (id !== 0) config.colors.body = colour;
        cars[id] = config;
      }
      return cars;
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
      "Three gangs want a driver. Compare their offers in Career, or enter the Backstreets on your own. Manual races are in Drag.",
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
    // Only the race controller may retire a car, so wear and stakes settle together.
    if (route === "run" && run) return;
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
      (route !== "slip" || to === "service") &&
      to !== "story"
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
    const screen = { ...ctx };
    if (arena) {
      // Keep the refund private to this screen, and close it permanently
      // when the grid renders. A retry reuses the same paid entry.
      screen.gridReady = () => {
        if (epoch === own && run) delete run.entry;
      };
      screen.cancelGrid = () => {
        if (epoch !== own || !run?.entry) return;
        const { e, entry } = run;
        run = null;
        S.cash += entry.fee;
        S.invite = entry.invite;
        city.runs = entry.runs;
        if (e.mode === "pink") delete city.stake;
        parents = entry.parents;
        save();
        go("event", e, true);
      };
      screen.finish = (r) => {
        if (epoch === own) finish(r);
      };
    }
    const stop = screens[to](page, screen, arg);
    if (own === epoch) {
      dispose = stop;
      if (to === "event" && page.querySelector("[data-world-start]:enabled")) {
        import("./studio.js").then(({ warmStreetModels }) => {
          if (own !== epoch) return;
          const racers = gridRoster(arg, S.carId, S.paint?.body);
          return warmStreetModels(ctx.streetBuilds(racers));
        }).catch(() => {
          // Prefetch is optional. The race screen handles load failures and retries.
        });
      }
      if (to === "map") {
        const next = availableCrewChapter(city);
        const terms = crewTerms(city);
        const health = serviceQuote(ctx);
        const tools = document.createElement("div");
        tools.className = "ct-pit";
        const affiliated = terms.name !== "Independent";
        tools.innerHTML = `<button data-gangs>
          <span><small>${affiliated ? escape(terms.name) + " · Gang" : "Underground gangs"}</small>
          <b>${!affiliated ? "Compare offers" : next ? escape(next.title) : "Gang messages"}</b></span>
          ${next ? '<i aria-label="Unread message"></i>' : ""}<strong>›</strong></button>
          <button data-health class="${health.lowest < 40 ? "critical" : ""}">
          <span><small>Car condition</small><b>${health.broken ? "Repair needed" : Math.max(1, Math.round(health.lowest)) + "% · Check"}</b></span><strong>›</strong></button>`;
        tools.querySelector("[data-gangs]").onclick = () => go("story", {
          id: next?.id, returnTo: "map", returnArg: arg
        });
        tools.querySelector("[data-health]").onclick = () => go("service");
        page.prepend(tools);
      }
      if (to !== "phone" || !arg || arg === "home") ctx.openTip(page, to);
    } else if (typeof stop === "function") stop();
  }
  function begin(e) {
    if (run || route !== "event" || !e || e.id !== param?.id || e.locked)
      return;
    if (serviceQuote(ctx).broken) {
      notify("Repair the car before starting another race.");
      return;
    }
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
            "?\nFinish first out of six to keep both cars. Estimated chance " +
            Math.round(ctx.forecast(e).chance * 100) +
            "%. Losing, quitting or reloading forfeits your car.",
        )
      )
        return;
      city.stake = { id: S.carId, event: e.id };
    }
    const entry = { fee: num(e.fee), invite: S.invite, runs: city.runs, parents };
    S.cash -= entry.fee;
    city.runs++;
    run = { e, seq: city.runs, car: S.carId, entry };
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
      log(e.opponent + " invited you to C2 before your next race. Hang out or rev for the sponsors.");
    }
    save();
    draw("slip", { e, r, earned, notes, bonus, car, opened });
  }
  function standings(r, car) {
    if (!r.standings?.length) return "";
    const position = r.dnf ? "DNF" : "P" + r.place + " / " + r.standings.length;
    const rows = r.standings.map((driver) => {
      const colour = /^#[a-f0-9]{6}$/i.test(driver.colour) ? driver.colour : "#ff5363";
      const model = getCar(driver.id === 0 ? car : driver.car)?.[2] || driver.car;
      const mark = !driver.finished ? "DNF" :
        driver.value.toFixed(r.unit === "s" ? 3 : r.unit === "mph" ? 1 : 0) + " " + r.unit;
      return `<div data-driver="${driver.id}" data-place="${driver.place}" style="--driver:${colour}">
        <b>${driver.place}</b><strong>${escape(driver.name)}</strong>
        <small>${escape(model)}</small><b>${escape(mark)}</b>
      </div>`;
    }).join("");
    return `<section class="ct-card ct-standings">
      <h3>Race standings <span>${position}</span></h3>${rows}
    </section>`;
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
   <h1>${escape(earned.headline || (r.dnf ? "Did not finish" : r.win ? "Victory" : "Defeat"))}</h1><p>${escape(r.reason)}</p>
   ${standings(r, car)}
   <div class="ct-card"><div class="ct-row"><b class="ct-price">${money(earned.cash + bonus)}</b><b>+${earned.xp} XP</b></div>
   ${list(earned.lines || [])}${bonus ? "<p>Sponsor payment +" + money(bonus) + "</p>" : ""}
   ${e.fee ? "<p>Entry paid " + money(e.fee) + "</p>" : ""}<p>${escape(earned.message)}</p></div>
   ${nextCrew ? '<button class="new-menu" data-next="story">Gangs · ' + escape(nextCrew.title) + ' →</button>' : ""}
   ${opened.map(([key, , name]) => `<button class="new-menu" data-next="${key}">Unlocked · ${name} →</button>`).join("")}
   ${Number.isInteger(S.invite) ? '<button class="primary" data-next="meet">Join ' + escape(e.opponent) + " at C2</button>" : ""}
   <div class="ct-grid"><button class="primary" data-next="map">City map</button><button class="secondary" data-next="event">${(e.tour || e.mode === "pink") && r.win ? "View record" : e.boss ? "Championship" : "Race again"}</button></div>
   <section class="ct-card"><h3>Race analysis</h3>${list(r.details || [])}</section>
   <section class="ct-card"><h3>Mechanical report</h3>${list(notes)}${e.mode === "pink" && !r.win ? "" : '<button class="secondary" data-next="service">Check condition & repairs</button>'}</section></div>`;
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

// A single service order covers the selected chassis. The race preview
// refreshes on return, including any restrictions that the repair cleared.
function serviceScreen(host, ctx) {
  const { S, money, getCar } = ctx;
  function render(receipt = "") {
    const q = serviceQuote(ctx);
    const short = S.cash < q.price;
    const emergency = short && q.broken;
    const ordered = !!ctx.city.business?.orders?.[S.carId];
    const hint = ordered ? "A workshop order is already under way."
      : emergency ? "Short on cash? A free patch gets broken parts back to 25%. They’ll still be fragile."
      : short ? "Earn the difference in Drag or take a job at the workshop."
      : q.broken ? "A broken part keeps this car out of Career until it’s repaired."
      : q.price ? "A full service restores all five parts. Running at reduced power slows wear."
      : "All five parts are ready to race.";
    host.innerHTML = `<section class="ct-page ct-service">
      <div class="ct-tag">Service bay · ${q.broken ? 0 : Math.max(1, Math.round(q.lowest))}% minimum</div>
      <h2>${escape(getCar(S.carId)[2])}</h2>
      <div class="ct-card">${q.parts.map(p => `<div class="ct-health">
        <div class="ct-row"><b>${escape(p.label)}</b><strong>${p.condition ? Math.max(1, Math.round(p.condition))+"%" : "Broken"}</strong></div>
        <div><i style="width:${p.condition}%;background:${p.condition<40?"#ff576c":p.condition<70?"#ffc16a":"#62dfb5"}"></i></div>
      </div>`).join("")}</div>
      ${receipt ? '<p class="ct-tag" role="status">'+escape(receipt)+'</p>' : ""}
      <p>${hint}</p>
      ${q.price ? `<button class="primary" data-maintain="service" ${short || ordered ? "disabled" : ""}>Full service · ${money(q.price)}</button>` : ""}
      ${emergency && !ordered ? '<button class="secondary" data-maintain="recovery">Emergency patch · Free</button>' : ""}
      <button class="secondary" data-return>Go back</button>
      ${short || ordered ? '<button class="secondary" data-workshop>Workshop →</button>' : ""}
    </section>`;
  }
  host.onclick = (event) => {
    const b = event.target.closest("button");
    if (!b || !host.contains(b) || b.disabled) return;
    if (b.hasAttribute("data-return")) return ctx.back();
    if (b.hasAttribute("data-workshop")) return ctx.go("workshop");
    const key = b.dataset.maintain;
    if (!key) return;
    if (workOrder(ctx, key)) render(key === "service" ? "Service complete" : "Emergency patch fitted");
    else ctx.notify("Unable to complete the repair. Check your balance and workshop orders.");
  };
  render();
}
