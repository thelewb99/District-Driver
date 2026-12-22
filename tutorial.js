// First launch covers the first race and its upgrade loop. The complete
// reference stays available on demand from Guide, using the same sandbox.
const introduction = [
  ["Start", "start", "[data-starter]", "Choose a free car", "Try any starter. After this preview, choose one to keep and spend your £1,800 on parts."],
  ["Career", "map", '[data-world-event="d0-0"]', "Race Orchard Row", "Your first race is free. Replay it for cash or win different events to challenge the district boss."],
  ["Career", "event", ".sw-levels", "Start on Normal", "Hard and Driver pay more. Win the same event on all three to unlock the carbon clutch."],
  ["Career", "event", "[data-world-start]", "Manage the race", "Your car drives itself. Lift to cool the engine before a power cut. Push again when the stress drops. For manual shifts, try Drag."],
  ["Garage", "tuning", "[data-sub=performance]", "Build for the next race", "Short on horsepower? Tap the race’s HP target for a part suggestion. Preview it in Tuning, then tap Fit. Guide has the full tour."],
];
const reference = [
  ["Start", "start", ".st-art", "Welcome to Revline", "Explore every menu in a practice career. Tap Next or the highlighted control to continue. Your cars and cash are safe."],
  ["Start", "start", ".st-line", "Pick a starter", "Swipe through nine cars. Compare power, weight and driven wheels. The sound button lets you hear each engine."],
  ["Start", "start", "[data-demo]", "Try before you buy", "Test drive gives you £150,000 in practice credit for parts and drag races. Exit test takes you back without saving changes."],
  ["Start", "start", "[data-starter]", "Keep your first car", "Choose free starts your career with £1,800 left for upgrades. We’ll borrow a 350Z for this tour. You can pick yours afterwards."],

  ["Garage", "garage", ".tabs [data-tab=garage]", "Your garage", "Return here to build the car you’re driving. Numbers on the bottom tabs flag messages and items to check."],
  ["Garage", "garage", "[data-sheet=specSheet]", "Know your build", "Open the car name for its specs and fitted parts. Drag the car to rotate it or tap the corners icon for full screen."],
  ["Garage", "garage", "[data-friends]", "Meet your mates", "Friends opens a private C2 meet. Share a room with friends to show off your cars. Race invites lead to the regular C2 meet."],
  ["Garage", "garage", "[data-sub=kits]", "Fit a kit", "Preview a package on your car. Only the listed panels change when you fit it. Use Body to choose individual parts."],
  ["Garage", "tuning", "[data-sub=performance]", "Find a performance part", "Choose Tuning, then swipe through the categories. Tap the four squares to see them all. Try a clutch for better launches."],
  ["Garage", "tuning", '[data-preview="clutch:1"]', "Preview the clutch", "Tap an upgrade to see it on the car and check its price. You can inspect the part up close before committing."],
  ["Garage", "fit", ".fitActions .buy", "Fit or cancel", "Fit buys and installs the preview. Fitting a part you already own is free. Tap × to keep the current setup."],
  ["Garage", "tuning", "[data-cityto=swaps]", "Change engines", "Swaps change the engine in this build. Compare the figures and cost first. Check your race’s power limit before committing."],
  ["Garage", "tuning", "[data-cityto=dyno]", "Test your power", "Dyno opens at 30 XP. Make a pull to check how much power and torque you produce across the rev range."],
  ["Garage", "interior", "[data-sub=interior]", "Inside the car", "Choose seats and change seat and trim colours here. In Paint, select a body panel or the wheels, then preview a colour or finish."],
  ["Garage", "garage", "[data-sub=sell]", "Turn spares into cash", "Sell spare parts for 60% of their value, including sponsor gifts. If a part is still fitted, swap it out first."],

  ["Career", "map", ".tabs [data-tab=map]", "Find a street race", "Start in the Backstreets. Tap Races to see the local grid or choose another district on the city map."],
  ["Career", "map", "[data-gangs]", "Pick a side", "Kling sold the same grid slot to three gangs. Compare offers and follow their messages, or race on your own."],
  ["Career", "story", "[data-gang=ferry] .gang-view", "Read the small print", "Night Ferry pays 15% less per race, but eight different wins earn a Skyline GT-R. Joining commits you for three Career races."],
  ["Career", "map", '[data-world-event="d0-0"]', "Start on Orchard Row", "Entry is free. Win different events across race types and earn XP to face the district boss."],
  ["Career", "event", ".sw-levels", "Win all three", "Start on Normal. Hard and Driver pay more. Win the same event on all three to unlock a carbon clutch in Tuning."],
  ["Career", "event", ".sw-match", "Check the opposition", "Check the horsepower target. Tap a shortfall to preview a part, or replay a win to earn more cash. You keep any parts removed to meet a limit."],
  ["Career", "event", "[data-advice]", "Visit Service", "Racing wears out your car. Pay to renew the clutch, change oil and filters or replace one tyre without losing upgrades."],
  ["Career", "service", ".sv-forecast", "Check your fitted parts", "Suspension, tyres and brakes bought in Tuning affect handling. Service shows your current race forecast and keeps those parts fitted."],
  ["Career", "event", "[data-world-start]", "Manage the race", "All six cars drive themselves. Lift to cool the engine before a power cut. Push again when the stress drops. Repair faults when you can or retire."],

  ["Drag", "opponents", ".tabs [data-tab=opponents]", "Climb the ladder", "You control the launch and shifts here. Beat Rookie first. Later rivals also need wins in different Career events."],
  ["Drag", "opponents", ".opp.active .dragPace", "Beat the clock", "The target time includes your reaction. The final four races run half a mile. Replays pay less than your first win."],
  ["Drag", "grid", "#tap", "Launch on green", "Tap Launch when the bottom lights turn green. Jumping the start costs £50. This practice grid is frozen, so take your time."],
  ["Drag", "shift", "#shiftUI", "Catch the blue band", "Tap Shift in the narrow blue band for a perfect change. Amber is good but slips the clutch. Tougher rivals mean a smaller target and faster needle."],

  ["Cars", "dealer", ".tabs [data-tab=dealer]", "Shop for cars", "Filter by country and test any model. Check the Career and Drag goals on each card. Check the price and your parking space."],
  ["Cars", "dealer", "[data-cityto=collection]", "Keep several builds", "Open My builds to switch cars, sell a parked car or buy another copy. Check the car number before selling."],
  ["Cars", "dealer", "[data-cityto=workshop]", "Earn in the workshop", "The parts courier earns £15 an hour while you’re away. Check Jobs for payments. Property adds parking and Equipment unlocks bigger jobs."],
  ["Cars", "dealer", "[data-cityto=market]", "Hunt for a project", "Used cars open at 15 XP. Two Career wins unlock your first barn find. Use My cars to repair or sell a build."],
  ["Cars", "dealer", "[data-cityto=auction]", "Bid with care", "Auctions open at 120 XP. Inspect a lot before bidding. Your cash is held until you win or someone outbids you."],

  ["Driver", "phone", ".tabs [data-tab=profile]", "Your Driver hub", "Tap Driver to open this hub. Check Messages for deliveries and Rivals for conversations with district bosses."],
  ["Driver", "phone", "[data-pulse=messages]", "Read your messages", "New messages count towards the number on Driver. Opening Messages marks them as read."],
  ["Driver", "phone", "[data-pulse=invites]", "Check the weather", "Open Race invites to see available events. Check the conditions first so you can set the car up for rain or heat."],
  ["Driver", "phone", "[data-pulse=meet]", "Join a C2 meet", "Use an invite before your next race. Rev for notoriety and sponsor attention. Avoid holding the limiter too long. Fit a flame kit in Tuning, enable it at C2, then rev to redline for automatic bursts."],
  ["Driver", "phone", "[data-pulse=sponsors]", "Land a sponsor", "At 75 XP, pick a contract. Reach new districts and win all three difficulties to attract more sponsors."],
  ["Driver", "phone", "[data-pulse=shows]", "Enter a car show", "Shows open at 60 XP. Pick a class that suits your build. Collect trophies and cash, then visit Rewards for exclusive colours."],
  ["Driver", "phone", "[data-pulse=profile]", "Check your records", "Open Driver stats for Drag and C2 records. Check Career stats for street results or Badges for your next milestone."],
  ["Driver", "phone", "[data-pulse=bank]", "Follow the money", "Bank shows your balance, earnings from sponsors and shows, and how much each of your builds is worth."],
  ["Driver", "phone", "[data-pulse=audio]", "Balance the sound", "Adjust engine and exhaust volume. Mechanical effects control tyre squeal and the double chime for race faults."],
  ["Guide", "phone", ".city-top [data-cityto=guide]", "Ready to drive", "Guide shows your XP, unlocks and menu shortcuts. You can replay this tour there at any time."],
];

const marker = "revline.tutorial.v1";
export function needsTour() {
  try { return localStorage.getItem(marker) !== "done"; }
  catch { return true; }
}

export function startTour({ show, restore, replay }) {
  const stops = replay ? reference : introduction;
  const dialog = document.createElement("dialog");
  dialog.id = "rl-tour";
  dialog.setAttribute("aria-labelledby", "tour-title");
  dialog.setAttribute("aria-describedby", "tour-copy");
  dialog.innerHTML = `
    <button class="tour-focus" data-tour-focus></button>
    <article class="tour-panel">
      <header>
        <span class="tour-chapter"></span>
        <span class="tour-count"></span>
        <button data-tour-skip>Skip tour</button>
      </header>
      <div class="tour-progress"><i></i></div>
      <div aria-live="polite" aria-atomic="true">
        <h2 id="tour-title"></h2>
        <p id="tour-copy"></p>
      </div>
      <footer>
        <button data-tour-back>Back</button>
        <button data-tour-next>Next →</button>
      </footer>
    </article>`;
  const find = selector => dialog.querySelector(selector);
  const ring = find(".tour-focus");
  const panel = find(".tour-panel");
  const back = find("[data-tour-back]");
  const next = find("[data-tour-next]");
  const viewport = window.visualViewport;
  const px = value => Math.round(value) + "px";
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let index = 0, target, busy = false, closed = false, frame = 0;

  // Work in visual viewport coordinates. Prefer above/below on a phone,
  // but let a landscape display put the card alongside the chosen control.
  function layout() {
    if (!target?.isConnected || closed) return;
    const w = Math.floor(viewport?.width || innerWidth);
    const h = Math.floor(viewport?.height || innerHeight);
    Object.assign(dialog.style, { width:px(w), height:px(h),
      left:px(viewport?.offsetLeft || 0), top:px(viewport?.offsetTop || 0) });
    const origin = dialog.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const x = clamp(r.left - origin.left - 2, 4, w - 20);
    const y = clamp(r.top - origin.top - 2, 4, h - 20);
    const right = clamp(r.right - origin.left + 2, x + 12, w - 4);
    const bottom = clamp(r.bottom - origin.top + 2, y + 12, h - 4);
    Object.assign(ring.style, {left:px(x), top:px(y), width:px(right-x), height:px(bottom-y)});
    const pad = 12, gap = 15;
    let width = Math.min(w - pad * 2, 382);
    panel.style.width = px(width);
    panel.style.maxHeight = "none";
    const above = y - gap - pad, below = h - bottom - gap - pad;
    const left = x - gap - pad, after = w - right - gap - pad;
    let side = above > below ? "above" : "below";
    let height = Math.max(above, below);
    if (height < panel.offsetHeight && Math.max(left, after) >= 245) {
      side = left > after ? "left" : "right";
      width = Math.min(width, Math.max(left, after));
      height = h - pad * 2;
    }
    dialog.dataset.side = side;
    panel.style.width = px(width);
    panel.style.maxHeight = px(Math.max(60, height));
    const ph = panel.offsetHeight;
    panel.style.top = px(side === "above" ? y - gap - ph : side === "below" ? bottom + gap :
      clamp((y + bottom - ph) / 2, pad, h - ph - pad));
    panel.style.left = px(side === "left" ? x - gap - width : side === "right" ? right + gap :
      clamp((x + right - width) / 2, pad, w - width - pad));
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  }
  function centre() {
    target?.scrollIntoView({ block:"center", inline:"center", behavior:"instant" });
    layout();
  }
  const observer = new ResizeObserver(schedule);
  function finish(complete = false) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("resize", centre);
    window.removeEventListener("scroll", schedule, true);
    viewport?.removeEventListener("resize", centre);
    viewport?.removeEventListener("scroll", schedule);
    dialog.close();
    dialog.remove();
    try { localStorage.setItem(marker, "done"); } catch {}
    restore(complete);
  }
  async function move(position) {
    if (busy || closed || position < 0) return;
    if (position === stops.length) return finish(true);
    busy = true;
    try {
      const [chapter, scene, selector, heading, copy] = stops[position];
      const changed = show(scene);
      if (changed) await changed;
      if (closed) return;
      observer.disconnect();
      target = Array.from(document.querySelectorAll("#app " + selector)).find(el => el.getClientRects().length);
      if (!target) throw new Error("Missing tutorial control " + selector);
      index = position;
      dialog.dataset.target = selector;
      find(".tour-chapter").textContent = chapter;
      find(".tour-count").textContent = (index + 1) + " / " + stops.length;
      find(".tour-progress i").style.width = (index + 1) * 100 / stops.length + "%";
      find("#tour-title").textContent = heading;
      back.disabled = index === 0;
      back.hidden = index === 0;
      find("#tour-copy").textContent = copy;
      next.textContent = index + 1 < stops.length ? "Next →" : replay ? "Back to Guide" : "Choose my car";
      ring.setAttribute("aria-label", heading + ". " + next.textContent);
      panel.scrollTop = 0;
      centre();
      next.focus({preventScroll:true});
      observer.observe(target);
      observer.observe(panel);
      schedule();
    } catch (err) {
      console.warn("Tutorial could not continue", err);
      finish();
    } finally { busy = false; }
  }
  back.onclick = () => move(index - 1);
  next.onclick = ring.onclick = () => move(index + 1);
  find("[data-tour-skip]").onclick = () => finish();
  dialog.oncancel = event => { event.preventDefault(); finish(); };
  document.body.append(dialog);
  dialog.showModal();
  window.addEventListener("resize", centre);
  window.addEventListener("scroll", schedule, true);
  viewport?.addEventListener("resize", centre);
  viewport?.addEventListener("scroll", schedule);
  move(0);
}
