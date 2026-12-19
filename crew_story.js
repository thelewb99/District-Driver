// SWITCHYARD is an optional side story over settled career results. It never
// changes a race result, a car, a championship gate, or an existing sponsor.
const stories = [
  {
    id: "invitation", title: "The light under Bay Nine",
    reason: "Win any one City Career event.", wins: 1, location: "Switchyard · Bay Nine",
    shots: [
      ["mara", "Mara Vale", "You know why I left the light on? Everyone looks at the winner. I look at what they do after the line.", "a fresh timing slip under an inspection lamp"],
      ["kit", "Kit Rowe", "Last month we had three cars. One seized, one sold, and the third is the chair you're sitting on.", "an empty lift and a gearbox on a pallet"],
      ["mara", "Mara Vale", "Switchyard isn't looking for a legend. We're looking for someone we can trust with the keys.", "a stamped bay key sliding across a workbench"],
    ],
    choices: [["accept", "Take the shakedown key", 0, "Run two more different city events. Let the results do the talking."]],
  },
  {
    id: "patch", title: "Earn your patch",
    reason: "Win three different City Career events.", wins: 3, location: "Switchyard · The weigh-in",
    shots: [
      ["kit", "Kit Rowe", "Three different starts. Three different problems. You didn't just find one race you could do in your sleep.", "three separate timing slips clipped to the board"],
      ["mara", "Mara Vale", "We used to scratch our name off the results. Not tonight. If you wear the patch, we stand behind what you do.", "a sewn SWITCHYARD patch next to a scratched team sign"],
    ],
    choices: [["join", "Join Switchyard", 300, "Crew membership recorded. The workshop covers £300 of your setup costs."]],
  },
  {
    id: "backing", title: "Terms, not favours",
    reason: "Win the first district championship.", wins: 3, crowns: [0], location: "Switchyard · The glass office",
    shots: [
      ["dev", "Dev Rao", "I saw the final. Money isn't a promise you will win. It buys the chance to find out what you do when you don't.", "warm desk light over the district trophy"],
      ["mara", "Mara Vale", "He wants a headline. Kit wants parts that will last. Same cheque either way. Which story are we selling?", "two proposal folders on a scratched metal desk"],
      ["dev", "Dev Rao", "The number won't change. The name we put on the door will.", "a pen laid between the two proposals"],
    ],
    choices: [
      ["workshop", "Back the workshop", 650, "Dev funds spares and test time. Switchyard keeps its focus on the garage."],
      ["showcase", "Back the showcase", 650, "Dev funds a public team build. Switchyard is ready to put its name on the results."],
    ],
  },
  {
    id: "turn", title: "A bill for the past",
    reason: "Win eight different City Career events.", wins: 8, crowns: [0], location: "Switchyard · Rain at the shutters",
    shots: [
      ["mara", "Mara Vale", "Before Switchyard, I put my name on a sponsor ledger I hadn't read. Every win bought another race and cost us another part of the team.", "wet reflections on the half-open garage shutter"],
      ["kit", "Kit Rowe", "Old backer says he'll clear the balance if we sell him the winning chassis. The one everyone here helped build.", "a courier envelope left against the team's spare wheel"],
      ["dev", "Dev Rao", "We can say no. But this time the choice, and the cost, go on the same page.", "the agreement unfolded beside the old ledger"],
    ],
    choices: [
      ["independent", "Keep the chassis", 0, "Switchyard keeps the build and refuses the old offer."],
      ["audit", "Challenge the ledger", 0, "Switchyard keeps the build and contests the balance openly."],
    ],
  },
  {
    id: "ledger", title: "The night shift fund",
    reason: "Win the first two district championships and twelve different events.", wins: 12, crowns: [0, 1], location: "Switchyard · The investor table",
    shots: [
      ["kit", "Kit Rowe", "I've put every hour, every receipt and every borrowed socket in this folder. If they want a story, that's ours.", "a row of worn tools beside the open accounts"],
      ["dev", "Dev Rao", "The Night Shift Fund signed off. Three local shops, no veto on the cars. They backed a crew, not a billboard.", "three shop stamps pressed into the funding sheet"],
      ["mara", "Mara Vale", "Turns out having nothing to hide is a decent negotiating position.", "a fresh team panel leaning against the wall"],
    ],
    choices: [["fund", "Accept the Night Shift Fund", 1100, "The second investor payment is yours. Existing sponsor deals stay in place."]],
  },
  {
    id: "final", title: "Leave the light on",
    reason: "Become City Champion.", wins: 12, crowns: [0, 1, 2, 3, 4, 5, 6, 7], location: "Switchyard · Daybreak",
    shots: [
      ["mara", "Mara Vale", "I used to think winning meant nobody could take anything else from you. Look around. That's not what we built.", "daylight reaching the bottom of the bay door"],
      ["dev", "Dev Rao", "There's a new kid standing by the shutter. Swears they only came to watch.", "a new timing slip tucked under the inspection lamp"],
      ["kit", "Kit Rowe", "Leave the light on, then.", "the Bay Nine light clicking on over a clean workbench"],
    ],
    choices: [["keys", "Open Bay Nine", 1800, "Crew finale complete. The city and Crown Tour remain open."]],
  },
].map((s) => Object.freeze({
  ...s, crowns: Object.freeze(s.crowns ?? []),
  shots: Object.freeze(s.shots.map(Object.freeze)),
  choices: Object.freeze(s.choices.map(Object.freeze)),
}));
export const crewChapters = Object.freeze(stories);

const regularEvent = /^d[0-7]-(?:[0-9]|1[01])$/;
const object = (value) => value && typeof value === "object" && !Array.isArray(value);
const owns = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
function chapterFor(id) {
  return stories.find((beat) => beat.id === id) ?? null;
}
export function crewStory(city) {
  const raw = city?.crewStory?.claims;
  const claims = {};
  if (object(raw)) {
    for (const beat of stories) {
      if (!owns(raw, beat.id)) break;
      const answer = raw[beat.id];
      if (!beat.choices.some(([id]) => id === answer)) break;
      claims[beat.id] = answer;
    }
  }
  return { v: 1, claims };
}
function unlocked(city, chapter) {
  const wins = Object.entries(object(city?.records) ? city.records : {}).reduce(
    (total, [id, r]) => total + (regularEvent.test(id) && Number.isSafeInteger(r?.wins) && r.wins > 0 ? 1 : 0), 0,
  );
  return wins >= chapter.wins && chapter.crowns.every((rank) => city?.bosses?.[rank] === true);
}
export function availableCrewChapter(city) {
  const { claims } = crewStory(city);
  const next = stories.find((beat) => !owns(claims, beat.id));
  return next && unlocked(city, next) ? next : null;
}
export function crewHistory(city) {
  const { claims } = crewStory(city);
  return stories.filter((beat) => owns(claims, beat.id)).map((beat) => ({
    id: beat.id, title: beat.title, choice: claims[beat.id],
  }));
}
// One synchronous commit using the caller's authoritative full-career save.
// Return false from save for a failed write; undefined is not success.
export function acceptCrewChapter(ctx, id, choiceId) {
  const city = ctx?.city, S = ctx?.S;
  if (!object(city) || !object(S) || typeof ctx.save !== "function") return null;
  const next = availableCrewChapter(city);
  if (!next || next.id !== id) return null;
  const choice = next.choices.find(([key]) => key === choiceId);
  if (!choice || !Number.isSafeInteger(S.cash) || S.cash < 0 || !Number.isSafeInteger(S.cash + choice[2])) return null;
  const priorStory = city.crewStory, hadStory = owns(city, "crewStory"), priorCash = S.cash;
  const priorEarned = city.earned, hadEarned = owns(city, "earned");
  const trackEarned = Number.isSafeInteger(priorEarned) && priorEarned >= 0
    && Number.isSafeInteger(priorEarned + choice[2]);
  const state = crewStory(city);
  state.claims[id] = choiceId;
  city.crewStory = state;
  S.cash += choice[2];
  if (trackEarned) city.earned = priorEarned + choice[2];
  try {
    if (ctx.save() !== true) throw new Error("Career save did not confirm the claim");
  } catch {
    if (hadStory) city.crewStory = priorStory;
    else delete city.crewStory;
    if (hadEarned) city.earned = priorEarned;
    else delete city.earned;
    S.cash = priorCash;
    return null;
  }
  return { id, choice: choiceId, coins: choice[2], note: choice[3] };
}
function linesFor(ctx, chapter) {
  const shots = chapter.shots.map((shot) => [...shot]);
  const { claims } = crewStory(ctx.city);
  if (chapter.id === "ledger" && claims.turn === "audit")
    shots[0][2] = "We got the receipts back. Turns out the old backer's balance couldn't even survive a calculator.";
  if (chapter.id === "final" && claims.backing === "showcase")
    shots[0][2] = "Remember when we put our name on the first public build and half the paint was still wet? Look at us now.";
  return shots;
}
function add(parent, tag, text = "", className = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  parent.append(el);
  return el;
}
const button = (p, label, action) => {
  const b = add(p, "button", label);
  b.type = "button";
  b.addEventListener("click", action);
  return b;
};
// Optional visual(plate, shot) may attach a local low-cost hero asset and return cleanup.
// The default key art is local and lazy; it never starts WebGL. Captions are always available.
const keyArt = Object.freeze({
  mara: "models/cards/crew-mara.webp",
  dev: "models/cards/crew-dev.webp",
});
function heroStill(plate, hero) {
  const local = keyArt[hero];
  if (!local) return;
  let src = "./" + local;
  if (typeof globalThis.revAsset === "function") {
    try { src = globalThis.revAsset(local); } catch { return; }
  }
  const image = add(plate, "img", "", "crew-hero");
  image.alt = "";
  image.decoding = "async";
  image.addEventListener("error", () => image.remove(), { once:true });
  image.src = src;
}
export function crewStoryScreen(host, ctx, options = {}) {
  const root = add(host, "section", "", "crew-story ct-page");
  root.setAttribute("aria-label", "Switchyard crew story");
  const history = crewHistory(ctx.city);
  const pending = availableCrewChapter(ctx.city);
  const id = options.id;
  const chapter = chapterFor(id);
  const replay = Boolean(chapter && history.some((row) => row.id === chapter.id));
  const playable = chapter && (replay || pending?.id === chapter.id);
  const go = typeof options.onOpen === "function" ? options.onOpen : undefined;
  const close = typeof options.onClose === "function" ? options.onClose : undefined;
  let cancelVisual, nestedDispose, timer = null, serial = 0, disposed = false;
  function clear() {
    clearTimeout(timer);
    if (typeof cancelVisual === "function") {
      try { cancelVisual(); } catch {}
    }
    cancelVisual = undefined;
    root.replaceChildren();
  }
  function heading(title, description) {
    add(root, "div", "SWITCHYARD // CREW FILE", "crew-eyebrow");
    const label = add(root, "h1", title);
    if (description) add(root, "p", description, "crew-summary");
    return label;
  }
  function open(id) {
    if (go) go(id);
    else {
      nestedDispose?.();
      clear();
      nestedDispose = crewStoryScreen(root, ctx, { ...options, id, onOpen: open });
    }
  }
  function chapters() {
    clear();
    heading("The Switchyard Files", "An independent crew with one working bay, no second chances and room for one more driver.");
    for (const beat of stories) {
      const done = history.some((row) => row.id === beat.id);
      const next = pending?.id === beat.id;
      const entry = add(root, "article", "", "crew-card");
      add(entry, "h2", beat.title);
      add(entry, "p", done ? "Completed · rewards already recorded" : beat.reason);
      if (done || next) button(entry, done ? "Replay scene" : "Open scene", () => open(beat.id));
    }
    if (close) button(root, "Back to career", close);
  }
  if (!playable) {
    chapters();
    return dispose;
  }
  const shots = linesFor(ctx, chapter);
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  function scene(index, focus = false) {
    if (disposed) return;
    clear();
    const generation = ++serial;
    const title = heading(chapter.title, chapter.location + " · " + (replay ? "Replay" : "Chapter " + (stories.indexOf(chapter) + 1)));
    const [hero, speaker, caption, stage] = shots[index];
    const plate = add(root, "div", "", "crew-plate");
    plate.dataset.hero = hero;
    // Treat the visual as decorative. The scene's language remains in the caption.
    plate.setAttribute("aria-hidden", "true");
    add(plate, "div", stage, "crew-stage");
    if (typeof options.visual === "function") {
      try { cancelVisual = options.visual(plate, { hero, speaker, chapter: chapter.id, index }); }
      catch { heroStill(plate, hero); }
    } else heroStill(plate, hero);
    const line = add(root, "div", "", "crew-dialogue");
    line.setAttribute("aria-live", "polite");
    add(line, "strong", speaker);
    add(line, "p", caption);
    const controls = add(root, "div", "", "crew-controls");
    const next = () => {
      if (disposed || generation !== serial) return;
      if (index + 1 === shots.length) ending();
      else scene(index + 1);
    };
    button(controls, index + 1 === shots.length ? "Continue" : "Next shot", next);
    button(controls, "Skip scene", ending);
    if (close) button(controls, "Back to career", close);
    if (!reduced && !replay && index + 1 < shots.length)
      timer = setTimeout(() => { if (!document.hidden) next(); }, Math.min(7800, 2600 + caption.length * 30));
    if (focus) { title.tabIndex = -1; title.focus(); }
  }
  function ending() {
    if (disposed) return;
    ++serial;
    clear();
    const title = heading(chapter.title, replay ? "Replay finished. No prizes claimed." : "Choose how to continue. Nothing is claimed until you confirm.");
    title.tabIndex = -1;
    title.focus();
    if (!replay) {
      const result = add(root, "p", "", "crew-result");
      result.role = "status";
      for (const [choice, label, coins, note] of chapter.choices) {
        const card = add(root, "article", "", "crew-card");
        add(card, "p", note);
        button(card, label + (coins ? " · +" + (ctx.money?.(coins) ?? "£" + coins) : ""), () => {
          const award = acceptCrewChapter(ctx, chapter.id, choice);
          if (!award) {
            result.textContent = "Could not save your choice. No money was added. Try again after checking your save.";
            return;
          }
          clear();
          heading("Choice saved", award.note);
          if (award.coins) add(root, "p", "+" + (ctx.money?.(award.coins) ?? "£" + award.coins) + " added to your balance.");
          button(root, "Back to crew files", () => open(undefined));
          if (close) button(root, "Back to career", close);
        });
      }
    }
    button(root, "Back to crew files", () => open(undefined));
    if (close) button(root, "Back to career", close);
  }
  function dispose() {
    disposed = true;
    ++serial;
    nestedDispose?.();
    nestedDispose = undefined;
    clear();
    root.remove();
  }
  scene(0, true);
  return dispose;
}
