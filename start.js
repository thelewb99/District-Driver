// The lights are a fixture on the centre line. The two columns share one
// timing signal. Each coloured section has two pairs of recessed lenses.
export function startingTree(id = "launchUI") {
  const rows = ["red", "red", "amber", "amber", "green", "green"].map((tone,i) =>
    `<g data-lamp="${tone}" transform="translate(0 ${22+i*20})">
       <use href="#${id}-bulb" x="15"/><use href="#${id}-bulb" x="43"/>
       <g class="lit"><use href="#${id}-lit" x="15"/><use href="#${id}-lit" x="43"/></g>
    </g>`).join("");
  return `<div class="starting-grid" aria-hidden="true">
    <div class="launchLights" id="${id}" data-light="off">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 58 160" fill="none">
        <defs>
          <linearGradient id="${id}-steel">
            <stop stop-color="#171920"/><stop offset=".27" stop-color="#89929e"/>
            <stop offset=".46" stop-color="#414853"/><stop offset="1" stop-color="#090b11"/>
          </linearGradient>
          <radialGradient id="${id}-lens" cx="44%" cy="35%" r="68%">
            <stop stop-color="#fff"/><stop offset=".31" stop-color="#fff" stop-opacity=".56"/>
            <stop offset=".74" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#060303" stop-opacity=".35"/>
          </radialGradient>
          <radialGradient id="${id}-bloom">
            <stop stop-color="currentColor" stop-opacity=".88"/>
            <stop offset=".47" stop-color="currentColor" stop-opacity=".36"/>
            <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
          </radialGradient>
          <g id="${id}-bulb">
            <path d="M-11 1V-5Q-10-13 0-13T11-5V1" fill="#06090d" stroke="#626975" stroke-width=".7"/>
            <circle r="9.3" fill="#10131a" stroke="#030407" stroke-width="1.8"/>
            <circle r="7.5" fill="currentColor" opacity=".19"/>
            <path d="M-5-4Q0-8 5-4" stroke="white" stroke-opacity=".22" stroke-width="1.6"/>
          </g>
          <g id="${id}-lit">
            <circle r="22" fill="url(#${id}-bloom)"/>
            <circle r="8.25" fill="currentColor" stroke="currentColor"/>
            <circle r="8" fill="url(#${id}-lens)"/>
            <path d="M-6 0H6M-5 3H5M-5-3H5" stroke="white" stroke-opacity=".34"/>
          </g>
        </defs>
        <ellipse cx="29" cy="156" rx="28" ry="4" fill="#000" opacity=".55"/>
        <path d="M24 1H34V153H24Z" fill="url(#${id}-steel)" stroke="#090b10"/>
        <rect x="2" y="5" width="54" height="129" rx="5" fill="#22272f" stroke="#090b10" stroke-width="2"/>
        <path d="M29 5V132" stroke="#090b10" stroke-width="3"/>
        <path d="M4 8V130M54 8V130" stroke="#616976"/>
        <rect x="5" y="1" width="48" height="7" rx="2" fill="#12151b" stroke="#020304"/>
        <path d="M10 4.5h10m18 0h10" stroke="#fff7d5" stroke-width="2.5" stroke-linecap="round"/>
        ${rows}
        <path d="M15 146H43L48 155H10Z" fill="#12141b" stroke="#030506" stroke-width="2"/>
        <path d="M14 153l4-6m5 6 4-6m5 6 4-6m5 6 2-3" stroke="#efb847" stroke-width="3"/>
      </svg>
    </div>
  </div>`;
}

// Keep the start line in world space as the camera follows the cars.
// Do not use the repeating road texture offset, which wraps every few metres.
export function showTree(tree, signal, distance, rolling = false) {
  if (!tree) return;
  const grid = tree.parentElement;
  const offset = distance * (rolling ? 6 : 13);
  const hide = offset > 100;
  if (grid.hidden !== hide) grid.hidden = hide;
  if (hide) return;
  if (tree.dataset.light !== signal) tree.dataset.light = signal;
  if (offset || grid.style.transform)
    grid.style.transform = offset ? `translate3d(-${offset}%,0,0)` : "";
}
