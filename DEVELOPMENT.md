# Drag District development checklist

## Studio 12 • baseline 7900821

- [x] Back up the previous main branch and preserve the imported assets.
- [x] Audit the 20-car catalogue and test the four replacement bodies.
- [x] Check upgrade previews, timing slips, C2, the rev limiter and existing saves.
- [x] Verify GitHub Actions and the Render deployment.
- [ ] Replace the six remaining approximate vehicle bodies with verified, freely licensed models.
- [ ] Measure frame pacing, sound and thermal performance on a physical iPhone.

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
- [ ] Publish a tested commit to the existing Render service and verify the live site.

## Regression notes

Older service workers can answer an updated page with an outdated module, including an engine with no race audio export. The reverse can happen during a reload. Release-specific module URLs and a backwards-compatible inspection export protect both paths.

## Career 13 verification

- Run the nine Node suites listed in the workflow for deterministic system checks and a playable progression path. The simulations covered all 128 race slots, including deciding heats, and found wins in all 12 event types. A fresh 75 hp C2 reached the final championship with a K20 swap after 119 starts. It started with £1,800 and paid for parts and service. The driver uses scripted inputs. This checks progression and does not estimate human play time.
- The browser tests exercised a real first race in WebKit and Chromium, a payout, wear, invitations, a bought part and a reload. A post-boss fixture confirmed that the last car stays protected, cancellation keeps the car and a confirmed stake is forfeited exactly once after a reload.
- The browser matrix passed 188 checkpoints in WebKit, Chromium and Firefox. A separate city matrix passed 120 viewport checks across 12 screens in mobile WebKit and Chromium, including rotation. Phone layouts covered 320 × 568, 375 × 667, 390 × 844, 393 × 852, 430 × 932 and landscape. Blender loaded the assets. Customisation and garage checks included the new C2.
- A local Lighthouse run on the starter menu scored 90 for performance, 100 for accessibility and 100 for best practices, with 441 KiB transferred. This measures the initial menu on one test machine. It does not measure 3D race frame rates.
- A prior cached build migrated with paid paint and funds intact. The offline career bookmark initially missed the cached entry page. The backup loader also left the corrupt primary value behind. Both cases have regression coverage in tests/device.py.

## Remaining checks and limits

- [ ] Measure sustained frame rate, battery, memory pressure and audio interruptions on a physical iPhone. Current mobile results come from browser emulation.
- [ ] Playtest longer sessions to tune payouts, progression speed and endgame difficulty. This release has no measured play-time guarantee.
- [ ] Resolve a small visible arch seam on the C2 widebody kit and replace the remaining approximate Mustang GT, Camaro Z28, 330Ci, CLK 320, MINI Coupé and XK8 meshes when suitable assets are available.
- [ ] Support duplicate builds of a single model before using all 50 possible spaces. The current save stores one build per model, for 21 distinct cars.
- [ ] Replace or relicense the supplied noncommercial Honda body before any commercial release. Consult the credits for each imported model.

The city uses the existing car catalogue for its eight rivals. The map and event stages are original, with simulated circuit and endurance decisions. The engines, tuning curves, workshop finances, opponent bids and procedural sound are game simulations. The phone and market are local to the save. Clearing browser data removes the career and its local backup.
