export const credits = {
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
  crz: [1.1125, -1.3125, 0.737, 0.307],
  mustang: [1.305, -1.268, 0.797, 0.323],
  mini: [1.17, -1.297, 0.7085, 0.307],
  camaro: [1.334, -1.232, 0.808, 0.326],
  clk: [1.419, -1.296, 0.737, 0.318],
  xk8: [1.34, -1.248, 0.7815, 0.334],
  rcz: [1.2385, -1.3735, 0.7895, 0.337],
  406: [1.3225, -1.3775, 0.757, 0.314],
  laguna: [1.3215, -1.3685, 0.7725, 0.335],
};
export const fit = {
  ...districtFit,
  tt: [1.203, -1.278, 0.792, 0.337],
  "350z": [1.327, -1.309, 0.767, 0.332],
  celica: [1.248, -1.34, 0.741, 0.313],
  challenger: [1.558, -1.398, 0.814, 0.354],
  e46: [1.459, -1.246, 0.746, 0.325],
  m3: [1.49, -1.275, 0.762, 0.331],
  corvette: [1.27, -1.402, 0.796, 0.337],
  mgb: [1.28, -1.066, 0.635, 0.302],
};
export function attribution(id) {
  if (districtFit[id]) return "Original Drag District mesh";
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
