export const labels = {
  clutch: "Friction pack · cutaway",
  differential: "Differential · cutaway",
  intercooler: "Cooling · cutaway",
  manifold: "Exhaust manifold · illustrative",
  fuel: "Fuel rail · one bank",
  ecu: "Engine controller",
  nitrous: "Bottle rack",
  launch: "Launch controller",
  finalDrive: "Crown wheel",
  compressor: "Induction · cutaway",
  profile: "Tyre sidewall",
  camber: "Front alignment",
  fitment: "Wheel offset",
  tint: "Glass film",
  underglow: "Underbody lighting",
  headlights: "Lamp colour",
  brakes: "Front brake · wheel off",
  pads: "Pads · exploded view",
  caliper: "Caliper · wheel off",
  wheels: "Front wheel",
  rim: "Front wheel",
  rimSize: "Front wheel",
  tyres: "Front tyre",
  suspension: "Suspension · cutaway",
  rods: "Connecting rods (illustrative)",
  crank: "Crankshaft (illustrative)",
  block: "Block & studs (illustrative)",
  valvetrain: "Valvetrain (illustrative)",
  carbonPanels: "Lightweight panels",
  engine: "Engine · illustrative",
  intake: "Airbox · cutaway",
  turbo: "Airflow · cutaway",
  gearbox: "Gearbox · cutaway",
  weight: "Cabin · illustrative",
  front: "Front bumper",
  rear: "Rear bumper",
  splitter: "Front lip",
  diffuser: "Rear valance",
  skirts: "Side skirt",
  fenders: "Front arch",
  hood: "Bonnet",
  roof: "Roof",
  spoiler: "Rear spoiler",
  mirrors: "Door mirror",
  mirror: "Door mirror",
  glass: "Windows",
  exhaust: "Tailpipes",
  flameKit: "Tailpipes · C2 only",
  system: "Exhaust system",
};

// Avoid starting a WebGL context or decoding five GLBs just to see the list.
// Owned builds, offline files and failed image requests use live geometry.
export async function drawStockCard(host, id, valid) {
  const image = new Image();
  image.decoding = "async";
  image.src = "./models/cards/" + encodeURIComponent(id) + ".webp?v=26";
  try {
    await image.decode();
    if (!valid() || !host.isConnected) return true;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.style.objectFit = "contain";
    canvas.dataset.stock = id;
    canvas.getContext("2d").drawImage(image, 0, 0);
    host.replaceChildren(canvas);
    return true;
  } catch {
    return false;
  }
}
export const useCard = (c) => c.role === "card" && c.stockCard && !window.asset;

// The starter page stays lightweight until the first real 3D view.
let engine,
  viewId = 0,
  camera;
export function roll(...args) {
  engine?.roll(...args);
}
export function preset(view) {
  if (engine) engine.preset(view);
  else camera = view;
}
export async function mount(configs) {
  if (engine) return engine.mount(configs);
  const token = ++viewId;
  if (configs.every(useCard)) {
    const rendered = await Promise.all(
      configs.map((c) => drawStockCard(c.host, c.id, () => token === viewId)),
    );
    if (token !== viewId) return false;
    if (rendered.every(Boolean)) return true;
  }
  for (const { host } of configs) host.textContent = "Loading…";
  try {
    engine = await import("./studio.js");
  } catch (error) {
    console.error("Cannot load the renderer", error);
    for (const { host } of configs) {
      const retry = document.createElement("button");
      retry.className = "secondary";
      retry.textContent = "Reload garage";
      retry.onclick = () => location.reload();
      host.replaceChildren(retry);
    }
    return false;
  }
  if (token !== viewId) return false;
  for (const { host } of configs) host.replaceChildren();
  if (camera) {
    engine.preset(camera);
    camera = null;
  }
  return engine.mount(configs);
}
