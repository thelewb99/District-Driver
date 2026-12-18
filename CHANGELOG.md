# Career 13 • Kestrel Bay

[Enter the city](https://district-driver.onrender.com/?career=13) or choose **Map** in your existing garage. A new career starts with a free car and £1,800. Pick France to try the 75 hp Citroën C2 1.4i.

## On the road

- Explore eight districts, with 96 ordinary events, eight optional pink slips and eight best-of-three championships. Earn reputation and win across different disciplines to challenge each boss. Replays pay less.
- Drag, rolling starts, speed traps, standing mile, hill climbs, simulated circuits, drift, endurance, time attack, brackets, traffic-light sprints and pink slips use different controls or goals. Read the short instructions on each starting grid. The events simulate driving and strategy on dedicated stages.
- Check grip, weather, projected time, failure risk and rival details before entering. Intervene during incidents or risk the consequences. Win a meet for a one-race boost. The original 12-rival ladder remains under Race.
- Pink slips require a second car, room for the prize and an explicit confirmation. Losing, quitting or reloading after accepting forfeits your staked car.

## Building and collecting

- Service 14 systems on each car. Pick tyre compounds, install supporting parts and choose compatible K20 turbo, 2JZ, LS3 or S85 conversions. The dyno shows simulated output for the fitted build, including previous runs, tuning and presets.
- Inspect used cars, negotiate, restore barn finds or bid against simulated buyers. Upgrade premises, buy equipment, hire a team and run customer jobs. Workshop earnings use the device clock and stop after eight hours away.
- Open the phone for contracts, shows, messages, rewards, audio and business tools. Nine sponsors and ten show classes offer different ways to earn.
- The C2 is an original game model. Its Circuit kit has a small visible seam at the widebody arch. The catalogue now has 21 models and stores one build per model, even where property capacity exceeds 21.

## Reliability

- Keep garage data in the existing browser profile. Saves include versioned city progress. Test drives remain separate.
- Restored compatibility with older cached scripts. The city bookmark and the regular start page share the same offline shell. Load online first to cache the game and the cars you want to use.
- Repaired the primary save when a valid backup can be recovered and browser storage is writable.
- [Development checks and remaining work](DEVELOPMENT.md)

# Studio 12

## Driving
- All 20 cars use a drivetrain model with gear ratios, a torque curve, weight transfer, tyre grip, wheelspin, forced induction and aerodynamic drag. The simulation runs at 120 steps per second independently of the display frame rate. Values are tuned for the game.
- Build boost with up to 16 taps. Tap on GO to launch, then shift in green. The first eight opponents run a quarter mile, the last four run a half mile.
- Open the timing slip on the results screen for reaction, acceleration and trap speeds. A dash means the car did not reach that speed or distance. Stats retains separate quarter and half mile records per car.

## Garage
- Bottom navigation, a scrollable parts list, full-screen viewing and a before/after toggle keep the preview visible while choosing upgrades. Tap the car name for build details, attribution and a reference photo.
- New tuning groups cover clutch, differential, intercooler, manifold, fuel, ECU, nitrous, final drive, launch assist and forced induction. New appearance groups cover tyre profile, camber, offset, glass film, underglow, headlight colour, liveries and decals.
- Four supplied bodies replace the previous CR-Z, Laguna Coupé, RCZ and 406 Coupé shells. See the [model register](README.md#additional-models) for credits. The Mustang GT, Camaro Z28, CLK 320, MINI Coupé and XK8 still have custom-built bodies. The 330Ci is still based on an E46 M3.
- Mechanical close-ups show illustrative cutaways. The raised bonnet is part of the cutaway. The car meshes do not have fully articulated interiors or working hinged panels.

## C2 and audio
- Hold to rev or blip the throttle as often as you like. Use the camera button to see the tailpipes. Engine and exhaust tuning affect the limiter, lift-off crackles and flames.
- The crowd moves towards a customised car and reacts to revs. Tips cap at £30 per visit. Beat both rivals to earn 5% more drive force for one race.
- Engine voices, induction, shifting, tyre noise and garage reflections are synthesised. The sound test covers extra engine layouts for future vehicles.

## Device and progress
- The sliders button opens device settings. Battery saver caps the display target at 30 fps and scales back rendering. The 60 fps mode is a target.
- Starter and dealership stock cards use pre-rendered WebP images. Opening a garage loads the 3D engine on demand. Owned and modified cars use the live renderer.
- Career schema 4 still reads dragDistrictV2. Valid prior saves are backed up before writes. Test sessions use separate storage. Stats shows earned achievements and collection shortcuts.
- [Try C2 without changing a career](https://district-driver.onrender.com/meet/?car=rcz). Test credit and upgrades are temporary.
