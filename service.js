// Per-build maintenance and a non-mutating setup preview. Only paid work
// orders and Apply change the save. Returning redraws the event and its odds.
import { applySetup, serviceQuote, setupOptions, standardSetup, workOrder } from "./engineering.js";
import { forecast } from "./modes.js";
import { card } from "./roster.js";
import { conditions } from "./world.js";

const esc = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const sign = n => n > 0 ? "+" + n : String(n).replace("-", "−");
const pct = n => Math.round(n * 100) + "%";
const differs = (a, b) => Object.keys(standardSetup).some(key => a[key] !== b[key]);

function prediction(stats, event, draft) {
  if (!event) return "";
  const saved = forecast(stats, event);
  const preview = differs(stats.setup, draft);
  const f = preview ? forecast({ ...stats, setup: draft }, event) : saved;
  const { unit } = f;
  const places = unit === "s" ? 2 : unit === "mph" ? 1 : 0;
  const delta = +(f.estimate - saved.estimate).toFixed(places);
  const better = unit === "s" ? delta < 0 : delta > 0;
  const metric = unit === "s" ? "Race time" : unit === "mph" ? "Trap speed" : "Drift score";
  const value = f.estimate.toFixed(places);
  return `<div class="sv-forecast" aria-live="polite" aria-atomic="true">
    <div><small>${metric}</small><b>${value} ${unit}</b></div>
    <div><small>Win at full power</small><b>${pct(f.chance)}</b></div>
    <div><small>DNF risk</small><b>${pct(f.risk)}</b></div>
    ${preview ? `<span class="${!delta ? "" : better ? "good" : "bad"}">${delta ? sign(delta) + " " + unit : "No change in " + metric.toLowerCase()} vs saved setup</span>` : ""}
  </div>`;
}

const controls = {
  camber: ["Camber", "More negative camber helps in dry bends but costs launch grip and tyre life."],
  height: ["Ride height", "Lowering reduces drag. Extra clearance helps on rough roads and snow."],
  rear: ["Rear tyre width", "Wider rears help put power down in the dry but add drag and lose wet grip."],
  split: ["AWD power split", "Send more power forwards in the wet or rearwards for dry starts and drifts."],
};
function choice(key, value) {
  if (key === "split") return value + "/" + (100 - value);
  if (key === "camber") return sign(value) + "°";
  return value === 0 ? "Std" : sign(value);
}

function setupPanel(stats, draft, busy) {
  return Object.entries(controls).map(([key, [title, hint]]) => {
    if (key === "split" && stats.drive !== "AWD") return "";
    const units = key === "split" ? "Front / rear %" : key === "camber" ? "All wheels" :
      key === "height" ? "From fitted · mm" : "Per side · mm";
    if (key === "rear" && stats.drive === "FWD")
      hint = "The front wheels drive this car. Wider rears add drag and lose grip in the wet.";
    return `<section class="sv-adjust">
      <div class="ct-row"><strong>${title}</strong><small>${units}</small></div>
      <div class="sv-choices" role="group" aria-label="${title}">
        ${setupOptions[key].map(value => `<button data-setup="${key}" data-value="${value}" aria-pressed="${value === draft[key]}" ${busy ? "disabled" : ""}>${choice(key,value)}</button>`).join("")}
      </div>
      <p>${hint}</p>
    </section>`;
  }).join("") +
    `<div class="sv-reset"><small>Free adjustments stay with this car.</small>
       <button data-reset-setup ${busy || !differs(standardSetup,draft) ? "disabled" : ""}>Reset setup</button></div>`;
}

function maintenance(ctx, q, stats, busy) {
  const { S, money } = ctx;
  const catalog = ctx.catalog(S.carId);
  const fitted = key => catalog.find(row => row[0] === key)?.[3]?.[stats.mods[key] || 0];
  const detail = {
    engine: stats.swap ? stats.engine : fitted("engine"),
    clutch: fitted("clutch"),
    shafts: "Power delivery",
    radiator: "Cooling under load",
    oil: "Engine wear and reliability",
    filter: fitted("intake") || "Intake airflow",
  };
  const row = ({ key, label, condition, price }, wheel) => {
    const fluid = key === "oil" || key === "filter";
    const action = fluid ? "Change" : key === "engine" ? "Renew" : "Replace";
    const level = condition === 0 ? (fluid ? "Due" : wheel ? "Flat" : "Broken") :
      price ? Math.min(99.9, Math.max(.1, Math.round(condition * 10) / 10)) + "%" : "100%";
    const grade = condition < 35 ? "low" : condition < 70 ? "medium" : "good";
    return `<div class="sv-row ${grade}">
      <div class="sv-life">
        <div class="ct-row"><strong>${label}</strong><b>${level}</b></div>
        <div class="sv-track"><i style="width:${condition}%"></i></div>
        ${!wheel && detail[key] ? `<small>${esc(detail[key])}</small>` : ""}
      </div>
      ${price ? `<button data-maintain="${key}" data-price="${price}" aria-label="${action} ${label}${wheel ? " tyre" : ""} for ${money(price)}" ${busy || S.cash < price ? "disabled" : ""}>${action} · ${money(price)}</button>`
        : '<span class="sv-fresh">✓ Ready</span>'}
    </div>`;
  };
  return `<div class="sv-heading"><h3>Components</h3><small>Fitted upgrades stay</small></div>
    <div class="sv-parts">${q.parts.slice(0,6).map(p => row(p, false)).join("")}</div>
    <div class="sv-heading"><h3>Tyres</h3><small>${esc(fitted("tyres") || "Fitted set")}</small></div>
    <div class="sv-wheels">${q.parts.slice(6).map(p => row(p, true)).join("")}</div>
    <p>Prices cover wear on the fitted parts. Replacing one tyre leaves the other three unchanged.</p>`;
}

export function serviceScreen(host, ctx, event) {
  const { S, money } = ctx;
  const id = S.carId;
  let tab = "parts";
  const root = document.createElement("section");
  root.className = "ct-service ct-page";
  host.replaceChildren(root);
  let draft = ctx.stats().setup;

  function render(receipt = "") {
    const stats = ctx.stats(id, event?.weather);
    const q = serviceQuote(ctx);
    const busy = !!ctx.city.business?.orders?.[id];
    const short = S.cash < q.price;
    const emergency = short && q.broken && !busy;
    const setup = tab === "setup";
    const preview = setup && differs(draft, stats.setup);
    const hint = busy ? "Your workshop order is still in progress." :
      emergency ? "A free patch restores broken parts to 25% so you can race again." :
      q.broken ? "Replace the broken parts before racing." :
      !setup && short ? "You can replace individual parts within your budget." :
      !setup && event?.fee && S.cash >= event.fee && S.cash - q.price < event.fee ?
        "A full service would leave you short of the " + money(event.fee) + " entry fee." : "";
    const mode = setup ? draft : stats.setup;
    root.innerHTML = `<div class="sv-title">
      <div><div class="ct-tag">${stats.drive} · ${Math.round(stats.hp)} hp</div>
        <h2>${esc(stats.name)}</h2>
        ${event ? `<small>${esc(event.name)} · ${esc(conditions[event.weather] || "Dry")}</small>` : ""}
      </div><img alt="" src="${card(id)}">
    </div>
    <div class="sv-tabs">
      <button data-service-tab="parts" aria-pressed="${!setup}">Maintenance</button>
      <button data-service-tab="setup" aria-pressed="${setup}">Race setup${!setup && differs(draft,stats.setup) ? " •" : ""}</button>
    </div>
    ${prediction(stats, event, mode)}
    ${hint ? `<p class="sv-hint">${hint}</p>` : ""}
    ${busy ? '<button class="secondary" data-workshop>Workshop →</button>' : ""}
    ${setup ? setupPanel(stats, draft, busy) : maintenance(ctx, q, stats, busy)}
    <div class="sv-actions">
      ${receipt ? `<span role="status">${esc(receipt)}</span>` : ""}
      <button class="secondary" data-return>${preview ? "Cancel" : event ? "Back to race" : "Go back"}</button>
      ${setup ? `<button class="primary" data-apply-setup ${!preview || busy ? "disabled" : ""}>${preview ? "Apply setup" : "Setup saved"}</button>`
        : emergency ? '<button class="primary" data-maintain="recovery" data-price="0">Free patch · 25%</button>'
        : q.price ? `<button class="primary" data-maintain="service" data-price="${q.price}" ${short || busy ? "disabled" : ""}>Full service · ${money(q.price)}</button>` : ""}
    </div>`;
  }
  root.onclick = ev => {
    const button = ev.target.closest("button");
    if (!button || !root.contains(button) || button.disabled || S.carId !== id) return;
    const data = button.dataset;
    if (button.hasAttribute("data-return")) return ctx.back();
    if (button.hasAttribute("data-workshop")) return ctx.go("workshop");
    if (data.serviceTab) {
      tab = data.serviceTab;
      render();
      host.scrollTop = 0;
    } else if (data.setup || button.hasAttribute("data-reset-setup")) {
      const top = host.scrollTop;
      draft = data.setup ? { ...draft, [data.setup]: Number(data.value) } : { ...standardSetup };
      render();
      host.scrollTop = top;
      if (data.setup) root.querySelector(`[data-setup="${data.setup}"][data-value="${data.value}"]`)?.focus({ preventScroll:true });
    } else if (button.hasAttribute("data-apply-setup")) {
      if (applySetup(ctx, draft)) return ctx.back();
      render("Setup unavailable. Check the workshop.");
    } else if (data.maintain) {
      const key = data.maintain;
      const part = serviceQuote(ctx).parts.find(p => p.key === key);
      const ok = workOrder(ctx, key, Number(data.price));
      const text = key === "service" ? "Full service complete" : key === "recovery" ?
        "Emergency patch fitted" : part?.label + (key.length === 2 ? " tyre" : "") + " renewed";
      const top = host.scrollTop;
      render(ok ? text + " · " + money(Number(data.price)) : "Quote changed. Check your cash and workshop.");
      host.scrollTop = top;
    }
  };
  const refresh = () => render();
  host.addEventListener("resume-trade", refresh);
  render();
  return () => host.removeEventListener("resume-trade", refresh);
}
