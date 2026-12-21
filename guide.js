// Core driving, fixes and parking are always accessible. Advanced menus unlock
// progressively on new careers. Existing garages keep their full toolset.
export const paths = [
  [
    "map",
    0,
    "Career",
    "Start on Normal. Replay wins for parts and tap an HP shortfall for a garage suggestion. Win the same event on Normal, Hard and Driver to unlock the carbon clutch.",
  ],
  [
    "garage",
    0,
    "Garage",
    "Preview parts and paint. Tap Fit to buy. For high-speed events, pair a Pro modified or Unlimited engine with a sequential or drag gearbox to unlock overdrive.",
  ],
  [
    "opponents",
    0,
    "Drag",
    "Beat Rookie, then win different Career events to unlock tougher rivals. Launch on green and shift in the narrow blue band. Amber gives a good shift. Jumping the lights costs £50.",
  ],
  [
    "dealer",
    0,
    "Cars",
    "Test any model for free. Check its Career and Drag goals before saving up. Open My builds to switch cars.",
  ],
  [
    "phone",
    0,
    "Driver",
    "Check Messages for news and Rewards for colours. Driver stats tracks Drag and C2. Career stats covers street racing.",
  ],
  [
    "collection",
    0,
    "My builds",
    "Name, drive or sell a parked build. Check the car number and price before confirming a sale.",
  ],
  [
    "story",
    0,
    "Underground gangs",
    "Read offers from three rival crews. Compare parts prices, prize money and loyalty rewards before signing up.",
  ],
  [
    "swaps",
    0,
    "Engine swaps",
    "Choose a different engine for this car. Find the same menu under Garage → Tuning.",
  ],
  [
    "service",
    0,
    "Service",
    "Renew parts, change oil or tune the car for this race. AWD cars can also adjust the power split.",
  ],
  [
    "workshop",
    0,
    "Workshop",
    "Take customer jobs and upgrade parking or equipment. The parts courier earns £15 an hour automatically while you’re away.",
  ],
  [
    "market",
    15,
    "Used cars",
    "Inspect before you buy. Look in My cars to repair or sell, and Barn finds for restoration projects.",
  ],
  [
    "dyno",
    30,
    "Dyno",
    "Measure the power of your current build and compare your runs after fitting parts.",
  ],
  [
    "shows",
    60,
    "Car shows",
    "Pick a show that suits your build. Matching paint, fitment and custom parts help you win.",
  ],
  [
    "sponsors",
    75,
    "Sponsors",
    "Pick a contract and win with its required part fitted. Win different events for a bonus.",
  ],
  [
    "auction",
    120,
    "Auctions",
    "Inspect a lot before bidding. Money is held until you win or another buyer outbids you.",
  ],
];
const info = Object.fromEntries(paths.map((row) => [row[0], row]));
const tutorial = {
  ...info,
  profile: [
    "profile",
    0,
    "Driver stats",
    "Check Drag records and C2 progress. Fit a flame kit in Garage → Tuning for C2. Each burst uses 10% of a tank.",
  ],
  event: [
    "event",
    0,
    "Before you race",
    "Rivals match your rank, power and recent form before the start. Lift to cool the engine and limit wear. Tap an HP shortfall for a part suggestion.",
  ],
  audio: [
    "audio",
    0,
    "Sound",
    "Balance the engine, road and crowd. Use the preview to check your settings.",
  ],
};
export function initGuide(ctx, existing) {
  const c = ctx.city;
  if (!c.guide || typeof c.guide !== "object" || Array.isArray(c.guide))
    c.guide = { legacy: !!existing, tips: true, read: {} };
  const g = c.guide;
  if (!g.read || typeof g.read !== "object" || Array.isArray(g.read))
    g.read = {};
  ctx.locked = (key) =>
    !g.legacy && c.xp < (info[key]?.[1] || 0) ? info[key][1] : 0;
  ctx.unlocks = (xp) =>
    g.legacy
      ? []
      : paths.filter(([, threshold]) => threshold > xp && threshold <= c.xp);
  ctx.guideButton = () =>
    `<button class="guide-pill" data-cityto="guide" aria-label="Open guide, ${c.xp} XP"><span>Guide</span><small>${c.xp.toLocaleString("en-GB")} XP</small></button>`;
  ctx.openTip = (host, key) => {
    if (!host || !g.tips || g.read[key] || !tutorial[key]) return;
    const [, , name, body] = tutorial[key];
    const hint = document.createElement("aside");
    hint.className = "first-tip";
    hint.dataset.tutorial = key;
    const beginner = key === "map" && !c.wins;
    hint.innerHTML = `<div><b>${beginner ? "Start in The Backstreets" : name}</b><p>${beginner ? "Orchard Row is free. Start on Normal and decide when to push or ease off. Your car drives itself." : body}</p>
    ${beginner ? '<button class="first-race">Open first race →</button>' : ""}</div><button class="tip-done" aria-label="Dismiss ${name} tip">Got it</button>`;
    host.prepend(hint);
    // Seeing a tip once is enough, even if the driver heads straight to
    // a race. Guide can restore all tips without changing career progress.
    g.read[key] = true;
    ctx.save();
    hint.querySelector(".tip-done").onclick = () => hint.remove();
    if (beginner) hint.querySelector(".first-race").onclick = () => ctx.firstRace();
  };
}
export function guideScreen(host, ctx) {
  const c = ctx.city,
    g = c.guide;
  const next = paths.find(([k]) => ctx.locked(k));
  const unlocked = paths.filter(([k]) => !ctx.locked(k));
  const row = ([key, threshold, name, help]) => {
    const locked = ctx.locked(key);
    return `<button class="guide-row" data-guide="${key}" ${locked ? 'aria-disabled="true"' : ""}>
      <span><b>${name}</b><small>${help}</small></span>
      <strong>${locked ? threshold + " XP" : "→"}</strong></button>`;
  };
  host.innerHTML = `<section class="ct-page howto"><div class="ct-tag">DRIVER GUIDE</div>
    <h2>${!c.wins ? "Win your first race" : "Find your way"}</h2>
    <div class="guide-meter"><span>${c.xp.toLocaleString("en-GB")} XP</span>
    <b>${next ? `Next · ${next[2]} at ${next[1]} XP` : "All menus open"}</b></div>
    ${next ? `<progress max="${next[1]}" value="${c.xp}"></progress>` : ""}
    <button class="primary" data-next-race>${c.wins ? "Go to career" : "Start with Orchard Row"} →</button>
    <button class="guide-tour" data-replay-tour>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>
      </svg>
      <span><b>Full menu tour</b><small>Explore every control in a practice career. Leave at any time.</small></span>
    </button>
    <div class="ct-row"><h3>Main menus</h3><button class="guide-tips" aria-pressed="${g.tips}" data-guide-tips>Tips ${g.tips ? "on" : "off"}</button></div>
    <div class="guide-group">${paths.slice(0, 5).map(row).join("")}</div>
    <h3>Tools & events</h3><div class="guide-group">${unlocked.slice(5).map(row).join("")}</div>
    ${
      next
        ? '<h3>Earn XP to unlock</h3><div class="guide-group">' +
          paths
            .filter(([k]) => ctx.locked(k))
            .map(row)
            .join("") +
          "</div>"
        : ""
    }
    <button class="secondary" data-replay-tips>Show first-time tips again</button>
    </section>`;
  function act(e) {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.hasAttribute("data-replay-tour")) return ctx.replayTour();
    if (el.hasAttribute("data-next-race"))
      return c.wins ? ctx.go("map") : ctx.firstRace();
    if (el.dataset.guide) return ctx.go(el.dataset.guide);
    if (el.hasAttribute("data-replay-tips")) {
      g.read = {};
      g.tips = true;
      ctx.notify("First-time tips restored.");
    } else if (el.hasAttribute("data-guide-tips")) g.tips = !g.tips;
    else return;
    ctx.save();
    const button = host.querySelector("[data-guide-tips]");
    button.textContent = "Tips " + (g.tips ? "on" : "off");
    button.setAttribute("aria-pressed", String(g.tips));
  }
  host.addEventListener("click", act);
  return () => host.removeEventListener("click", act);
}
