import { fleetFit, fleetModels } from "./fleet.js";
// Optional, reviewed artist files. Keep them separate from baked shells.
// Add a prepare-shell.py entry only after inspecting the stock car and kits.
export const replacements = {
  ...fleetModels,
  "mustang": {
    "author": "Pooya_dh",
    "source": "https://sketchfab.com/3d-models/ford-mustang-1965-5f4e3965f79540a9888b5d05acea5943",
    "license": "CC-BY-NC-4.0",
    "version": "16"
  },
  "camaro": {
    "author": "Ddiaz Design",
    "source": "https://sketchfab.com/3d-models/2014-chevrolet-camaro-z28-334d1776265f45e5b6bf0ed5e66dcbd3",
    "license": "CC-BY-4.0",
    "version": "16"
  },
  "mini": {
    "author": "Mona x Supercars",
    "source": "https://sketchfab.com/3d-models/mini-cooper-s-facelift-2baca439d2494e02b99596014b49ebd3",
    "license": "CC-BY-4.0",
    "version": "16"
  },
  "escort": {
    "author": "Ezo",
    "source": "https://sketchfab.com/3d-models/1986-ford-escort-xr3-69eb711566834234b5dfbde3c6d4ee0a",
    "license": "CC-BY-4.0",
    "version": "16"
  },
  "406": {
    "author": "szymonpasterczyk734",
    "source": "https://sketchfab.com/3d-models/peugeot-406-coupe-1995-2004-29dbad44a23f40e2bafa78335bb96c42",
    "license": "CC-BY-4.0",
    "version": "656ee23ce7fc"
  },
  "crz": {
    "author": "SIU Car Garage",
    "source": "https://sketchfab.com/3d-models/2012-honda-cr-z-zf2-1f2c19a623db47d1863c7992acdfaccb",
    "license": "CC-BY-NC-4.0",
    "version": "c4c6918676f2"
  },
  "laguna": {
    "author": "tonielpro520",
    "source": "https://sketchfab.com/3d-models/2008-renault-laguna-coupe-1dac193d33fb4eb795834d69baba462a",
    "license": "CC-BY-4.0",
    "version": "f1611be15468"
  },
  "rcz": {
    "author": "szymonpasterczyk734",
    "source": "https://sketchfab.com/3d-models/peugeot-rcz-2009-2015-9f0f56e6b0834b41a1f93929654a3982",
    "license": "CC-BY-4.0",
    "version": "b45a81599b39"
  },
  "vantage": {
    "author": "Ddiaz Design",
    "source": "https://sketchfab.com/3d-models/2008-aston-martin-v8-vantage-n400-1a4f1d69b2a94c6783b40721a250d36b",
    "license": "CC-BY-NC-SA-4.0",
    "version": "1"
  }
};

export const credits = {
  vantage: [replacements.vantage.author, replacements.vantage.source],
  tt: [
    "David_Holiday",
    "https://sketchfab.com/3d-models/audi-tt-unmarked-unit-e2845188a708499fb44a8e5918bbbdd6",
  ],
  "350z": [
    "David_Holiday",
    "https://sketchfab.com/3d-models/nissan-350z-18c081f765854d249bb8dc580a1e9f7c",
  ],
  celica: [
    "iammoney45",
    "https://sketchfab.com/3d-models/2002-toyota-celica-9cb69481170c498b8c97d40e6d54ce13",
  ],
  challenger: [
    "ChristopherLivett",
    "https://sketchfab.com/3d-models/cobra-kai-2009-dodge-challenger-e974ee4648df43d2846cb39179e8e3b8",
  ],
  e46: [
    "M\u00e1rcio Meireles",
    "https://sketchfab.com/3d-models/bmw-m3-e46-f1b00ff37d504629b10031da32bc7497",
  ],
  mgb: [
    "Ulysse Mauger",
    "https://sketchfab.com/3d-models/mgb-gt-e2b15244d80d405bbbc4fefbc00d36f6",
  ],
  corvette: [
    "SamTrav",
    "https://sketchfab.com/3d-models/c6-corvette-90ec23ca50104ad5946377518ec6eeca",
  ],
  m3: [
    "David_Holiday",
    "https://sketchfab.com/3d-models/bmw-m3-e92-5d5d35f670b9460bbd7fbd725f0bd114",
  ],
};
// Wheel centres measured from each imported shell (front Z, rear Z, half track, radius).
export const districtFit = {
  alpine: [1.189, -1.23, 0.772, 0.32],
  c2: [1.01,-1.305,.717,.293],
  crz: [1.1125, -1.3125, 0.737, 0.307],
  clk: [1.419, -1.296, 0.737, 0.318],
  xk8: [1.34, -1.248, 0.7815, 0.334],
  rcz: [1.2385, -1.3735, 0.82, 0.337],
  406: [1.3225, -1.3775, 0.757, 0.314],
  laguna: [1.3215, -1.3685, 0.7725, 0.335],
};
export const fit = {
  ...fleetFit,
  ...districtFit,
  vantage: [1.33025, -1.29215, 0.7825, 0.335],
  escort: [1.2607, -1.1393, 0.7435, 0.2946],
  mini: [1.17165, -1.32335, 0.7409, 0.3088],
  camaro: [1.468, -1.384, 0.836, 0.349],
  mustang: [1.45513, -1.28787, 0.740955, 0.307194],
  tt: [1.203, -1.278, 0.792, 0.337],
  "350z": [1.327, -1.309, 0.767, 0.332],
  celica: [1.248, -1.34, 0.741, 0.313],
  challenger: [1.558, -1.398, 0.814, 0.354],
  e46: [1.459, -1.266, 0.755, 0.325],
  m3: [1.49, -1.275, 0.762, 0.331],
  corvette: [1.27, -1.402, 0.796, 0.337],
  mgb: [1.28, -1.066, 0.635, 0.302],
};
export function attribution(id) {
  if (replacements[id]) {
    const { author, source, license } = replacements[id];
    const anchor = document.createElement("a");
    anchor.href = new URL(source).href;
    if (anchor.protocol !== "https:") throw Error("Expected HTTPS source");
    anchor.target = "_blank";
    anchor.rel = "noopener";
    anchor.textContent = author;
    const terms = anchor.cloneNode(false);
    const deed = license.replace(/^CC-/, "").replace(/-4\.0$/, "").toLowerCase();
    terms.href = "https://creativecommons.org/licenses/" + deed + "/4.0/";
    terms.textContent = license;
    const note = id === "escort" ? " · XR3 body with XR3i game specs"
      : id === "vantage" ? " · N400 body with V8 Vantage game specs" : "";
    return "Adapted mesh by " + anchor.outerHTML + " · " + terms.outerHTML + note;
  }
  if (districtFit[id]) return "Original Revline mesh";
  if (!credits[id]) return "Hand-shaped 3D study";
  const [name, link] = credits[id];
  const note =
    id === "tt"
      ? " · Adapted roadster roof"
      : id === "e46"
        ? " · M3-based approximation"
        : id === "challenger"
          ? " · R/T-based approximation"
          : "";
  return `Adapted mesh by <a href="${link}" target="_blank" rel="noopener">${name}</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>${note}`;
}

// Added bumper depth beyond the end stations in millimetres, from the
// outermost stock surfaces. Do not stretch wheel centres, pillars or trim.
const overrun = {
  crz: [54, 111],
  mustang: [99, 89],
  mini: [127, 110],
  camaro: [134, 69],
  clk: [132, 58],
  xk8: [76, 64],
  rcz: [111, 69],
  406: [136, 68],
  laguna: [127, 68],
};
function fitCoachwork(id, L, axles, R) {
  const [nose, tail] = overrun[id].map((mm) => mm * 0.001);
  const stops = [axles[0] + R + 0.038, -axles[1] + R + 0.038];
  return (z) => {
    const forward = z > 0,
      start = stops[forward ? 0 : 1];
    const d = forward ? nose : tail;
    const f = Math.max(0, Math.min(1, (Math.abs(z) - start) / (L + d - start)));
    return z - Math.sign(z) * d * f * f * (2 - f);
  };
}
// Station positions for glazing and measured stock shell bounds, in metres.
// Apply to every panel, seal and detail so they still register after shaping.
const sections = {
  // cowl, rear glass foot, front/rear bow in mm, half width, roof height
  crz: [0.266, 0.965, 136, 19, 0.888, 1.397],
  mustang: [0.309, 0.818, 105, 104, 0.956, 1.363],
  mini: [0.276, 0.918, 127, 53, 0.876, 1.396],
  camaro: [0.256, 0.884, 185, 134, 0.972, 1.307],
  clk: [0.297, 0.831, 144, 118, 0.895, 1.397],
  xk8: [0.336, 0.854, 121, 135, 0.965, 1.282],
  rcz: [0.258, 0.833, 155, 97, 0.961, 1.362],
  406: [0.292, 0.827, 124, 97, 0.9, 1.353],
  laguna: [0.286, 0.877, 147, 85, 0.924, 1.394],
};
export function shapeShell(id, L, W, height, axles, R) {
  if (id === "c2" || id === "alpine" || id === "vantage")
    return (p, i, x, y, z) => p.setXYZ(i, x, y, z);
  const [foot, tail, rake, wrap, full, crown] = sections[id];
  const fitZ = fitCoachwork(id, L, axles, R);
  const unit = (v) => Math.max(0, Math.min(1, v));
  const arc = (x) => Math.exp(-x * x);
  return (p, i, x, y, z) => {
    const t = (1 - z / L) * 0.5;
    const transverse =
      unit(1 - (x / (0.895 * W)) ** 2) * unit((y - 0.64) / 0.164);
    const bow =
      transverse *
      0.001 *
      (rake * arc((t - foot) / 0.113) - wrap * arc((t - tail) / 0.077));
    // Bring the widest point into the body envelope without narrowing
    // the centre section of the grille, number plates or windscreen.
    const widthAdjustment =
      (W - full) * Math.sign(x) * (Math.abs(x) / full) ** 3;
    const roofAdjustment = (height - crown) * unit((y - 0.91) / (crown - 0.91));
    p.setXYZ(i, x + widthAdjustment, y + roofAdjustment, fitZ(z + bow));
  };
}
