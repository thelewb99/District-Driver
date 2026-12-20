# Revline fleet research

## Factory powertrains

The garage, strip, rolling road and career use the same stock power values. Power is rounded to mechanical horsepower, with PS and CV converted at 0.98632 bhp per metric horsepower. The figures below describe the simulation. Each make links to its technical reference.

| Vehicle | Layout | bhp | Peak Nm | Drive | Gears |
| --- | --- | ---: | ---: | --- | ---: |
| [2020 Audi RS 4 Avant](https://www.audi.com/en/on-a-different-level-the-audi-rs-4-avant-14951/emphatic-power-the-drivetrain-14954) | 2.9 V6 twin turbo | 444 | 600 | AWD | 8 |
| [2021 Ram 1500 TRX](https://www.media.stellantis.com/me-en/ram-archive/press/all-new-2021-ram-1500-trx-quickest-fastest-and-most-powerful-mass-produced-truck-in-the-world-with-702-horsepower-6-2-liter-supercharged-hemi-v-8-engine) | 6.2 V8 supercharged | 702 | 881 | AWD | 8 |
| [2023 Audi RS 3 Sedan Performance](https://www.audi.com/en/media-releases/the-highest-arts-audi-rs-3-performance-edition-14970) | 2.5 inline five turbo | 401 | 500 | AWD | 7 |
| [2023 BMW M3 Competition Touring](https://www.press.bmwgroup.com/global/article/detail/T0399336EN/the-first-ever-bmw-m3-touring?language=en) | 3.0 inline six twin turbo | 503 | 650 | AWD | 8 |
| [2023 Porsche 911 GT3 RS Tribute to Carrera RS 2.7](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-tribute-50-years-carrera-rs-27-monterey-car-week-usa-29459.html) | 4.0 flat six | 518 | 465 | RWD | 7 |
| [2025 Lamborghini Temerario](https://www.lamborghini.com/en-en/models/temerario-models/temerario) | 4.0 flat-plane V8 twin turbo hybrid | 907 | 788¹ | AWD | 8 |
| [2025 Lexus LC 500](https://pressroom.lexus.com/bolstering-excellence-2025-lexus-lc-500-500h/) | 5.0 V8 | 471 | 540 | RWD | 10 |
| [2025 Volkswagen Golf R](https://www.volkswagen-newsroom.com/en/the-new-golf-r-and-golf-r-variant-world-premiere-18466/the-turbocharged-engine-superior-333-ps-and-420-nm-18473) | 2.0 inline four turbo | 328 | 420 | AWD | 7 |
| [Jeep Grand Cherokee Trackhawk WK2](https://www.media.stellantis.com/uk-en/jeep/press/707-horsepower-2018-jeep-grand-cherokee-trackhawk-the-most-powerful-and-quickest-suv-ever) | 6.2 V8 supercharged | 707 | 875 | AWD | 8 |
| [2013 Ferrari F12berlinetta](https://autocatalogarchive.com/wp-content/uploads/2016/05/Ferrari-F12-Berlinetta-2013.pdf#page=34) | 6.3 V12 | 730 | 690 | RWD | 7 |
| [2018 Ferrari 812 Superfast](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/cs_ferrari_812_superfast_gbr.pdf#page=3) | 6.5 V12 | 789 | 718 | RWD | 7 |
| [2010 Aston Martin V12 Vantage](https://www.astonmartin.com/en/our-world/news/2020/3/2/vantage-sports-car-superiority-for-70-years-nbsp) | 6.0 V12 | 510 | 570 | RWD | 6 |

¹ The Temerario uses one simulated torque curve for the combined 920 CV powertrain. Its 788 Nm peak is a game estimate. The Vantage's nominal 6.0-litre engine displaces 5,935 cc. The 2.7 in the Porsche's name commemorates the earlier Carrera RS.

The game adds a 75 kg driver. Vehicle masses, rolling radii, aerodynamic drag, gear ratios, torque curves, idle speeds and launch settings include approximations. Multiple gearbox output shafts are reduced to one effective final drive. The 812 uses roughly [6% shorter gearing](https://www.motortrend.com/reviews/2018-ferrari-812-superfast-first-drive-review) than the [F12](https://www.caranddriver.com/ferrari/f12berlinetta/specs/2014/ferrari_f12berlinetta_ferrari-f12berlinetta_2014). Additional references cover the [Porsche PDK](https://download.newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf#page=2), [Lexus automatic](https://media.lexus.co.uk/wp-content/uploads/sites/3/pdf/230203M-LC-Tech-Spec.pdf#page=3) and [Aston Martin manual](https://www.xr793.com/wp-content/uploads/2021/04/2010-Aston-Martin-Model-Range.pdf#page=26).

The boost gauge uses separate factory targets, including the [BMW Competition](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-motordetails.html) and both [supercharged](https://www.netcarshow.com/ram/2021-1500_trx/) HEMIs. The Golf uses an estimated 1.7 bar based on the [Mk8 range](https://www.fcpeuro.com/Volkswagen-parts/mk8-golf-r). Fitting a different induction system replaces the stock one. The garage changes the flow upgrades to suit the fitted hardware. A donor engine brings its own stock induction and voice.

## Exhaust and intake sound

See the [header sound guide](HEADERS.md) for upstream hardware, manifold comparisons and audio tests.

The twelve engines use original pressure pulses for light load, heavy load and intake. Each has its own bank timing, pulse shape, resonances and throttle response. Each named exhaust changes the filter response, reflected pressure and attack while the engine keeps turning. The shop's **Reference** link opens the corresponding product page from [exhaust.js](exhaust.js). These are sound profiles. They preserve the imported model's outlets. Prices, gains, conversions and acoustic settings are game choices. Vehicle market, particulate filters and specific trims affect real-world fitment.

Two official audio clips informed the calibration. We analysed 200 ms windows of mono audio at 24 kHz, using a Hann window and 5 Hz frequency bins. In [Lamborghini's Temerario clip](https://www.lamborghini.com/sites/it-en/files/2026-02/temerario_endotermic%20Sound%208D%20240924.mp3), the opening has strong 60–65 and 110–115 Hz content. The pass at 18–22 seconds emphasises 255–315 and 455–510 Hz, with a higher peak near 1,580 Hz later in the clip. The synthetic engine idles at 930 rpm, giving 62 firing events per second, with resonances at 112, 286 and 481 Hz. [Porsche's 992 GT3 RS clip](https://www.porsche.com/middle-east/_oman_/models/911/911-gt3-rs/911-gt3-rs/) has strong 305–340 and 605–680 Hz content around 4–10 seconds. The profile gives extra weight to 328 and 650 Hz and reduces bass. Recording position and speed affect these peaks. The game includes no samples from either clip.

### YouTube comparisons

The links identify the cars, hardware and manoeuvres from the published titles and descriptions. Playback stalled at 0:00 on the official Temerario and F12 comparison pages. No YouTube audio was auditioned, measured or copied. The sound character column describes the game's synthesis.

| Car | In-game sound character | Engine reference | Exhaust comparison |
| --- | --- | --- | --- |
| Audi RS 4 | Alternating V6 banks and a compact turbo pulse | [Facelift RS sport exhaust](https://www.youtube.com/watch?v=rMMRl-8nv3I) | [Milltek B9 comparison](https://www.youtube.com/watch?v=0cqMsQZrEVE) |
| Ram TRX | Low cross-plane rumble and a rising belt whine | [Engine and supercharger](https://www.youtube.com/watch?v=eDRzxR-ShZA) | [Borla ATAK](https://www.youtube.com/watch?v=Zap1hH26eyQ) |
| Audi RS 3 | Five pulses per two revolutions and a pronounced intake bark | [Performance edition](https://www.youtube.com/watch?v=71ZUq1ZkeM4) | [Milltek 8Y feature](https://www.youtube.com/watch?v=B_ECQavNH_U) |
| BMW M3 Touring | Two groups of three cylinders with a short, raspy attack | [Stock G81](https://www.youtube.com/watch?v=8jnwlX5uH-4) | [Milltek GPF-back](https://www.youtube.com/watch?v=Nh4rHQ995DA) |
| Porsche GT3 RS | Light bass and a high flat-six crescendo | [Stock 992](https://www.youtube.com/watch?v=M_yC9uEJ_KU) | [Fabspeed on the Tribute](https://www.youtube.com/watch?v=-puchPprS8U) |
| Lamborghini Temerario | Flat-plane V8 climbing to 10,000 rpm | [Lamborghini](https://www.youtube.com/watch?v=RrbqGzZKvJk) | [Akrapovič titanium](https://www.youtube.com/watch?v=_neA96sdOFY) |
| Lexus LC 500 | Cross-plane V8 rumble with a broad intake note | [Cold start and revs](https://www.youtube.com/watch?v=85zs0LkAcKs) | [ARMYTRIX titanium](https://www.youtube.com/watch?v=R-nU9mWjN-I) |
| Volkswagen Golf R | Damped turbo four with quick airbox transients | [Mk8.5 with Akrapovič](https://www.youtube.com/watch?v=3En8FLoHyec) | [Milltek stock and Race](https://www.youtube.com/watch?v=kJy5cnhzneE) |
| Jeep Trackhawk | Shorter, brighter HEMI pulses and belt whine | [Start and revs](https://www.youtube.com/watch?v=m02N4LbIlb0) | [Stock and Borla](https://www.youtube.com/watch?v=7UC1845jWXI) |
| Ferrari F12 | Full midrange and a rising sixth crank order | [Stock and Novitec](https://www.youtube.com/watch?v=jNXMVVo3s40) | [Fabspeed Sport](https://www.youtube.com/watch?v=yU3Zh6lBq3Q) |
| Ferrari 812 | Fast pulse attack and strong upper harmonics | [Stock exhaust](https://www.youtube.com/watch?v=Lclg5A5sCsY) | [Novitec](https://www.youtube.com/watch?v=A6xas_3-bKM) and [valved system with X-pipe](https://www.youtube.com/watch?v=B2J1Anvtbgo) |
| V12 Vantage | Broad pulses and a deeper, slower-revving V12 | [Start and revs](https://www.youtube.com/watch?v=sHyMgS7PTKI) | [QuickSilver comparison](https://www.youtube.com/watch?v=q4-YaPbs2NQ) |

## Verification

Run the Node tests from the repository root. The Python tests use Playwright and accept a local Chromium executable via the CHROMIUM environment variable.

- `node tests/physics.mjs` checks stock output, torque, boost, drivetrain, launch and race timing.
- `node tests/engineering.mjs` and `node tests/garage_induction.mjs` check swaps, refits, upgrade compatibility and service.
- `node tests/dyno.mjs`, `node tests/exhaust.mjs`, `node tests/fleet-audio-pcm.mjs` and `node tests/recordings.mjs` check power curves, source mappings and audio layers.
- `python tests/exhaust_audio.py` renders every combination of stock engine and exhaust at 3,000 and 4,800 rpm. It compares normalised spectra within each car and across all twelve stock profiles. This checks for distinct timbres and headroom. It cannot establish the accuracy of a recording match.
- `python tests/audio.py`, `python tests/launch_audio.py` and `python tests/induction_audio.py` exercise throttle, limiter, intake, supercharger and turbo behaviour. `python tests/race_audio.py` checks that the career simulation stays silent.
