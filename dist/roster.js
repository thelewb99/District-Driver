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
]);
export const starters = [
  "350z",
  "celica",
  "camaro",
  "mustang",
  "challenger",
  "e46",
  "tt",
  "xk8",
  "mini",
];
const signature = {
  celica: [
    "High-revving four",
    "Light and eager to rev. Keep the engine near the top of the range between shifts.",
  ],
  challenger: [
    "American V6",
    "Strong mid-range pull makes it forgiving on a rolling start.",
  ],
  e46: [
    "Straight six",
    "A smooth power curve and rear-wheel drive suit clean, consistent runs.",
  ],
  xk8: [
    "Grand tourer",
    "The 4.0-litre V8 pulls from low revs. Use its long gears on the open road.",
  ],
  mini: [
    "Turbo four",
    "Light and quick to change direction. Ease into tight bends to protect the front tyres.",
  ],
  "350z": [
    "Naturally aspirated V6",
    "A broad power band makes this a forgiving first rear-wheel-drive car.",
  ],
  mustang: [
    "American V8",
    "Use the torque at low revs to get a jump on the opposition.",
  ],
  camaro: [
    "LS1 V8",
    "The broad torque curve makes it quick from a rolling start.",
  ],
  tt: [
    "Turbo four",
    "A compact chassis with strong mid-range pull for short sprints.",
  ],
};
export function starterScreen({
  chosen,
  getCar,
  flags,
  drivetrain,
  icon,
  count,
}) {
  const v = getCar(chosen),
    id = v[0],
    index = starters.indexOf(id);
  const spec = drivetrain(id, v[4]);
  const [label, desc] = signature[id] || [
    v[3],
    "Take a free test drive to try the stock setup and explore its upgrades.",
  ];
  return `<div class="sport-start">
    <div class="st-caption"><span>FIRST CAR</span><strong>${String(index + 1).padStart(2, "0")} / ${String(starters.length).padStart(2, "0")}</strong></div>
    <h1>Choose your car</h1>
    <p>One free car. £1,800 to make it yours.</p>
    <div class="st-line" role="group" aria-label="Choose a sports car">${starters
      .map((k) => {
        const row = getCar(k);
        return `<button class="st-model" data-choice="${k}" data-country="${row[1]}" aria-label="${row[2]}" aria-pressed="${k === id}"><span>${flags[row[1]]}</span><b>${{ r33: "GT-R", m3: "M3", alpine: "A110", corvette: "C6", vantage: "Vantage", "350z": "350Z", mustang: "Mustang", camaro: "Z28", challenger: "Dodge", e46: "330Ci", tt: "TT", rcz: "RCZ", mini: "MINI", celica: "Celica", xk8: "XK8" }[k] || row[2].split(" ").at(-1)}</b></button>`;
      })
      .join("")}</div>
    <section class="st-main">
      <div class="st-art">
       <div class="st-art-code" aria-hidden="true">${String(index + 1).padStart(2, "0")}</div>
       <div data-card="${id}" class="st-render" role="img" aria-label="${v[2]}"></div>
       <button class="st-arrow" data-stepcar="-1" aria-label="Previous car">‹</button>
       <button class="st-arrow" data-stepcar="1" aria-label="Next car">›</button>
      </div>
      <div class="st-spec" aria-live="polite">
       <div class="st-caption"><span>${label}</span><small>${v[3]}</small></div>
       <h2>${v[2]}</h2>
       <div class="st-facts"><span>Power<b>${v[4]} hp</b></span><span>Drive<b>${spec.axle}</b></span><span>Race weight<b>${spec.mass.toLocaleString("en-GB")} kg</b></span></div>
       <p>${desc}</p>
       <div class="st-actions"><button class="secondary" data-demo="${id}">Test drive</button><button class="primary" data-starter="${id}">Choose free ${icon("next")}</button></div>
      </div>
    </section>
    <button class="st-dealer" data-browse="dealer">View all ${count} cars ${icon("next")}</button>
    </div>`;
}
