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

- [ ] Recover an earlier cached version, retain a paid paint colour and reopen a bookmarked game.
- [ ] Add versioned, per-car engineering data and keep test sessions separate.
- [ ] Make the map, eight districts, rival encounters, event previews and multi-round bosses playable.
- [ ] Test all twelve event types and reward calculations.
- [ ] Test component wear, faults, tyre compounds, upgrades and servicing.
- [ ] Test swaps, saved tuning presets, the rolling road and volume controls.
- [ ] Test the used market, barn finds, auctions, property, jobs, staff and offline limits.
- [ ] Test phone apps, contracts, shows and achievement rewards.
- [ ] Protect the final vehicle and prevent duplicate pink slip outcomes.
- [ ] Simulate progression through eight districts and replay after completion.
- [ ] Check portrait and landscape, existing browser tests and offline launch.
- [ ] Publish a tested commit to the existing Render service and verify the live site.

## Regression notes

Older service workers can answer an updated page with an outdated module, including an engine with no race audio export. The reverse can happen during a reload. Release-specific module URLs and a backwards-compatible inspection export protect both paths.
