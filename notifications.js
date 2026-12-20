import { sponsors, sponsorRequirements } from "./phone.js";
import { availableCrewChapter } from "./crew_story.js";
import { canRace } from "./drag.js";
import { districts, eventsFor } from "./world.js";
import { workshopNews } from "./workshop-news.js";

const names = { garage: "Garage", map: "Career", opponents: "Drag", dealer: "Cars", profile: "Driver" };
const count = n => n > 99 ? "99+" : String(n);

// The same list of unread items drives a tab total and the path to each
// item. A visit to a parent menu does not read its children.
function news(ctx, to, arg) {
  const { S, city } = ctx;
  const phone = city.phone || {};
  const app = to === "phone" ? String(arg || "home").split(":")[0] : to;
  const rows = [];
  const add = (tab, id, path, read = app === id, extra = {}) =>
    rows.push({ tab, id, path, read, ...extra });
  for (const [tab, id, path] of [
    ["dealer", "market", ["market"]], ["dealer", "auction", ["auction"]],
    ["profile", "shows", ["shows"]], ["profile", "sponsors", ["sponsors"]],
    ["garage", "dyno", ["performance", "dyno"]]
  ]) if (!ctx.locked(id)) add(tab, id, path);

  for (const offer of sponsors)
    if (offer.xp && !sponsorRequirements(city, offer).length)
      add("profile", "offer:" + offer.id, ["sponsors", "offer:" + offer.id], app === "sponsors");
  for (let i = 0; i <= city.unlocked; i++) {
    for (const event of eventsFor(ctx, i)) {
      if (event.locked || event.hidden) continue;
      const id = event.tour ? event.id + ":" + event.tour : event.id;
      add("map", id, ["events", "district:" + i, event.id], to === "event" && arg?.id === event.id);
    }
    if (city.bosses[i]) {
      const finish = districts[i].finish;
      add("garage", "prize:" + i, ["paint", "finish", "paint:" + finish],
        to === "garage" && arg?.sub === "paint" && arg.mode === "finish");
    }
  }
  if (canRace(S, S.tier)) add("opponents", S.tier, ["rival:" + S.tier], to === "opponents");
  for (const car of [...Object.keys(S.builds).map(id => city.fleet[id]), ...city.parked.map(car => car.fleet)]) {
    const serial = car?.serial;
    if (serial) add("dealer", serial, ["collection", "car:" + serial], to === "collection");
  }
  for (const [type, all] of [["trophy", phone.trophies], ["contract", phone.completed]]) {
    for (const id of Object.keys(all || {}))
      add("profile", type + ":" + id, ["rewards", "apply:" + id], app === "rewards");
  }
  for (const name of Object.keys(phone.pins || {}))
    add("badges", name, ["achievements", "badge:" + name], app === "achievements", { owner:"profile" });

  // Receipts are chassis-specific. Follow the real category and option
  // even when the player changes cars or opens a saved build.
  const serial = city.fleet[S.carId]?.serial;
  const gifts = Object.entries(S.partReceipts || {}).filter(([, receipt]) => receipt?.gift != null);
  if (gifts.length) {
    const catalogue = ctx.catalog(S.carId);
    for (const [option] of gifts) {
      const [key, index] = option.split(":");
      const group = catalogue.find(row => row[0] === key)?.[2];
      if (!group || !S.owned[key]?.includes(Number(index))) continue;
      add("parts", serial + ":" + option, [group, "part:" + key, "option:" + option],
        to === "garage" && arg?.sub === group && arg.selected === key, {owner:"garage"});
    }
  }

  const { jobs, orders, nextAt } = workshopNews(ctx);
  for (const job of jobs)
    add("jobs", job.id, ["workshop", "jobs", "job:" + job.index],
      to === "workshop" && arg === "jobs", {owner:"dealer", job, key:"job:" + job.index});
  for (const order of orders)
    add("orders", order.id, ["market", "sell", "order:" + order.car],
      to === "market" && arg === "sell", {owner:"dealer", order});

  return { rows, nextAt };
}

function readState(ctx, rows) {
  const { city, S } = ctx;
  if (!city.navSeen || typeof city.navSeen !== "object" || Array.isArray(city.navSeen))
    city.navSeen = {};
  const seen = city.navSeen;
  const pending = [], opened = [];
  // Selling a gift makes the same part eligible for another sponsor drop.
  // Preserve receipts on other cars, even when the player switches builds.
  const here = city.fleet[S.carId]?.serial + ":";
  if (Array.isArray(seen.parts))
    seen.parts = seen.parts.filter(id => typeof id === "string" &&
      (!id.startsWith(here) || S.partReceipts?.[id.slice(here.length)]?.gift != null));
  let changed = false;
  for (const group of [...Object.keys(names), "jobs", "orders", "badges", "parts"]) {
    const all = rows.filter(row => row.tab === group);
    // Baseline old saves without manufacturing dozens of old unlocks.
    // A job which finished offline is genuine news even on the first load.
    if (!Array.isArray(seen[group])) {
      seen[group] = all.filter(row => !row.order && row.job?.kind !== "done").map(row => row.id);
    }
    const known = new Set(seen[group]);
    const fresh = all.filter(row => !known.has(row.id));
    pending.push(...fresh.filter(row => !row.read));
    const read = fresh.filter(row => row.read);
    if (!read.length) continue;
    opened.push(...read);
    for (const row of read) known.add(row.id);
    // Parts can belong to an inactive chassis. Time-limited workshop
    // notices and recurring race seasons need only their current IDs.
    seen[group] = group === "parts" ? [...known] :
      all.filter(row => known.has(row.id)).map(row => row.id);
    changed = true;
  }
  seen.gifts = S.sponsorGifts;
  const openedAt = Number.isFinite(city.phone?.opened) ? city.phone.opened : 0;
  const unread = city.inbox.filter(m => Number.isFinite(m.at) && m.at > openedAt).length;
  if (unread) pending.push({tab:"profile", path:["messages"], total:unread});
  // A live invitation can be joined or declined until the next race.
  if (Number.isInteger(S.invite)) pending.push({tab:"profile", path:["meet"]});
  if (availableCrewChapter(city)) pending.push({tab:"map", path:["gangs"]});
  return { pending, opened, changed };
}

function totals(items, withTabs) {
  const counts = new Map(), grouped = new Set();
  for (const row of items) {
    if (row.key && grouped.has(row.key)) continue;
    if (row.key) grouped.add(row.key);
    // A Jobs or My cars page opens directly on its list. Retain the
    // section badge alongside the newly highlighted cards for this visit.
    const keys = withTabs ? ["tab:" + (row.owner || row.tab), ...row.path]
      : row.path.slice(row.job || row.order ? -2 : -1);
    for (const name of keys) counts.set(name, (counts.get(name) || 0) + (row.total || 1));
  }
  return counts;
}

function nav(tabs, counts) {
  for (const button of tabs.querySelectorAll("button[data-tab]")) {
    const key = button.dataset.tab;
    const n = counts.get("tab:" + key);
    const badge = button.querySelector(".rl-nav-count");
    if (!n) {
      if (badge) {
        badge.remove();
        button.removeAttribute("aria-label");
        button.removeAttribute("title");
      }
      continue;
    }
    const marker = badge || document.createElement("span");
    marker.className = "rl-nav-count";
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = count(n);
    if (!badge) button.append(marker);
    const label = names[key] + ", " + n + " new " + (n === 1 ? "item" : "items");
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}

// Decorate the actual destinations, including routes reached through Guide
// and the map. Use dataset values instead of interpolating save data into CSS.
function decorate(app, counts, opened, money) {
  app.querySelectorAll(".rl-item-count, .rl-completion").forEach(el => el.remove());
  if (!counts.size) return;
  function mark(host, key) {
    const n = counts.get(key);
    if (!host || !n) return;
    const chip = document.createElement("span");
    chip.className = "rl-item-count";
    chip.textContent = count(n);
    chip.setAttribute("aria-label", n + (n === 1 ? " new item" : " new items"));
    const subtitle = host.querySelector(":scope > small");
    host.insertBefore(chip, subtitle);
  }
  const each = (selector, fn) => app.querySelectorAll(selector).forEach(fn);
  each("[data-cityto]", b => mark(b.querySelector("span") || b,
    b.dataset.cityto === "phone" ? "tab:profile" : b.dataset.cityto));
  each("[data-meet=join], [data-next=meet]", b => mark(b, "meet"));
  each("[data-guide]", b => {
    const key = b.dataset.guide;
    mark(b.querySelector("b"), key === "phone" ? "tab:profile" :
      key === "story" ? "gangs" : names[key] ? "tab:" + key : key);
  });
  each("[data-pulse]", b => {
    const key = b.dataset.pulse;
    mark(b.querySelector("b") || b, key.startsWith("race:") ? key.slice(5) : key);
  });
  each("[data-pin]", b => mark(b.querySelector("b"), b.dataset.pin));
  each("[data-district]", b => mark(b.querySelector("b"), "district:" + b.dataset.district));
  each("[data-layer]", b => mark(b, b.dataset.layer));
  each("[data-place]", b => mark(b.querySelector("b") || b, b.dataset.place));
  each("[data-gangs]", b => mark(b.querySelector("b"), "gangs"));
  each("[data-world-event]", b => mark(b.querySelector(".sw-body strong") || b, b.dataset.worldEvent));
  each("[data-rival]", b => mark(b.closest(".opp")?.querySelector("h3"), "rival:" + b.dataset.rival));
  each("[data-chassis]", el => mark(el.querySelector(".coll-name b"), "car:" + el.dataset.chassis));
  each("[data-sub]", b => mark(b, b.dataset.sub));
  each("[data-mode=finish]", b => mark(b, "finish"));
  each("[data-finish]", b => mark(b.querySelector("b"), "paint:" + b.querySelector("b")?.textContent));
  each("[data-part], [data-pick]", b => mark(b.querySelector("b") || b, "part:" + (b.dataset.part || b.dataset.pick)));
  // Some categories sit off screen in the horizontal parts rail. Flag
  // the grid shortcut so the player can find the right category in one tap.
  const grid = app.querySelector("[data-sheet=allParts]");
  if (grid) {
    let total = 0;
    each(".category [data-part]", b => total += counts.get("part:" + b.dataset.part) || 0);
    if (total) { counts.set("partGrid", total); mark(grid, "partGrid"); }
  }
  each("[data-preview]", b => mark(b.querySelector("b") || b, "option:" + b.dataset.preview));
  each(".ph-card h3", h => mark(h, "badge:" + h.textContent));
  each("[data-offer]", card => mark(card.querySelector("h3"), "offer:" + card.dataset.offer));
  each(".bz-tabs button, [data-trade=go]", b => mark(b, b.dataset.key));
  each(".bz-courier h3", h => mark(h, "job:courier"));
  each("[data-trade=job], [data-trade=service]", b => {
    const key = b.dataset.key;
    const job = b.dataset.trade === "job";
    const card = b.closest("article");
    mark(card?.querySelector("h3"), (job ? "job:" : "order:") + key);
    const paid = job && opened.find(row => row.job?.kind === "done" && String(row.job.index) === key);
    if (card && paid) {
      const note = document.createElement("p");
      note.className = "rl-completion";
      note.textContent = "Job complete · " + money(paid.job.reward) + " paid";
      card.querySelector(".bz-actions")?.before(note);
    }
  });
}

export function initBadges(ctx) {
  let timer, busy = false, shown = [], previous;
  return function refresh(to, arg) {
    if (ctx.touring || busy) return;
    clearTimeout(timer);
    const app = document.getElementById("app");
    const tabs = app?.querySelector(".tabs");
    if (!tabs) return;
    busy = true;
    try {
      const { rows, nextAt } = news(ctx, to, arg);
      const { pending, opened, changed } = readState(ctx, rows);
      // Keep a just-read item highlighted on the destination screen even
      // after the containing menu's count drops or a save refreshes it.
      if (tabs !== previous || to) shown = opened;
      previous = tabs;
      const counts = totals(pending, true);
      nav(tabs, counts);
      for (const [key, n] of totals(shown, false)) counts.set(key, n);
      decorate(app, counts, shown, ctx.money);
      if (changed) ctx.save();
      // No polling and no rewards here. Only the business ledger can pay
      // the player. Detached pages and practice careers have no live timer.
      if (nextAt != null) {
        timer = setTimeout(() => {
          if (tabs.isConnected && !document.hidden) refresh();
        }, Math.min(3600000, Math.max(50, nextAt - Date.now() + 20)));
      }
    } finally { busy = false; }
  };
}
