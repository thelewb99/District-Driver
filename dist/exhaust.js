// Reference parts for the factory engine in each chassis. All prices, sound
// controls and power deltas are game design values, not manufacturer's claims.
// Never reorder rows: indices are saved in the "system" part of each build.
const references = {
  406: [
    "https://www.inoxcar.it/en/catalogo/brands/peugeot-en/406-en/peugeot-406-3-0-v6-coupe-en/pe406-06-80",
  ],
  mustang: [
    "https://www.borla.com/products/ford-mustang-gt-cat-back-exhaust-system-140067",
    "https://www.borla.com/products/ford-mustang-gt-cat-back-exhaust-system-140458",
  ],
  camaro: [
    "https://www.borla.com/products/chevrolet-camaro-ss-cat-back-exhaust-system-140028",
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
    "https://www.millteksport.com/Mini_Cooper_S_R56R58_Resonated_Quieter_CatBack_Exhaust_System_with_Twin_Round_Tailpipes--product--3671.html",
    "https://www.millteksport.com/Mini_Cooper_S_R56R58_NonResonated_Louder_CatBack_Exhaust_System_with_Twin_Oval_Tailpipes--product--3736.html",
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
]);
// Name, section, voice description, game cost, gain, openness, resonance,
// outlet diameter (mm), shape/layout, optional material. Zero retains OE tips.
const products = {
  mustang: [
    [
      "Borla S-Type",
      "140067 · Cat-back",
      "Deep V8 rumble",
      735,
      0.034,
      0.54,
      0.87,
      101.6,
    ],
    [
      "Borla ATAK",
      "140458 · Cat-back",
      "Hard-edged bark",
      990,
      0.039,
      0.88,
      1.08,
      101.6,
      "round",
      "polished",
    ],
  ],
  camaro: [
    [
      "Borla S-Type",
      "140028 · Cat-back",
      "Low LS1 growl",
      780,
      0.036,
      0.61,
      0.86,
      101.6,
    ],
  ],
  challenger: [
    [
      "MagnaFlow Street",
      "16484 · Cat-back · SE dual valance",
      "Mellow V6",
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
      860,
      0.023,
      0.56,
      0.84,
      101.6,
    ],
    [
      "Borla ATAK",
      "11812 · Axle-back · 2009–13 LS3",
      "Sharp V8 crackle",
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
      "Deep single exit",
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
      "Smoother top end",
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
      "Bright twin titanium tips",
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
      "Twin polished tips",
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
      "Milltek Resonated",
      "SSXM022 · Cat-back",
      "Twin round · restrained",
      710,
      0.032,
      0.32,
      0.88,
      86,
    ],
    [
      "Milltek Non-resonated",
      "SSXM024 · Cat-back",
      "Twin oval · raspy",
      820,
      0.044,
      0.74,
      1.08,
      96,
      "oval",
    ],
  ],
  xk8: [
    [
      "Adamesh Stage 1",
      "AJXK81 · Rear boxes · pre-A11049",
      "Oval tips · mellow",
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
      "Four polished tips",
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
      "Warm bass",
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
      "Twin polished · classic rasp",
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
const catalogue = new Map();
export function systems(id) {
  if (!catalogue.has(id)) {
    const turbo = stockTurbo.has(id),
      classic = id === "mgb";
    const rows = [
      ["Factory system", "Original exhaust", "Standard note", 0, 0, 0, 1, 0],
      [
        classic ? "Sports silencer" : "Cat-back",
        "Revline · Street",
        "Low and rounded",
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
    catalogue.set(id, Object.freeze(rows));
  }
  return catalogue.get(id);
}
export function systemFor(id, index) {
  return systems(id)[index] || systems(id)[0];
}
export function exhaustPart(id) {
  const rows = systems(id);
  return [
    "system",
    "Exhaust systems",
    "performance",
    rows.map((r) => r.name),
    rows.map((r) => r.cost),
    rows.map((r) => r.gain),
  ];
}
