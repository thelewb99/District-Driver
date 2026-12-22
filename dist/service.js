// Per-build maintenance. Fitted garage parts define the race handling.
import { serviceQuote, workOrder } from "./engineering.js";
import { forecast } from "./modes.js";
import { card } from "./roster.js";
import { conditions } from "./world.js";

const esc = text => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const pct = n => Math.round(n * 100) + "%";

function prediction(stats, event) {
  if (!event) return "";
  const f = forecast(stats, event);
  const { unit } = f;
  const places = unit === "s" ? 2 : unit === "mph" ? 1 : 0;
  const metric = unit === "s" ? "Race time" : unit === "mph" ? "Trap speed" : "Drift score";
  const value = f.estimate.toFixed(places);
  return `<div class="sv-forecast" aria-live="polite" aria-atomic="true">
    <div><small>${metric}</small><b>${value} ${unit}</b></div>
    <div><small>Win at full power</small><b>${pct(f.chance)}</b></div>
    <div><small>DNF risk</small><b>${pct(f.risk)}</b></div>
  </div>`;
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
  const root = document.createElement("section");
  root.className = "ct-service ct-page";
  host.replaceChildren(root);

  function render(receipt = "") {
    const stats = ctx.stats(id, event?.weather);
    const q = serviceQuote(ctx);
    const busy = !!ctx.city.business?.orders?.[id];
    const short = S.cash < q.price;
    const emergency = short && q.broken && !busy;
    const hint = busy ? "Your workshop order is still in progress." :
      emergency ? "A free patch restores broken parts to 25% so you can race again." :
      q.broken ? "Replace the broken parts before racing." :
      short ? "You can replace individual parts within your budget." :
      event?.fee && S.cash >= event.fee && S.cash - q.price < event.fee ?
        "A full service would leave you short of the " + money(event.fee) + " entry fee." : "";
    root.innerHTML = `<div class="sv-title">
      <div><div class="ct-tag">${stats.drive} · ${Math.round(stats.hp)} hp</div>
        <h2>${esc(stats.name)}</h2>
        ${event ? `<small>${esc(event.name)} · ${esc(conditions[event.weather] || "Dry")}</small>` : ""}
      </div><img alt="" src="${card(id)}">
    </div>
    <div class="sv-heading"><h3>Maintenance</h3><small>Garage parts set handling</small></div>
    ${prediction(stats, event)}
    ${hint ? `<p class="sv-hint">${hint}</p>` : ""}
    ${busy ? '<button class="secondary" data-workshop>Workshop →</button>' : ""}
    ${maintenance(ctx, q, stats, busy)}
    <div class="sv-actions">
      ${receipt ? `<span role="status">${esc(receipt)}</span>` : ""}
      <button class="secondary" data-return>${event ? "Back to race" : "Go back"}</button>
      ${emergency ? '<button class="primary" data-maintain="recovery" data-price="0">Free patch · 25%</button>'
        : q.price ? `<button class="primary" data-maintain="service" data-price="${q.price}" ${short || busy ? "disabled" : ""}>Full service · ${money(q.price)}</button>` : ""}
    </div>`;
  }
  root.onclick = ev => {
    const button = ev.target.closest("button");
    if (!button || !root.contains(button) || button.disabled || S.carId !== id) return;
    const data = button.dataset;
    if (button.hasAttribute("data-return")) return ctx.back();
    if (button.hasAttribute("data-workshop")) return ctx.go("workshop");
    if (data.maintain) {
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
