import {levels, setVolume} from "./engine.js";
import {updateMusic} from "./soundtrack.js";
const storageKey = "dragDistrictDevice1";
const presets = {
  low: [0.7, "off", "low", "low", false, false, false, false, 30],
  medium: [0.9, "low", "low", "high", true, true, false, false, 60],
  high: [1, "high", "high", "high", true, true, true, false, 60],
  ultra: [1.3, "high", "high", "high", true, true, true, true, 60],
};
const fields = [
  "resolution",
  "shadows",
  "reflections",
  "textures",
  "aa",
  "particles",
  "bloom",
  "blur",
  "fps",
];
const choices = {
  mode: ["auto", ...Object.keys(presets)],
  resolution: [0.65, 0.7, 0.9, 1, 1.3, 1.5],
  shadows: ["off", "low", "high"],
  reflections: ["low", "high"],
  textures: ["low", "high"],
  fps: [30, 60],
};
const toggles = [
  "aa",
  "particles",
  "bloom",
  "blur",
  "haptics",
  "sound",
  "battery",
];
const detected =
  (navigator.deviceMemory || 6) <= 2 || (navigator.hardwareConcurrency || 6) < 4
    ? "low"
    : (navigator.hardwareConcurrency || 6) >= 8 &&
        (navigator.deviceMemory || 6) >= 6
      ? "high"
      : "medium";
function readPrefs() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(storageKey));
  } catch {}
  const p = { mode: "auto", haptics: true, sound: true, battery: false };
  for (const [k, allowed] of Object.entries(choices))
    if (allowed.includes(raw?.[k])) p[k] = raw[k];
  for (const k of toggles) if (typeof raw?.[k] === "boolean") p[k] = raw[k];
  return p;
}
function resolve(p) {
  const quality = p.mode === "auto" ? detected : p.mode;
  const base = Object.fromEntries(
    fields.map((k, i) => [k, presets[quality][i]]),
  );
  const value = { quality, ...base, ...p };
  if (p.battery)
    Object.assign(value, {
      quality: "low",
      fps: 30,
      resolution: Math.min(value.resolution, 0.7),
      aa: false,
      shadows: "off",
      textures: "low",
      reflections: "low",
      particles: false,
      blur: false,
      bloom: false,
    });
  return Object.freeze(value);
}
let prefs = readPrefs(),
  active = resolve(prefs);
export function settings() {
  return active;
}

const names = {
  mode: "Graphics preset",
  resolution: "Render scale",
  shadows: "Shadows",
  reflections: "Reflections",
  textures: "Textures",
  aa: "Anti-aliasing",
  particles: "Particles",
  blur: "Motion blur",
  bloom: "Bloom",
  sound: "Game sound",
  haptics: "Touch feedback",
  battery: "Battery saver",
  fps: "Frame limit",
};
const pretty = (k, v) =>
  k === "fps"
    ? v + " fps"
    : k === "resolution"
      ? Math.round(v * 100) + "%"
      : v === "auto"
        ? "Auto · " + detected
        : v[0].toUpperCase() + v.slice(1);
function applyDevice() {
  document.documentElement.classList.toggle("motion", active.blur);
  document.documentElement.classList.toggle("fx", active.particles);
  document.documentElement.classList.toggle("eco", active.battery);
}

export function installSettings(onApply) {
  applyDevice();
  const panel = document.createElement("dialog");
  panel.className = "device";
  panel.setAttribute("aria-labelledby", "deviceTitle");
  document.body.append(panel);
  let draft, mix;
  const slider = (key,label) => '<label><span>'+label+'</span><input type="range" aria-label="'+label+'" data-mix="'+key+'" min="0" max="100" value="'+Math.round(mix[key]*100)+'"><output>'+Math.round(mix[key]*100)+'%</output></label>';
  function draw() {
    const current = resolve(draft);
    const row = (key) => {
      const vals = choices[key],
        locked = current.battery && fields.includes(key);
      return (
        "<label><span>" +
        names[key] +
        "</span>" +
        (vals
          ? '<select name="' +
            key +
            '" ' +
            (locked ? "disabled" : "") +
            ">" +
            vals
              .map(
                (v) =>
                  "<option " +
                  (current[key] === v ? "selected" : "") +
                  ' value="' +
                  v +
                  '">' +
                  pretty(key, v) +
                  "</option>",
              )
              .join("") +
            "</select>"
          : '<input type="checkbox" role="switch" name="' +
            key +
            '" ' +
            (locked ? "disabled " : "") +
            (current[key] ? "checked" : "") +
            ">") +
        "</label>"
      );
    };
    const top = panel.querySelector("section")?.scrollTop || 0;
    const release = document.querySelector('meta[name="revline-release"]')?.content || "";
    const releaseLabel = /^\d+(?:\.\d+)?$/.test(release) ? "Revline " + release + " · " : "";
    panel.innerHTML =
      '<form><header><h2 id="deviceTitle">Settings</h2><button type="button" data-close aria-label="Cancel settings">×</button></header>' +
      "<section><h3>Graphics</h3>" +
      row("mode") +
      row("battery") +
      (current.battery
        ? "<p>Battery saver uses low graphics and 30 fps until you switch it off.</p>"
        : "") +
      [
        "fps",
        "resolution",
        "shadows",
        "reflections",
        "textures",
        "aa",
        "particles",
        "blur",
        "bloom",
      ]
        .map(row)
        .join("") +
      "<h3>Sound & controls</h3>" +
      row("sound") +
      slider("music","Menu music") + slider("crowd","Race & meet crowd") +
      '<p><a href="./recordings.html" target="_blank" rel="noopener" style="display:inline-block;padding:12px 0;color:#ff9196">Engine recordings &amp; credits ↗</a></p>' +
      ("vibrate" in navigator ? row("haptics") : "") +
      "<p>Preferences apply on this device. Changing a preset resets graphics overrides.</p>" +
      "<small>" + releaseLabel + "Studio 12 · " +
      (document.documentElement.dataset.graphics === "software"
        ? "Software rendering"
        : "Adaptive rendering") +
      "</small></section>" +
      '<footer><button type="button" data-defaults>Defaults</button><button type="submit">Apply settings</button></footer></form>';
    panel.querySelector("section").scrollTop = top;
  }
  panel.oninput = ({target}) => {
    if (!target.dataset.mix) return;
    mix[target.dataset.mix] = Number(target.value)/100;
    target.nextElementSibling.textContent=target.value+"%";
  };
  panel.onchange = (e) => {
    if (e.target.dataset.mix) return;
    const t = e.target,
      k = t.name;
    draft[k] =
      t.type === "checkbox"
        ? t.checked
        : ["fps", "resolution"].includes(k)
          ? Number(t.value)
          : t.value;
    if (k === "mode") for (const key of fields) delete draft[key];
    if (k === "battery" || k === "mode") {
      draw();
      panel.querySelector("[name=" + k + "]").focus({ preventScroll: true });
    }
  };
  panel.onclick = (e) => {
    if (e.target === panel || e.target.hasAttribute("data-close"))
      panel.close();
    if (e.target.hasAttribute("data-defaults")) {
      mix = {music:.33, crowd:.38};
      draft = { mode: "auto", sound: true, haptics: true, battery: false };
      draw();
    }
  };
  panel.onsubmit = (e) => {
    e.preventDefault();
    prefs = draft;
    active = resolve(prefs);
    for(const k of ["music","crowd"]) setVolume(k,mix[k]);
    updateMusic();
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      alert(
        "Settings apply until you close this page. Storage is unavailable.",
      );
    }
    applyDevice();
    panel.close();
    onApply();
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (active.haptics && b.id !== "tap" && b.id !== "rev" && navigator.vibrate)
      navigator.vibrate(7);
    if (b.hasAttribute("data-settings")) {
      draft = { ...prefs };
      mix = levels();
      draw();
      panel.showModal();
      panel.querySelector("section").scrollTop = 0;
    }
  });
}

// Local diagnostics are intentionally opt-in. No telemetry leaves the browser.
if (typeof location !== "undefined" && new URLSearchParams(location.search).get("dev") === "1") {
  const records = [];
  const record = (message) => {
    records.push(String(message).slice(0, 120));
    if (records.length > 6) records.shift();
  };
  window.addEventListener(
    "error",
    (e) => record(e.message || "Asset failed to load"),
    true,
  );
  window.addEventListener("unhandledrejection", (e) => record(e.reason));
  document.addEventListener(
    "webglcontextlost",
    () => record("WebGL context lost"),
    true,
  );
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-settings]")) return;
    setTimeout(() => {
      const section = document.querySelector(".device[open] section");
      if (!section) return;
      const panel = document.createElement("details");
      panel.innerHTML = "<summary>Developer diagnostics</summary><pre></pre>";
      const files = performance.getEntriesByType("resource");
      panel.querySelector("pre").textContent = [
        "Studio 12 • " + document.body.dataset.screen,
        "CSS viewport " +
          innerWidth +
          " × " +
          innerHeight +
          " @" +
          devicePixelRatio,
        "Preset " + active.quality + " / " + active.fps + " fps target",
        "Graphics " +
          (document.documentElement.dataset.graphics || "not started"),
        "Models requested " +
          files.filter((x) => x.name.includes(".glb")).length,
        "Errors in this session " + records.length,
        ...records,
      ].join("\n");
      section.prepend(panel);
    }, 0);
  });
}
