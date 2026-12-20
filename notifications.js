import { availableCrewChapter } from "./crew_story.js";
import { canRace } from "./drag.js";
import { eventsFor } from "./world.js";

// Track stable IDs, not totals. Changing builds, replaying a race and selling
// a car must not make previously seen items look new.
function available(ctx) {
  const { S, city } = ctx;
  const phone = city.phone || {};
  const open = (...menus) => menus.filter(key => !ctx.locked(key));
  const map = [];
  const garage = open("dyno");
  for (let i = 0; i <= city.unlocked; i++) {
    for (const event of eventsFor(ctx, i))
      if (!event.locked) map.push(event.tour ? event.id + ":" + event.tour : event.id);
    if (city.bosses[i]) garage.push("prize:" + i);
  }
  const dealer = open("market", "auction");
  for (const id of Object.keys(S.builds)) dealer.push(city.fleet[id].serial);
  for (const car of city.parked) dealer.push(car.fleet.serial);
  const profile = open("shows", "sponsors");
  for (const id of Object.keys(phone.trophies || {})) profile.push("trophy:" + id);
  for (const id of Object.keys(phone.completed || {})) profile.push("contract:" + id);
  // Career invitations already arrive as inbox messages. Drag ones don't.
  if (Number.isInteger(S.invite) && !city.host) profile.push("meet:" + S.lastInvite);
  return {
    garage,
    map,
    opponents: canRace(S, S.tier) ? [S.tier] : [],
    dealer,
    profile,
  };
}

function visited(tab, item, to, arg) {
  if (tab === "profile") {
    if (to === "phone" && (!arg || arg === "home")) return true;
    if (to === "phone" && arg === "rewards") return /^(trophy|contract):/.test(item);
  } else if (tab === to) return true;
  if (to === "collection" && tab === "dealer") return typeof item === "number";
  return !!to && to === item;
}

const names = { garage: "Garage", map: "Career", opponents: "Drag", dealer: "Cars", profile: "Driver" };

// Called after rendering the tabs. A save can also refresh counts without
// acknowledging anything, e.g. when a message arrives or a gang replies.
export function updateBadges(ctx, to, arg) {
  if (ctx.touring) return;
  const tabs = document.querySelector("#app .tabs");
  if (!tabs) return;
  const { S, city } = ctx;
  const current = available(ctx);
  // Baseline existing garages in memory and persist on the next normal save.
  // Merely loading a career should not replace its rollback copy.
  if (!city.navSeen || typeof city.navSeen !== "object" || Array.isArray(city.navSeen))
    city.navSeen = {};
  const seen = city.navSeen;
  const counts = {};
  let changed = false;
  for (const [key, items] of Object.entries(current)) {
    if (!Array.isArray(seen[key])) seen[key] = items;
    const known = new Set(seen[key]);
    const fresh = items.filter(item => !known.has(item));
    const pending = fresh.filter(item => !visited(key, item, to, arg));
    counts[key] = pending.length;
    if (pending.length !== fresh.length) {
      seen[key] = items.filter(item => !pending.includes(item));
      changed = true;
    }
  }
  if (!Number.isSafeInteger(seen.gifts) || seen.gifts < 0 || seen.gifts > S.sponsorGifts)
    seen.gifts = S.sponsorGifts;
  if (to === "garage" && seen.gifts !== S.sponsorGifts) {
    seen.gifts = S.sponsorGifts;
    changed = true;
  }
  counts.garage += S.sponsorGifts - seen.gifts;
  // Match the in-menu unread indicators. Opening a parent tab isn't reading
  // the inbox, replying to the gang or collecting a pending prize.
  const opened = Number.isFinite(city.phone?.opened) ? Math.max(0, city.phone.opened) : 0;
  counts.profile += city.inbox.filter(m => Number.isFinite(m.at) && m.at > opened).length;
  if (availableCrewChapter(city)) counts.map++;

  for (const button of tabs.querySelectorAll("button[data-tab]")) {
    const key = button.dataset.tab;
    const n = counts[key];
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
    marker.textContent = n > 99 ? "99+" : String(n);
    if (!badge) button.append(marker);
    const label = names[key] + ", " + n + " new " + (n === 1 ? "item" : "items");
    button.setAttribute("aria-label", label);
    button.title = label;
  }
  if (changed) ctx.save();
}
