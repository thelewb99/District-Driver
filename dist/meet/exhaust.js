// Reference parts for the factory engine in each chassis. All prices, sound
// controls and power deltas are game design values, not manufacturer's claims.
// Never reorder rows: indices are saved in the "system" part of each build.
const references = {
  f12: [
    "https://www.fabspeed.com/ferrari-f12-berlinetta-sport-exhaust-system/",
    "https://www.novitecgroup.com/en/brands/ferrari/f12/f12-berlinetta/",
  ],
  "812": [
    "https://novitecgroup.com/en/brands/ferrari/812/812-superfast/",
    "https://www.fabspeed.com/fabspeed-ferrari-812-superfast-gts-x-pipe-2018/",
  ],
  v12vantage: [
    "https://quicksilverexhausts.store/collections/aston-martin/products/v12-vantage-rear-section-all-models",
    "https://www.fabspeed.com/aston-martin-v12-vantage-secondary-cat-bypass-x-pipe/",
  ],
  rs4: [
    "https://www.millteksport.com/Audi_RS4_B9_Avant_Resonated_Quieter_CatBack_Exhaust_System_with_Polished_Oval_Trims--product--5183.html",
    "https://www.millteksport.com/Audi_RS4_B9_AvantSportback_NonResonated_Louder_CatBack_Exhaust_System_with_Cerakote_Black_Oval_Trims--product--5192.html",
  ],
  trx: [
    "https://www.borla.com/products/ram-1500-trx-mid-section-exhaust-system-60717",
    "https://www.corsaperformance.com/products/catback-21189-xtreme-ram-trx",
  ],
  rs3: [
    "https://www.millteksport.com/80mm_Race_Non_Resonated_Loudest_OPFGPF_Back_System_For_Audi_RS3_8Y_SaloonSedan--product--5915.html",
    "https://www.millteksport.com/80mm_Resonated_Quieter_OPFGPF_Back_System_For_Audi_RS3_8Y_SaloonSedan--product--5791.html",
  ],
  m3touring: [
    "https://ac-schnitzer.co.uk/products/ac-schnitzer-silencer-for-bmw-m3-g81-touring-1812381510",
    "https://www.millteksport.com/Milltek_Sport_adds_even_more_excitement_to_the_new_BMW_M3_Touring--post--45.html",
  ],
  gt3rs: [
    "https://www.fabspeed.com/fabspeed-porsche-992-gt3-gt3-rs-titanium-valved-cat-back-exhaust-system-2022/",
    "https://www.fabspeed.com/fabspeed-porsche-992-gt3-gt3-rs-speedster-valved-nordschleife-cat-back-exhaust-system-2022/",
  ],
  temerario: [
    "https://www.lamborghini.com/en-en/newsroom/news/169",
    "https://capristoexhaust.com/products/lamborghini-temerario-valved-exhaust",
  ],
  lc500: [
    "https://www.armytrix.com/product/lexus-lc500-titanium",
    "https://www.fi-exhaust.com/web/products/product-detail.jsp?lang=en&pd_no=PD1633503402480",
  ],
  golfr: [
    "https://www.millteksport.com/VW_Golf_R_MK8MK85_80MM_Resonated_Quieter_OPF_Back_Exhaust_System_with_Polished_GT115_Trims--product--5634.html",
    "https://www.millteksport.com/VW_Golf_R_MK8MK85_80mm_System_with_Polished_Trims_Race_System_Loudest--product--5953.html",
  ],
  trackhawk: [
    "https://www.borla.com/products/jeep-grand-cherokee-trackhawk-cat-back-exhaust-system-140755",
    "https://www.borla.com/products/jeep-grand-cherokee-trackhawk-cat-back-exhaust-system-140756",
  ],
  406: [
    "https://www.inoxcar.it/en/catalogo/brands/peugeot-en/406-en/peugeot-406-3-0-v6-coupe-en/pe406-06-80",
  ],
  mustang: [
    "https://www.magnaflow.com/products/15815-magnaflow-street-series-performance-exhaust-system-15815",
    "https://www.magnaflow.com/products/15817-magnaflow-street-series-performance-exhaust-system-15817",
  ],
  camaro: [
    "https://americanracingheaders.com/products/camaro-z28-2014-2015-full-system",
  ],
  challenger: [
    "https://support.magnaflow.com/07techtips/pdfs/16484.pdf#page=1",
  ],
  corvette: [
    "https://www.borla.com/products/chevrolet-corvette-axle-back-exhaust-system-11811",
    "https://www.borla.com/products/chevrolet-corvette-axle-back-exhaust-system-11812",
  ],
  r33: [
    "https://www.hks-power.co.jp/en/product_db/muffler/db/11669",
    "https://www.hks-power.co.jp/en/product_db/muffler/db/183",
  ],
  "350z": [
    "https://www.hks-power.co.jp/en/product_db/muffler/db/15325",
    "https://www.borla.com/products/nissan-350z-cat-back-exhaust-system-140045",
  ],
  celica: [
    "https://www.hks-power.co.jp/en/product_db/muffler/db/3936",
    "https://www.fujitsubo.co.jp/products/detail/1203",
  ],
  e46: [
    "https://www.borla.com/products/bmw-323i-cat-back-exhaust-system-140084",
  ],
  tt: [
    "https://www.millteksport.com/Audi_TT_MK2_20_2WD_CatBack_Exhaust_System_with_Twin_Polished_JET_Trims--product--3496.html",
  ],
  m3: [
    "https://akrapovic.com/en/car/product/66?brandId=19&modelId=63&yearId=227",
  ],
  mini: [
    "https://www.millteksport.com/Mini_Cooper_SJCW_F56_LCI_Only_GPFOPF_Back_Exhaust_System_with_Polished_GT90_Trims--product--5096.html",
    "https://www.millteksport.com/Mini_Cooper_SJCW_F56_LCI_Only_GPFOPF_Back_Exhaust_System_with_Titanium_GT90_Trims--product--5098.html",
  ],
  escort: [
    "https://sportexdirect.co.uk/escort-mk34-1980-1990-1/sportex-ford-escort-performance-exhaust-system-mk34-1980-1990-s3-ff12s3",
  ],
  xk8: [
    "https://adamesh.co.uk/products/jaguar-xk8-xkr-sports-exhaust-system-stage-1-oval-tips-880-p?variant=40986374635604",
    "https://www.simplyperformance.com/shop/complete-xk8-xkr-x100-stainless-steel-exhaust-system-16529?category=755",
  ],
  vantage: [
    "https://quicksilverexhausts.store/collections/british-modern/products/aston-martin-v8-vantage-inc-amr-titanium-ultralight-rear-exhaust-section-2005-18",
    "https://www.fabspeed.com/aston-martin-v8-vantage-sport-cat-x-pipe-exhaust-system-2005-2010/",
  ],
  alpine: [
    "https://www.inoxcar.it/en/catalogo/brands/alpine-en/a110-en/alpine-a110-1-8-turbo-252cv-coupe-s-1-8-292cv-2018-en/a110-02",
  ],
  crz: ["https://www.hks-power.co.jp/en/product_db/muffler/db/14157"],
  clk: [
    "https://www.fox-sportauspuff.de/en/Mercedes-CLK-Typ-209-Cabrio-Coupe-final-silencer-exit-righ/MB121004-150",
  ],
  rcz: [
    "https://www.fox-sportauspuff.de/en/Peugeot-RCZ-final-silencer-on-one-side-2x106x71-Typ-32/PE130022-366",
  ],
  laguna: [
    "https://sportauspuff-direkt.de/en/sports-exhaust/fox-duplex-system-renault-laguna-iii-coupe-re-li-each-1x90mm-non-involuted.html",
  ],
  c2: [
    "https://sportexdirect.co.uk/c2-2003-2009/sportex-citroen-c2-performance-exhaust-back-box-14-16-2003-j4-bc05j4",
  ],
  mgb: [
    "https://www.mgocspares.co.uk/DocumentHandler/136689/mgoc-spares-mgb-catalogue-03-pdf#page=63",
  ],
};

export const stockTurbo = new Set([
  "tt",
  "r33",
  "mini",
  "alpine",
  "laguna",
  "rcz",
  "rs4",
  "rs3",
  "m3touring",
  "temerario",
  "golfr",
]);
const factoryTwins = new Set(["r33", "rs4", "m3touring", "temerario"]);
const supercharged = new Set(["trx", "trackhawk"]);
// Conversions replace the engine's original induction system. This resolver
// is shared by the parts catalogue, engine audio, power and cutaway view.
export function inductionFor(id, mods = {}) {
  const factoryTurbo = ["k20", "jz"].includes(mods.swap) ||
    (!["ls", "s85", "red_eye", "hellephant"].includes(mods.swap) && stockTurbo.has(id));
  const factoryBlower = ["red_eye","hellephant"].includes(mods.swap) || (!mods.swap && supercharged.has(id));
  const blower = mods.compressor === 2 || (factoryBlower && !mods.compressor);
  const twins = !mods.compressor && (mods.swap === "jz" || (!mods.swap && factoryTwins.has(id)));
  return { factoryTurbo, factoryBlower, twins, blower, turbo: !blower && (mods.compressor === 1 || factoryTurbo) };
}

// Synthetic voicings, independent of price, power and tip finish.
// EQ trims are dB and the rasp peak is Hz (0 keeps the engine's own peak).
// Pulse width, ringing and turbulent noise are ratios to the original motor.
// A signed reflection and its path length shape the standing waves. Collector
// sets the bank separation, from equal-length headers to open duals.
// Cutoff scales the muffler low-pass. Crackle colours existing overrun only.
// The last tuple describes the operating response. A fixed pipe mode (Hz,
// dB) blooms as harmonics sweep across it. Bite adds dB of upper-mid rasp
// under load. Attack scales transient strength. Burble sustains a soft lift
// texture and never arms the tuned ECU's backfires or exhaust flashes.
function sound(
  [bass, rasp, peak],
  [pulse, ring, grain],
  [reflection, length, collector],
  cutoff,
  crackle,
  [droneHz, drone, bite, attack, burble],
) {
  return Object.freeze({
    bass, rasp, peak, pulse, ring, grain, reflection, length, collector,
    cutoff, crackle, droneHz, drone, bite, attack, burble,
  });
}

// Name, section, voice description, sound, game cost, gain, openness,
// resonance, outlet diameter (mm), shape/layout, optional material.
// Zero retains OE tips. Keep every voicing beside its saved product row.
const products = {
  // The scanned tips and bumper surrounds stay in place on these shells.
  f12: [[
    "Fabspeed Sport", "Sport cats and X-pipe · F12", "Smoother banks, open upper register",
    sound([2, 7, 1570], [.75, 1.71, 1.52], [.39, .76, .64], 1.48, 1.47, [193, 2.17, 3.44, 1.27, .35]),
    2410, .038, .83, 1.06, 0,
  ], [
    "Novitec Inconel", "Valved system · F12", "Strong midrange, crisp lift",
    sound([5, 6, 1170], [.94, 1.53, 2.05], [-.33, 1.07, 1.28], 1.54, 1.56, [158, 2.8, 3.91, 1.38, .44]),
    3160, .042, .91, 1.02, 0,
  ]],
  "812": [[
    "Novitec", "Valved system · Superfast", "High V12 howl, hard-edged at speed",
    sound([1, 8, 1840], [.59, 1.96, 1.81], [.47, .62, .73], 1.69, 1.53, [217, 2.37, 3.78, 1.39, .39]),
    3270, .042, .91, 1.14, 0,
  ], [
    "Fabspeed X-Pipe", "Centre section · FS.FER.812.X", "Silky low note, bright at speed",
    sound([3, 4, 1420], [.91, .77, .71], [-.39, .84, .33], 1.29, 1.2, [188, 1.32, 2.53, 1.13, .21]),
    1680, .021, .58, 1.04, 0,
  ]],
  v12vantage: [[
    "QuickSilver Sport", "Rear section · AS095S", "Full low notes and a sharper upper midrange",
    sound([7, 5, 810], [1.21, 1.61, 1.78], [.36, .93, 1.23], 1.31, 1.36, [122, 2.34, 2.81, 1.19, .32]),
    1870, .031, .69, .95, 0,
  ], [
    "Fabspeed Competition", "Secondary bypass X-pipe", "Clear V12 with a hard top end",
    sound([2, 7, 1390], [.77, 1.79, 1.95], [-.24, 1.19, .47], 1.61, 1.43, [166, 1.85, 3.33, 1.29, .37]),
    1490, .038, .86, 1.09, 0,
  ]],
  rs4: [[
    "Milltek resonated", "Cat-back · SSXAU821", "Deep pulse, muted at cruise",
    sound([5, -1, 525], [1.31, .66, .79], [.33, .83, .53], .77, .94, [143, 1.43, 1.57, .96, .16]),
    1250, .031, .48, .93, 0,
  ], [
    "Milltek non-resonated", "Cat-back · SSXAU830", "Dry V6 bark, sharper lift",
    sound([3, 6, 1080], [.85, 1.56, 1.91], [-.29, 1.24, 1.16], 1.52, 1.47, [151, 2.12, 3.25, 1.26, .36]),
    1410, .039, .81, 1.08, 0,
  ]],
  trx: [[
    "Borla ATAK", "Mid-section · 60717", "Heavy bark over the blower",
    sound([5, 6, 770], [1.03, 1.74, 2.12], [.47, .86, 1.31], 1.56, 1.46, [121, 2.48, 3.15, 1.28, .42]),
    890, .027, .84, .98, 0,
  ], [
    "CORSA Xtreme", "Cat-back · 21189", "Crossed pipes, sharp-edged growl",
    sound([3, 7, 1100], [.76, 2.02, 2.26], [-.26, 1.15, .51], 1.65, 1.5, [138, 1.21, 4.06, 1.37, .4]),
    1910, .043, .91, 1.07, 0,
  ]],
  rs3: [[
    "Milltek 80 mm Race", "OPF-back · SSXAU974", "Five-cylinder howl",
    sound([3, 7, 1310], [.74, 1.94, 1.92], [.38, 1.17, .67], 1.45, 1.5, [155, 2.33, 3.68, 1.31, .38]),
    1200, .038, .88, 1.12, 0,
  ], [
    "Milltek 80 mm resonated", "OPF-back · SSXAU966", "Round five-cylinder pulse",
    sound([6, 1, 590], [1.22, .7, .88], [-.31, .92, .52], .86, .97, [129, 1.22, 1.58, .94, .17]),
    1120, .027, .46, .95, 0,
  ]],
  m3touring: [[
    "AC Schnitzer", "Rear silencer · G81", "Broad six-cylinder growl",
    sound([6, 3, 710], [1.32, 1.46, 1.61], [.38, .78, 1.27], 1.15, 1.28, [125, 1.69, 2.23, 1.11, .29]),
    1690, .028, .68, .94, 0,
  ], [
    "Milltek Sport", "Valved OPF-back · G81", "Short, bright turbo-six rasp",
    sound([3, 7, 1470], [.82, 1.84, 2.23], [-.21, 1.27, .6], 1.58, 1.44, [161, 2.2, 3.62, 1.32, .36]),
    1820, .038, .84, 1.09, 0,
  ]],
  gt3rs: [[
    "Fabspeed Valvetronic", "Titanium cat-back · 992", "Sharp boxer crescendo",
    sound([2, 8, 1750], [.62, 1.78, 1.67], [.45, .66, .71], 1.63, 1.43, [198, 1.97, 3.88, 1.36, .34]),
    2350, .036, .86, 1.13, 0,
  ], [
    "Fabspeed Nordschleife", "Valved cat-back · 992", "Fuller midrange, distinct bank pulses",
    sound([6, 4, 810], [1.17, 1.16, 1.61], [-.34, .93, 1.34], 1.31, 1.24, [146, 2.57, 2.9, 1.11, .25]),
    2040, .032, .72, .96, 0,
  ]],
  temerario: [[
    "Akrapovič titanium", "Lamborghini · HPEV", "High, clean flat-plane note",
    sound([1, 8, 1820], [.66, 1.48, .88], [.37, .67, .68], 1.58, 1.32, [212, 1.59, 3.27, 1.33, .23]),
    3200, .024, .8, 1.1, 0,
  ], [
    "Capristo", "Valved exhaust · 02LA14303007", "Firm midrange, metallic open valves",
    sound([6, 5, 1010], [1.06, 1.95, 1.96], [-.27, .9, 1.26], 1.41, 1.53, [163, 2.41, 3.6, 1.17, .41]),
    3120, .032, .83, .99, 0,
  ]],
  lc500: [[
    "ARMYTRIX titanium", "Valvetronic · LC 500", "Low V8 rumble, bright at speed",
    sound([5, 5, 950], [1.2, 1.66, 1.82], [.26, .89, 1.29], 1.26, 1.38, [118, 2.17, 2.93, 1.17, .33]),
    1880, .033, .74, .96, 0,
  ], [
    "Fi Exhaust", "T304 valved system · LC 500", "Clean low notes with a clear V8 howl",
    sound([3, 7, 1330], [.79, 1.81, 1.4], [-.39, 1.14, .64], 1.49, 1.28, [164, 1.85, 3.09, 1.23, .27]),
    1650, .035, .81, 1.08, 0,
  ]],
  golfr: [[
    "Milltek 80 mm resonated", "OPF-back · SSXVW630", "Soft-edged four-cylinder rumble",
    sound([6, -2, 570], [1.35, .58, .74], [.26, 1.08, .52], .76, .91, [172, 1.39, 1.53, .98, .19]),
    1050, .029, .46, .91, 0,
  ], [
    "Milltek 80 mm Race", "Race system · SSXVW667", "Sharp attack with a short rasp",
    sound([2, 7, 1450], [.73, 1.86, 2.32], [-.34, .75, 1.22], 1.53, 1.55, [188, 2.41, 3.95, 1.37, .43]),
    1360, .043, .9, 1.13, 0,
  ]],
  trackhawk: [[
    "Borla S-Type", "Cat-back · 140755", "Thick idle, hard midrange",
    sound([7, 3, 670], [1.34, 1.37, 1.56], [.34, .81, 1.28], 1.17, 1.3, [107, 1.97, 2.69, 1.12, .3]),
    1550, .03, .65, .89, 0,
  ], [
    "Borla ATAK", "Cat-back · 140756", "Open V8 roar above the belt whine",
    sound([4, 8, 1160], [.81, 2.21, 2.29], [-.33, 1.11, .85], 1.64, 1.59, [139, 2.73, 4.1, 1.4, .44]),
    1830, .042, .93, 1.05, 0,
  ]],
  mustang: [
    [
      "MagnaFlow Street 2.5″",
      "15815 · Crossmember-back",
      "Warm small-block burble",
      sound(
        [7, 8, 365],
        [1.32, 0.58, 1.84],
        [-0.57, 0.74, 1.38],
        0.86, 1.04,
        [108, 2.2, 0.85, 1.01, 0.26],
      ),
      735,
      0.034,
      0.54,
      0.87,
      69.85,
      "round",
      "polished",
    ],
    [
      "MagnaFlow Street 3″",
      "15817 · Crossmember-back",
      "Open duals · sharp bark",
      sound(
        [2, 8, 745],
        [0.81, 1.73, 2.32],
        [0.31, 1.26, 1.4],
        1.38, 1.51,
        [132, 2.8, 2.7, 1.2, 0.41],
      ),
      990,
      0.039,
      0.88,
      1.08,
      76.2,
    ],
  ],
  camaro: [
    [
      "ARH Z/28 Full System",
      "LS7 · Headers and 3″ X-pipe",
      "Deep LS7 bark · X-pipe",
      sound(
        [6, 8, 495],
        [0.85, 1.81, 1.62],
        [-0.46, 0.59, 0.53],
        1.28, 1.39,
        [116, 2.05, 3.1, 1.27, 0.36],
      ),
      780,
      0.036,
      0.69,
      0.87,
      101.6,
      "quad",
      "polished",
    ],
  ],
  challenger: [
    [
      "MagnaFlow Street",
      "16484 · Cat-back · SE dual valance",
      "Mellow V6 · low growl",
      sound(
        [5, 8, 515],
        [1.32, 0.49, 0.47],
        [0.51, 0.65, 1.37],
        0.73, 0.83,
        [119, 1.62, 0.9, 0.97, 0.18],
      ),
      710,
      0.031,
      0.49,
      0.91,
      0,
    ],
  ],
  corvette: [
    [
      "Borla S-Type II",
      "11811 · Axle-back · 2009–13 LS3",
      "Deep four-tip rumble",
      sound(
        [8, 8, 405],
        [1.34, 1.65, 1.05],
        [0.54, 0.58, 1.38],
        1.05, 1.08,
        [102, 2.36, 1.3, 1.12, 0.3],
      ),
      860,
      0.023,
      0.56,
      0.84,
      101.6,
    ],
    [
      "Borla ATAK",
      "11812 · Axle-back · 2009–13 LS3",
      "Sharp V8 bark",
      sound(
        [1, 7, 970],
        [0.76, 1.98, 2.21],
        [-0.18, 1.08, 1.18],
        1.52, 1.69,
        [144, 2.16, 3.9, 1.34, 0.46],
      ),
      1100,
      0.026,
      0.92,
      1.12,
      101.6,
    ],
  ],
  r33: [
    [
      "HKS Super Turbo",
      "31029-AN002 · Cat-back",
      "Deep single-exit growl",
      sound(
        [8, 6, 385],
        [1.17, 1.41, 1.38],
        [0.43, 1.19, 0.54],
        0.94, 1.19,
        [121, 2.25, 1.92, 1.09, 0.28],
      ),
      1080,
      0.051,
      0.69,
      0.84,
      124,
      "single",
    ],
    [
      "HKS silent Hi-Power",
      "31019-AN006 · Cat-back",
      "Silky straight-six rise",
      sound(
        [1, -5, 1270],
        [1.07, 0.27, 0.41],
        [-0.56, 0.69, 0.23],
        0.74, 0.59,
        [155, 0.38, 0.62, 0.82, 0.08],
      ),
      910,
      0.042,
      0.45,
      0.93,
      120,
      "single",
    ],
  ],
  "350z": [
    [
      "HKS Full Dual",
      "32009-BN001 · Cat-back",
      "Bright VQ trumpet",
      sound(
        [-1, 7, 885],
        [0.78, 2.14, 1.62],
        [0.35, 0.88, 1.26],
        1.41, 1.24,
        [172, 1.84, 3.42, 1.19, 0.32],
      ),
      1020,
      0.044,
      0.71,
      1.07,
      119,
      "round",
      "titanium",
    ],
    [
      "Borla S-Type Classic",
      "140045 · Cat-back",
      "Deep H-pipe burble",
      sound(
        [7, 4, 390],
        [1.26, 0.73, 1.07],
        [-0.54, 0.65, 0.74],
        0.89, 1.01,
        [124, 2.04, 1.38, 1.06, 0.3],
      ),
      850,
      0.037,
      0.61,
      0.85,
      114.3,
    ],
  ],
  celica: [
    [
      "HKS silent Hi-Power",
      "32016-AT018 · ZZT231",
      "Muted at cruise",
      sound(
        [2, -6, 1140],
        [1.29, 0.29, 0.36],
        [0.34, 1.32, 0.71],
        0.61, 0.53,
        [161, 0.26, 0.4, 0.77, 0.07],
      ),
      620,
      0.026,
      0.14,
      0.88,
      94,
    ],
    [
      "Fujitsubo Power Getter",
      "160-23075 · ZZT231 SS-II",
      "Bright high-rev rasp",
      sound(
        [-2, 9, 1580],
        [0.66, 2.31, 1.74],
        [-0.47, 0.74, 0.39],
        1.49, 1.29,
        [194, 1.34, 3.56, 1.21, 0.21],
      ),
      745,
      0.035,
      0.65,
      1.12,
      100,
    ],
  ],
  e46: [
    [
      "Borla S-Type",
      "140084 · Cat-back · 2001 330Ci",
      "Straight-six growl",
      sound(
        [5, 7, 545],
        [1.1, 1.48, 1.59],
        [0.39, 1.34, 0.82],
        1.08, 1.16,
        [131, 1.95, 2.12, 1.08, 0.25],
      ),
      820,
      0.035,
      0.58,
      0.89,
      86,
    ],
  ],
  tt: [
    [
      "Milltek Sport JET",
      "SSXAU145 · Cat-back · 2WD",
      "Low thrum · crisp on boost",
      sound(
        [5, 6, 690],
        [0.92, 1.76, 1.33],
        [0.33, 0.62, 0.71],
        1.27, 1.12,
        [168, 1.47, 2.6, 1.15, 0.22],
      ),
      745,
      0.038,
      0.55,
      0.93,
      85,
      "twin",
    ],
  ],
  m3: [
    [
      "Akrapovič Evolution",
      "Titanium · X-pipe & sports cats",
      "High-rev V8 howl",
      sound(
        [-2, 9, 1250],
        [0.72, 2.27, 0.89],
        [-0.56, 0.68, 0.34],
        1.46, 1.38,
        [179, 0.87, 4.15, 1.31, 0.33],
      ),
      1490,
      0.054,
      0.79,
      1.12,
      90,
      "round",
      "titanium",
    ],
  ],
  mini: [
    [
      "Milltek GT-90 Polished",
      "SSXM445 · GPF-back",
      "Street · rounded growl",
      sound(
        [6, 6, 435],
        [1.22, 0.84, 0.95],
        [0.49, 0.74, 0.88],
        0.81, 0.86,
        [149, 1.35, 1.27, 0.98, 0.14],
      ),
      710,
      0.032,
      0.32,
      0.88,
      90,
      "round",
      "polished",
    ],
    [
      "Milltek GT-90 Titanium",
      "SSXM447 · GPF-back",
      "Track · hard-edged rasp",
      sound(
        [-1, 9, 1050],
        [0.71, 2.11, 2.19],
        [-0.52, 1.3, 0.52],
        1.54, 1.58,
        [191, 1.12, 3.76, 1.23, 0.29],
      ),
      820,
      0.044,
      0.74,
      1.08,
      90,
      "round",
      "titanium",
    ],
  ],
  escort: [
    [
      "Sportex S3",
      "FF12S3 · Downpipe-back",
      "Single 3″ · CVH rasp",
      sound(
        [1, 8, 835],
        [0.76, 2.34, 2.38],
        [0.43, 0.78, 1.28],
        1.37, 1.41,
        [180, 2.2, 2.77, 1.14, 0.21],
      ),
      470,
      0.032,
      0.63,
      1.13,
      76.2,
      "single",
      "polished",
    ],
  ],
  xk8: [
    [
      "Adamesh Stage 1",
      "AJXK81 · Rear boxes · pre-A11049",
      "Mellow V8 rumble",
      sound(
        [6, 3, 315],
        [1.36, 0.53, 0.79],
        [0.48, 1.15, 1.19],
        0.73, 0.78,
        [108, 1.27, 0.73, 0.92, 0.16],
      ),
      580,
      0.021,
      0.46,
      0.82,
      108,
      "oval",
    ],
    [
      "Simply Performance",
      "X100 · Cat-back with X-pipe",
      "Full V8 growl",
      sound(
        [3, 8, 725],
        [0.88, 1.88, 1.41],
        [-0.35, 0.59, 0.61],
        1.26, 1.31,
        [132, 1.92, 2.53, 1.22, 0.31],
      ),
      980,
      0.039,
      0.73,
      1.04,
      114,
      "oval",
    ],
  ],
  vantage: [
    [
      "QuickSilver Ultralight",
      "AS100T · Titanium rear box",
      "Deep, rising to a snarl",
      sound(
        [7, 7, 605],
        [0.93, 1.58, 1.72],
        [0.42, 1.29, 1.21],
        1.17, 1.17,
        [126, 1.56, 3.6, 1.27, 0.32],
      ),
      1080,
      0.027,
      0.68,
      0.91,
      0,
    ],
    [
      "Fabspeed Sport Cat",
      "Sport Cat X-Pipe · Mid-section",
      "Bright on throttle",
      sound(
        [-1, 8, 1180],
        [0.69, 2.07, 1.13],
        [-0.51, 0.79, 0.43],
        1.52, 1.46,
        [152, 1.74, 3.03, 1.18, 0.29],
      ),
      1360,
      0.046,
      0.77,
      1.13,
      0,
    ],
  ],
  alpine: [
    [
      "Inoxcar A110.02",
      "Rear box · 2018+ 252 CV",
      "Tight turbo rasp",
      sound(
        [2, 8, 940],
        [0.78, 1.94, 2.06],
        [0.39, 0.94, 0.39],
        1.39, 1.4,
        [198, 1.61, 2.96, 1.22, 0.23],
      ),
      830,
      0.028,
      0.61,
      1.07,
      0,
    ],
  ],
  // Existing saves also retain access to compatible parts for retired cars.
  crz: [
    [
      "HKS silent Hi-Power",
      "32016-AH026 · ZF2 manual",
      "Soft high end",
      sound(
        [3, -4, 1460],
        [1.38, 0.4, 0.48],
        [0.43, 0.84, 0.67],
        0.62, 0.67,
        [174, 0.42, 0.57, 0.81, 0.05],
      ),
      565,
      0.023,
      0.36,
      0.93,
      65,
      "single",
    ],
  ],
  clk: [
    [
      "FOX Type 17",
      "MB121004-150 · Rear box",
      "Smooth V6 · throaty mids",
      sound(
        [6, 8, 515],
        [1.24, 1.32, 0.61],
        [0.52, 0.68, 1.39],
        0.93, 1.03,
        [121, 1.51, 1.01, 1.02, 0.17],
      ),
      815,
      0.023,
      0.57,
      0.9,
      80,
      "quad",
    ],
  ],
  406: [
    [
      "Inoxcar PE406.06.80",
      "Rear silencer · V6",
      "Warm V6 bass",
      sound(
        [8, 4, 410],
        [1.38, 0.52, 0.98],
        [0.31, 0.92, 0.78],
        0.82, 0.87,
        [132, 1.74, 0.78, 0.93, 0.12],
      ),
      495,
      0.019,
      0.44,
      0.88,
      80,
    ],
  ],
  rcz: [
    [
      "FOX Type 32",
      "PE130022-366 · Rear box",
      "Twin oval · smooth",
      sound(
        [2, -6, 570],
        [1.39, 0.25, 0.28],
        [0.54, 0.68, 0.15],
        0.59, 0.75,
        [156, 0.54, 0.68, 0.86, 0.09],
      ),
      620,
      0.026,
      0.46,
      0.94,
      106,
      "oval",
    ],
  ],
  laguna: [
    [
      "FOX Duplex",
      "Laguna III Coupé · Cat-back",
      "Split dual · throaty",
      sound(
        [5, 6, 515],
        [1.11, 1.45, 1.44],
        [0.44, 1.04, 1.37],
        1.07, 1.12,
        [146, 1.89, 1.89, 1.09, 0.2],
      ),
      825,
      0.034,
      0.56,
      0.91,
      90,
    ],
  ],
  c2: [
    [
      "Sportex J4",
      "BC05J4 · Rear box",
      "Single outlet · bright",
      sound(
        [-2, 8, 1280],
        [0.63, 2.21, 1.41],
        [0.48, 1.31, 0.76],
        1.34, 1.24,
        [209, 1.23, 2.34, 1.09, 0.08],
      ),
      360,
      0.021,
      0.56,
      1.08,
      98,
    ],
  ],
  mgb: [
    [
      "Double S Free Flow",
      "MGOC · Sports system",
      "Classic rasp",
      sound(
        [3, 8, 840],
        [0.78, 2.12, 2.33],
        [-0.39, 0.73, 1.35],
        1.29, 1.27,
        [163, 2.15, 1.92, 1.08, 0.19],
      ),
      480,
      0.032,
      0.64,
      1.09,
      61,
      "twin",
    ],
  ],
};

function make(
  [
    name,
    section,
    note,
    sound,
    cost,
    gain,
    open,
    pitch,
    mm,
    shape = "round",
    finish = "steel",
  ],
  source,
) {
  return Object.freeze({
    name,
    section,
    note,
    sound,
    cost,
    gain,
    open,
    pitch,
    mm,
    shape,
    finish,
    source,
  });
}
// The generic sections fit different lengths of underfloor pipe. Give each
// chassis a distinct base mode for those sections. These are mix tunings,
// independent of engine swaps, cosmetic tips, cost and power gains.
const chassisMode = {
  f12: 182, "812": 211, v12vantage: 127,
  rs4: 131, trx: 105, rs3: 159, m3touring: 124, gt3rs: 192,
  temerario: 206, lc500: 115, golfr: 171, trackhawk: 110,
  mustang: 112, camaro: 108, challenger: 128, corvette: 116,
  r33: 137, "350z": 148, celica: 179, e46: 142, tt: 157,
  m3: 153, mini: 166, escort: 174, xk8: 119, vantage: 135,
  alpine: 185, crz: 189, clk: 133, 406: 145, rcz: 162,
  laguna: 154, c2: 199, mgb: 169,
};
const catalogue = new Map();
export function systems(id, mods) {
  const { turbo } = inductionFor(id, mods);
  const cacheKey = id + (turbo ? ":turbo" : ":regular");
  if (!catalogue.has(cacheKey)) {
    const mode = chassisMode[id] ?? 148,
      classic = !turbo && ["mgb", "mustang", "escort"].includes(id);
    const rows = [
      [
        "Factory system",
        "Original exhaust",
        "Standard note",
        sound(
          [0, 0, 0],
          [1, 1, 1],
          [-0.28, 1, 1],
          1, 1,
          [mode, 0.16, 0.15, 0.82, 0],
        ),
        0,
        0,
        0,
        1,
        0,
      ],
      [
        classic ? "Sports silencer" : "Cat-back",
        "Revline · Street",
        classic ? "Soft, pulsing bass" : "Low and rounded",
        classic
          ? sound(
              [7, -4, 910],
              [1.42, 0.46, 0.9],
              [-0.54, 1.22, 1.18],
              0.62, 0.77,
              [mode - 6, 1.05, 0.68, 0.91, 0.12],
            )
          : sound(
              [7, -3, 980],
              [1.31, 0.58, 0.67],
              [-0.49, 1.19, 1.08],
              0.68, 0.74,
              [mode - 9, 1.86, 1.3, 1.06, 0.24],
            ),
        405,
        0.023,
        0.39,
        0.88,
        92,
      ],
      [
        "Straight pipe",
        "Revline · Track",
        "Raw and loud",
        sound(
          [1, 6, 1410],
          [0.72, 1.86, 2.78],
          [0.03, 0.63, 1.4],
          1.73, 1.67,
          [mode + 6, 3.21, 3.72, 1.33, 0.46],
        ),
        550,
        0.028,
        0.99,
        1.17,
        96,
        "round",
        "dark",
      ],
      classic
        ? [
            "Stainless manifold-back",
            "Revline · Classic",
            "Warm and open",
            sound(
              [4, 7, 490],
              [1.08, 1.58, 1.19],
              [0.52, 1.46, 0.35],
              1.21, 1.18,
              [mode + 3, 1.9, 1.79, 1.1, 0.22],
            ),
            600,
            0.037,
            0.52,
            0.96,
            76,
          ]
        : [
            "Sports cat",
            "Revline · High-flow catalyst",
            "Crisper under load",
            sound(
              [-1, 6, 1110],
              [0.84, 1.35, 1.24],
              [-0.36, 0.8, 0.92],
              1.19, 1.12,
              [mode + 11, 0.75, 2.42, 1.14, 0.17],
            ),
            475,
            0.021,
            0.28,
            1.05,
            0,
          ],
      turbo
        ? [
            "Turbo-back",
            "Revline · Downpipe to tail",
            "Prominent turbine note",
            sound(
              [4, 4, 1710],
              [0.94, 0.76, 1.87],
              [-0.18, 1.38, 0.35],
              1.47, 1.37,
              [mode - 2, 2.42, 2.97, 1.25, 0.35],
            ),
            955,
            0.061,
            0.78,
            0.96,
            100,
            "round",
            "titanium",
          ]
        : [
            "Resonated race system",
            "Revline · Track",
            "Smooth at high revs",
            sound(
              [1, 4, 645],
              [0.96, 0.38, 0.32],
              [0.51, 1.1, 0.16],
              0.9, 0.83,
              [mode + 14, 0.51, 2.13, 1.32, 0.27],
            ),
            790,
            0.043,
            0.51,
            0.94,
            98,
            "round",
            "titanium",
          ],
    ].map((row) => make(row));
    for (const [i, row] of (products[id] || []).entries())
      rows.push(make(row, references[id][i]));
    catalogue.set(cacheKey, Object.freeze(rows));
  }
  return catalogue.get(cacheKey);
}
export function systemFor(id, index, mods) {
  const rows = systems(id, mods);
  return rows[index] || rows[0];
}
export function exhaustPart(id, mods) {
  const rows = systems(id, mods);
  return [
    "system",
    "Exhaust systems",
    "performance",
    rows.map((r) => r.name),
    rows.map((r) => r.cost),
    rows.map((r) => r.gain),
  ];
}
