# Revline development checklist

## Revline 22 · Bodywork

To compare the Mustang in a local build, serve the repository root and open
`/meet-test.html?car=mustang&panel=spoiler&option=1&review=22` or
`/meet-test.html?car=mustang&panel=splitter&bumper=2&option=2&review=22`.
Use **×** to cancel a part preview. Neither preview spends career cash.

Run the following checks from the project root with Python and Chromium Playwright.

- `python tests/body_fit.py` compares each option, kit and bumper pairing with stock. Repeat with the environment variable `ROLE` set to `player` and `meet`. These checks use the software renderer for repeatable images. They also check geometry, mounting points along the leading edge of lips and duplicated panels.
- `python tests/front_fit.py` counts the splitter blades and checks the mounting seam at twelve positions on each blade. The M3 corner kit has two separate pieces. The test includes flared arches and lowered cars.
- `python tests/panel_shop.py` buys bumpers and trim in both orders and compares the prices and resulting views. It also checks free refits and the preview links.
- `python tests/wheel_fit.py` samples tyre, brake and ground clearance for stock and modified setups.

Run `sh prepare-render.sh` after changing shared modules. Test the packaged garage with `python tests/garage_views.py`. The automated samples cannot rule out every intersection. Check close-ups after editing the shell or fitting tables.

### Local verification

The Windows Chromium run covered all 22 cars, including the eight retained for existing saves. Each of the three views passed 1,358 individual changes, 79 kits and 278 bumper pairings. The separate splitter test passed 1,016 builds with 9,468 contact samples. The wheel test covered 286 setups. The two purchase orders produced identical images and balances in the Mustang trial.

The portable edition was tested offline in a separate Chromium profile. The test opened a Mustang trial, bought a ducktail in a new career, reloaded the save, entered a race and decoded the C2 music. The web build also passed the race, meet gift, save migration and offline bookmark tests. Physical phones and Safari were not checked in this run.

## Revline 16 · development/imports16

- Test the carousel and same-slide return on Chromium and WebKit with `python tests/carousel.py`. Run `python tests/systems.py` to verify the sound link, mid-pull switching, comparison, limiter, lift and purchase.
- Run `python tests/audio.py` and `python tests/exhaust_audio.py` for matched-volume comparisons across 22 cars and 140 fitments. Repeat with `ENGINE=webkit`. These are rendered signal checks. Listening on physical devices is a separate check.
- Use `node tests/coachwork.mjs` to verify imported geometry, credits and material slots. Check all six angles with `python tests/garage_views.py` after preparing the release. Run `python tests/xkr.py` for legacy Jaguar ownership.

## Revline 15 · development/finish15

[Play](https://district-driver.onrender.com/?career=15) · [Test garage](https://district-driver.onrender.com/meet/?car=xk8&review=15)

- [x] Rebuild the GT, Z28, R58 and X100 from reference photos. Check the exported dimensions and review the four preview cards. Rebuild the GT and MINI after merging the shared generator and compare the exported files byte for byte.
- [x] Test the supercharged Jaguar preview and purchase, reload the saved build and try all six angles in the isolated garage. Run `python tests/xkr.py` in Chromium and with `ENGINE=webkit`.
- [x] Run `node tests/balance.mjs` across all nine starters and 96 replay purses. Check late starts, manual shifts, bracket breakouts, championship rematches and repeat pink slips.
- [x] Run `python tests/audio.py` and `python tests/exhaust_audio.py` in Chromium and WebKit. Check the free rev limiter, payout cap, interruptions, mute, camera and return visits with `python tests/meet_interruptions.py`.
- [x] Check 77 mobile screens and 70 city layouts in each of Chromium and WebKit. Confirm the offline career bookmark in `python tests/device.py`.
- [ ] Confirm sound through physical iPhone speakers and headphones. Check performance, memory pressure and interruptions during longer sessions on a device.
- [ ] Gather real player feedback on shift timing, rewards and the four car shapes. The photo-guided bodies are hand-built approximations and interactive exhausts are modelled.

For the release package run `sh prepare-render.sh` followed by `git diff --exit-code -- dist` and `python tests/garage_views.py`. The gallery test reaches retired cars through direct review links because the selector only lists the current range.

### Release verification

- The [initial build](https://github.com/thelewb99/District-Driver/actions/runs/50255584858) passed all workflow checks. Render published commit `8fd3232` on 18 December 2026. The live career showed all nine choices. The public trial loaded the four revised cars, and fitting the six Jaguar parts left £71,655 of the £75,000 test budget.
- The desktop race and meet flow passed 17 screens each in Chromium and Firefox. Firefox needed an audio output in the headless runner. The garage test verified all six views and night mode for 11 vehicles in the packaged trial.
- A WebKit reload during a 350Z download cancelled the old request. Reopening the dyno after a delayed download worked on screen changes, immediate refresh and normal reload. The guide test now checks the displayed car before replacing the save.
- The broader workshop checks caught a decal hidden behind a door panel of the XK8. Version 15.1 projects side graphics towards the outside of mirrored panels. Run `python tests/customisation.py` to check all 18 workshop close-ups on each revised body and the RCZ, followed by racing and meet views.

## Revline 14 · development/finish14

[Career entry](https://district-driver.onrender.com/?career=14) · [Mustang GT meet](https://district-driver.onrender.com/meet/?car=mustang&v=14) · [Roster and player guide](README.md#cars-and-saves)

### Gameplay checks

- [x] Check the red REV and white LINE wordmark, nine free starters and five additional models. Keep the seven retired models available to their existing owners.
- [x] Replace the phone grid with **Driver → Driver hub**. Verify the Guide, first-visit tips, replay control and the five unlocks at 15, 30, 60, 75 and 120 XP. Preserve full menu access for existing careers.
- [x] Keep multiple examples of the same model separate. Check purchases, names, swaps, paint, wear, timed runs, sales and recovery from a confirmed pink slip. Fill all 50 spaces and reload the garage.
- [x] Run the eight championships and repeat the eight-stop Crown Tour. Confirm the prize and season rollover survive reloading without a duplicate payment.
- [x] Rebuild bodywork and trim on the Mustang GT, Camaro Z28, MINI Coupé, 330Ci, CLK 320 and XK8. Check model dimensions and renders. Keep the CLK available for existing owners only.
- [x] Check touch layouts in WebKit and Chromium, including portrait and landscape.

- [x] Check the 29 named exhaust options, header and turbo manifold types and existing builds. Inspect all 14 active cars from the rear. Confirm the 350Z dual-exit alignment after correction.
- [x] Compare a rev at matched volume on three engines and test tuned overrun. Use WebKit and Chromium for the purchase, audition, comparison, refit, reload and unsaved test drives.

### Evidence for version 14

- The red menu build passed 77 WebKit checkpoints. The city layout test covered 14 screens at five viewport sizes in each engine, giving 70 checks per engine. These checks used mobile browser emulation.
- WebKit and Chromium passed `tests/guide.py` and `tests/collection.py`. The migration fixture retained seven retired cars while showing 14 in the dealership. The capacity fixture loaded 50 distinct serial numbers after a refresh.
- All nine starters completed the eight championships and 12 title defence seasons in the extended simulation. A legacy Citroën C2 also completed the career. The script pays for upgrades and servicing along the way. Reproduce the extended run with `TOUR_SEASONS=12 node tests/journey.mjs`.
- In `tests/crown.py`, WebKit and Chromium used a late-career fixture to race the last stop with a 350Z and check its payout, carbon finish and season rollover. Scripted results establish a path through the game. Human completion times and difficulty still need playtesting.

Run `node tests/exhaust.mjs`, `python tests/exhaust_audio.py` and `python tests/systems.py` for the exhaust checks. Set `ENGINE=webkit` for the second shop pass. Older fitted exhausts keep their original benefit when no new system is installed. Cosmetic tips on new cars leave power unchanged. An aftermarket system replaces the original exhaust effect.

### Live verification

- [x] Render published [50b1bf5](https://github.com/thelewb99/District-Driver/commit/50b1bf5e9dcb8625fd31d7d9b64677cad372d6a7) on 18 December 2026. The public career showed Revline with nine starter choices, £1,800 and a 14-car catalogue.
- [x] In the public Mustang trial, previewing Borla ATAK raised the displayed rating from 260 to 270 hp. **Hear rev** responded, and fitting it deducted £990 from the £75,000 test balance. In C2, a throttle hold took the crowd from two fans to three and awarded £3. Career cash was untouched in the isolated build tests.
- [x] The final automated layout pass covered 77 mobile WebKit screens and 12 desktop screens in each of Firefox and Chromium. The test-drive selector now fits at 320 pixels. Tunnel Tone recognises the new system and existing tailpipes.

### Remaining checks and limits

- [ ] Measure sustained frame rate, battery, memory pressure and audio interruptions on a physical iPhone.
- [ ] Playtest long sessions to tune payouts, progression speed and endgame difficulty.
- [ ] Review hand-built bodywork against further references, including the retired C2 widebody arch. The revised shapes are approximate. The 330Ci retains elements of its E46 M3 source.
- [ ] Replace or relicense the supplied noncommercial Honda body before any commercial release. See the [model credits](README.md#additional-models).

The map, races, workshop and auction opponents are local simulations. Cars uses recorded takes. Interactive driving still uses the engine model. The exhaust catalogue uses linked product references, with in-game tuning for prices, sounds and performance. Clearing browser data removes both the career and its local backup.

---

## Drag District archive

The following checks describe earlier releases. Historical public links use the same address as Revline and can now open a newer version.

## Studio 12 • baseline 7900821

- [x] Back up the previous main branch and preserve the imported assets.
- [x] Audit the 20-car catalogue and test the four replacement bodies.
- [x] Check upgrade previews, timing slips, C2, the rev limiter and existing saves.
- [x] Verify GitHub Actions and the Render deployment.
- At this point six bodies still needed review and the physical iPhone test remained outstanding.

## City career • development/city13

A box is checked after integration and a passing check. The legacy ladder, test drives and the C2 entrance remain available.

- [x] Recover an earlier cached version, retain a paid paint colour and reopen a bookmarked game.
- [x] Add versioned, per-car engineering data and keep test sessions separate.
- [x] Make the map, eight districts, rival encounters, event previews and multi-round bosses playable.
- [x] Test all twelve event types and reward calculations.
- [x] Test component wear, faults, tyre compounds, upgrades and servicing.
- [x] Test swaps, saved tuning presets, the rolling road and volume controls.
- [x] Test the used market, barn finds, auctions, property, jobs, staff and offline limits.
- [x] Test phone apps, contracts, shows and achievement rewards.
- [x] Protect the final vehicle and prevent duplicate pink slip outcomes.
- [x] Simulate progression through eight districts and replay after completion.
- [x] Check portrait and landscape, existing browser tests and offline launch.
- [x] Publish a tested commit to the existing Render service and verify the live site.

## Career 13 release evidence

[548976f](https://github.com/thelewb99/District-Driver/commit/548976f79dd79ec152d5c0d1575526fe284bbb14) went live on the existing Render service on 18 December 2026. Render deployment `dep-dciaeass728c7388f2qg` completed at 03:23 UTC. The public [career link](https://district-driver.onrender.com/?career=13) opened on France with 21 cars in the catalogue. Selecting the Circuit preview and rear camera in the [unsaved garage](https://district-driver.onrender.com/meet/?car=c2&review=13) rendered the C2 and its kit.

In the [unsaved meet test](https://district-driver.onrender.com/meet/?car=c2&v=13), the 1.4-litre C2 reversed into place. One throttle hold brought the crowd from one to three people, awarded 24 points and earned £5. Results vary with throttle and build. No starter was selected in the public career during this check.

## Career 13 regression notes

Older service workers can answer an updated page with an outdated module, including an engine with no race audio export. The reverse can happen during a reload. Release-specific module URLs and a backwards-compatible inspection export protect both paths.

## Career 13 verification

- Run the nine Node suites listed in the workflow for deterministic system checks and a playable progression path. The simulations covered all 128 race slots, including deciding heats, and found wins in all 12 event types. A fresh 75 hp C2 reached the final championship with a K20 swap after 119 starts. It started with £1,800 and paid for parts and service. The driver uses scripted inputs. This checks progression and does not estimate human play time.
- The browser tests exercised a real first race in WebKit and Chromium, a payout, wear, invitations, a bought part and a reload. A post-boss fixture confirmed that the last car stays protected, cancellation keeps the car and a confirmed stake is forfeited exactly once after a reload.
- The browser matrix passed 188 checkpoints in WebKit, Chromium and Firefox. A separate city matrix passed 120 viewport checks across 12 screens in mobile WebKit and Chromium, including rotation. Phone layouts covered 320 × 568, 375 × 667, 390 × 844, 393 × 852, 430 × 932 and landscape. Blender loaded the assets. Customisation and garage checks included the new C2.
- A local Lighthouse run on the starter menu scored 90 for performance, 100 for accessibility and 100 for best practices, with 441 KiB transferred. This measures the initial menu on one test machine. It does not measure 3D race frame rates.
- A prior cached build migrated with paid paint and funds intact. The offline career bookmark initially missed the cached entry page. The backup loader also left the corrupt primary value behind. Both cases have regression coverage in tests/device.py.
