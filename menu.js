import { suspensionDrop } from "./custom.js";
import { spoilerKind } from "./aero.js";
import { systems, systemFor } from "./exhaust.js";
import { headers, headerFor } from "./headers.js";
import { listenControls, stopListening } from "./listen.js";
import { partOffers, sellPart } from "./career.js";
// S.wins belongs to Drag. Career tracks wins independently, including
// repeats. Keep both ledgers untouched when presenting the total.
const winCount = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
export const garageWins = s => winCount(s.wins) + winCount(s.city?.wins);

// Both game entries share touch controls and may load them offline.
// The image viewer, the editor and the parts receipt resize independently.
const d = {
  map: "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15",
  phone: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 5h4M11 19h2",
  garage: "M3 21V7l9-4 9 4v14M7 21V10h10v11M7 14h10M7 18h10",
  dealer: "M3 17V11l2-1 2-5h10l2 5 2 1v6H3Zm2 0v2m14-2v2M5 10h14M6 13h2m8 0h2",
  opponents:
    "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2q0 4 4 4m10-6h4v2q0 4-4 4m-5 4v5m-5 1h10",
  profile: "M3 20h18M5 16V9h3v7m3 0V4h3v12m3 0v-5h3v5",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  race: "M5 21V3l15 1v11L5 14m5-10v10m5-10v10M5 9l15 .5",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  shrink: "M9 4v5H4m11-5v5h5m0 6h-5v5M9 20v-5H4",
  close: "M5 5l14 14m0-14L5 19",
  parts: "M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z",
  check: "M4 12l5 5L20 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  next: "M9 5l7 7-7 7",
  info: "M12 11v6m0-10v.4m0-5a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 1 1 0-19.2",
  moon: "M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z",
  tone: "M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4",
  sun: "M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
};
export const icon = (k) =>
  `<svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d[k]}"/></svg>`;
const $ = (s) => document.querySelector(s);
const square = (attr, k, label) =>
  `<button class="square" ${attr} aria-label="${label}">${icon(k)}</button>`;
function sheet(id, title, body) {
  return `<dialog class="ddSheet" id="${id}" aria-label="${title}"><header><h2>${title}</h2>${square("data-dismiss", "close", "Close")}</header>${body}</dialog>`;
}
// Explain what a choice changes on the car. Timing and mass deltas are
// measured against the current build, including a return to factory parts.
function bodyFit(id, key, value, fitted) {
  if (key === "spoiler") return {
    ducktail: "Follows the boot edge",
    lip: "Low boot lip",
    roof: "Follows the roof edge",
    wing: "Raised on twin supports",
    gt: "Uprights and endplates",
    swan: "Top-mounted blade",
    flap: "Uses the GT-R wing mounts",
    factory: "Original rear profile",
    none: "Removes the rear wing",
  }[spoilerKind(id, value)];
  if (key === "front" && fitted.splitter) return "Keeps your fitted splitter";
  if (key === "rear" && fitted.diffuser) return "Keeps your fitted diffuser";
  if (key === "splitter" && fitted.front)
    return value ? "Replaces the lower lip" : "Bumper edge only";
  if (key === "diffuser" && fitted.rear)
    return value ? "Replaces the lower trim" : "Bumper trim only";
  if (key === "exhaust" && fitted.system)
    return value ? "Replaces the system tips" : "Use the system tips";
}
function effect(key, index, current, id) {
  const diff = index - current;
  const signed = (value) =>
    (value > 0 ? "+" : "") + Math.round(value * 10) / 10;
  if (key === "wheels") {
    const kg = Math.min(current, 10) * 0.8 - Math.min(index, 10) * 0.8;
    return kg ? signed(kg) + " kg vs fitted" : "Same weight as fitted";
  }
  if (key === "gearbox" || key === "clutch")
    return signed(-diff * (key === "gearbox" ? 30 : 18)) + " ms per shift" +
      (key === "gearbox" && index >= 5 ? " · Pro overdrive" : "");
  if (key === "suspension")
    return Math.round(suspensionDrop(id, index)) + " mm below stock";
  if (key === "rimSize") return signed(diff * 3) + " kg vs fitted";
  if (key === "nitrous") return signed(diff * 1.6) + " s at standard flow";
  if (key === "weight") return [0, 2.5, 7, 13][index] + "% off base weight";
  if (key === "fitment") return signed(diff * 16) + " mm track width";
  if (key === "finalDrive")
    return [
      "Factory gearing",
      "Longer gears",
      "Shorter gears",
      "Shortest gears",
    ][index];
  return {
    flameKit: "Automatic redline flames at C2 · 10% fuel per burst",
    brakes: "Stopping power",
    pads: "Braking under load",
    tyres: "Launch and corner grip",
    differential: "Traction under power",
    launch: "Standing start traction",
    fenders: "Arch width and wheel position",
    spoiler: "Downforce and drag",
    hood: "Bonnet profile and airflow",
    splitter: "Front downforce",
    diffuser: "Rear downforce",
    headlights: "Light colour",
    tint: "Window shade",
    mirrors: "Mirror housings",
    roof: "Roof finish",
    front: "Front profile",
    rear: "Rear profile",
    skirts: "Side profile",
    profile: "Tyre sidewall",
    camber: "Wheel angle",
    underglow: "Underbody lights",
  }[key];
}

function saleList(list, build, parts, stock, money, onSale) {
  const offers = partOffers(build, parts, stock);
  if (!offers.length) {
    list.innerHTML = `<div class="saleEmpty"><b>No parts to sell yet</b>
      <p>Buy an upgrade or earn a sponsor gift at C2. Factory parts stay with the car.</p></div>`;
    return;
  }
  list.innerHTML = `<div class="saleHeading"><b>Sell parts</b><span>60% of cost or gift value</span></div>
    <dialog class="ddSheet" id="partSale" aria-labelledby="saleTitle"></dialog>`;
  const dialog = list.querySelector("#partSale");
  for (const offer of offers) {
    const { id, name, category, gift, fitted, value, cost, replacement } = offer;
    const row = document.createElement("button");
    row.className = "choice";
    row.dataset.sellPart = id;
    row.innerHTML = `<div><b>${name}</b>
      <small>${gift ? "<span>Sponsor gift</span> · " : ""}${category} · ${fitted ? "Fitted" : "Spare"}</small></div>
      <strong>Sell ${money(value)}</strong>${icon("next")}`;
    row.onclick = () => {
      const basis = gift ? "Sponsor gift" : offer.paid ? "Price paid" : "Catalogue value";
      dialog.innerHTML = `<div class="kicker">${category} · ${fitted ? "Fitted" : "Spare"}</div>
        <h2 id="saleTitle">Sell ${name}?</h2>
        <p>${fitted ? "Free replacement · <b>" + replacement + "</b>" : "Your fitted setup stays the same."}
        <br>This removes the upgrade from your garage.</p>
        <div class="saleLine">${basis}<b>${money(cost)}</b></div>
        <div class="saleLine">You get 60%<strong>+${money(value)}</strong></div>
        <div class="saleLine">Balance after sale<b>${money(build.cash + value)}</b></div>
        <div class="saleActions"><button class="secondary" data-dismiss autofocus>Cancel</button>
        <button class="primary" data-confirm-sale>Sell ${money(value)}</button></div>`;
      dialog.querySelector("[data-confirm-sale]").onclick = () => {
        if (!dialog.open) return;
        dialog.close();
        if (sellPart(build, parts, stock, offer)) onSale(offer);
      };
      dialog.showModal();
    };
    list.append(row);
  }
}

const cabinColours = {
  seat: [
    ["Charcoal", "#35373e"], ["Ivory", "#efe1c4"], ["Saddle", "#ac6133"],
    ["Bordeaux", "#742136"], ["Crimson", "#ca2437"], ["Onyx", "#16171b"],
    ["Stone", "#a5a09a"], ["Midnight", "#254678"], ["Forest", "#215043"], ["Plum", "#69355c"],
  ],
  trim: [
    ["Silver", "#a7afb9"], ["Graphite", "#545760"], ["Obsidian", "#1b1b20"],
    ["Pearl", "#f3eee2"], ["Champagne", "#d7b98d"], ["Copper", "#b57246"],
    ["Scarlet", "#dc2530"], ["Amber", "#f2ab32"], ["Azure", "#2e7ecb"], ["Mint", "#29bfb0"],
  ],
};

// Seat profiles and the two upholstery colours use the same preview, checkout
// and inventory handlers as the exterior shop. Never write the build here.
function interiorShop({ shop, list, S, parts, selected, preview, money, partCost }) {
  const sections = { seats: "Seats", seat: "Seat colour", trim: "Trim colour" };
  const active = Object.hasOwn(sections, selected) ? selected : "seats";
  const picker = document.createElement("div");
  picker.className = "cabinPicker";
  picker.innerHTML = Object.entries(sections).map(([key, label]) =>
    `<button data-part="${key}" aria-pressed="${key === active}">${label}</button>`,
  ).join("");
  shop.append(picker);
  const action = document.createElement("div");
  if (active === "seats") {
    const row = parts.find(p => p[0] === "seats");
    const notes = ["Original front seats", "Bolsters and contrast stitching", "Fixed shell with harness slots"];
    const current = S.parts.seats;
    list.innerHTML = row[3].map((label, i) => {
      const fitted = i === current;
      const choice = preview?.value === i;
      const tag = fitted ? "Fitted" : S.owned.seats.includes(i) ? "Owned" : money(partCost(row, i));
      return `<button class="choice${choice ? " selected" : ""}"
        ${fitted ? "data-cancel" : 'data-preview="seats:' + i + '"'}
        aria-pressed="${preview ? choice : fitted}">
        <div><b>${label}</b><small>${notes[i]}</small></div>
        <strong>${tag}</strong>${icon(fitted ? "check" : "next")}</button>`;
    }).join("");
    if (preview?.type !== "part" || preview.key !== "seats") return null;
    const i = preview.value;
    const cost = S.owned.seats.includes(i) ? 0 : partCost(row, i);
    action.innerHTML = `<div><b>${row[3][i]}</b><small>Front seats</small></div>
      <button class="buy" data-buy="seats:${i}" ${i === current ? "disabled" : ""}>
        ${i === current ? "Fitted" : cost ? "Fit · " + money(cost) : "Fit free"}</button>`;
    return action;
  }
  const palette = cabinColours[active];
  const colour = preview?.value ?? S.paint[active];
  const price = hex => S.paintOwned.includes(active + hex) || S.paint[active] === hex ? 0 : 60;
  const name = palette.find(([, hex]) => hex === colour)?.[0] || colour || "Factory";
  list.innerHTML = `<div class="cabinPalette">
    <div class="cabinCaption"><b>${name}</b><small>${money(60)} per new colour</small></div>
    <div class="swatches">${palette.map(([label, hex]) => {
      const state = hex === S.paint[active] ? "Fitted" : price(hex) ? money(60) : "Owned";
      return `<button data-color="${hex}" aria-label="${label} · ${state}" title="${label} · ${state}"
        aria-pressed="${hex === colour}" class="swatch${hex === colour ? " active" : ""}"
        style="background-color:${hex}">${price(hex) ? "" : icon("check")}</button>`;
    }).join("")}</div>
    <div class="cabinTools">
      <label>Custom colour<input id="customcolor" type="color" value="${colour || palette[0][1]}"></label>
      <button data-action="paintreset">Reset colour</button>
    </div>
  </div>`;
  if (preview?.type !== "paint" || preview.key !== active) return null;
  const fitted = S.paint[active] === colour;
  action.innerHTML = `<div><b>${name}</b><small>${sections[active]}</small></div>
    <button class="buy" data-action="paintbuy" ${fitted ? "disabled" : ""}>
      ${fitted ? "Fitted" : price(colour) ? "Apply · " + money(price(colour)) : "Apply free"}</button>`;
  return action;
}

function unlockNote(target, reason) {
  const note = document.createElement("small");
  note.className = "partGate";
  note.textContent = reason;
  target.append(note);
}

export function polish({
  tab,
  S,
  sub,
  selected,
  activeMods,
  paintSelected,
  preview,
  expanded,
  inspect,
  compare,
  mode,
  prev,
  parts,
  kits,
  money,
  horsepower,
  kitPrice,
  partCost,
  shopLock = () => "",
  kitLock = () => "",
  crew,
  materials,
  matCost,
  projected,
  stockBuild,
  onSale,
}) {
  const audioShop = tab === "garage" && sub === "performance" &&
    (selected === "system" || selected === "manifold");
  const headerShop = audioShop && selected === "manifold";
  // A purchase or cancelling a preview finishes playback. A/B and other
  // choices keep the same audio session while the visual shop is rebuilt.
  const audition = prev?.dataset.audition === "1";
  if (!audioShop || expanded || (!preview && !audition)) stopListening();
  const top = $("#app>.top");
  if (tab !== "race")
    top.insertAdjacentHTML(
      "beforeend",
      square('data-settings="open"', "settings", "Settings"),
    );
  if ($("#testcar")) {
    const wrapper = document.createElement("label");
    wrapper.className = "switchTest";
    wrapper.innerHTML = icon("dealer");
    wrapper.append($("#testcar"));
    top.insertBefore(wrapper, top.lastChild);
  }
  const tabs = $(".tabs");
  if (tabs)
    for (const b of tabs.querySelectorAll("button")) {
      b.insertAdjacentHTML("afterbegin", icon(b.dataset.tab));
      if (b.classList.contains("active"))
        b.setAttribute("aria-current", "page");
    }
  if (tab !== "garage") return;
  // Unsaved test drives have no navigation bar or Drag tab.
  if (!preview && !expanded && top.querySelector("[data-exit]"))
    top.querySelector("[data-exit]").insertAdjacentHTML(
      "beforebegin", square('data-action="race"', "race", "Race test car"),
    );
  const garage = $(".garage"),
    shop = $(".shop"),
    stage = $(".showcase");
  if (expanded) garage.classList.add("expanded");
  const currentPower = parseInt($(".stats b").textContent);
  const modCount = $(".stats").children[1].querySelector("b").textContent;
  const title = $(".model h2").textContent,
    hp = $(".stats b").textContent;
  const wins = garageWins(S);
  let details =
    $(".model small").outerHTML +
    $(".stats").outerHTML +
    (S.city ? `<p class="winBreakdown">Career · ${winCount(S.city.wins)} <span>Drag · ${winCount(S.wins)}</span></p>` : "") +
    $(".fitted").outerHTML +
    $(".credit").outerHTML;
  const invited = $("#app>.invite");
  if (expanded) {
    top.inert = true;
    if (tabs) tabs.inert = true;
  }
  const entry = invited
    ? `<button class="meetBadge" data-meet="join">C2 meet →</button>`
    : "";
  if (invited)
    details += `<div class="meetInvitation">${invited.querySelector("p").outerHTML}<button class="secondary" data-meet="skip">Skip this meet</button></div>`;
  invited?.remove();
  stage.insertAdjacentHTML(
    "afterbegin",
    `<div class="carTitle">
 <button class="specButton" data-sheet="specSheet" aria-label="Vehicle details and fitted parts"><b>${title} ${icon("info")}</b><small>${!compare && preview && projected !== currentPower ? `${hp} → <em>${projected} hp</em>` : hp} &nbsp;·&nbsp; ${modCount} mod${modCount === "1" ? "" : "s"} &nbsp;·&nbsp; ${wins} win${wins === 1 ? "" : "s"}</small></button>
 <button type="button" class="fr-open" data-friends aria-label="Friends · Private C2 meet"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 4a4 4 0 0 1 0 7m2 3q4 1 4 6"/></svg>Friends</button>
 ${entry}${square("data-expand", expanded ? "shrink" : "expand", expanded ? "Exit full screen" : "Full screen")}</div>`,
  );
  if (preview) {
    const caption = $(".specButton small");
    caption.setAttribute("aria-live", "polite");
    const prediction = caption.querySelector("em");
    caption.textContent = hp;
    if (prediction) caption.append(" → ", prediction);
    const status = document.createElement("span");
    status.className = "viewState";
    status.textContent = compare ? "Fitted" : "Preview";
    caption.append(status);
    if (compare && preview.type === "part" && $(".inspectbar")) {
      const fitted = parts.find((p) => p[0] === selected);
      $(".inspectbar b").textContent = fitted[3][S.parts[selected]];
      $(".inspectbar small").textContent = "Fitted · " + fitted[1];
    }
  }
  $(".visual").insertAdjacentHTML(
    "beforeend",
    sheet("specSheet", title, details),
  );
  for (const el of [
    $(".model"),
    $(".visual .stats"),
    $(".showcase .credit"),
    $(".orbitHint"),
    $(".shop .fitted"),
    $(".shop .spread"),
  ])
    el?.remove();
  if (expanded) {
    const views = $(".views");
    views.querySelector('[data-view="front"]').insertAdjacentHTML("beforebegin",
      '<button data-view="nose" aria-label="Straight front view">Front</button>');
    views.querySelector('[data-view="rear"]').insertAdjacentHTML("afterend",
      '<button data-view="tail" aria-label="Straight rear view">Rear</button>');
  }
  const light = $("[data-light]");
  light.setAttribute("aria-label", light.textContent.trim() + " lighting");
  light.innerHTML = icon(
    light.getAttribute("aria-pressed") === "true" ? "sun" : "moon",
  );
  if (!$(".inspecting") && $(".inspectbar")) {
    $(".views").append($("[data-inspect]"));
    $(".inspectbar").remove();
  }
  if (sub === "interior") {
    const views = $(".views");
    if (inspect) {
      views.classList.add("cabinView");
      views.replaceChildren(light);
      views.insertAdjacentHTML("afterbegin", "<span>Drag to rotate</span>");
    }
    views.insertAdjacentHTML("beforeend",
      `<button data-inspect="toggle">${inspect ? "Full car" : "Interior"}</button>`);
  }
  const cat = $(".category"),
    rail = $(".subtabs");
  rail.querySelectorAll("button").forEach(b => {
    b.textContent = { kits: "Kits", body: "Body", performance: "Tuning", interior: "Interior",
      paint: "Paint", sell: "Sell" }[b.dataset.sub] || b.textContent;
    b.setAttribute("aria-pressed", b.classList.contains("active"));
  });
  const list = document.createElement("div");
  list.className = "shopList";
  if (headerShop) list.classList.add("headerChoices");
  list.dataset.key = [S.carId, sub, selected, paintSelected, mode].join("-");
  // The shop is rebuilt for each tap. Once detached, a scroller reports
  // zero in Safari and Chrome, so capture its offset before the app redraws.
  if (prev?.dataset.key === list.dataset.key)
    list.dataset.offset = prev.dataset.offset || "0";
  if (!expanded) {
    const remember = () => { list.dataset.offset = String(list.scrollTop); };
    garage.addEventListener("click", remember, true);
    garage.addEventListener("change", remember, true);
  }
  const toast = $(".notice");
  toast.remove();
  while ((cat || rail).nextElementSibling)
    list.append((cat || rail).nextElementSibling);
  if (cat) {
    for (const el of cat.children) {
      el.setAttribute("aria-pressed", el.matches(".active"));
      el.querySelector("small")?.remove();
    }
    const grid = cat.innerHTML
      .replaceAll("data-part=", "data-pick=")
      .replaceAll("data-paintpart=", "data-pick=");
    const row = document.createElement("div");
    row.className = "categoryRow";
    row.append(cat);
    row.insertAdjacentHTML(
      "beforeend",
      square('data-sheet="allParts"', "parts", "All categories") +
        sheet(
          "allParts",
          "All categories",
          `<div class="allParts">${grid}</div>`,
        ),
    );
    shop.append(row);
  }
  let action = null, requirement = "";
  if (sub === "sell") {
    saleList(list, S, parts, stockBuild, money, onSale);
  } else if (sub === "interior") {
    action = interiorShop({ shop, list, S, parts, selected, preview, money, partCost });
  } else if (sub === "kits") {
    list.querySelector("p")?.remove();
    for (const b of list.querySelectorAll("[data-kit]")) {
      b.classList.toggle("active", preview?.value === +b.dataset.kit);
      const price = kitPrice(+b.dataset.kit);
      const reason = kitLock(+b.dataset.kit);
      if (reason) unlockNote(b, reason);
      b.insertAdjacentHTML(
        "beforeend",
        `<strong>${price ? money(price) : "Owned"}</strong>` + icon(reason ? "lock" : "next"),
      );
    }
    const option = list.querySelector(".option");
    option?.remove();
    if (!list.querySelector("[data-kit]")) {
      list.innerHTML = `<div class="saleEmpty"><b>No matching body kits</b>
        <p>Choose Body to see the individual options for this car.</p></div>`;
    }
    if (preview && option) {
      action = option;
      requirement = kitLock(preview.value);
      const name = action
        .querySelector("b")
        .textContent.replace(/ package$/, "");
      const note = action.querySelector("small");
      const ref = note.querySelector("a");
      const names = note.firstChild.textContent
        .split(" · ")
        .map((n) => n.trim())
        .filter(Boolean);
      const contents = names.map((n) => "<li>" + n + "</li>").join("");
      const kit = kits?.[preview.value];
      const description = kit?.[4] ? `<p class="kitSummary">${kit[1]}</p>` : "";
      if (ref && description) {
        ref.textContent = "View kit reference ↗";
        ref.classList.add("kitSource");
      }
      shop.insertAdjacentHTML(
        "beforeend",
        sheet(
          "packageList",
          name,
          description + '<ul class="kitContents">' +
            contents +
            "</ul>" +
            (ref?.outerHTML || ""),
        ),
      );
      const info = document.createElement("button");
      info.dataset.sheet = "packageList";
      info.className = "kitDetail";
      info.innerHTML =
        "<b>" +
        name +
        "</b><small>" +
        names.length +
        (names.length === 1 ? " part · Details" : " parts · Details") + "</small>";
      action.firstElementChild.replaceWith(info);
    }
  } else if (sub === "paint") {
    list.querySelectorAll("h3").forEach((x) => x.remove());
    const opts = list.querySelectorAll(".option");
    opts.forEach((x) => x.remove());
    if (preview) action = opts[preview.type === "paint" ? 0 : 1];
    if (mode === "finish") {
      list.querySelector(".swatches").remove();
      list.querySelector(".paintrow").remove();
    } else list.querySelector(".finishgrid").remove();
    const modes = document.createElement("div");
    modes.className = "paintModes";
    modes.innerHTML = [
      ["colour", "Colour"],
      ["finish", "Finish"],
    ]
      .map(
        ([k, l]) =>
          `<button data-mode="${k}" aria-pressed="${mode === k}" class="${mode === k ? "active" : ""}">${l}</button>`,
      )
      .join("");
    modes.append(list.querySelector('[data-action="paintreset"]'));
    modes.lastChild.textContent = "Reset panel";
    list.prepend(modes);
    if (action) {
      const paint = preview.type === "paint";
      const price = paint
        ? S.paintOwned.includes(paintSelected + preview.value) ||
          stockBuild.paint[paintSelected] === preview.value
          ? 0
          : 60
        : S.finishOwned.includes(paintSelected + ":" + preview.value)
          ? 0
          : matCost[materials.indexOf(preview.value)];
      const worn = paint
        ? S.paint[paintSelected] === preview.value
        : (S.finish[paintSelected] || "Gloss") === preview.value;
      const buy = action.querySelector("button");
      action.querySelector("b").textContent = preview.value;
      action.querySelector("small").textContent = paint ? "Colour" : "Finish";
      buy.textContent = worn
        ? "Fitted"
        : price
          ? "Fit · " + money(price)
          : "Fit free";
      buy.disabled = worn;
    }
  } else {
    list.querySelector("h3")?.remove();
    const p = parts.find((x) => x[0] === selected);
    const deal = partCost(p, 1) !== p[4][1];
    if (deal || selected === "compressor") {
      const note = document.createElement("div");
      note.className = "shopTerms";
      note.textContent = deal
        ? crew.name + " · " + Math.round(Math.abs(crew.parts - 1) * 100) +
          (crew.parts < 1 ? "% off" : "% markup") + " included"
        : "One setup at a time. Your tuning grades carry over to matching parts.";
      list.prepend(note);
    }
    if (selected === "flameKit") {
      const note = document.createElement("div");
      note.className = "shopTerms";
      note.textContent = "Enable the Flame kit switch at C2, then hold revs at redline. Each burst burns 10% of your tank. Refuel for £6 per burst before racing.";
      list.prepend(note);
    }
    const sourced = sub === "body" && kits?.some(kit => kit[4]);
    for (const [i, el] of [...list.querySelectorAll(".option")].entries()) {
      const choice = document.createElement("button");
      choice.className = "choice";
      const worn = i === S.parts[selected];
      const change =
        sub === "performance" || selected === "exhaust"
          ? Math.round(horsepower({ ...S.parts, [selected]: i, ...(selected === "system" ? {legacyPipe: undefined} : {}) })) - currentPower
          : 0;
      const info = el.querySelector("small");
      const partKit = sourced && kits.find(kit => kit[3] && kit[2][selected] === i);
      const fit = sourced ? null : bodyFit(S.carId, selected, i, S.parts);
      const impact = effect(selected, i, S.parts[selected], S.carId);
      if (partKit) {
        el.querySelector("b").textContent = partKit[0];
        info.textContent = p[1] + (worn ? " · On your car" : "");
      } else if (worn) info.textContent = "On your car";
      else if (fit) info.textContent = fit;
      else if (change)
        info.textContent = (change > 0 ? "+" : "") + change + " hp vs fitted";
      else if (info.textContent === "Factory fitment")
        info.textContent = "Return to stock";
      else info.textContent = impact || p[1];
      if (audioShop) {
        const part = (headerShop ? headerFor : systemFor)(S.carId, i, activeMods);
        info.textContent = part.section;
        if (worn && !headerShop) info.append(" · Fitted");
        else if (change) info.append(" · " + (change > 0 ? "+" : "") + change + " hp");
        if (headerShop) {
          const cue = document.createElement("small");
          cue.className = "headerNote";
          cue.innerHTML = icon("tone");
          cue.append(part.note);
          info.after(cue);
        }
      }
      choice.setAttribute(
        "aria-pressed",
        preview && !compare ? preview.value === i : worn,
      );
      if (worn) choice.dataset.cancel = "1";
      else choice.dataset.preview = selected + ":" + i;
      const reason = shopLock(selected, i);
      choice.innerHTML =
        el.firstChild.outerHTML +
        `<strong>${el.querySelector(".buy").textContent}</strong>${icon(worn ? "check" : reason ? "lock" : "next")}`;
      if (reason) unlockNote(choice.firstElementChild, reason);
      el.replaceWith(choice);
      if (preview?.value === i) {
        requirement = reason;
        choice.classList.add("selected");
        el.querySelector("[data-preview]")?.remove();
        const buy = el.querySelector(".buy");
        if (!worn)
          buy.textContent =
            buy.textContent === "Equip"
              ? "Fit free"
              : "Fit · " + buy.textContent;
        action = el;
      }
    }
  }
  if (audioShop) {
    const options = list.querySelector(".options");
    // Show model-specific options first without changing their stable save indices.
    const items = [...options.children];
    const rows = (headerShop ? headers : systems)(S.carId, activeMods);
    for (const item of items.slice(1).filter((_, i) => !rows[i + 1].source))
      options.append(item);
    // The garage advances by catalogue index, but the visible rows put
    // model-specific products first. Make the arrows follow that order.
    const order = [...options.children].map((item) => items.indexOf(item));
    const current = preview?.value ?? S.parts[selected];
    for (const arrow of stage.querySelectorAll("[data-cycle]")) {
      const step = Number(arrow.dataset.cycle);
      const next = (order.indexOf(current) + step + order.length) % order.length;
      arrow.addEventListener("click", () => {
        arrow.dataset.cycle = String(order[next] - current);
      });
    }
  }
  if (audioShop && !expanded) {
    // Pass the original click through render() using the outgoing list.
    // Merely opening the shop or returning to it never starts an engine.
    const auditionOnTap = (button) => {
      button.dataset.trymix = "";
      button.addEventListener("click", () => { list.dataset.audition = "1"; });
    };
    list.querySelectorAll(".choice").forEach(auditionOnTap);
    stage.querySelectorAll("[data-cycle]").forEach(auditionOnTap);
    const mods = { ...activeMods };
    const candidate = preview?.type === "part" && !compare;
    if (candidate) {
      mods[selected] = preview.value;
      if (selected === "system") delete mods.legacyPipe;
    }
    const system = systemFor(S.carId, mods.system, mods);
    const part = headerShop ? headerFor(S.carId, mods.manifold, mods) : system;
    const box = document.createElement("div");
    box.className = "ex-strip";
    const desc = document.createElement("div");
    const title = document.createElement("b");
    const source = document.createElement("span");
    source.className = "ex-source";
    source.textContent = candidate ? "Preview" : "Fitted";
    source.setAttribute("role", "status");
    title.append(source, headerShop ? part.name : part.note);
    const detail = document.createElement("small");
    if (part.source && !mods.swap) {
      const link = document.createElement("a");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.href = part.source;
      link.textContent = "Reference ↗";
      link.setAttribute("aria-label", part.name + " reference (opens in a new tab)");
      detail.append(link);
    } else if (headerShop && part.index) {
      detail.textContent = "Custom";
      detail.className = "ex-custom";
    }
    desc.append(title, detail);
    desc.className = "ex-desc";
    if (headerShop) {
      // Only the manifold changes during A/B. Keep the actual downstream
      // system in view even when the previewed row is scrolled offscreen.
      const paired = document.createElement("small");
      paired.className = "ex-paired";
      paired.textContent = "Rear exhaust · " + system.name;
      desc.classList.add("ex-header");
      desc.append(paired);
    } else if (!detail.childElementCount) {
      detail.textContent = mods.exhaust ? "Custom tips fitted" : mods.swap ? "Swap adaptation" : "Simulated sound";
    }
    box.append(desc, listenControls({ mods, id: S.carId, key: selected, audition }));
    shop.append(box);
  }
  if (action) {
    action.className = "fitActions";
    if (requirement) {
      const buy = action.querySelector(".buy");
      buy.disabled = true;
      buy.textContent = "Locked";
      buy.classList.add("lockedPart");
      const details = action.firstElementChild;
      if (sub !== "kits") details.querySelector("small")?.remove();
      unlockNote(details, requirement);
    }
    action.insertAdjacentHTML(
      "afterbegin",
      square("data-cancel", "close", "Cancel preview"),
    );
    // Only audio auditions need to alternate parts while the engine runs.
    if (compare) action.querySelector(".buy").disabled = true;
    if (audioShop && !expanded) {
      const ab = document.createElement("button");
      ab.className = "ex-compare";
      ab.dataset.compare = "";
      ab.setAttribute("aria-pressed", String(compare));
      ab.textContent = compare ? "Preview" : "Fitted";
      const label = parts.find(p => p[0] === selected)[3][compare ? preview.value : S.parts[selected]];
      ab.setAttribute("aria-label", (compare ? "Compare with preview " : "Compare with fitted ") + label);
      ab.dataset.trymix = "";
      ab.addEventListener("click", () => { list.dataset.audition = "1"; });
      action.lastElementChild.before(ab);
    }
  }
  shop.append(list);
  if (action) shop.append(action);
  if (
    toast.textContent &&
    (!preview || toast.textContent.startsWith("Not enough")) &&
    !toast.textContent.startsWith("All owned")
  ) {
    toast.className = "ddNotice";
    shop.append(toast);
  }
  const projectedValue = $(".specButton em");
  if (
    projectedValue &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const start = performance.now();
    function count(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 240));
      if (!projectedValue.isConnected) return;
      projectedValue.textContent =
        Math.round(projected + (currentPower - projected) * (1 - t) ** 3) +
        " hp";
      if (t < 1) requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  }
  // The career inserts the swap and dyno shortcuts after polish(). Measure the
  // final layout before paint or the selected row can hide under the footer.
  queueMicrotask(() => {
    if (!list.isConnected) return;
    if (list.dataset.offset) list.scrollTop = Number(list.dataset.offset);
    const marker = list.querySelector(
      ".choice.selected,.kitgrid .active,.finishgrid .active,.swatch.active",
    );
    if (preview && marker && list.clientHeight > 0) {
      const first = marker.getBoundingClientRect(),
        area = list.getBoundingClientRect();
      if (first.bottom > area.bottom || first.top < area.top)
        list.scrollTop +=
          first.top - area.top - (area.height - first.height) / 2;
    }
  });
  if (cat) {
    const item = cat.querySelector(".active");
    if (item) {
      // Keep both halves of the exhaust together if the two tabs fit.
      const fits = headerShop && item.offsetLeft + item.offsetWidth <= cat.clientWidth;
      cat.scrollLeft = fits ? 0 : item.offsetLeft - (cat.clientWidth - item.offsetWidth) / 2;
    }
  }
}
