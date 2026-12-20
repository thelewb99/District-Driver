// Keep old catalogue keys for saved builds and for previously published garage
// links. Only the active collection can be acquired in a new game.
export const retired = new Set([
  "c2",
  "crz",
  "clk",
  "406",
  "laguna",
  "rcz",
  "mgb",
  "xk8",
]);
export const starters = [
  "350z",
  "celica",
  "camaro",
  "mustang",
  "challenger",
  "e46",
  "tt",
  "escort",
  "mini",
];
const badges = {
  "350z": "350Z", celica: "Celica", camaro: "Z/28", mustang: "Mustang",
  challenger: "Challenger", e46: "330Ci", tt: "TT", escort: "XR3i", mini: "Cooper S",
};

export const card = id => "./models/cards/" + id + ".webp?v=26";
const digits = value => value.toLocaleString("en-GB");

export function starterScreen({chosen, getCar, flags, drivetrain, icon, count, showroomOnly}) {
  const [id, country, name, generation, power] = getCar(chosen);
  const index = starters.indexOf(id);
  const spec = drivetrain(id, power);
  const neighbour = offset => starters[(index + offset + starters.length) % starters.length];
  const stats = [
    ["Power", power + " hp"],
    ["Race weight", digits(Math.round(spec.mass)) + " kg"],
    ["Drive", spec.axle],
    ["Gearbox", spec.ratios.length + "-speed"],
    ["Power / tonne", Math.round(power * 1000 / spec.mass) + " hp/t"],
    ["Redline", digits(spec.spec.limit) + " rpm"],
  ];
  return `<section class="sport-start" aria-roledescription="carousel" aria-label="Starter cars">
    <div class="st-heading">
      <h1>${showroomOnly ? "Starter showroom" : "Choose your starter"}</h1>
      <span class="st-count"><b>${String(index+1).padStart(2,"0")}</b> / ${String(starters.length).padStart(2,"0")}</span>
    </div>
    <p>${showroomOnly ? "Try any build with £150,000. Your save stays untouched." : "Your first car is free. Keep £1,800 for upgrades."}</p>
    <section class="st-main" aria-roledescription="slide" aria-label="${name}, ${index+1} of ${starters.length}">
      <div class="st-art">
        <span class="st-art-code" aria-hidden="true">${badges[id]}</span>
        <div class="st-track">
          <img class="st-peek st-prev" src="${card(neighbour(-1))}" alt="" draggable="false">
          <div data-card="${id}" class="st-render" role="img" aria-label="${name}"></div>
          <img class="st-peek st-next" src="${card(neighbour(1))}" alt="" draggable="false">
        </div>
        <button class="st-arrow" data-stepcar="-1" aria-label="Previous car">‹</button>
        <button class="st-arrow" data-stepcar="1" aria-label="Next car">›</button>
      </div>
      <div class="st-spec" aria-live="polite" aria-atomic="true">
        <div class="st-caption"><span>${flags[country]} &nbsp;${generation}</span><small>${spec.spec.label}</small></div>
        <h2>${name}</h2>
        <dl class="st-facts">${stats.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      </div>
    </section>
    <div class="st-line" role="group" aria-label="Choose a sports car">${starters.map(k=>
      `<button class="st-model" data-choice="${k}" aria-pressed="${k===id}" aria-label="${getCar(k)[2]}">
        <img src="${card(k)}" alt="" draggable="false"><b>${badges[k]}</b></button>`).join("")}</div>
    <div class="st-actions">${showroomOnly
      ? `<button class="secondary" data-careerhome="1">Career</button><button class="primary" data-demo="${id}">Test drive ${icon("next")}</button>`
      : `<button class="secondary" data-demo="${id}">Test drive</button><button class="primary" data-starter="${id}">Choose free ${icon("next")}</button>`}</div>
    <button class="st-dealer" data-browse="dealer">View all ${count} cars ${icon("next")}</button>
  </section>`;
}

// Only the active card owns a canvas. The adjacent stock renders follow the
// finger during a drag, without constructing an extra pair of WebGL scenes.
export function bindCarousel(root, choose) {
  const art = root.querySelector(".st-art");
  const track = root.querySelector(".st-track");
  const rail = root.querySelector(".st-line");
  const selected = rail.querySelector('[aria-pressed="true"]');
  rail.scrollLeft = selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2;
  let drag;
  art.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest("button")) return;
    drag = {pointer:e.pointerId, x:e.clientX, y:e.clientY};
    art.setPointerCapture(e.pointerId);
    track.style.transition = "none";
  };
  art.onpointermove = e => {
    if (e.pointerId !== drag?.pointer) return;
    const dx = e.clientX-drag.x;
    if (Math.abs(dx) > Math.abs(e.clientY-drag.y))
      track.style.transform = "translateX("+dx+"px)";
  };
  function release(e) {
    if (e.pointerId !== drag?.pointer) return;
    const dx = drag.x-e.clientX, dy = drag.y-e.clientY;
    drag = null;
    if (e.type === "pointerup" && Math.abs(dx)>34 && Math.abs(dx)>Math.abs(dy)*1.2)
      choose(Math.sign(dx));
    else {
      track.style.transition = "";
      track.style.transform = "";
    }
  }
  art.onpointerup = art.onpointercancel = art.onlostpointercapture = release;
}
