# Drag District · 3D garage preview

Run `python3 -m http.server 8080` in the project directory and open http://localhost:8080. A static host can serve the directory as-is over HTTPS. The game requires WebGL 2. The GLB, renderer and material textures use no paid services or external runtime requests.

Select **R33 · Try the garage and race without saving** on the country screen or in Cars. Test credit disappears when you exit or reload. A regular career continues to use the origin's dragDistrictV2 local storage key. Buying a part commits it to the active vehicle. Preview changes are discarded when a race starts.

## Render checks

![R33 comparison](review/r33.jpg)

The modified car has a Liberty Walk-inspired package, six-spoke alloys, a two-step rim increase, lowered suspension, metallic blue paint, gold rims and a woven carbon bonnet. The screenshot series uses a test career in Chromium at 390 × 844. The showroom and race use saved parts. One WebGL context draws each view, and the race caches the lit side projection with a separate spoke layer. The launch timer waits for both cars.

![Roster studies](review/roster.jpg)

Only the R33 uses an imported asset. The other 19 cars use procedural surfaces with individual body profiles, dimensions, greenhouse stations and feature selections. These are development models. They still need more accurate glass, panel transitions, lights, fascia and trim. The source R33 already carries modified bodywork. The factory option retains some of that styling. Wheel designs, materials and add-on parts are approximations. Kit and component names from the existing catalogue need further part-by-part fitment review. Avoid treating them as an ordering guide.

## Development

- index.html contains the game, catalogue, save migration, controls and race simulation.
- studio.js owns the shared 3D build, orbit controls, materials and track projections.
- sw.js caches the app shell and the model on demand. Change the cache version with each release.
- tests/smoke.py uses Python Playwright. Install Playwright and its Chromium browser, then run `python tests/smoke.py`. Set CHROMIUM to an installed browser path if needed. This uses an isolated browser profile. Run a physical iPhone Safari performance and touch pass before release.

## Credits and references

- [Nissan Skyline GTR R33 by Black Snow](https://sketchfab.com/3d-models/nissan-skyline-gtr-r33-6df98cc48f5a4c3192950e5a91e74b96), supplied as r33-district.glb under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The existing export has optimised data and reassigned materials. Runtime edits separate paint regions and wing surfaces, reshape panels and substitute rolling stock, exhaust and aero parts.
- [Three.js r175](https://github.com/mrdoob/three.js/tree/r175) is bundled locally with GLTFLoader, RoomEnvironment and RoundedBoxGeometry. See [MIT licence](THREE-LICENSE.txt).
- [Nissan Heritage](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_bcnr33.html), [Liberty Walk R33](https://libertywalk.co.jp/bodykit/gt-nissan-r33-gtr/), [GReddy Pandem](https://www.greddy.com/products/66920660) and [JUN BCNR33](https://www.junauto.co.jp/products/exterior/skyline_gtr_bcnr33/index.en.html) are reference sources. Further links appear in the catalogue. Reference photographs are excluded from the distribution.

## Inspecting parts

In Tuning or Body parts, select a category and use the arrows below the close-up to compare the options before buying. Full car switches back to the fitted exterior with preview changes. Inspection poses never carry into gameplay. The inspection.js module builds the brakes and illustrates internal assemblies. Internal cutaways are shared visual interpretations across the roster. ECU and other software changes are represented schematically.

![Brake and filter close-ups](review/inspection.jpg)
