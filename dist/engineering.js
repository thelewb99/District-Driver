import { chassis, drivetrain } from "./physics.js";
// Drag District career calibration, shared by the dyno, race and workshop.
// All vehicle state lives beside (never inside) the replaceable garage snapshot.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const number = (v, fallback = 0, lo = 0, hi = 1e6) =>
  Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
const round = Math.round;
const pct = (x) => round(x * 100) + "%";
const riskText = (x) => (x > 0 && x < 0.005 ? "&lt;1%" : pct(x));
const escapeText = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const powerStage = [0, 115, 260, 485, 805, 1250, 1800];
const stagePrice = [0, 1650, 5100, 12500, 36000, 89000, 190000];
const stages = [
  "Original build",
  "Fast road",
  "Hybrid boost",
  "Ported head",
  "Billet block",
  "Pro modified",
  "Unlimited",
];
// Purchase prices include intake, fittings, mapping and adapter hardware.
const donors = {
  k20: {
    name: "K20 turbo",
    audio: "celica",
    rpm: 8400,
    hp: 315,
    idle: 880,
    kg: 146,
    price: 6400,
    boost: 1.05,
    curve: [0.31, 0.57, 0.76, 0.97, 1, 0.91],
    reliability: 1.02,
    fit: "Compact four • transverse or longitudinal",
    size: "0.64 m",
    ids: null,
  },
  jz: {
    name: "2JZ-GTE",
    audio: "r33",
    rpm: 7200,
    hp: 385,
    idle: 810,
    kg: 264,
    price: 13200,
    boost: 1.15,
    curve: [0.42, 0.65, 0.94, 1, 0.94, 0.8],
    reliability: 1.15,
    fit: "Longitudinal inline six",
    size: "0.87 m",
    ids: [
      "350z",
      "e46",
      "clk",
      "mustang",
      "camaro",
      "challenger",
      "m3",
      "r33",
      "xk8",
      "vantage",
    ],
  },
  ls: {
    name: "LS3 V8",
    audio: "corvette",
    rpm: 6600,
    hp: 472,
    idle: 695,
    kg: 199,
    price: 15600,
    boost: 0,
    curve: [0.55, 0.81, 0.98, 1, 0.94, 0.79],
    reliability: 1.08,
    fit: "Longitudinal pushrod V8",
    size: "0.72 m",
    ids: [
      "350z",
      "e46",
      "clk",
      "mustang",
      "camaro",
      "challenger",
      "m3",
      "r33",
      "xk8",
      "mgb",
      "vantage",
      "corvette",
    ],
  },
  s85: {
    name: "S85 V10",
    audio: "V10",
    rpm: 8250,
    hp: 525,
    idle: 890,
    kg: 241,
    price: 28300,
    boost: 0,
    curve: [0.33, 0.59, 0.79, 0.94, 1, 0.87],
    reliability: 0.97,
    fit: "Large longitudinal V10",
    size: "0.81 m",
    ids: [
      "e46",
      "m3",
      "xk8",
      "clk",
      "vantage",
      "corvette",
      "mustang",
      "challenger",
    ],
  },
};
// Temperature °C, surface multiplier, brake multiplier, visibility, tyre wear.
const surfaces = {
  dry: [20, 1, 1, 1, 1],
  rain: [13, 0.82, 0.84, 0.79, 1.05],
  heavy: [10, 0.67, 0.72, 0.58, 1.16],
  snow: [-4, 0.48, 0.59, 0.65, 1.18],
  cold: [3, 0.89, 0.94, 0.95, 1.12],
  heat: [39, 0.98, 0.95, 0.94, 1.38],
  street: [18, 0.87, 0.89, 0.92, 1.17],
  strip: [26, 1.13, 1, 1, 1.06],
};
// Dry grip, wet correction, snow correction, cornering, wear, price, target psi.
const rubber = {
  road: ["Economy", 1, 1, 1, 1, 1, 0, 32],
  performance: ["Performance", 1.085, 1.025, 1, 1.05, 0.98, 225, 32],
  semi: ["Semi-slick", 1.19, 0.88, 0.81, 1.11, 1.16, 480, 30],
  slick: ["Racing slick", 1.28, 0.66, 0.64, 1.2, 1.41, 935, 27],
  radial: ["Drag radial", 1.31, 0.78, 0.72, 0.94, 1.18, 780, 26],
  drag: ["Drag slick", 1.44, 0.56, 0.49, 0.83, 1.55, 1550, 22],
  wet: ["Wet weather", 0.96, 1.31, 1.11, 1.03, 1.06, 375, 32],
  winter: ["Winter", 0.89, 1.15, 1.86, 1.015, 1.04, 420, 33],
  drift: ["Drift", 0.93, 0.95, 0.94, 1.05, 0.72, 510, 36],
};
// Label, failure, remedy, price of first reinforcement, full replacement.
const components = {
  engine: ["Engine", "Rod damage", "Forged internals", 1350, 1800],
  turbo: ["Boost system", "Turbo failure", "Uprated bearings", 950, 740],
  gearbox: ["Gearbox", "Gear failure", "Reinforced gearset", 1050, 980],
  clutch: ["Clutch", "Clutch slip", "Higher torque clutch", 480, 450],
  differential: [
    "Differential",
    "Excess wheelspin",
    "Competition LSD",
    710,
    570,
  ],
  shafts: ["Driveshafts", "Broken CV joint", "Chromoly shafts", 680, 510],
  suspension: ["Suspension", "Damper fade", "Remote reservoirs", 520, 340],
  brakes: ["Brakes", "Brake fade", "Vented discs & ducts", 480, 290],
  tyres: ["Tyres", "Tyre degradation", "Track carcass", 260, 210],
  radiator: ["Radiator", "Overheating", "Performance radiator", 850, 410],
  oil: ["Oil system", "Oil pressure drop", "Oil cooler & baffles", 370, 130],
  fuel: ["Fuel system", "Fuel starvation", "Pump & injectors", 640, 470],
  gasket: ["Head gasket", "Gasket failure", "Head studs & seals", 610, 780],
  intercooler: ["Charge cooler", "Heat soak", "Larger intercooler", 510, 390],
};
const keys = Object.keys(components);
const supportPrice = [1, 2.6, 6.2];
const boxPrice = 6400, drivePrice = 18500;
const activePart = (f, k) => Math.floor(number(f.support?.[k], 0, 0, 3));
const conditions = (f) =>
  Object.fromEntries(
    keys.map((k) => [k, number(f.condition?.[k], 100, 0, 100)]),
  );
const engineOf = (id, f) =>
  Object.hasOwn(donors, f.swap) &&
  (!donors[f.swap].ids || donors[f.swap].ids.includes(id))
    ? donors[f.swap]
    : null;
const known = (t, k, d, min, max) => number(t?.[k], d, min, max);
const mult = (t, k) => known(t, k, 1, 0.8, 1.2);
const stageFor = (f) => Math.floor(number(f.powerStage, 0, 0, 6));
// Installed hardware at list price. Retired engines, unfitted stages,
// repair labour and tuning presets are excluded from build value.
export function fittedValue(id, f = {}) {
  let value = engineOf(id, f)?.price || 0;
  for (let n = 1; n <= stageFor(f); n++) value += stagePrice[n];
  for (const key of keys)
    for (let n = 0; n < activePart(f, key); n++)
      value += round(components[key][3] * supportPrice[n]);
  if (f.sixSpeed) value += boxPrice;
  if (f.awd) value += drivePrice;
  if (Object.hasOwn(rubber, f.compound)) value += rubber[f.compound][6];
  return value;
}
function tyreKey(f, m) {
  return Object.hasOwn(rubber, f.compound)
    ? f.compound
    : ["road", "performance", "performance", "semi", "slick", "radial"][
        m.tyres || 0
      ] || "road";
}
function interpolate(curve, x) {
  const t = clamp(x, 0, 1) * 5,
    i = Math.min(4, Math.floor(t));
  return curve[i] + (curve[i + 1] - curve[i]) * (t - i);
}
export function powerAt(s, rpm) {
  const r = number(rpm, 0, 0, s.redline);
  const torque = interpolate(s.curve, r / s.redline) * s.torque;
  return { hp: (r * torque) / 7121, torque };
}
function strength(f, k) {
  return [1, 1.65, 3.25, 8.8][activePart(f, k)];
}
function capacity(f, k, v) {
  return (
    v * strength(f, k) * (0.47 + 0.0053 * number(f.condition?.[k], 100, 0, 100))
  );
}
function assess(ctx, id, weather, f, t) {
  const m = ctx.build(id).parts,
    car = ctx.getCar(id),
    originalDrive = ctx.base(id);
  const c = conditions(f),
    bonus = ctx.benefits?.() || {},
    donor = engineOf(id, f);
  const d = donor
    ? drivetrain(id, car[4], { ...m, swap: f.swap })
    : originalDrive;
  const stage = stageFor(f);
  const [ambient, traction, brakeRoad, visibility, wearFactor] =
    surfaces[weather] || surfaces.dry;
  const compound = tyreKey(f, m);
  const [tyre, baseGrip, wet, snow, turn, wear, , psi] = rubber[compound];
  const wetRoad = weather === "heavy" || weather === "rain",
    cold = ambient <= 5;
  const weatherGrip =
    traction *
    (wetRoad ? wet : weather === "snow" ? snow : cold ? Math.sqrt(snow) : 1);
  const pressure = known(t, "pressure", psi, 20, 44),
    camber = m.camber || 0;
  const suspension = known(t, "suspension", 0, -1, 1),
    aeroTune = known(t, "aero", 0, -1, 1);
  const differential = known(t, "differential", 0.45, 0.1, 0.9);
  const bias = known(t, "bias", 0.6, 0.1, 0.9);
  const gripTemp = clamp(ambient + 20 + baseGrip * 14, 26, 85);
  const drive = f.awd ? "AWD" : d.axle;
  const addedKg =
    (donor
      ? donor.kg -
        ({ I4: 147, I6: 217, V6: 186, V8: 220 }[originalDrive.spec.layout] ||
          175) +
        21
      : 0) +
    (f.awd && d.axle !== "AWD" ? 89 : 0) +
    stage * 6;
  const weight = round(d.mass + addedKg),
    front = clamp((d.front * d.mass + addedKg * 0.77) / weight, 0.36, 0.69);
  const redline = round(d.spec.limit * known(t, "limiter", 1, 0.9, 1.1));
  const blower = m.compressor === 2 || (!donor && d.spec.blower);
  const turbo =
    !blower &&
    !!(stage || m.compressor === 1 || (donor ? donor.boost : d.spec.turbo));
  const boost =
    turbo || blower
      ? Math.max(
          donor?.boost || d.peakBar || 0.67,
          stage ? 0.56 + stage * 0.46 : 0,
        ) * mult(t, "boost")
      : 0;
  const nominal = donor ? donor.hp * (d.hp / car[4]) : d.hp;
  const raw =
    (nominal + powerStage[stage]) *
    (1 + (boost ? 0.58 * (mult(t, "boost") - 1) : 0)) *
    (1 + 0.33 * (known(t, "limiter", 1, 0.9, 1.1) - 1));
  const hp = round(
    Math.min(2750, raw) *
      (0.65 + 0.0035 * c.engine) *
      (0.87 + 0.0013 * c.fuel) *
      (turbo ? 0.82 + 0.0018 * c.turbo : 1),
  );
  const sourceCurve = donor?.curve || d.curve;
  const maximum = Math.max(...sourceCurve);
  // Normalise the torque ordinate so the displayed peak is also on the dyno trace.
  const curve = sourceCurve.map((value) => value / maximum);
  let peak = 0;
  for (let i = 1; i <= 100; i++)
    peak = Math.max(peak, (i / 100) * interpolate(curve, i / 100));
  const torque = (hp * 7121) / (redline * peak);
  const finalDrive = f.sixSpeed
    ? 3.24
    : chassis[id][5] * [1, 0.94, 1.06, 1.12][m.finalDrive || 0];
  const factoryGears = f.sixSpeed
    ? [3.12, 2.06, 1.49, 1.13, 0.86, 0.63]
    : d.ratios;
  let gearError = false,
    last = Infinity;
  const ratios = factoryGears.map((v, i) => {
    const ratio =
      (v * number(t?.gears?.[i], 1, 0.8, 1.2)) / (f.sixSpeed ? 1 : finalDrive);
    if (ratio >= last) gearError = true;
    return (last = Math.min(ratio, last * 0.985));
  });
  const final = finalDrive * mult(t, "finalDrive");
  const massFactor = clamp((1350 / weight) ** 0.29, 0.86, 1.18);
  const downforce = clamp(
    (m.spoiler || 0) * 0.009 +
      (m.splitter || 0) * 0.01 +
      (m.diffuser || 0) * 0.009 +
      aeroTune * 0.095,
    -0.07,
    0.25,
  );
  const aero = d.aero * (1 + 0.63 * downforce - 0.005 * (m.hood || 0));
  const suspensionPerformance =
    (1 + 0.015 * (m.suspension || 0) + 0.018 * activePart(f, "suspension")) *
    (0.73 + 0.0027 * c.suspension);
  const pressureGrip =
    1 - 0.00077 * (pressure - psi) ** 2 - 0.006 * (pressure - psi);
  const grip = clamp(
    baseGrip *
      weatherGrip *
      (1 +
        0.026 * (m.differential || 0) +
        0.018 * activePart(f, "differential") +
        0.006 * (m.fitment || 0) -
        0.012 * camber) *
      pressureGrip *
      (0.57 + 0.0043 * c.tyres) *
      (0.91 + 0.0009 * c.differential) *
      (1 + 0.095 * (differential - 0.45) - 0.04 * suspension) *
      (drive === "AWD" && weatherGrip < 1 ? 1 + 0.19 * (1 - weatherGrip) : 1) *
      (1 + 0.033 * activePart(f, "tyres")) *
      (1 + 0.015 * (m.launch || 0) + (bonus.prep || 0)) *
      (1 + 0.06 * (mult(t, "launch") - 1)),
    0.21,
    2.25,
  );
  const handling =
    suspensionPerformance *
    massFactor *
    Math.sqrt(turn * weatherGrip) *
    (0.81 + 0.0019 * c.tyres) *
    (1 +
      downforce +
      0.048 * suspension -
      0.22 * Math.abs(differential - 0.45) +
      0.01 * camber -
      0.43 * Math.abs(front - 0.5) -
      0.001 * (pressure - psi) ** 2);
  const braking =
    brakeRoad *
    massFactor *
    (0.62 + 0.0038 * c.brakes) *
    (1 +
      0.028 * (m.brakes || 0) +
      0.013 * (m.pads || 0) +
      0.065 * activePart(f, "brakes")) *
    (1 - 0.58 * Math.abs(front + 0.06 - bias)) *
    Math.sqrt(baseGrip * (wetRoad ? wet : weather === "snow" ? snow : 1));
  const cooling =
    (0.87 + (0.13 * c.radiator) / 100) *
    (1 +
      0.23 * activePart(f, "radiator") +
      0.058 * (m.intercooler || 0) +
      0.038 * activePart(f, "intercooler")) *
    (1 - (ambient - 20) * 0.009);
  const oilCooling =
    (0.69 + 0.0031 * c.oil) * (1 + 0.17 * activePart(f, "oil"));
  const efficiency =
    d.efficiency +
    (f.awd && d.axle !== "AWD" ? -0.052 : 0) -
    0.001 * (100 - c.gearbox) -
    0.00055 * (100 - c.clutch);
  const dragLimit =
    Math.cbrt((hp * 745.7 * efficiency) / (0.6125 * aero)) * 2.23694;
  const rpmLimit =
    ((redline * 2 * Math.PI * d.radius) / (60 * ratios.at(-1) * final)) *
    2.23694;
  const topSpeed = round(Math.min(dragLimit, rpmLimit));
  const powerToWeight = (hp * 1000) / weight;
  const acceleration = clamp(
    Math.min(
      1.1 * grip * (drive === "AWD" ? 1.16 : drive === "FWD" ? 0.79 : 1),
      powerToWeight / 215,
    ) * 9.81,
    1,
    19,
  );
  const load = hp + (m.nitrous || 0) * 35 * mult(t, "nitrous");
  const original = Math.max(170, donor?.hp || car[4]);
  const stockNm = (original * 7121) / (d.spec.limit * peak);
  const dynTorque = torque * (1 + 0.04 * (m.nitrous || 0) * mult(t, "nitrous"));
  // A high-output chassis such as the Z/28 already has running gear sized
  // for its stock mass and power. Honour that baseline, even after a swap,
  // while keeping the extra demand of tuning, conversions and nitrous.
  const runningGear = Math.max(350, car[4] * ((chassis[id][0] + 75) / 1350) / 1.44);
  const demand = Math.sqrt(weight / 1350) * Math.max(1, Math.sqrt(load / runningGear));
  const oilHeat = 1 + Math.max(0, ambient - 20) / 100;
  const eventStress = 1 + 0.07 * number(f.fatigue, 0, 0, 1);
  const scale = (nom) => Math.max(nom, original);
  const loads = {
    engine: [
      load * (1 + 1.1 * Math.max(0, known(t, "limiter", 1, 0.9, 1.1) - 1)),
      scale(315) * (1.38 + 0.18 * (m.engine || 0)) * (donor?.reliability || 1),
      "hp",
    ],
    turbo: [
      (boost * oilHeat) / Math.sqrt(oilCooling),
      1.31 + 0.23 * (m.turbo || 0),
      "bar",
    ],
    gearbox: [
      dynTorque,
      Math.max(430, stockNm * 1.38) + 91 * (m.gearbox || 0),
      "Nm",
    ],
    clutch: [
      dynTorque,
      Math.max(420, stockNm * 1.31) + 178 * (m.clutch || 0),
      "Nm",
    ],
    differential: [demand, 1.47 + 0.21 * (m.differential || 0), "load"],
    shafts: [
      dynTorque * (drive === "AWD" ? 1.1 : 1),
      Math.max(530, stockNm * 1.54),
      "Nm",
    ],
    suspension: [demand, 1.54 + 0.105 * (m.suspension || 0), "load"],
    brakes: [
      demand,
      1.37 + 0.115 * (m.brakes || 0) + 0.059 * (m.pads || 0),
      "load",
    ],
    tyres: [demand, 1.38 * baseGrip + 0.095 * (m.tyres || 0), "load"],
    radiator: [
      load * oilHeat,
      scale(298) * 1.42 + 0.12 * original * (m.intercooler || 0),
      "hp",
    ],
    oil: [load * oilHeat, scale(290) * 1.66, "hp"],
    fuel: [load, scale(282) * 1.39 + 110 * (m.fuel || 0), "hp"],
    gasket: [
      load * (1 + boost * 0.055),
      scale(315) * 1.56 + 0.13 * original * (m.engine || 0),
      "hp",
    ],
    intercooler: [boost * oilHeat, 1.16 + 0.29 * (m.intercooler || 0), "bar"],
  };
  const stress = Object.fromEntries(
    keys.map((k) => {
      const [requested, safe, unit] = loads[k];
      const cap = capacity(f, k, safe),
        ratio = (requested * eventStress) / cap;
      const strain = Math.max(0, ratio - 0.91);
      const danger = !requested
        ? 0
        : clamp(strain * 0.38 + Math.max(0, 68 - c[k]) * 0.008, 0, 1);
      return [
        k,
        {
          load: requested,
          capacity: cap,
          ratio,
          danger,
          unit,
          maxed: activePart(f, k) === 3,
        },
      ];
    }),
  );
  const faults = keys
    .filter((k) => stress[k].danger > 0)
    .sort((a, b) => stress[b].danger - stress[a].danger);
  const hazard = faults.reduce((sum, k) => sum + stress[k].danger, 0);
  const risk = clamp(
    (1 - Math.exp(-0.36 * hazard)) * (1 - (bonus.reliability || 0) * 3),
    0,
    0.86,
  );
  const warnings = faults
    .slice(0, 4)
    .map(
      (k) =>
        components[k][0] +
        (c[k] < 68
          ? " at " + round(c[k]) + "% · service due"
          : " at " +
            pct(stress[k].ratio) +
            " load · " +
            (activePart(f, k) < 3 ? components[k][2] : "lower power")),
    );
  if (wetRoad && wet < 0.95)
    warnings.push("Poor wet grip · fit wet weather tyres");
  if (weather === "snow" && compound !== "winter")
    warnings.push("Snow · fit winter tyres");
  if (gearError) warnings.push("Gears overlap · reset the ratios");
  return {
    id,
    name: car[2],
    engine: donor?.name || "Factory " + d.spec.label,
    audioId: donor?.audio || id,
    swap: donor ? f.swap : "",
    drive,
    weight,
    front,
    hp,
    torque,
    curve: [...curve],
    idle: d.spec.idle,
    redline,
    ratios,
    gearError,
    finalDrive: final,
    compound,
    tyre,
    pressure,
    boost,
    turbo,
    blower,
    nitrous: d.nitroLeft / mult(t, "nitrous"),
    nitrousPower: mult(t, "nitrous"),
    cooling,
    oilCooling,
    grip,
    handling,
    braking,
    visibility,
    wearFactor: wearFactor * wear,
    ambient,
    tyreTemp: gripTemp,
    weather,
    efficiency,
    aero,
    radius: d.radius,
    shiftDelay: Math.max(
      0.08,
      (f.sixSpeed ? 0.14 : d.shiftDelay) + 0.0012 * (100 - c.clutch),
    ),
    acceleration,
    powerToWeight,
    topSpeed,
    downforce,
    suspensionPerformance,
    engineStress: stress.engine.ratio,
    gearboxStrength: stress.gearbox.capacity,
    clutchCapacity: stress.clutch.capacity,
    turboResponse: turbo
      ? Math.max(
          0.14,
          0.36 +
            0.014 * (m.turbo || 0) -
            0.021 * (m.manifold || 0) -
            0.018 * (m.ecu || 0),
        )
      : 0.045,
    fuelDelivery: stress.fuel.capacity,
    stress,
    condition: c,
    faults,
    risk,
    reliability: 1 - risk,
    warnings,
    launch: mult(t, "launch"),
    bias,
    differential,
    mods: {
      ...m,
      swap: donor ? f.swap : undefined,
      powerStage: stage,
      tune: t,
    },
  };
}

export function stats(ctx, id = ctx.S.carId, weather = "dry", tuneOverride) {
  const f = ctx.city.fleet[id] || {};
  return assess(
    ctx,
    id,
    Object.hasOwn(surfaces, weather) ? weather : "dry",
    f,
    tuneOverride || f.tune || {},
  );
}

// A single weighted draw per race. Healthy systems at safe load cannot
// randomly fail. Only risks disclosed by the pre-race stress model can trigger.
export function incident(s, opts = {}, rng = Math.random) {
  if (!s?.faults?.length || !s.risk) return null;
  const style =
    { conservative: 0.46, balanced: 1, attack: 1.55, push: 1.55 }[opts.style] ||
    1;
  const heat = number(opts.heat, 90, 0, 180),
    spin = number(opts.spin, 0, 0, 1);
  const duration = number(opts.duration, 15, 0, 900),
    exposure = clamp(0.76 + Math.sqrt(duration / 240), 0.78, 1.75);
  const probability = clamp(
    s.risk *
      style *
      exposure *
      (1 + 0.009 * Math.max(0, heat - 101) + spin * 0.12),
    0,
    0.95,
  );
  if (rng() >= probability) return null;
  const weights = s.faults.map(
    (k) =>
      s.stress[k].danger *
      (["oil", "engine", "gasket", "intercooler", "radiator", "turbo"].includes(
        k,
      )
        ? 1 + Math.max(0, heat - 96) * 0.039
        : ["tyres", "differential", "shafts", "clutch"].includes(k)
          ? 1 + spin + number(opts.launch, 0, 0, 1) * 0.35
          : k === "brakes"
            ? 1 + duration / 90
            : 1),
  );
  let roll = rng() * weights.reduce((n, w) => n + w, 0);
  let i = 0;
  while (i < weights.length - 1 && roll > weights[i]) roll -= weights[i++];
  const key = s.faults[i],
    [part, name, upgrade] = components[key];
  const severity = clamp(
    0.12 + 0.31 * s.stress[key].danger + 0.08 * style,
    0.13,
    0.53,
  );
  const handling = ["tyres", "brakes", "suspension", "differential"].includes(
    key,
  );
  const low = s.condition[key] < 68;
  return {
    key,
    name,
    severity,
    power: handling ? 1 - severity * 0.25 : 1 - severity,
    grip: ["differential", "tyres", "shafts"].includes(key) ? 1 - severity : 1,
    braking: key === "brakes" ? 1 - severity : 1,
    handling: handling ? 1 - severity : 1,
    cause:
      part +
      (low
        ? " at " + round(s.condition[key]) + "% condition"
        : " at " + pct(s.stress[key].ratio) + " load"),
    fix: low
      ? "Service " + part.toLowerCase()
      : s.stress[key].maxed
        ? "Refit a lower power stage"
        : upgrade,
  };
}
function fleet(ctx) {
  const id = ctx.S.carId;
  const f = (ctx.city.fleet[id] ??= {});
  if (!Array.isArray(f.serviceLog)) f.serviceLog = [];
  if (!f.support || typeof f.support !== "object" || Array.isArray(f.support))
    f.support = {};
  f.condition = conditions(f);
  return f;
}
function record(f, text, changes) {
  f.serviceLog.unshift({ at: Date.now(), text, changes });
  f.serviceLog = f.serviceLog.slice(0, 30);
}
export function wear(ctx, e, result) {
  const f = fleet(ctx);
  const s = stats(ctx, ctx.S.carId, e.weather);
  const duration = number(result.time, 17, 0, 1200);
  const stress = number(result.stress, 1, 0, 2);
  const damage = result.damage || result.incident;
  const issue = damage && keys.includes(damage.key) ? damage : null;
  const endurance = ["circuit", "endurance"].includes(e.mode);
  const steering = endurance || ["hill", "drift", "time"].includes(e.mode);
  const multiplier =
    clamp(0.58 + duration / 80, 0.55, 3.5) *
    (0.48 + 0.52 * stress) *
    (1 + 0.13 * number(f.fatigue, 0, 0, 1));
  const changes = {};

  for (const key of keys) {
    const before = f.condition[key],
      r = s.stress[key];
    const intensity =
      key === "tyres"
        ? s.wearFactor * (e.mode === "drift" ? 3.2 : 1.15)
        : key === "oil"
          ? 1 / s.oilCooling
          : key === "brakes"
            ? steering
              ? 1.4
              : 0.23
            : key === "suspension"
              ? steering
                ? 0.74
                : 0.2
              : key === "clutch"
                ? 0.67
                : key === "engine"
                  ? 0.55
                  : key === "turbo" || key === "intercooler"
                    ? s.boost
                      ? 0.58
                      : 0
                    : 0.33;
    const loss =
      multiplier *
        intensity *
        (0.41 + Math.min(3, r.ratio ** 2)) *
        (1 - 0.085 * activePart(f, key)) +
      (issue?.key === key ? number(issue.severity, 0.3, 0, 1) * 18 : 0);
    const after = round(Math.max(0, before - loss) * 100) / 100;
    changes[key] = [before, after];
    f.condition[key] = after;
  }
  f.fatigue = clamp(
    number(f.fatigue, 0, 0, 1) * 0.94 +
      0.039 * stress +
      0.045 * Number(!!issue),
    0,
    1,
  );
  f.runCount = number(f.runCount) + 1;
  const worst = keys.reduce((a, b) =>
    f.condition[a] < f.condition[b] ? a : b,
  );
  const lossOrder = [...keys].sort(
    (a, b) => changes[b][0] - changes[b][1] - (changes[a][0] - changes[a][1]),
  );
  const report = [
    issue
      ? issue.name + " · " + issue.cause + ". " + issue.fix + "."
      : "No mechanical incident recorded.",
    lossOrder
      .slice(0, 3)
      .map(
        (k) =>
          components[k][0] +
          " −" +
          (changes[k][0] - changes[k][1]).toFixed(1) +
          "%",
      )
      .join(" · "),
    "Lowest condition · " +
      components[worst][0] +
      " " +
      round(f.condition[worst]) +
      "%. Full report in Service history.",
  ];
  record(
    f,
    (e.name || "Career event") +
      " · " +
      (issue ? issue.name : "Finished") +
      " · " +
      duration.toFixed(2) +
      " s",
    changes,
  );
  return report;
}

// All offers are regenerated against the latest garage state on confirmation.
// The order ID includes the target stage, so a double tap cannot buy the next one.
function offers(ctx) {
  const id = ctx.S.carId,
    f = ctx.city.fleet[id] || {},
    m = ctx.build(id).parts;
  const bonus = ctx.benefits?.() || {},
    equipment = bonus.equipment || {};
  const labour = number(bonus.repair, 1, 0.4, 1),
    fabrication = number(bonus.fabrication, 1, 0.4, 1);
  const support = { ...f.support },
    condition = conditions(f);
  const result = new Map(),
    s = stats(ctx),
    stress = s.stress;
  function add(order, label, cost, patch, detail) {
    result.set(order, {
      id: order,
      label,
      price: Math.max(0, round(cost)),
      patch,
      detail,
    });
  }
  let service = 0;
  const recommended = { ...support };
  let pack = 0,
    jobs = 0;
  for (const key of keys) {
    const [part, , upgrade, cost, base] = components[key];
    if (condition[key] < 100) {
      const action =
        key === "oil"
          ? "Change oil"
          : key === "engine" && condition.engine < 65
            ? "Rebuild engine"
            : key === "tyres"
              ? "Replace tyres"
              : (condition[key] < 40 ? "Replace " : "Service ") +
                part.toLowerCase();
      const amount = round(
        Math.max(2, ((base * (100 - condition[key])) / 120) * labour),
      );
      service += amount;
      add(
        "repair-" + key,
        action,
        amount,
        {
          condition: { ...condition, [key]: 100 },
          fatigue: number(f.fatigue) * 0.93,
        },
        "Restore " + part.toLowerCase() + " to 100%.",
      );
    }
    const tier = activePart(f, key);
    if (tier < 3) {
      const price = round(
        cost *
          supportPrice[tier] *
          fabrication *
          (key === "engine" && equipment.stand ? 0.92 : 1),
      );
      add(
        "support-" + key + "-" + (tier + 1),
        upgrade + " · " + (tier + 1),
        price,
        {
          support: { ...support, [key]: tier + 1 },
          condition: { ...condition, [key]: 100 },
        },
        part +
          " capacity +" +
          round(100 * ([1, 1.65, 3.25, 8.8][tier + 1] / strength(f, key) - 1)) +
          "%. Includes fitting and replacement.",
      );
      if (stress[key].danger > 0 && condition[key] >= 68) {
        recommended[key] = tier + 1;
        jobs++;
        pack += price;
      }
    }
  }
  if (service > 0)
    add(
      "service",
      "Full service",
      service,
      { condition: conditions({}), fatigue: 0 },
      "Repair all worn components, replace fluids and reset accumulated stress.",
    );
  if (jobs > 1) {
    const next = { ...condition };
    for (const k of keys) if (recommended[k] !== support[k]) next[k] = 100;
    add(
      "bundle-" + jobs,
      "Reinforce " + jobs + " weak points",
      pack,
      { support: recommended, condition: next },
      keys
        .filter((k) => recommended[k] !== support[k])
        .map((k) => components[k][0])
        .join(" · ") +
        ". One level per part. Check the remaining risk before racing.",
    );
  }
  const paid = Math.floor(number(f.unlockedStage, stageFor(f), 0, 6));
  for (let k = 0; k <= Math.min(6, paid + 1); k++)
    if (k !== stageFor(f)) {
      add(
        "stage-" + k,
        stages[k],
        k <= paid ? 0 : stagePrice[k] * fabrication,
        { powerStage: k, unlockedStage: Math.max(paid, k) },
        k
          ? "Stage " +
              k +
              " induction, internals and mapping. Supporting parts sold separately."
          : "Refit the previous engine setup without the power pack.",
      );
    }
  if (!f.sixSpeed)
    add(
      "box",
      "Six-speed dog box",
      boxPrice * fabrication,
      { sixSpeed: true, ownsBox: true },
      "Quick shifts, a taller top gear and closer intermediate ratios.",
    );
  else
    add(
      "originalBox",
      "Original gearbox",
      0,
      { sixSpeed: false },
      "Refit your garage transmission.",
    );
  if (f.ownsBox && !f.sixSpeed) result.get("box").price = 0;
  if (f.awd)
    add(
      "originalDrive",
      "Original drivetrain",
      0,
      { awd: false },
      "Return to the original drive layout.",
    );
  else if (s.drive !== "AWD")
    add(
      "awd",
      "AWD conversion",
      f.ownsAWD ? 0 : drivePrice * fabrication,
      { awd: true, ownsAWD: true },
      "Better starts and wet traction. Adds 89 kg and extra driveline losses.",
    );
  const current = tyreKey(f, m);
  for (const [k, [name, , , , , , price]] of Object.entries(rubber)) {
    if (k === current) continue;
    const have = Array.isArray(f.tyreSets) ? f.tyreSets : [];
    add(
      "rubber-" + k,
      name,
      have.includes(k) ? 0 : price * (equipment.tyres ? 0.85 : 1),
      { compound: k, tyreSets: [...new Set([...have, k])] },
      "Override the garage compound. Tyre condition is shared across your sets.",
    );
  }
  if (f.compound)
    add(
      "auto",
      "Follow garage tyres",
      0,
      { compound: null },
      "Match the compound to the tyre package selected in the garage.",
    );
  for (const [k, donor] of Object.entries(donors)) {
    if ((donor.ids && !donor.ids.includes(id)) || f.swap === k) continue;
    const have = Array.isArray(f.donors) ? f.donors : [];
    const mounting =
      (s.drive === "FWD" || id === "mgb" ? 2100 : 1200) +
      (k === "s85" ? 3300 : 0);
    const ecu = bonus.tuning || m.ecu ? 0 : 690;
    const adapter = m.gearbox >= 3 || f.sixSpeed ? 650 : 1300;
    const price = have.includes(k)
      ? 0
      : donor.price + round((mounting + adapter + ecu) * fabrication);
    add(
      "swap-" + k,
      donor.name,
      price,
      { swap: k, donors: [...new Set([...have, k])] },
      donor.fit +
        " · " +
        donor.size +
        " · " +
        donor.kg +
        " kg · " +
        donor.rpm.toLocaleString("en-GB") +
        " rpm. " +
        (price
          ? "Engine " +
            ctx.money(donor.price) +
            " plus " +
            ctx.money(price - donor.price) +
            " mounts, transmission adapter and ECU integration."
          : "Your engine is in storage.") +
        " Retains the current service condition and map.",
    );
  }
  if (f.swap)
    add(
      "stock",
      "Original engine",
      0,
      { swap: null },
      "Refit the factory engine and retain all purchased donors.",
    );
  return result;
}
function quote(ctx, item, weather = "dry") {
  const f = { ...ctx.city.fleet[ctx.S.carId], ...item.patch };
  return assess(ctx, ctx.S.carId, weather, f, f.tune || {});
}
export function workOrder(ctx, key) {
  const item = offers(ctx).get(key);
  if (!item || !Number.isSafeInteger(ctx.S.cash) || ctx.S.cash < item.price)
    return false;
  const f = fleet(ctx);
  Object.assign(f, item.patch);
  ctx.S.cash -= item.price;
  const receipt = item.label + " · " + (item.price ? ctx.money(item.price) : "refitted");
  record(f, receipt);
  if (item.price) ctx.log?.("Workshop · " + receipt);
  ctx.save();
  return true;
}

const tabs = {
  service: "Service",
  power: "Power",
  swaps: "Swaps",
  tyres: "Tyres",
  history: "History",
};
const surfacesList = {
  dry: "Dry road",
  rain: "Rain",
  heavy: "Heavy rain",
  snow: "Snow",
  cold: "Cold night",
  heat: "Heatwave",
  street: "Unprepared",
  strip: "Drag strip",
};
function reading(part, n) {
  return (
    Number(n).toFixed(part.unit === "bar" || part.unit === "load" ? 2 : 0) +
    (part.unit === "load" ? "" : " " + part.unit)
  );
}
function specification(s) {
  const rows = [
    ["Engine", s.engine],
    ["Power to weight", round(s.powerToWeight) + " hp/t"],
    ["Launch acceleration", s.acceleration.toFixed(1) + " m/s²"],
    ["Maximum speed", s.topSpeed + " mph"],
    ["Front weight", pct(s.front)],
    ["Drag area", s.aero.toFixed(3) + " m²"],
    ["Downforce gain", pct(s.downforce)],
    ["Braking", pct(s.braking)],
    ["Handling", pct(s.handling)],
    ["Grip", pct(s.grip)],
    ["Suspension", pct(s.suspensionPerformance)],
    ["Transmission efficiency", pct(s.efficiency)],
    ["Cooling", pct(s.cooling)],
    ["Oil cooling", pct(s.oilCooling)],
    ["Pressure", s.boost.toFixed(2) + " bar"],
    [
      "Turbo response",
      s.turbo ? round(1000 * s.turboResponse) + " ms" : "Inactive",
    ],
    ["Fuel system capacity", round(s.fuelDelivery) + " hp"],
    ["Clutch capacity", round(s.clutchCapacity) + " Nm"],
    ["Gearbox capacity", round(s.gearboxStrength) + " Nm"],
    ["Gears", s.ratios.map((x) => x.toFixed(2)).join(" / ")],
    ["Final drive", s.finalDrive.toFixed(2)],
  ];
  return (
    '<details class="ct-card"><summary>Full performance report</summary><p class="ct-muted">Dry road estimates. Grip, handling and cooling use a standard car as the 100% baseline.</p>' +
    rows
      .map(
        ([label, value]) =>
          '<div class="ct-row eng-line"><span>' +
          label +
          "</span><b>" +
          escapeText(value) +
          "</b></div>",
      )
      .join("") +
    "</details>"
  );
}
function compare(a, b, key) {
  const lines = [
    ["Power", a.hp, b.hp, " hp"],
    ["Torque", round(a.torque), round(b.torque), " Nm"],
    ["Weight", a.weight, b.weight, " kg"],
    ["Front weight", pct(a.front), pct(b.front)],
    ["Rev limit", a.redline, b.redline, " rpm"],
    ["Drive", a.drive, b.drive],
    ["Gearbox", a.ratios.length, b.ratios.length, " speed"],
    ["Top speed", a.topSpeed, b.topSpeed, " mph"],
    ...["Grip", "Handling", "Braking", "Cooling", "Reliability"].map(
      (label) => [
        label,
        pct(a[label.toLowerCase()]),
        pct(b[label.toLowerCase()]),
      ],
    ),
    ["Failure risk", riskText(a.risk), riskText(b.risk)],
  ];
  const job = /^(repair|support)-([a-z]+)/.exec(key);
  if (job) {
    const k = job[2],
      x = a.stress[k],
      y = b.stress[k];
    lines.unshift(
      ["Capacity", reading(x, x.capacity), reading(y, y.capacity)],
      ["Condition", a.condition[k].toFixed(1), b.condition[k].toFixed(1), "%"],
    );
  }
  return lines
    .filter(([label, x, y]) => x !== y || label === "Failure risk")
    .map(
      ([label, x, y, unit = ""]) =>
        '<div class="ct-row eng-line"><span>' +
        label +
        "</span><b>" +
        x +
        unit +
        " → " +
        y +
        unit +
        "</b></div>",
    )
    .join("");
}
export function engineeringScreen(host, ctx, param) {
  let tab = Object.hasOwn(tabs, param) ? param : "service",
    weather = "dry";
  const id = ctx.S.carId;
  const { money } = ctx;
  let dialog;
  function render() {
    const f = ctx.city.fleet[id] || {},
      s = stats(ctx, id, weather),
      orders = offers(ctx);
    const cost = (item) => (item.price ? money(item.price) : "Free");
    const btn = (key, style = "secondary") => {
      const item = orders.get(key);
      if (!item) return "";
      return (
        '<button class="' +
        style +
        ' eng-order" data-buy="' +
        item.id +
        '"><span>' +
        item.label +
        "</span><b>" +
        cost(item) +
        "</b></button>"
      );
    };
    const links = (route, label) =>
      '<button class="secondary" data-route="' +
      route +
      '">' +
      label +
      " →</button>";
    const recommendations = s.warnings
      .map((w) => '<div class="eng-risk">' + escapeText(w) + "</div>")
      .join("");
    const status = Object.entries(s.condition).sort((a, b) => a[1] - b[1])[0];
    function service() {
      const bundle = [...orders.keys()].find((k) => k.startsWith("bundle-"));
      const sorted = [...keys].sort(
        (a, b) =>
          s.stress[b].danger - s.stress[a].danger ||
          s.condition[a] - s.condition[b],
      );
      return `<section class="ct-card">
      <div class="ct-row"><b>${components[status[0]][0]} · ${round(status[1])}%</b><span class="ct-tag">Lowest condition</span></div>
      <p class="ct-muted">Wear reduces capacity. Load above 91% or condition below 68% can trigger failures. Hard launches and long runs add stress.</p>
      ${btn("service", "primary") || '<span class="ct-price">All parts serviced</span>'}${btn(bundle)}
     </section>
     <div class="eng-grid">${sorted
       .map((key) => {
         const [part, issue, upgrade] = components[key],
           tier = activePart(f, key),
           r = s.stress[key],
           condition = s.condition[key];
         return `<section class="ct-card">
       <div class="ct-row"><b>${part} · ${tier}/3</b><strong class="${condition < 68 ? "eng-risk" : "ct-price"}">${condition.toFixed(1)}%</strong></div>
       <div class="eng-track"><i style="width:${condition}%"></i></div>
       <div class="ct-row"><small class="ct-muted">${reading(r, r.load)} / ${reading(r, r.capacity)}</small><b class="${r.danger ? "eng-risk" : ""}">${pct(r.ratio)} load</b></div>
       <small class="${r.danger ? "eng-risk" : "ct-muted"}">${issue}${condition < 68 ? " · service due" : r.danger ? (tier === 3 ? " · reduce power" : " · reinforce now") : !r.load ? " · inactive" : " risk low"}</small>
       ${btn("repair-" + key)}${btn("support-" + key + "-" + (tier + 1)) || '<p class="ct-price">' + upgrade + " · max</p>"}
      </section>`;
       })
       .join("")}</div>`;
    }
    function power() {
      const stage = stageFor(f),
        unlocked = number(f.unlockedStage, stage, 0, 6);
      return `<section class="ct-card"><div class="ct-tag">Stage ${stage} / 6</div><h3>${stages[stage]} · +${powerStage[stage]} hp</h3>
    <p class="ct-muted">Power packs add up to 1,800 hp before tuning. Check the Service tab for weak parts. Refit unlocked stages for free.</p>
    ${btn("stage-" + (unlocked + 1), "primary")}
    ${unlocked < 6 ? '<small class="ct-muted">Next pack · +' + powerStage[unlocked + 1] + " hp over base</small>" : ""}
    ${stages.map((label, i) => (i <= unlocked ? btn("stage-" + i) : "")).join("")}
    </section><section class="ct-card"><h3>Transmission</h3>
    <p>${s.drive} · ${s.ratios.length} gears · ${round(s.shiftDelay * 1000)} ms shift</p>
    ${["box", "originalBox", "awd", "originalDrive"].map((k) => btn(k)).join("")}</section>
    ${specification(s)}<div class="ct-grid">${links("garage", "Custom shop")}${links("dyno", "Tune ratios")}</div>`;
    }
    function swaps() {
      return `<section class="ct-card"><div class="ct-tag">Installed</div><h3>${escapeText(s.engine)}</h3>
    <p class="ct-muted">Adapters, engine mounts and mapping are included. Existing wear and tuning carry over.</p>${btn("stock")}</section>
    <div class="eng-grid">${Object.entries(donors)
      .map(([k, donor]) => {
        const key = "swap-" + k,
          item = orders.get(key);
        if (s.swap === k) return "";
        if (!item)
          return (
            '<section class="ct-card ct-muted"><b>' +
            donor.name +
            "</b><p>" +
            donor.fit +
            " · " +
            donor.size +
            "</p><small>Unsuitable for this chassis</small></section>"
          );
        const q = quote(ctx, item);
        return `<section class="ct-card"><div class="ct-row"><b>${donor.name}</b><span class="ct-price">${q.hp} hp</span></div>
         <p class="ct-muted">${donor.fit} · ${donor.size} · ${donor.kg} kg</p>
         <small>${round(q.torque)} Nm · ${q.redline} rpm · ${pct(q.front)} front</small>${btn(key)}</section>`;
      })
      .join("")}</div>`;
    }
    function tyres() {
      return `<section class="ct-card"><label class="ct-row"><b>Test surface</b>
     <select data-surface>${Object.entries(surfacesList)
       .map(
         ([k, label]) =>
           '<option value="' +
           k +
           '" ' +
           (k === weather ? "selected" : "") +
           ">" +
           label +
           "</option>",
       )
       .join("")}</select></label>
    <p class="ct-muted">Grip and cornering are relative to a standard build. Tyre condition carries over when you switch sets.</p>${btn("auto")}</section>
    <div class="eng-grid">${Object.entries(rubber)
      .map(([k, [name]]) => {
        const item = orders.get("rubber-" + k),
          q = item ? quote(ctx, item, weather) : s;
        return `<section class="ct-card ${item ? "" : "eng-active"}"><div class="ct-row"><b>${name}</b><span class="ct-price">${pct(q.grip)} grip</span></div>
     <p class="ct-muted">${pct(q.handling)} handling · ${pct(q.braking)} braking</p>
     <small>${q.pressure} psi · ${pct(q.wearFactor)} wear rate</small>
     ${item ? btn(item.id) : '<div class="ct-tag">Fitted</div>'}</section>`;
      })
      .join("")}</div>`;
    }
    function history() {
      const logs = Array.isArray(f.serviceLog)
        ? f.serviceLog.slice(0, 30).filter((x) => typeof x?.text === "string")
        : [];
      return (
        '<h3>Service history</h3><p class="ct-muted">' +
        (logs.length
          ? "Latest races and work orders. Open a race for the full wear report."
          : "Race or fit a part to start a service record for this car.") +
        "</p>" +
        logs
          .map((entry) => {
            const changes = keys.filter((k) =>
              Array.isArray(entry.changes?.[k]),
            );
            const label =
              '<small class="ct-muted">' +
              new Date(number(entry.at, 0, 0, 864e13)).toLocaleString("en-GB") +
              "</small><br>" +
              escapeText(entry.text);
            if (!changes.length)
              return '<section class="ct-card">' + label + "</section>";
            return (
              '<details class="ct-card"><summary>' +
              label +
              "</summary>" +
              changes
                .map(
                  (k) =>
                    '<div class="ct-row eng-line"><span>' +
                    components[k][0] +
                    "</span><b>" +
                    entry.changes[k]
                      .slice(0, 2)
                      .map((n) => number(n).toFixed(1) + "%")
                      .join(" → ") +
                    "</b></div>",
                )
                .join("") +
              "</details>"
            );
          })
          .join("")
      );
    }
    host.innerHTML = `<div class="ct-page eng">
    <div class="ct-row"><div><span class="ct-tag">${s.drive} · ${s.weight} kg</span><h2>${escapeText(s.name)}</h2></div>${links("dyno", "Dyno")}</div>
    <section class="ct-card eng-dash">
      <div class="ct-row"><div><small>Power</small><strong>${s.hp} hp</strong></div><div><small>Torque</small><strong>${round(s.torque)} Nm</strong></div><div><small>Failure risk</small><strong class="${s.risk ? "eng-risk" : "ct-price"}">${riskText(s.risk)}</strong></div></div>
      ${recommendations ? '<div class="eng-advice">' + recommendations + "</div>" : ""}
    </section>
    <nav class="eng-tabs" aria-label="Engineering">${Object.entries(tabs)
      .map(
        ([key, label]) =>
          '<button data-eng="' +
          key +
          '" aria-pressed="' +
          (key === tab) +
          '">' +
          label +
          "</button>",
      )
      .join("")}</nav>
    ${{ service, power, swaps, tyres, history }[tab]()}
    <div class="ct-row eng-footer"><span class="ct-muted">Reduce costs with workshop equipment.</span>${links("workshop", "Workshop")}</div>
    <dialog aria-labelledby="eng-order-title"></dialog>
    </div>`;
    dialog = host.querySelector("dialog");
  }
  function review(key) {
    const item = offers(ctx).get(key);
    if (!item) return;
    const current = stats(ctx, id, weather),
      q = quote(ctx, item, weather),
      balance = ctx.S.cash - item.price;
    dialog.innerHTML = `<div class="ct-tag">Work order · ${surfacesList[weather]}</div>
     <h3 id="eng-order-title">${item.label}</h3><p class="ct-muted">${item.detail}</p>
     ${compare(current, q, key)}
     ${q.warnings.length ? '<p class="eng-risk">' + q.warnings.map(escapeText).join("<br>") + "</p>" : ""}
     <div class="ct-row"><b>${balance >= 0 ? "Balance after fitting" : "Short by"}</b><strong class="${balance < 0 ? "eng-risk" : "ct-price"}">${money(Math.abs(balance))}</strong></div>
     <div class="ct-row eng-confirm"><button class="secondary" data-cancel>Cancel</button>
     <button class="primary" data-order="${key}" ${balance < 0 ? "disabled" : ""}>${key === "service" || key.startsWith("repair-") ? "Service" : "Fit"} · ${item.price ? money(item.price) : "Free"}</button></div>`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function click(e) {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.route) return ctx.go(d.route);
    if (d.eng) {
      tab = d.eng;
      weather = "dry";
      render();
      host.scrollTop = 0;
      return;
    }
    if (d.buy) return review(d.buy);
    if (d.cancel !== undefined) return dialog.close();
    if (d.order) {
      b.disabled = true;
      const pos = host.scrollTop,
        ok = ctx.S.carId === id && workOrder(ctx, d.order);
      dialog.close();
      const cash = host.ownerDocument.getElementById("ct-cash");
      if (cash) cash.textContent = money(ctx.S.cash);
      render();
      host.scrollTop = pos;
      ctx.notify(
        ok ? "Work complete. Car updated." : "Work order unavailable.",
      );
    }
  }
  function change(e) {
    if (e.target.matches("[data-surface]")) {
      weather = e.target.value;
      const pos = host.scrollTop;
      render();
      host.scrollTop = pos;
    }
  }
  render();
  host.addEventListener("click", click);
  host.addEventListener("change", change);
  return () => {
    if (dialog.open) dialog.close();
    host.removeEventListener("click", click);
    host.removeEventListener("change", change);
  };
}
