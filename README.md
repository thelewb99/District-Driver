# Drag District

[Play Drag District](https://district-driver.onrender.com) on a phone or desktop. Choose a free starter from five countries and spend £1,800 on upgrades. Select **All 21 cars** or **Cars** to visit the dealership. Each test drive gives you £75,000 of temporary credit. Exit or reload to return to your own career.

[Open Kestrel Bay](https://district-driver.onrender.com/?career=13) · [Release notes](CHANGELOG.md) · [Development checklist](DEVELOPMENT.md)

## Start a career

Choose France for the Citroën C2. Tap **Map → The Backstreets → Orchard Row · First light**. On the grid, read the launch instructions, then tap Race. Win different events to reach the local boss. Use the phone for Service, Dyno and Workshop. **Race** still opens the original ladder.

A pink slip puts the active vehicle at risk. After confirmation, a loss, quit or reload forfeits the car. The game protects your last car. Save data stays on this browser and the workshop accrues at most eight hours away. The market, auction opponents and phone are part of the single-player simulation.

## Driving and building

- Drag to rotate, pinch or scroll to zoom and toggle the garage lighting to check your paint.
- Preview a full kit or individual parts before buying. Each car keeps its own build. Races use fitted parts.
- Tap 16 times before launch for full boost. Tap on GO, then shift when the needle reaches the green zone for each shift. On desktop use Space. Beat all 12 rivals to complete the ladder.
- Saves use dragDistrictV2 in local storage. Each site, device and browser profile has a separate career. Clearing site data removes progress.

## Underground meets

Win a race to get your first invite from the defeated driver. After that the next invite arrives after two to four wins. Join from the results or garage before the next launch. Fitted parts and paint count towards your opening score and crowd size. Hold the rev button or Space as long as you like. A tap blips the throttle. Tips stop at £30 per visit. First place earns 5% more drive force on your next run. Launching uses the perk even if you quit afterwards. Meets, wins and scores are tracked in Stats.

A new rival pays £425 plus £210 per ladder step. Replays pay 67% of that amount, rounded to the nearest pound. Test drives keep all progress temporary.

## Vehicle gallery

Thirteen cars use adapted GLBs, six use original GLBs and two use procedural surfaces. The R33 starts with a modified body. The E46 330Ci and Challenger use related performance trims as bases. The TT roof, trim, wheel fitment, materials, paint masks and aero parts are game adaptations. Shapes and branded options are approximate.

The [C2 1.4i](tools/c2.mjs) is an original three-door mesh with a 2.315 m wheelbase. References include the [UK C2 brochure](https://autocatalogarchive.com/wp-content/uploads/2022/10/Citroen-C2-2006-UK-.pdf) and [2004 owner photographs](https://www.autoweek.nl/reviews/artikel/citroen-c2-14-vtr-2004-8/). Rebuild with `node tools/c2.mjs`. Specifications and upgrade effects are tuned for gameplay.

## Development

Run `python3 -m http.server 8080` and visit http://localhost:8080. Use `/meet/?car=rcz` for the underground meet and `/meet/?car=c2&review=13` for isolated garage tests. Append `&dev=1` or open `/?dev=1` for renderer and error details in Settings. The game uses local modules and Web Audio without a runtime package manager.

- `city.js` connects the active garage to the map in `world.js` and the event simulation in `modes.js`. A development session exposes `window.ddCity` after a starter is selected with `?dev=1`.
- `engineering.js` and `dyno.js` handle service history, wear, swap compatibility and tuning. `business.js` and `phone.js` manage trading, workshop operations, messages, shows and sponsors.
- `studio.js`, `software.js` and `inspection.js` handle rendering. `showroom.js` defers Three.js until a car needs it.
- `physics.js`, `custom.js` and `engine.js` contain vehicle and upgrade simulation. `career.js` manages storage. `menu.js` and `settings.js` run the touch menus and preferences.
- `node bake.mjs` rebuilds the original shells. Prepared artist bodies have priority. To regenerate the four new bodies from original uploads in a sibling upload folder, install NumPy, SciPy and Pillow and use the following commands.

```sh
python3 tools/compact_source.py ../upload
python3 tools/convert406.py ../upload/peugeot_406_coupe_1995-2004.glb
python3 tools/convertrcz.py
python3 tools/catalogue.py
```

Use Node 22+, Python Playwright, NumPy and installed browser engines for regression tests. Set CHROMIUM to select a custom Chromium executable. The GitHub workflow runs the core checks. Additional checks include `python3 tests/browser_matrix.py --out /tmp/drag-checks`, `python3 tests/lighthouse.py` with the Lighthouse CLI installed, and `blender -b -t 2 -P tests/blender_assets.py`. Browser emulation cannot verify physical iPhone performance. Regenerate stock cards with `python3 tests/render_cards.py` after changing a body. Run `sh prepare-render.sh` before committing changes. Update the cache version in sw.js for each release.

For the simulated C2 career, run `node tests/journey.mjs`. For a browser playthrough with reloads, run `python3 tests/city.py`, then `ENGINE=webkit python3 tests/city.py` with WebKit installed. The first race uses the live controller. Pink slip checks use an unlocked test fixture.

## Credits and references

- [Nissan Skyline GTR R33 by Black Snow](https://sketchfab.com/3d-models/nissan-skyline-gtr-r33-6df98cc48f5a4c3192950e5a91e74b96), supplied as r33-district.glb under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The existing export has optimised data and reassigned materials. Runtime edits separate paint regions and wing surfaces, reshape panels and substitute rolling stock, exhaust and aero parts.
- [Three.js r175](https://github.com/mrdoob/three.js/tree/r175) is bundled locally with GLTFLoader, RoomEnvironment and RoundedBoxGeometry. See [MIT licence](THREE-LICENSE.txt).
- [Nissan Heritage](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_bcnr33.html), [Liberty Walk R33](https://libertywalk.co.jp/bodykit/gt-nissan-r33-gtr/), [GReddy Pandem](https://www.greddy.com/products/66920660) and [JUN BCNR33](https://www.junauto.co.jp/products/exterior/skyline_gtr_bcnr33/index.en.html) are reference sources. Further links appear in the catalogue. Reference photographs are excluded from the distribution.

## Inspecting parts

In Tuning or Body parts, select a category and use the arrows below the close-up to compare the options before buying. Full car switches back to the fitted exterior with preview changes. Inspection poses never carry into gameplay. The inspection.js module builds the brakes and illustrates internal assemblies. Internal cutaways are shared visual interpretations across the roster. ECU and other software changes are represented schematically.

![Brake and filter close-ups](review/inspection.jpg)

## Additional models

These [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) assets include original source metadata. Adaptations include mesh cleanup, scaling, replacement wheels, paint regions and trim.

- [TT by David_Holiday](https://sketchfab.com/3d-models/audi-tt-unmarked-unit-e2845188a708499fb44a8e5918bbbdd6)
- [350Z by David_Holiday](https://sketchfab.com/3d-models/nissan-350z-18c081f765854d249bb8dc580a1e9f7c)
- [CELICA by iammoney45](https://sketchfab.com/3d-models/2002-toyota-celica-9cb69481170c498b8c97d40e6d54ce13)
- [CHALLENGER by ChristopherLivett](https://sketchfab.com/3d-models/cobra-kai-2009-dodge-challenger-e974ee4648df43d2846cb39179e8e3b8)
- [E46 by Márcio Meireles](https://sketchfab.com/3d-models/bmw-m3-e46-f1b00ff37d504629b10031da32bc7497)
- [MGB by Ulysse Mauger](https://sketchfab.com/3d-models/mgb-gt-e2b15244d80d405bbbc4fefbc00d36f6)
- [CORVETTE by SamTrav](https://sketchfab.com/3d-models/c6-corvette-90ec23ca50104ad5946377518ec6eeca)
- [M3 by David_Holiday](https://sketchfab.com/3d-models/bmw-m3-e92-5d5d35f670b9460bbd7fbd725f0bd114)
- [Peugeot 406 Coupé by szymonpasterczyk734](https://sketchfab.com/3d-models/peugeot-406-coupe-1995-2004-29dbad44a23f40e2bafa78335bb96c42)
- [Peugeot RCZ by szymonpasterczyk734](https://sketchfab.com/3d-models/peugeot-rcz-2009-2015-9f0f56e6b0834b41a1f93929654a3982)
- [Renault Laguna Coupé by tonielpro520](https://sketchfab.com/3d-models/2008-renault-laguna-coupe-1dac193d33fb4eb795834d69baba462a)

The Honda source is marked [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Keep this build noncommercial. The adaptation uses original lamp textures, new paint regions, game wheels and trim.

- [Honda CR-Z ZF2 by SIU Car Garage](https://sketchfab.com/3d-models/2012-honda-cr-z-zf2-1f2c19a623db47d1863c7992acdfaccb)

## Publishing to Render

The district-driver static site publishes dist. Before pushing changes to the runtime or car assets, run `sh prepare-render.sh` and commit the updated dist files alongside the source files. Git reuses the same file objects. The existing Render command adds index.html, manifest.webmanifest, sw.js, icon.svg and icon-192.png at build time. To test the published layout, run that command locally after preparing dist, then serve dist over HTTP.
