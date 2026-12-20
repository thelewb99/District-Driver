// Old city.crewStory choices and payouts remain intact. Signing a new deal
// is always explicit because membership changes prices as well as race purses.
const handling = new Set(["brakes", "tyres", "suspension", "gearbox"]);
const solo = Object.freeze({ name: "Independent", payout: 1, parts: 1 });
const contract = 3, prizeTarget = 8;
const crews = [
  {
    id: "switchyard", mark: "SY", turf: "Bay Nine", lead: "Mara",
    terms: { name: "Switchyard", payout: 0.9, parts: 0.75 },
    pitch: "Kling’s threatening to padlock Bay Nine over a debt we paid on Friday. Win under our name and I’ll put your parts through at trade prices.",
    replies: ["Send the receipts to the other gangs.", "Keep it quiet. Let me talk to Kling."],
    messages: {
      0: ["Mara", "You’re in. Use my trade account. Bring me a win and I’ll show you what’s under that blue tarp."],
      1: ["Kit", "Remember Night Ferry’s missing Skyline? It’s here. Kling left it in our bay as payment for a clutch. He’s still got the spare key."],
      3: ["Mara", "Three receipts. Same grid slot. Same signature. Kingsgate reckon we forged theirs. Who gets the originals?"],
      5: ["Kit", [
        "All three gangs turned up. Thought we’d need a new door. Then Saff put her receipt next to ours. Even the coffee stain matched.",
        "Kling came alone. Offered the keys to his lock-up if you throw the next race. I told him you’d rather push it over the line.",
      ]],
      8: ["Bo · Night Ferry", "Mara handed our Skyline back with a new clutch and half a tank. Reckon we owe you a favour."],
      12: ["Kling", "Those doors were meant to be shut by now. Name a price to drive for me instead."],
      24: ["Mara", [
        "Three gangs signed the lease. Your name went up over Bay Nine this morning. Kit’s painted it crooked. We’re keeping it.",
        "Kling’s lost the yard. You’ve got his old lock-up. First job’s already outside. Bit cheeky to bring his own car in, mind.",
      ]],
    },
  },
  {
    id: "ferry", mark: "NF", turf: "Breakwater", lead: "Bo",
    terms: { name: "Night Ferry", payout: 0.85, parts: 1 },
    pitch: "Kling sold us a grid slot, then took our R33 when two other gangs turned up for it. Win eight different events for us. When the Skyline comes home, it’s yours.",
    replies: ["Trust Mara. I’ll meet her at Bay Nine.", "Ask Saff at Kingsgate for the timing slip."],
    messages: {
      0: ["Bo", "Last ferry leaves at two. Come back with a win and I’ll put you on the night list."],
      1: ["Bo", "Dock lads heard our straight-six go through the tunnel. Switchyard’s got the car. Their boss says she can explain."],
      3: ["Bo", "Mara wants to talk. Saff says she’s got the slip from the night we lost the car. You’ve earned a say. Who first?"],
      5: ["Bo", [
        "Mara’s got the invoice. Kling paid for a clutch job with our Skyline. She’ll hand it over if we vouch for her at the docks.",
        "That slip puts Kling in our car before the lights even changed. Saff’s got the gate camera to back it up. He can’t bluff this one.",
      ]],
      8: ["Bo", "Eight wins. As promised. Keys are in a chipped mug marked ‘World’s Best Dad’. Ignore the sticker, she takes premium."],
      12: ["Kling", "Ask Bo what he paid for that Skyline in the first place."],
      24: ["Bo", [
        "Mara and I built her from a bare shell. That’s what I paid. Six winters of frozen fingers. We’ve just started another one.",
        "Saff found our first entry slip. Cost me my entire apprentice wage. I’m framing it above your old spot at the docks.",
      ]],
    },
  },
  {
    id: "kingsgate", mark: "KG", turf: "Civic Square", lead: "Saff",
    terms: { name: "Kingsgate", payout: 1.15, parts: 1.25 },
    pitch: "We run the biggest pots in town. Kling sold the front row three times and left us to pay everyone back. If we’re going to beat him, we need a new favourite.",
    replies: ["Refund the other gangs first.", "Pay the drivers he cut from the grid."],
    messages: {
      0: ["Saff", "Show me a result. The bookies have you down as a tourist."],
      1: ["Saff", "Tourist, eh? Someone just tried to cash your winning slip while you were still in the car. Signed it ‘Kling’."],
      3: ["Saff", "We froze Kling’s share of the gate. Night Ferry wants its entry back. Six rookies are still out of pocket. Who gets paid first?"],
      5: ["Saff", [
        "Bo turned up for his refund with a van full of tyres. Said to tell you the other gangs are in.",
        "All six rookies came back tonight. The one in the rattly Celica? She just took a second off my time.",
      ]],
      8: ["Mara · Switchyard", "Kling’s been printing slips at our workshop after hours. Same number on every one. Check your books."],
      12: ["Kling", "You can have the square. Just stop asking about slip seventeen."],
      24: ["Saff", [
        "Slip seventeen was the first night we raced together. All three gangs voted you in to run the grid. Kling can queue like everyone else.",
        "Seventeen was the Celica’s number. She’s taken Kling’s place at the head of the grid. You’d better get some sleep before the rematch.",
      ]],
    },
  },
];
for (const gang of crews) Object.freeze(gang.terms);
const gangFor = (id) => crews.find(g => g.id === id);
const active = (city) => gangFor(city?.gangs?.active);
export const crewTerms = (city) => active(city)?.terms ?? solo;
export function crewPartPrice(city, key, price) {
  return handling.has(key) ? Math.round(price * crewTerms(city).parts) : price;
}
// Round the percentage first so, for example, £50 + 15% rounds to £58.
export const crewPurse = (city, cash) => Math.round(cash * Math.round(crewTerms(city).payout * 100) / 100);

export const eventId = /^d[0-7]-(?:[0-9]|1[012]|boss|tour)$/;
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const races = city => count(city.wins) + count(city.losses);
const remaining = city => active(city)
  ? Math.max(0, contract - Math.max(0, races(city) - count(city.gangs.signedAt)))
  : 0;
const chapters = [0, 1, 3, 5, 8, 12, 24];
function progress(city, gang) {
  const saved = city.gangs?.[gang.id];
  const wins = Array.isArray(saved?.wins) ? [...new Set(saved.wins.filter(id =>
    typeof id === "string" && eventId.test(id) && count(city.records?.[id]?.wins) > 0
  ))] : [];
  const reply = [0, 1].includes(saved?.reply) && wins.length >= 3 ? saved.reply : null;
  const read = Math.min(count(saved?.read), wins.length);
  return { wins, reply, read };
}
const replyDue = p => p.wins.length >= 3 && p.reply === null;
const carDue = (city, gang, p) =>
  gang.id === "ferry" && p.wins.length >= prizeTarget && city.gangs?.skyline !== true;
function unlocked(p) {
  return chapters.filter(n => n <= p.wins.length && (n <= 3 || !replyDue(p)));
}

export function availableCrewChapter(city) {
  const gang = active(city);
  if (!gang) return null;
  const p = progress(city, gang);
  const title = carDue(city, gang, p) ? "Collect your Skyline"
    : replyDue(p) ? gang.lead + " needs a reply"
    : unlocked(p).some(n => n > p.read) ? "New message from " + gang.terms.name
    : null;
  return title ? { id: gang.id, title } : null;
}

// The race owns the save. A replay of a pre-contract win counts once for
// each gang, but repeating the same race cannot unlock an entire storyline.
export function recordCrewWin(city, event) {
  const gang = active(city);
  if (!gang || !eventId.test(event?.id) || !count(city.records?.[event.id]?.wins)) return;
  const p = progress(city, gang);
  if (p.wins.includes(event.id)) return;
  p.wins.push(event.id);
  city.gangs[gang.id] = p;
  const won = p.wins.length;
  if (gang.id === "ferry" && !city.gangs.skyline && won <= prizeTarget)
    return "Night Ferry · " + won + "/" + prizeTarget + " towards the Skyline";
  return gang.terms.name + " · " + (won === 1 ? "First event won" : won + " different events won");
}

// Snapshot only the fields changed by a deal. A quota error must leave the
// previous gang, progress and any existing copy of the prize car untouched.
function commit(ctx, changes, deliver = false) {
  const { city, S } = ctx;
  const undo = [];
  function remember(obj, key) {
    const old = obj[key], exists = Object.hasOwn(obj, key);
    undo.push(() => { if (exists) obj[key] = old; else delete obj[key]; });
  }
  try {
    remember(city, "gangs");
    city.gangs = { ...city.gangs, ...changes };
    if (deliver) {
      const free = ctx.space();
      const business = city.business;
      if (!free && count(business.parking) < 10) {
        remember(business, "parking");
        business.parking = count(business.parking) + 1;
      }
      remember(city, "nextSerial");
      remember(city.parked, "length");
      for (const map of [S.builds, S.stripBests, city.fleet]) remember(map, "r33");
      const build = ctx.newBuild("r33");
      build.paint.body = "#185869";
      if (!ctx.deliver("r33", build, { nickname: "Night Ferry R33" })) throw Error("No bay");
    }
    if (ctx.save() === true) return true;
  } catch { /* The offer stays available if delivery or the save failed. */ }
  for (const restore of undo.reverse()) restore();
  return false;
}

export function switchCrew(ctx, id) {
  const city = ctx.city;
  if (remaining(city) || (id !== null && !gangFor(id)) || (active(city)?.id ?? null) === id) return false;
  return commit(ctx, { active: id, signedAt: races(city) });
}
export function replyToCrew(ctx, id, reply) {
  const gang = active(ctx.city);
  if (!gang || gang.id !== id || ![0, 1].includes(reply)) return false;
  const p = progress(ctx.city, gang);
  if (!replyDue(p)) return false;
  return commit(ctx, { [id]: { ...p, reply } });
}
export function claimSkyline(ctx) {
  const gang = active(ctx.city);
  if (!gang || !carDue(ctx.city, gang, progress(ctx.city, gang))) return false;
  return commit(ctx, { skyline: true }, true);
}

function add(parent, tag, value, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value) el.textContent = value;
  parent.append(el);
  return el;
}
function identity(parent, gang) {
  const row = add(parent, "div", "", "gang-head");
  const badge = add(row, "span", gang.mark, "gang-badge");
  badge.setAttribute("aria-hidden", "true");
  const name = add(row, "div");
  add(name, "h2", gang.terms.name);
  add(name, "small", gang.turf + " · " + gang.lead);
  return row;
}
function terms(parent, gang, claimed) {
  const parts = "brakes, tyres, suspension and gearboxes";
  const { payout, parts: multiplier } = gang.terms;
  const pct = n => Math.round(Math.abs(n - 1) * 100) + "%";
  let perk = pct(payout) + " more career prize money";
  let cost = pct(multiplier) + " extra for " + parts;
  if (payout < 1) {
    cost = pct(payout) + " less career prize money";
    perk = gang.id === "ferry"
      ? claimed ? "R33 GT-R collected · one per career" : "Free R33 GT-R for 8 different event wins"
      : pct(multiplier) + " off " + parts;
  }
  add(parent, "p", perk, "gang-plus");
  add(parent, "p", cost, "gang-minus");
}
function message(parent, speaker, text, own = false) {
  const note = add(parent, "div", "", own ? "gang-msg gang-own" : "gang-msg");
  add(note, "strong", speaker);
  add(note, "p", text);
}

export function crewStoryScreen(host, ctx, options = {}) {
  const { city } = ctx;
  const root = add(host, "section", "", "ct-page gangs");
  root.setAttribute("aria-label", "Underground racing gangs");
  let serial = 0;
  function reset(title, tag, gang) {
    serial++;
    root.replaceChildren();
    host.scrollTop = 0;
    root.dataset.gang = gang?.id ?? "";
    add(root, "div", tag, "gang-tag");
    const heading = add(root, "h1", title);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  function action(parent, label, fn, cls = "") {
    const page = serial;
    const button = add(parent, "button", label, cls);
    button.type = "button";
    button.addEventListener("click", () => { if (page === serial) fn(); });
    return button;
  }
  function close(label) {
    if (options.onClose) action(root, label, options.onClose, "gang-return");
  }
  function status(parent) {
    const notice = add(parent, "p", "", "gang-status");
    notice.setAttribute("role", "status");
    return notice;
  }
  function contractNote() {
    const left = remaining(city);
    return left
      ? "Race " + left + " more time" + (left === 1 ? "" : "s") + " in Career to switch gangs or leave. Losses count."
      : "Each deal lasts at least 3 career races. Switch later and keep your progress with each gang.";
  }
  function board() {
    const current = active(city);
    reset(current ? "Compare gangs" : "Choose your gang", "Orchard Row   /   Midnight grid");
    add(root, "p", "Kling sold the same grid slot to three gangs. They all want you in the driver’s seat.", "gang-intro");
    const list = add(root, "div", "", "gang-list");
    for (const gang of crews) {
      const card = add(list, "article", "", "gang-card");
      card.dataset.gang = gang.id;
      const head = identity(card, gang);
      const signed = current === gang;
      const btn = action(head, signed ? "My gang" : "Offer ›",
        () => signed ? thread() : offer(gang), "gang-view");
      btn.setAttribute("aria-label", (signed ? "Open " : "View offer from ") + gang.terms.name);
      terms(card, gang, city.gangs?.skyline);
    }
    add(root, "p", contractNote(), "gang-footnote");
    if (current) {
      action(root, "Back to " + current.terms.name, () => thread(), "gang-cta");
      action(root, "Go independent", () => offer(null)).disabled = !!remaining(city);
    } else close("Stay independent · Back to career");
  }
  function offer(gang) {
    const current = active(city);
    reset(gang?.terms.name ?? "Go independent", gang ? gang.turf + "   /   Offer" : "End your deal", gang);
    if (gang) {
      message(root, gang.lead, (gang.id === "switchyard" && city.crewStory?.claims?.patch === "join"
        ? "You’ve still got your old patch, yeah? " : "") + gang.pitch);
      const card = add(root, "article", "", "gang-card");
      terms(card, gang, city.gangs?.skyline);
      const won = progress(city, gang).wins.length;
      if (won) add(card, "small", won + " different events won for this gang");
    }
    if (current) add(root, "p", "Leaving " + current.terms.name + " ends their deal immediately. Your wins and rewards stay yours.", "gang-intro");
    if (gang) add(root, "p", contractNote(), "gang-footnote");
    const notice = status(root);
    const label = gang ? "Join " + gang.terms.name : "Leave " + current.terms.name;
    action(root, label, () => {
      if (!switchCrew(ctx, gang?.id ?? null)) {
        notice.textContent = "Couldn’t save the change. Your previous deal is still in place.";
        return;
      }
      if (gang) thread("You’re racing for " + gang.terms.name + ".");
      else board();
    }, "gang-cta").disabled = !!remaining(city);
    action(root, "Back to offers", board);
  }
  function prize(parent) {
    const card = add(parent, "article", "", "gang-card gang-prize");
    add(card, "h2", "Nissan Skyline GT-R");
    const full = !ctx.space() && count(city.business?.parking) >= 10;
    add(card, "p", full ? "Your prize is reserved. Free up a bay in the workshop to collect it."
      : "R33 · 280 hp · One per career. We’ll cover a parking space if you need one.");
    const notice = status(card);
    action(card, "Collect free Skyline", () => {
      if (claimSkyline(ctx)) thread("Night Ferry R33 added to Cars → My builds.");
      else notice.textContent = "Couldn’t save the delivery. Your Skyline is still reserved.";
    }, "gang-cta").disabled = full;
    if (full) action(card, "Open workshop", () => ctx.go("workshop"));
  }
  function thread(feedback) {
    const gang = active(city);
    if (!gang) return board();
    const p = progress(city, gang);
    const won = p.wins.length;
    const visible = unlocked(p).reverse();
    reset(gang.terms.name, gang.turf + "   /   Gang chat", gang);
    const panel = add(root, "article", "", "gang-card");
    const next = chapters.find(n => n > won);
    const chasingCar = gang.id === "ferry" && !city.gangs.skyline && won < prizeTarget;
    const target = chasingCar ? prizeTarget : replyDue(p) ? null : next;
    const goal = chasingCar ? "Skyline GT-R" : replyDue(p) ? "Reply needed" : next ? "Next message" : "Story complete";
    const text = target ? won + " / " + target : won + " wins";
    const info = add(panel, "div", "", "gang-progress");
    add(info, "strong", goal);
    add(info, "b", text);
    if (target) {
      const bar = add(panel, "progress");
      bar.max = target;
      bar.value = won;
      bar.setAttribute("aria-label", goal);
      add(panel, "small", "Win different career events. Repeats for this gang count once.");
    }
    terms(panel, gang, city.gangs.skyline);
    if (feedback) status(root).textContent = feedback;
    if (carDue(city, gang, p)) prize(root);
    function entry(parent, n) {
      const [author, text] = gang.messages[n];
      add(parent, "div", n ? "Win " + String(n).padStart(2, "0") : "Joined", "gang-label");
      message(parent, author, Array.isArray(text) ? text[p.reply] : text);
      if (n !== 3) return;
      if (p.reply !== null) message(parent, "You", gang.replies[p.reply], true);
      else {
        const notice = status(parent);
        for (const [index, response] of gang.replies.entries()) action(parent, response, () => {
          if (replyToCrew(ctx, gang.id, index)) thread();
          else notice.textContent = "Couldn’t save your reply. Try again.";
        }, "gang-reply");
      }
    }
    const earlier = [];
    for (const n of visible) {
      if (n === visible[0] || n > p.read) entry(root, n);
      else earlier.push(n);
    }
    if (earlier.length) {
      const archive = add(root, "details");
      add(archive, "summary", "Earlier messages (" + earlier.length + ")");
      for (const n of earlier) entry(archive, n);
    }
    if (visible[0] > p.read) commit(ctx, { [gang.id]: { ...p, read: visible[0] } });
    close("Back to career");
    action(root, "Compare gangs", board);
    add(root, "p", contractNote(), "gang-footnote");
  }

  if (active(city)) thread();
  else board();
  return () => { serial++; root.remove(); };
}
