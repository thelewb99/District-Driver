import { carButton } from "./carlisten.js";
import { repairStripBests } from "./career.js";
import { buildAppraisal, trade } from "./business.js";
// Keep one ready-to-drive build per model in the original save slots. Other
// chassis have an independent build, workshop history and timing records.
const record = (x) => x && typeof x === "object" && !Array.isArray(x);
const validNo = (n) => Number.isSafeInteger(n) && n > 0 && n < 1e9;
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const nickname = (value) =>
  typeof value === "string" ? value.trim().slice(0, 24) : "";

export function attachCollection(ctx) {
  const { city, S, vehicles } = ctx;
  const isModel = (id) => vehicles.some((v) => v[0] === id);
  const seen = new Set();
  S.stripBests ??= {};
  if (!validNo(city.nextSerial)) city.nextSerial = 1;
  function register(fleet) {
    if (!validNo(fleet.serial) || seen.has(fleet.serial)) {
      while (seen.has(city.nextSerial)) city.nextSerial++;
      fleet.serial = city.nextSerial++;
    }
    seen.add(fleet.serial);
    city.nextSerial = Math.max(fleet.serial + 1, city.nextSerial);
    if (fleet.nickname) fleet.nickname = nickname(fleet.nickname);
    return fleet.serial;
  }
  for (const id of Object.keys(S.builds)) {
    if (isModel(id)) register((city.fleet[id] ??= {}));
  }
  const parked = (city.parked = (
    Array.isArray(city.parked) ? city.parked : []
  ).filter((row) => {
    if (
      !record(row) ||
      !isModel(row.id) ||
      !record(S.builds[row.id]) ||
      !record(row.build)
    )
      return false;
    if (!record(row.fleet)) row.fleet = {};
    if (ctx.repairBuild) row.build = ctx.repairBuild(row.id, row.build, row.fleet);
    row.best = repairStripBests(row.best);
    register(row.fleet);
    return true;
  }));
  const primary = (id) => ({
    id,
    build: id === S.carId ? ctx.snapshot() : S.builds[id],
    fleet: city.fleet[id],
    best: S.stripBests[id] || {},
  });
  const place = (row) => {
    const { id, build, fleet, best } = row;
    S.builds[id] = build;
    city.fleet[id] = fleet;
    S.stripBests[id] = best;
  };
  const waiting = (id) => !!city.business?.orders?.[id];
  const countCars = () => Object.keys(S.builds).length + parked.length;
  const totalFor = (id) =>
    Number(!!S.builds[id]) + parked.filter((p) => p.id === id).length;
  const entries = () =>
    [...Object.keys(S.builds).filter(isModel).map(primary), ...parked]
      .map((row) => ({ ...row, serial: row.fleet.serial }))
      .sort((a, b) => a.serial - b.serial);

  // Park deliveries instead of changing the car under an active race, bid
  // settlement, or repair. The new record is returned for the caller to use.
  function deliver(id, build, fleet = {}) {
    if (!isModel(id) || ctx.retired?.has(id) || ctx.space() < 1) return null;
    register(fleet);
    const car = { id, build: build || ctx.newBuild(id), fleet, best: {} };
    if (S.builds[id]) parked.push(car);
    else place(car);
    return fleet;
  }
  function selectBuild(serial) {
    const i = parked.findIndex((p) => p.fleet.serial === serial);
    if (i < 0) {
      const id = Object.keys(S.builds).find(
        (id) => city.fleet[id]?.serial === serial,
      );
      if (!id) return false;
      ctx.equipCar(id);
      return true;
    }
    const next = parked[i],
      id = next.id;
    if (waiting(id)) return false;
    parked[i] = primary(id);
    place(next);
    ctx.equipCar(id, id === S.carId);
    return true;
  }
  function remove(id, serial) {
    if (!S.builds[id] || countCars() < 2) return false;
    // A numbered sale must never fall back to a different copy of the
    // model. Workshop orders stay attached to the primary chassis.
    if (serial != null && serial !== city.fleet[id].serial) {
      const i = parked.findIndex(p => p.id === id && p.fleet.serial === serial);
      if (i < 0) return false;
      parked.splice(i, 1);
      return true;
    }
    if (waiting(id) || (serial != null && id === S.carId)) return false;
    const i = parked.findIndex((p) => p.id === id);
    if (i >= 0) {
      place(parked.splice(i, 1)[0]);
      if (S.carId === id) ctx.equipCar(id, true);
      return true;
    }
    const other = Object.keys(S.builds).find((k) => k !== id && isModel(k));
    if (!other) return false;
    if (id === S.carId) ctx.equipCar(other);
    delete S.builds[id];
    delete city.fleet[id];
    S.stripBests[id] = {};
    return true;
  }
  Object.assign(ctx, {
    countCars,
    totalFor,
    entries,
    selectBuild,
    deliver,
    remove,
    add: (id, build) => !!deliver(id, build),
  });
}

export function collectionScreen(host, ctx) {
  const { S, city, getCar, money } = ctx;
  let sort = "active",
    filter = "";
  const num = (n) => "#" + String(n).padStart(2, "0");
  const label = (row) => esc(nickname(row.fleet.nickname) || getCar(row.id)[2]);
  const active = (row) => row.serial === city.fleet[S.carId].serial;
  const rows = () =>
    ctx.entries().map((row) => {
      const { id, build, fleet } = row;
      return {
        ...row,
        car: getCar(id),
        hp: ctx.buildStats(id, build, fleet).hp,
      };
    });
  let all = rows();
  const bySerial = new Map();
  const here = all.find(active);
  const paint = (row) =>
    /^#[0-9a-f]{6}$/i.test(row.build.paint?.body)
      ? row.build.paint.body
      : "#999";
  host.innerHTML = `<div class="ct-page coll">
    <div class="ct-row"><div class="ct-tag">PRIVATE COLLECTION</div><strong data-bays></strong></div>
    <div class="coll-feature">
      <div class="coll-stage"></div>
      <div class="coll-active"><span class="ct-tag">DRIVING · ${num(here.serial)}</span>
      <h2>${label(here)}</h2><p>${here.hp} hp · ${esc(here.car[2])}</p></div>
    </div>
    <div class="ct-grid"><button class="secondary" data-col="parking">Add parking</button>
    <button class="primary" data-col="dealer">Dealership →</button></div>
    <div class="coll-controls"><input type="search" aria-label="Search builds" placeholder="Find a build">
      <select aria-label="Sort cars"><option value="active">Driving first</option><option value="power">Power</option><option value="recent">Newest</option><option value="model">Model</option></select></div>
    <div class="coll-list"></div>
    </div>`;
  ctx.mount(host.querySelector(".coll-stage"));
  const list = host.querySelector(".coll-list");
  const input = host.querySelector("input"),
    select = host.querySelector("select");
  function draw() {
    bySerial.clear();
    for (const row of all) bySerial.set(row.serial, row);
    host.querySelector("[data-bays]").textContent = all.length + " / " + ctx.benefits().capacity + " bays";
    const hasRoom = ctx.space() > 0;
    const order = {
      active: (a, b) => Number(active(b)) - Number(active(a)),
      power: (a, b) => b.hp - a.hp,
      recent: (a, b) => b.serial - a.serial,
      model: (a, b) => a.car[2].localeCompare(b.car[2]),
    };
    list.innerHTML =
      all
        .filter((row) =>
          [row.car[2], nickname(row.fleet.nickname), num(row.serial)].some(
            (s) => s.toLowerCase().includes(filter),
          ),
        )
        .sort(order[sort])
        .map((row) => {
          const { id, serial, car, hp, fleet, best } = row;
          const primary = city.fleet[id].serial === serial;
          const repairing = city.business.orders?.[id] && !primary;
          const inService = city.business.orders?.[id] && primary;
          const engine =
            { k20: "K20", jz: "2JZ", ls: "LS3", s85: "S85" }[
              fleet.swap
            ] || "Original engine";
          const isHere = active(row);
          const price = isHere || inService ? null : buildAppraisal(ctx, row);
          const canBuy =
            Math.max(S.tier, city.unlocked * 2) >= car[6] &&
            hasRoom &&
            S.cash >= car[5];
          return `<article class="ct-card" data-chassis="${serial}">
          <div class="coll-name"><i style="background:${paint(row)}"></i><div><b>${label(row)}</b>
          <small>${num(serial)} · ${fleet.nickname ? esc(car[2]) + " · " : ""}${hp} hp${isHere ? " · Driving" : ""}</small></div>
          <button class="secondary coll-edit" data-col="name">Rename</button></div>
          <div class="coll-sound"><p>${fleet.used?.barn && !fleet.used.restored ? "Barn project · " : ""}${engine}${Number.isFinite(best?.quarter) ? " · ¼ mile " + best.quarter.toFixed(3) + " s" : ""}</p>
          </div>
          <div class="ct-grid"><button class="secondary" data-col="engine" ${repairing ? "disabled" : ""}>Engine swaps</button>
            <button class="primary" data-col="drive" ${repairing ? "disabled" : ""}>${isHere ? "Customise" : "Drive"}</button></div>
          ${repairing ? "<p>Finish the repair on the other car before switching.</p>" : ""}
          ${!isHere && inService ? "<p>Finish repairs on this build before selling.</p>" : ""}
          ${price === null ? "" : `<button class="secondary coll-sell" data-col="sell" data-price="${price}">Sell car · ${money(price)}</button>`}
          ${
            !ctx.retired?.has(id) &&
            primary &&
            Math.max(S.tier, city.unlocked * 2) >= car[6]
              ? `<button class="secondary coll-buy" data-col="new" ${canBuy ? "" : "disabled"}>Buy another · ${money(car[5])}${hasRoom ? "" : " · No space"}</button>`
              : ""
          }
          </article>`;
        })
        .join("") || '<p class="ct-muted">No matching cars.</p>';
    // Parked duplicates have their own swaps and exhausts. Resolve by
    // chassis serial, never by the model currently selected in the garage.
    for (const card of list.querySelectorAll("[data-chassis]")) {
      const {id, car, build, fleet, serial} =
        bySerial.get(Number(card.dataset.chassis));
      card.querySelector(".coll-sound").append(carButton(id, car[2] + " " + num(serial), {
        ...ctx.buildStats(id, build, fleet).mods,
      }));
    }
  }
  input.oninput = () => {
    filter = input.value.trim().toLowerCase();
    draw();
  };
  select.onchange = () => {
    sort = select.value;
    draw();
  };
  draw();
  const click = (event) => {
    const b = event.target.closest("button[data-col]");
    if (!b || b.disabled) return;
    const action = b.dataset.col;
    if (action === "dealer") return ctx.go("dealer");
    if (action === "parking") return ctx.go("workshop", "garage");
    const serial = Number(b.closest("[data-chassis]")?.dataset.chassis);
    const row = bySerial.get(serial);
    if (!row) return;
    if (action === "sell") {
      if (active(row)) return;
      const price = Number(b.dataset.price);
      const name = nickname(row.fleet.nickname);
      const car = row.car[2] + " " + num(serial) + (name ? " (“" + name + "”)" : "");
      if (!confirm("Sell " + car + " and all its parts for " + money(price) + "? This cannot be undone.")) return;
      const message = trade(ctx, "sell-build", { id: row.id, serial, price });
      all = rows();
      draw();
      ctx.badges?.();
      ctx.notify(message);
      return;
    }
    if (action === "name") {
      const name = prompt(
        "Name this build (24 characters). Leave empty to use the model name.",
        row.fleet.nickname || "",
      );
      if (name === null) return;
      row.fleet.nickname = nickname(name);
      ctx.save();
      host.querySelector(".coll-active h2").innerHTML = label(here);
      draw();
      return;
    }
    if (action === "new") {
      const cost = row.car[5];
      if (
        S.cash < cost ||
        !ctx.space() ||
        Math.max(S.tier, city.unlocked * 2) < row.car[6]
      )
        return;
      if (
        !confirm(
          "Buy a stock " +
            row.car[2] +
            " for " +
            money(cost) +
            "? Your current build stays in the garage.",
        )
      )
        return;
      const fresh = ctx.deliver(row.id);
      if (!fresh) return;
      S.cash -= cost;
      ctx.log(
        row.car[2] + " " + num(fresh.serial) + " delivered · " + money(cost),
      );
      ctx.save();
      ctx.go("collection", null, true);
      return;
    }
    if (!ctx.selectBuild(serial))
      return ctx.notify("Finish repairs before switching builds.");
    ctx.save();
    ctx.go(action === "engine" ? "swaps" : "garage");
  };
  const resume = () => {
    all = rows();
    draw();
  };
  host.addEventListener("click", click);
  host.addEventListener("resume-trade", resume);
  return () => {
    host.removeEventListener("click", click);
    host.removeEventListener("resume-trade", resume);
  };
}
