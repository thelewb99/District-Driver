// The odds screen, the live race and the balance tests all drive this same
// course model. No wall clocks, save writes or DOM access in the simulation.
export { raceScreen } from "./race-view.js";
import { streetRoute } from "./street-route.js";

const MPH = 2.236936;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const pct = (x) => x > 0 && x < .005 ? "<1%" : Math.round(100 * x) + "%";
const time = (t) => t.toFixed(2) + " s";
const names = {
  engine: "Engine",
  clutch: "Clutch",
  shaft: "Driveshaft",
  cooling: "Cooling",
  tyres: "Tyres",
};
const parts = Object.keys(names);
const savedKey = (part) => ({ shaft: "shafts", cooling: "radiator" })[part] || part;
const surface = { rain: .82, heavy: .67, snow: .48, strip: 1.13, street: .87, heat: .98, cold: .89 };

const courseData = new WeakMap();
function course(e) {
  const route = streetRoute(e);
  const { total, laps } = route;
  // Sample the same corners the camera follows. Keep identical braking
  // points on repeated laps, including the approach to the next lap.
  const steps = Math.max(120, Math.ceil(route.length / 4));
  const count = steps * laps;
  let turns = courseData.get(route);
  if (!turns) {
    turns = new Float64Array(count + 1);
    for (let i = 0; i < steps; i++) {
      const turn = route.at(i / count).turn;
      for (let j = i; j < count; j += steps) turns[j] = turn;
    }
    turns[count] = route.at(1).turn;
    courseData.set(route, turns);
  }
  return {
    mode: e.mode, laps, total, dx: total / count, count, turns,
    start: e.mode === "roll" ? (e.from || 40) / MPH : 0,
  };
}

// Pick each intervention once on the grid. Windows cannot overlap, and
// leave enough road after the first call to earn the managed-pace bonus.
function decisionGates(road, rng) {
  const between = (from, to) => from + clamp(rng()) * (to - from);
  if (road.laps === 6) return [between(.16,.29), between(.42,.56), between(.69,.81)];
  if (["drift", "hill", "time", "mile", "circuit"].includes(road.mode))
    return [between(.22,.41), between(.58,.77)];
  return [between(.29,.57)];
}

const drivers = ["Skye", "Dee", "Taz", "Ash", "Mick", "Caro", "Otis", "Rowan", "Kit", "Ivy", "Vic", "Rafe"];
const models = ["mustang", "tt", "e46", "r33", "camaro", "challenger", "m3", "corvette", "350z", "vantage", "alpine", "golfr", "rs3", "rs4", "lc500", "m3touring", "trackhawk", "v12vantage", "trx", "gt3rs", "f12", "812", "temerario"];
const colours = ["#ff385d", "#47a4ff", "#ffc13d", "#0ac9a8", "#b398ff", "#f4f7fc"];

// Deterministic entrants let the preview and race share a line-up. The
// headline rival always keeps their car, even if the player owns that model.
export function gridRoster(event, playerId = "350z", playerColour = colours[0]) {
  const seed = [...(event.id || event.mode || "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
  const names = drivers.filter(name => name !== event.opponent);
  const main = event.carId || "tt";
  const cars = (event.district === 0 ? models.slice(0, 11) : models).filter(id => id !== playerId && id !== main);
  return Array.from({length: 6}, (_, id) => ({
    id,
    name: id === 0 ? "You" : id === 1 ? event.opponent || "Nico" : names[(seed + id) % names.length],
    car: id === 0 ? playerId : id === 1 ? main : cars[(seed + id) % cars.length],
    colour: id ? colours[id] : playerColour,
  }));
}

function healthOf(stats) {
  return Object.fromEntries(parts.map(k => [k, clamp(stats.condition?.[savedKey(k)] ?? 100, 0, 100)]));
}

// All multipliers are relative to the existing road setup. Keep the rated
// engine, the rival cars and the selected gear ratios independent of tuning.
function preparation(s, e) {
  const setup = s.setup || {};
  const weather = e.weather || s.weather;
  const wet = ["heavy", "rain", "snow"].includes(weather);
  const rough = weather === "street" || weather === "snow";
  // Quick changes of direction on short courses load the outside shoulder
  // much less than a sustained bend. Launch grip matters more in this case.
  const lateral = ["drag", "bracket", "trap"].includes(e.mode) ? .03 : 1;
  // Normalise the ranges for camber, clearance, rear width and torque split.
  // The signs of camber and bias here mean more negative and more rearward.
  const angle = clamp(-(setup.camber ?? -1) - 1, -1, 2);
  const height = clamp((setup.height || 0) / 20, -1, 1);
  const width = clamp((setup.rear || 0) / 40);
  const bias = s.drive === "AWD" ? clamp((50 - (setup.split ?? 50)) / 20, -1, 1) : 0;
  const driven = s.drive === "FWD" ? 0 : s.drive === "AWD" ? .5 + .2 * bias : 1;
  const traction = wet ? -bias : bias;
  const clearance = rough ? height : -height;
  const oil = 1 - clamp((s.oil ?? 100) / 100);
  const filter = 1 - clamp((s.filter ?? 100) / 100);
  return {
    // Camber trades contact under acceleration and braking for lateral grip.
    // Wider rear tyres help put torque down but resist sliding and add drag.
    launch: 1 - .052 * angle + width * (wet ? -.085 : .105 * driven)
      + .046 * traction - .012 * bias ** 2 + (rough ? .052 * clearance : 0),
    brake: 1 - .027 * angle + (wet ? -.045 : .012) * width + (rough ? .04 * clearance : 0),
    turn: 1 + ((wet ? .008 : .041) * angle - .012 * angle ** 2) * lateral
      + (rough ? .056 : .019) * clearance + .027 * traction
      - width * (wet ? .043 : (.023 - .028 * driven) * lateral),
    drag: 1 + .044 * height + .072 * width,
    slide: 1 + .094 * bias - .065 * width + .022 * angle,
    tyreWear: 1 + .13 * angle + .047 * angle ** 2 + .07 * bias ** 2
      + (rough ? -.12 * clearance : 0) - .065 * width * driven,
    shaftWear: 1 + .12 * bias ** 2 + .06 * width * driven,
    engineWear: 1 + 1.25 * oil ** 2,
    oilRisk: .19 * oil ** 2,
    power: (1 - .085 * oil ** 2) * (1 - .115 * filter ** 1.5),
  };
}

function vehicle(s, health) {
  const hp = Math.max(1, s.hp);
  const redline = s.redline || 6800;
  const gears = s.ratios || [3.2, 2.1, 1.5, 1.16, .87, .67];
  const shifts = gears.map(r => redline * (s.radius || .32) / (9.5493 * r * (s.finalDrive || 3.65)));
  const mass = s.weight || 1350;
  // A limited-slip diff and launch map help a nose-heavy car put its
  // power down without matching all-wheel drive on stock road tyres.
  const frontGrip = .7 + .015 * (s.mods?.differential || 0) + .012 * (s.mods?.launch || 0);
  const drive = { FWD: frontGrip, RWD: .79, AWD: .97 }[s.drive] || .79;
  const grip = (s.grip || 1) * (.6 + health.tyres * .004);
  const power = hp * (.74 + .0026 * health.engine) * (.86 + .0014 * health.clutch);
  return {
    shifts, redline, mass,
    vMax: (s.topSpeed || Math.cbrt(hp * 1530) * 2.13) / MPH,
    acceleration: 9.81 * drive * grip,
    brake: 9 * (s.braking || 1) * Math.sqrt(grip),
    turn: (grip * (s.handling || 1)) ** .32,
    // Chassis and limited slip matter far more than peak engine power.
    slide: (s.drive === "RWD" ? 1.1 : s.drive === "FWD" ? .88 : 1)
      * (s.compound === "drift" ? 1.13 : 1)
      * (1 + .025 * (s.mods?.differential || 0))
      * clamp(s.handling || 1,.65,2) ** .32
      * (1 + .07 * Math.tanh((power / mass - .24) * 4)),
    watts: power * 745.7 * (s.efficiency || .86),
    drag: .6125 * (s.aero || .65),
    shiftDelay: (s.shiftDelay || .26) + (100 - health.clutch) * .001,
    gas: s.nitrous || 0,
    gasPower: s.nitrousPower || 1,
  };
}

function playerCar(s, health, prep) {
  const car = vehicle(s, health);
  // A tired shaft limits delivered torque. Weak cooling costs power under
  // sustained load, particularly in heat. Re-evaluate after a pit repair.
  const shaft = 1 - health.shaft / 100;
  const cooling = 1 - health.cooling / 100;
  const power = prep.power * (1 - .085 * shaft ** 2)
    * (1 - .13 * cooling ** 2 / Math.max(.6, s.cooling || 1));
  car.watts *= power;
  // Sluggish throttle response also hurts the launch and corner exits,
  // even when peak wheel power exceeds the available road grip.
  const response = Math.sqrt(power * (.74 + .0026 * health.engine));
  car.acceleration *= prep.launch * response * (1 - .06 * shaft ** 2);
  car.brake *= prep.brake;
  car.turn *= prep.turn;
  car.slide *= prep.slide * (.94 + .06 * power);
  car.drag *= prep.drag;
  const top = car.vMax * Math.cbrt(power / prep.drag);
  car.vMax = Math.min(top, Math.max(car.vMax, car.shifts.at(-1)));
  return car;
}

function gearAt(car, v) {
  let i = 0;
  while (i < car.shifts.length - 1 && v >= car.shifts[i] * .96) i++;
  return i;
}

// Integrate in metres. The backwards pass limits corner approach speeds by
// available braking distance. The forward pass then applies wheel power,
// grip, automatic shifts, drag and nitrous to the distance still to run.
// Replan only the remaining road after an instruction, preserving momentum,
// time, nitrous reserve and any points already earned.
function trajectory(road, car, power, start) {
  const { dx, count, turns, mode } = road;
  const cap = new Float64Array(count + 1);
  // Backing off also takes a gentler line through each turn. Purely
  // reducing horsepower barely affects a field running at its grip limit.
  const cornerSpeed = (mode === "drift" ? 15 : mode === "hill" ? 19 : 24) * (.55 + .45 * power);
  const vmax = car.vMax * Math.cbrt(power);
  cap[count] = turns[count] ? Math.min(vmax, cornerSpeed * car.turn / Math.sqrt(Math.abs(turns[count]))) : vmax;
  for (let i = count - 1; i >= 0; i--) {
    const bend = Math.abs(turns[i]);
    cap[i] = Math.min(
      bend ? cornerSpeed * car.turn / Math.sqrt(bend) : vmax,
      Math.sqrt(cap[i + 1] ** 2 + 2 * car.brake * dx),
      vmax,
    );
  }
  let { x, v, t, score, gas } = start;
  let gear = gearAt(car, v);
  const trace = [start];
  const traction = car.acceleration * Math.sqrt(power);
  for (let i = Math.floor(x / dx) + 1; i <= count; i++) {
    const nextX = i === count ? road.total : dx * i;
    const ds = nextX - x;
    if (ds < .000001) continue;
    const rpm = clamp(v / car.shifts[gear]);
    const spraying = gas > 0 && gear > 0 && power >= .99 && cap[i] > v + 1;
    const wheelPower = car.watts * power * (.78 + .22 * rpm)
      * (spraying ? 1 + .25 * car.gasPower : 1);
    const acc = Math.min(traction, wheelPower / (car.mass * Math.max(9, v)))
      - car.drag * v * v / car.mass - (mode === "hill" ? .59 : .12);
    const nextV = Math.max(.1, Math.min(
      Math.sqrt(Math.max(1, v * v + 2 * ds * acc)),
      Math.max(cap[i], Math.sqrt(Math.max(0, v * v - 2 * car.brake * ds))),
    ));
    const nextGear = gearAt(car, nextV);
    // The car coasts through a shift. Only the lost acceleration costs
    // time, so an extra upshift before braking cannot erase a whole lead.
    const shiftLoss = nextGear > gear ? car.shiftDelay * .35 * clamp((vmax - v) / vmax) : 0;
    const dt = 2 * ds / (v + nextV) + shiftLoss;
    if (spraying) gas = Math.max(0, gas - dt);
    if (mode === "drift")
      score += ds * Math.abs(turns[i]) * 5.5 * car.slide * (.94 + .06 * power)
        * (.86 + .14 * clamp((nextV + v) / 42, .5, 1.25));
    t += dt;
    x = nextX;
    v = nextV;
    gear = nextGear;
    trace.push({ x, v, t, score, gas });
  }
  return trace;
}

function sample(trace, key, value) {
  if (value <= trace[0][key]) return trace[0];
  if (value >= trace.at(-1)[key]) return trace.at(-1);
  let lo = 0, hi = trace.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trace[mid][key] <= value) lo = mid;
    else hi = mid;
  }
  const a = trace[lo], b = trace[hi], p = (value - a[key]) / (b[key] - a[key]);
  return {
    x: a.x + (b.x - a.x) * p, v: a.v + (b.v - a.v) * p,
    t: a.t + (b.t - a.t) * p, gas: a.gas + (b.gas - a.gas) * p,
    score: a.score + (b.score - a.score) * p,
  };
}

// Dry-road grip rises with the field's equipment. Beyond the AWD
// districts, most of the extra pace comes from power and quicker shifts.
const rivalGrip = [.97, 1.055, 1.135, 1.17, 1.193, 1.209, 1.222, 1.233];
function opponent(e, rank, first, championship) {
  const weather = surface[e.weather] || 1;
  const hp = e.hp || 140;
  // Later districts fit track suspension, brakes and tyres. The opening
  // field still runs road equipment. A prepared wet build retains an edge.
  const wet = ["rain", "heavy", "snow"].includes(e.weather);
  const grip = first ? .94 + .042 * rank : rivalGrip[rank] + (championship ? .01 : 0);
  const tyres = wet ? .915 : 1;
  return {
    hp,
    weight: 1210 + 45 * rank,
    topSpeed: Math.cbrt(hp * 1530) * 2.13,
    drive: rank >= 4 ? "AWD" : "RWD",
    grip: weather * grip * tyres,
    handling: Math.sqrt(weather) * (grip - .01 - .01 * rank),
    braking: weather * (grip - .03 - .007 * rank),
    shiftDelay: .30 - .021 * rank,
    finalDrive: 3.93 - rank * .22,
    redline: 7000 + 130 * rank,
    compound: e.mode === "drift" ? "drift" : "",
    mods: { differential: Math.min(3, rank) },
  };
}

const hasBoost = s => !!(s.boost || s.blower || s.turbo);
// The dashboard shows the average tread, but one worn tyre can let go.
// A pit change replenishes the weakest wheel first. An eight-point gain
// across the set can therefore recover up to 32 points on that corner.
function weakestTyre(s, health) {
  if (!Number.isFinite(s.weakestTyre)) return health.tyres;
  const delta = health.tyres - (s.condition?.tyres ?? 100);
  return Math.min(health.tyres, Math.max(.01, s.weakestTyre + delta * (delta > 0 ? 4 : 1)));
}

// The same output puts more stress on a small starter than a factory
// supercar. Keep the absolute load as well, including for legacy builds.
function loadAt(s, e) {
  const tune = s.stockHp > 0 ? clamp(Math.log2(Math.max(1, s.hp / s.stockHp)), 0, 3) : 0;
  const power = clamp((s.hp - 425) / 1650);
  const heat = e.weather === "heat" ? 1 : 0;
  const long = e.mode === "endurance" ? 1 : e.mode === "circuit" ? .5 : 0;
  const cooling = Math.max(.6, s.cooling || 1);
  return { tune, power, heat, long, cooling };
}

const protection = .74, release = .70;
function stressModel(s, e, health) {
  const { tune, power, heat, long, cooling } = loadAt(s, e);
  const wear = 1 - Math.min(health.cooling, health.engine, s.oil ?? 100) / 100;
  return {
    open: .14 + .09 * heat + .12 * wear,
    rise: (.21 + .26 * tune + .13 * power + .12 * heat + .21 * long + .16 * wear) / cooling,
    cool: .92 * cooling,
  };
}

// Predict both sides of a thermal limit crossing. Preserve momentum,
// clock, drift score and remaining nitrous. The same curve drives the
// race card, the risk/reward preview and the car on the road.
function runAtPower(road, car, power, start, model, stress = model.open, limited = false) {
  const initial = limited ? protection * power : power;
  const path = trajectory(road, car, initial, start);
  if (limited ? power === 1 : power < 1) return path;
  const distance = limited ? (stress - release) / model.cool : (1 - stress) / model.rise;
  const x = start.x + Math.max(0, distance) * road.total;
  if (x >= road.total) return path;
  const split = sample(path, "x", x);
  const rest = trajectory(road, car, limited ? power : protection, split);
  while (path.length && path.at(-1).x >= x) path.pop();
  return path.concat(rest);
}

function riskAt(s, e, health, prep, relieved = 0) {
  const worst = Math.min(...Object.values(health), weakestTyre(s, health));
  // Let a maintained starter learn the controls without a random DNF.
  // A worn or broken car still needs service before the next race.
  const { tune, power, heat, long, cooling } = loadAt(s, e);
  if (e.level===0 && (e.id==="d0-0" || e.id==="d0-1") && tune < .6 && worst>=82 && (s.oil ?? 100)>=75) return 0;
  const wear = clamp((82 - worst) / 75);
  const reliability = Math.max(.7, s.reliability || 1);
  // Cooling on a previous leg reduces load, never pre-existing damage.
  const load = ((.105 * tune + .055 * power) / Math.max(1,s.engineReliability || 1) + .05 * heat + .07 * long) * (1 - .68 * relieved) / cooling;
  return worst <= 0 ? 1 : clamp((.88 * wear ** 1.7 + load + prep.oilRisk) / reliability, 0, .96);
}

// The second car gets away quickly but brakes early. The third has less
// traction and a better line through the bends. Stretch the rest of the
// field on real throttle, grip and shift differences, so a lift can cost
// one or two places without conceding the whole race.
const profiles = [
  // power, tyres, braking, cornering, reaction time, shift time
  [1, 1, 1, 1, 0, 1],
  [.962, 1.011, .965, .977, -.09, 1.08],
  [.95, .943, 1.018, 1.017, .06, 1.13],
  [.925, .975, .944, .926, -.04, 1],
  [.882, .934, .916, .962, .095, 1.17],
];
function rivals(road, e, variation) {
  const first = e.id === "d0-0";
  const tier = Math.trunc(clamp(e.opponentTier ?? e.district ?? 0, 0, rivalGrip.length - 1));
  const championship = e.boss || e.tour || e.mode === "pink";
  const rival = opponent(e, tier, first, championship);
  // Match the preview and the live field. Driver keeps the previous pace.
  const level = e.level ?? 2;
  const pace = (first ? .986 : .93 + tier * .005 + (championship ? .016 : 0))
    - [.092, .045, 0][level];
  const roadGrip = [.96, .981, 1][level];
  const delay = first ? .175 : .245 - tier * .018;
  return profiles.map(([power, tyres, brake, turn, reaction, shift], i) => {
    // Adaptive events already vary the leading pace once for the entire
    // grid. Only the chasing drivers have individual race-day form.
    const scatter = i ? Math.sin(variation * 5 + i * 2.7) : e.adaptive ? 0 : variation;
    const car = vehicle({
      ...rival, grip: rival.grip * tyres * roadGrip, braking: rival.braking * brake * roadGrip,
      handling: rival.handling * turn * roadGrip, shiftDelay: rival.shiftDelay * shift,
    }, healthOf(rival));
    const throttle = clamp((pace + scatter * (first ? .014 : i ? .018 : .055)) * power, .46, 1);
    const t = e.adaptive && e.mode === "bracket" ? .24 : clamp(delay + reaction, .04, .35);
    const trace = trajectory(road, car, throttle, {x: 0, t, v: road.start, score: 0, gas: 0});
    return { car, trace };
  });
}

function metric(unit, end) {
  return unit === "pts" ? end.score : unit === "mph" ? end.v * MPH : end.t;
}

// Enrol stronger cars as the player's engine and licence improve, but
// don't match horsepower one-for-one. The district still sets a baseline.
function rivalPower(s, e) {
  if (!e.adaptive) return e.hp;
  const {rank, form} = e.adaptive;
  const level = e.level || 0;
  const entered = e.cap ? Math.min(s.hp, e.cap) : s.hp;
  const matched = .40 * e.hp + .60 * entered;
  return Math.max(50, Math.min(e.cap || Infinity, Math.round(
    matched * (.965 + .006 * (rank - 1) + .045 * level + .008 * form))));
}

// Measure the healthy car on this route. Damaged parts, worn oil, heat
// protection, pit stops and lifting off then cost their full amount. The
// opposition is fixed on the grid and never reacts to the player's position.
function seedField(stats, e, road, unit, best, variation, field, estimate) {
  const {rank, form} = e.adaptive;
  const level = e.level || 0;
  const clean = {...stats, setup:{}, oil:100, filter:100, condition:null};
  const car = playerCar(clean, healthOf(clean), preparation(clean,e));
  const trace = trajectory(road, car, 1, {x:0,v:road.start,t:.24,score:0,gas:car.gas});
  const pace = metric(unit, trace.at(-1));
  const base = metric(unit, best);
  const sign = unit === "s" ? 1 : -1;
  const gap = sign * Math.log(base / pace);
  const spread = unit === "pts" ? .115 : unit === "mph" ? .053 : .065;
  const first = e.id === "d0-0" || e.id === "d0-1";
  // Compress a mismatch smoothly without erasing gains from building a
  // faster car. Newcomers have two free opportunities to learn the controls.
  const edge = (e.mode === "bracket" ? .17 : .34) * Math.tanh(gap / (spread * 1.65));
  const tuning = Math.tanh(Math.log(stats.hp / (e.minimum || e.hp))) * (unit === "pts" ? .02 : .12);
  const strength = (rank-1) * .018 + form * .077;
  const margin = [ .43, .12, -.15 ][level] + edge + tuning - strength
    - (e.boss || e.tour || e.mode === "pink" ? .065 : 0);
  const centre = first && level === 0
    ? .65 + .26 * edge - .4 * strength : .86 * Math.tanh(margin / .86);
  // One uniform draw for meeting pace. Use its exact CDF for the preview,
  // including any predicted time lost to a heat cut or a tired component.
  const target = pace * Math.exp(sign * spread * (centre + variation));
  const winFraction = clamp(.5 + .5 * (centre + sign * Math.log(pace / estimate) / spread));
  const factor = target / base;
  const opponentTime = unit === "s" ? target : unit === "mph" ?
    best.t / factor : best.t;
  if (field) for (const {trace} of field) {
    const start = trace[0].t;
    const end = trace.at(-1);
    const clock = unit === "pts" ? 1 : unit === "mph" ? 1/factor :
      (end.t*factor - start) / (end.t - start);
    for (const p of trace) {
      p.t = start + (p.t-start)*clock;
      if (unit === "pts") p.score *= factor;
      else p.v /= clock;
    }
  }
  return {target, winFraction, opponentTime};
}

// Menu forecasts need the fastest opponent and their metric only. Reuse
// that answer when changing parts, without retaining five full trajectories.
const benchmarks = new Map();
function grid(stats, e, variation, live) {
  const road = course(e);
  const health = healthOf(stats);
  const prep = preparation(stats, e);
  const us = playerCar(stats, health, prep);
  const thermal = stressModel(stats, e, health);
  const player = runAtPower(road, us, 1, {x: 0, v: road.start, t: .24, score: 0, gas: us.gas}, thermal);
  const unit = e.mode === "drift" ? "pts" : e.mode === "trap" ? "mph" : "s";
  const rivalHp = rivalPower(stats, e);
  const key = [e.id, e.level, e.mode, road.total, road.laps, road.start, !!e.adaptive, rivalHp, e.district, e.opponentTier, e.weather, e.boss, e.tour].join("/");
  const cached = !live && benchmarks.get(key);
  const field = cached ? null : rivals(road, { ...e, hp:rivalHp }, variation);
  const best = cached || field.map(({trace}) => trace.at(-1)).reduce((a, b) =>
    (metric(unit, a) - metric(unit, b)) * (unit === "s" ? 1 : -1) < 0 ? a : b);
  if (!live && !cached) {
    if (benchmarks.size >= 192) benchmarks.delete(benchmarks.keys().next().value);
    benchmarks.set(key, {...best});
  }
  if (e.adaptive) {
    const estimate = metric(unit, player.at(-1)), risk = riskAt(stats,e,health,prep);
    const {target, opponentTime, winFraction} = seedField(stats,e,road,unit,best,variation,live ? field : null,estimate);
    const chance = winFraction * (1-risk);
    return {road, health, prep, us, player, field, prediction:{unit, estimate, target, chance, risk, opponentTime, rivalHp, stress:clamp(thermal.open+thermal.rise)}};
  }
  // Handicap closes 82% of the projected gap. Apply it once to rival
  // pace so all six cars launch together. A pit stop or change of power
  // must still cost the player the full time lost on the road.
  const handicap = e.mode === "bracket" ? (player.at(-1).t - best.t) * .82 : 0;
  const estimate = metric(unit, player.at(-1)), target = metric(unit, best) + handicap;
  const opponentTime = best.t + handicap;
  if (live && e.mode === "bracket") {
    const launch = player[0].t;
    for (const { trace } of field) {
      const start = trace[0].t, end = trace.at(-1).t;
      const scale = (end + handicap - launch) / (end - start);
      for (const step of trace) {
        step.t = launch + (step.t - start) * scale;
        step.v /= scale;
      }
      trace.at(-1).t = end + handicap;
    }
  }
  const ratio = unit === "s" ? target / estimate : estimate / target;
  const risk = riskAt(stats, e, health, prep);
  const chance = risk === 1 ? 0 : clamp((1 - risk) / (1 + Math.exp(-39 * (ratio - 1))), .01, .99);
  return { road, health, prep, us, player, field, prediction: { unit, estimate, target, chance, risk, opponentTime } };
}

export function forecast(stats, e) {
  return grid(stats, e, 0, false).prediction;
}

// A warning is an opportunity to intervene. A failure is permanent for this
// run. No choice can repair a snapped shaft or a warped clutch at the kerb.
const faults = {
  shaft: ["Driveline knock", "A vibration is coming through the floor under load.", "Broken driveshaft"],
  clutch: ["Clutch slip", "The revs flare on each shift. The friction plate is running hot.", "Distorted clutch plate"],
  engine: ["Oil pressure falling", "Pressure drops at high revs. The engine is running hot.", "Seized engine"],
  tyres: ["Slow puncture", "One tyre is losing pressure. It could let go under load.", "Tyre blowout"],
  cooling: ["Coolant leak", "A loose hose is venting coolant under pressure.", "Overheated engine"],
};
const repairs = {
  engine: ["Top up oil", 8],
  cooling: ["Secure hose", 6],
  tyres: ["Change wheel", 11],
};
const opportunities = {
  rain: ["Standing water", "There's a dry line at the edge of the road. Taking it means lifting off."],
  heavy: ["Flooded lane", "The tyres are struggling to clear water at this speed."],
  snow: ["Black ice", "A frosty patch ahead could send the tyres spinning."],
  street: ["Loose surface", "The tyres are picking up grit and slipping on the exit."],
  heat: ["Heat soak", "The intake is hot. A gentler run will save the cooling system."],
  strip: ["Sticky tarmac", "The surface is gripping hard and loading the driveshaft."],
};
const durability = {
  clutch: ["Rough shifts", "Hard shifts are heating the clutch. A lift will let it cool."],
  shaft: ["Torque spike", "The tyres have hooked up. Full torque is loading the driveshaft."],
  tyres: ["Outside shoulder", "Running wide will save rubber. The tighter line is quicker."],
  cooling: ["Temperature rising", "The coolant is getting hot. Lift off to let the radiator catch up."],
  engine: ["High revs", "The engine has spent a long time at the top of the rev range."],
};
function warning(s, e, health, gate, repaired, rng, risk, previous) {
  const readings = { ...health, tyres: weakestTyre(s, health) };
  const weakest = parts.filter(k => !repaired.has(k)).reduce((a, b) => readings[a] < readings[b] ? a : b);
  if (readings[weakest] < 74) return { key: weakest, mechanical: true, copy: faults[weakest] };
  if (s.oil < 30 && !repaired.has("engine"))
    return { key: "engine", mechanical: true, copy: faults.engine };
  const weather = opportunities[e.weather];
  if (gate === 0 && weather && rng() < .55) {
    const key = e.weather === "heat" ? "cooling" : e.weather === "strip" ? "shaft" : "tyres";
    return { key, mechanical: false, copy: weather };
  }
  // High load makes a real fault more likely. Healthy cars can still face
  // strategic choices without inventing a breakdown every few hundred metres.
  if (risk > .01 && rng() < Math.min(.36, .045 + .92 * risk)) {
    const repairable = ["cooling", "tyres", "engine"].filter(k => !repaired.has(k));
    const key = repairable[Math.min(repairable.length - 1, Math.floor(rng() * repairable.length))];
    return { key, mechanical: true, copy: faults[key] };
  }
  const rolling = e.mode === "roll" || e.mode === "mile";
  const corners = ["drift", "circuit", "hill", "time", "endurance"].includes(e.mode);
  const pool = rolling ? ["engine", "cooling"] : corners ? ["tyres", "cooling", "clutch"] : ["clutch", "shaft"];
  // Avoid repeating the same tactical call or immediately warning about
  // a component just serviced. A real untreated fault can still recur.
  const fresh = pool.filter(k => k!==previous && !repaired.has(k));
  const available = fresh.length ? fresh : parts.filter(k => k!==previous && !repaired.has(k));
  const key = available[Math.min(available.length-1, Math.floor(rng()*available.length))];
  return { key, mechanical: false, copy: durability[key] };
}

// Loss per complete run at full power. Service condition belongs to the
// individual car. No save is mutated until city.finish accepts the result.
function consumption(s, e, road, prep) {
  const upgrades = s.mods || {};
  const factor = (s.wearFactor || 1) / (s.reliability || 1) * (1 + .47 * Math.log(1 + road.total / 750));
  const torqueLoad = clamp((s.torque || s.hp) / 950, .15, 1.8);
  const boost = clamp((s.boost || 0) / 2);
  const tyreWear = [1, .95, .96, 1.16, 1.36, 1.21][upgrades.tyres] || 1;
  return {
    clutch: factor * (.7 + .58 * torqueLoad) / (1 + .16 * (upgrades.clutch || 0)),
    shaft: factor * (.46 + .48 * torqueLoad) / (1 + .08 * (upgrades.differential || 0)) * prep.shaftWear,
    tyres: factor * tyreWear * (e.mode === "drift" ? 2.7 : road.laps > 1 ? 1.75 : 1.1) * prep.tyreWear,
    engine: factor * (.45 + .29 * boost + .12 * torqueLoad) * prep.engineWear / Math.max(1,s.engineReliability || 1),
    cooling: factor * (.55 + .41 * boost) / Math.max(.6, s.cooling || 1),
  };
}

function dashboard(sim, trace, car, road, rival = false) {
  const point = sample(trace, "t", sim.elapsed);
  const gear = gearAt(car, point.v);
  const rpm = Math.round(clamp(point.v / car.shifts[gear] * car.redline, point.v ? 1800 : 900, car.redline));
  const fraction = point.x / road.total;
  const turn = road.turns[Math.round(fraction * road.count)];
  if (rival) {
    sim.rival = fraction;
    sim.rivalMph = Math.round(point.v * MPH);
    sim.rivalGear = gear + 1;
    sim.rivalRpm = rpm;
    sim.rivalTurn = turn;
  } else {
    sim.progress = fraction;
    sim.mph = Math.round(point.v * MPH);
    sim.gear = gear + 1;
    sim.rpm = rpm;
    sim.turn = turn;
    sim.score = Math.round(point.score);
  }
  return point;
}

export function simulation(stats, event, rng = Math.random) {
  const match = grid(stats, event, 2 * rng() - 1, true);
  const { road, health, prep, us, field, prediction } = match;
  const gates = decisionGates(road, rng);
  const racers = gridRoster(event, stats.id);
  const order = racers.slice();
  const traces = [match.player, ...field.map(driver => driver.trace)];
  const history = [];
  const { car: them, trace: rivalTrace } = field[0];
  const losses = consumption(stats, event, road, prep);
  const thermal = stressModel(stats, event, health);
  const sim = {
    racers, laps: road.laps, place: 1,
    elapsed: 0, progress: 0, rival: 0, gap: 0, total: road.total,
    // Keep the same race clock and physics at every playback speed.
    rate: Math.max(.4, Math.round(match.player.at(-1).t / (road.laps > 1 ? 43 : 26) * 10) / 10),
    condition: health, unit: prediction.unit, target: prediction.target,
    power: 1, pace: "full", limit: 1, stress: thermal.open, boosted: hasBoost(stats), spraying: false,
    risk: prediction.risk, notice: event.mode === "bracket" ? "Handicap · matched pace" : "",
    stop: 0, issue: null, result: null, step, act,
  };
  let path = match.player;
  let point = path[0];
  // The trajectory contains the route's available drift points. Only a
  // player's actual grip/slide control earns those points; rivals keep their
  // own fixed pace and points. Steering is assisted to keep one thumb free.
  const drift = road.mode === "drift" ? {
    held: false, angle: 0, score: 0, quality: 0, cue: "STRAIGHT", zone: false,
  } : null;
  if (drift) {
    sim.drift = drift;
    sim.setDrift = held => {
      drift.held = !!held && !sim.issue && !sim.result && !sim.stop;
      return drift.held;
    };
  }
  function curveAt(x) {
    return road.turns[Math.max(0,Math.min(road.count,Math.round(x/road.dx)))];
  }
  function driftCue(p) {
    const turn = curveAt(p.x);
    // Look ahead 14m so the driver can set the slide before the apex.
    const ahead = curveAt(p.x + 14);
    drift.zone = Math.abs(turn) > .045 && p.v > 5;
    const angle = Math.abs(drift.angle);
    drift.cue = !drift.zone
      ? Math.abs(ahead) > .045 && p.v > 5 ? "PREPARE" : "STRAIGHT"
      : angle > .70 ? "RELEASE" : angle < .35 ? "HOLD" : angle > .59 ? "RELEASE" : "CONTROL";
    return drift.zone ? turn : ahead;
  }
  function advanceDrift(from, to) {
    // Fixed small increments make the slide feel the same across mobile
    // frame rates and accelerated playback. Never score while stationary.
    let t = from, previous = sample(path, "t", t);
    while(t < to - 1e-9) {
      const next = Math.min(to, t + .035 * sim.rate);
      const dt = (next - t) / sim.rate;
      const p = sample(path, "t", next);
      const direction = driftCue(p);
      const target = drift.held && Math.abs(direction) > .045 && p.v > 5
        ? Math.sign(direction) * 1.04 : 0;
      // A longer button hold increases angle; lifting arrests the slide.
      // Better handling/differential grip lets the driver catch it sooner.
      const catchRate = clamp(2.65 * us.turn, 2.2, 3.6);
      drift.angle += (target-drift.angle)*(1-Math.exp(-dt*(drift.held ? 2.6 : catchRate)));
      const a=Math.abs(drift.angle), aligned=Math.sign(drift.angle)===Math.sign(curveAt(p.x));
      const clean=aligned&&drift.zone ? clamp((a-.17)/.20)*clamp((.97-a)/.27) : 0;
      drift.quality = clean;
      const earned = Math.max(0,p.score-previous.score);
      // Safe driving still gets a little credit; deliberate slides in the
      // 21–40 degree zone beat a car that simply holds the button or has more hp.
      drift.score += earned * (.19 + 1.16 * clean);
      t=next;previous=p;
    }
    driftCue(previous);
  }
  let leg = 0;
  let warningNow = null, exposure = null, incident = null;
  let reduced = 0, pitTime = 0;
  let pendingRepair = null;
  const repairedParts = new Set();
  const log = [];
  let lowPower = .84;
  const boosted = sim.boosted;
  const easeLabel = boosted ? "Reduce boost" : "Ease off";
  function flatRisk() {
    const expected = clamp(thermal.open + thermal.rise * sim.progress);
    return riskAt(stats, event, health, prep, clamp((expected - sim.stress) / .45));
  }
  // Weight later calls more heavily. For an unchanged car, surviving
  // every push has exactly the all-out probability shown on the card.
  const partRisk = rate => 1 - (1 - rate) ** (2 * leg / (gates.length * (gates.length + 1)));

  function projectStress(distance, safe, start = sim.stress) {
    return clamp(start + distance * (safe ? -thermal.cool : thermal.rise));
  }
  function heatUp(distance, safe) {
    sim.stress = projectStress(distance, safe);
    if (sim.limit === 1 && sim.stress >= 1 - 1e-9) {
      sim.limit = protection;
      sim.notice = "Overheating · " + pct(protection) + " power until stress drops to " + pct(release);
      log.push(["Overheating", pct(protection) + " power limit"]);
    } else if (sim.limit < 1 && sim.stress <= release + 1e-9) {
      sim.limit = 1;
      sim.notice = "Cooled down · full power available";
    }
    sim.power = sim.limit * (safe ? lowPower : 1);
  }

  // An interval to the next car is more useful when deciding whether to
  // lift than the deficit to a runaway leader. Compare times at the same
  // point on the road, even when the car ahead has since pitted or lifted.
  function interval(ahead, behind) {
    if (sim.unit !== "s") return ahead.value - behind.value;
    const x = behind.progress * road.total;
    const route = ahead.id === 0 && x < path[0].x ? history : traces[ahead.id];
    const crossing = sample(route, "x", x).t;
    const now = behind.finished ? behind.time : sim.elapsed;
    return Math.max(0, now - crossing);
  }

  function positions(main) {
    for (const driver of racers) {
      const { id } = driver;
      const p = id === 0 ? point : id === 1 ? main : sample(traces[id], "t", sim.elapsed);
      driver.progress = p.x / road.total;
      driver.mph = Math.round(p.v * MPH);
      driver.turn = road.turns[Math.round(road.count * driver.progress)];
      driver.finished = driver.progress === 1;
      driver.time = p.t;
      driver.value = id===0 && drift ? drift.score : metric(sim.unit, p);
    }
    // Provisional drift and trap rankings use live points and speed.
    // Keep the physical positions on the road independent of that order.
    order.sort((a, b) => (sim.unit === "s" ? 0 : b.value - a.value)
      || b.progress - a.progress || a.time - b.time || a.id - b.id);
    for (const [index, driver] of order.entries()) {
      driver.place = index + 1;
      driver.gap = index ? interval(order[0], driver) : 0;
    }
    sim.place = racers[0].place;
    sim.gap = sim.place === 1 ? order[1].gap : -racers[0].gap;
    sim.ahead = sim.place > 1 ? interval(order[sim.place - 2], racers[0]) : null;
    sim.behind = sim.place < order.length ? interval(racers[0], order[sim.place]) : null;
  }

  function update() {
    const previousGas = point.gas;
    point = dashboard(sim, path, us, road);
    if (drift) { sim.score = Math.round(drift.score); driftCue(point); }
    positions(dashboard(sim, rivalTrace, them, road, true));
    sim.stop = pitTime ? Math.max(0, path[0].t - sim.elapsed) : 0;
    sim.spraying = point.gas < previousGas;
    if (!exposure) sim.risk = leg ? 0 : flatRisk() * (sim.pace==="safe" ? .15 : 1);
  }

  function finish(reason, dnf = false) {
    if (sim.result) return;
    if (drift) drift.held=false;
    const value = drift ? drift.score : sim.unit === "pts" ? point.score : sim.unit === "mph" ? point.v * MPH : sim.elapsed;
    // Rivals keep driving to their own finish times, even if the player
    // retires or crosses the line before them. Trap and drift use their
    // own discipline metric, with time breaking a tie between rivals.
    const standings = racers.map(driver => {
      const id = driver.id, end = traces[id].at(-1);
      const retired = !id && dnf;
      return { ...driver, finished: !retired, progress: retired ? sim.progress : 1,
        mph: retired ? 0 : Math.round(end.v * MPH),
        time: id ? end.t : sim.elapsed, value: id ? metric(sim.unit, end) : value };
    }).sort((a, b) => Number(b.finished) - Number(a.finished)
      || (a.value - b.value) * (sim.unit === "s" ? 1 : -1)
      || Number(a.id === 0) - Number(b.id === 0) || a.time - b.time || a.id - b.id);
    for (const [i, driver] of standings.entries()) {
      driver.place = i + 1;
      driver.gap = Math.abs(driver.value - standings[0].value);
      racers[driver.id].place = driver.place;
    }
    sim.place = racers[0].place;
    const win = sim.place === 1;
    const rival = standings[win ? 1 : 0];
    const margin = sim.unit === "s" ? rival.value - value : value - rival.value;
    const line = v => sim.unit === "s" ? time(v) : v.toFixed(sim.unit === "mph" ? 1 : 0) + " " + sim.unit;
    const details = [
      ["Distance", Math.round(point.x) + " m"],
      ["Race time", time(sim.elapsed)],
      ["Reduced power", pct(reduced)],
      ...log,
    ];
    if (!dnf) {
      details.unshift(["You", line(value)], [rival.name, line(rival.value)]);
      const precision = sim.unit === "s" ? .01 : sim.unit === "mph" ? .1 : 1;
      const gap = n => n < precision ? "under " + precision + " " + sim.unit : line(n);
      const next = standings[sim.place - 2];
      reason = win ? "Won by " + gap(margin) + "."
        : next.name + " took P" + next.place + " by " + gap(Math.abs(next.value - value)) + ".";
      if (sim.place > 2) details.push(["Gap to first", gap(Math.abs(margin))]);
    }
    const condition = Object.fromEntries(parts.map(k => [savedKey(k), Math.round(health[k] * 100) / 100]));
    sim.issue = null;
    sim.result = {
      win, dnf, reason, details, condition, incident, unit: sim.unit, place: sim.place, standings,
      progress: sim.progress, reduced: clamp(reduced, 0, sim.progress),
      time: sim.elapsed, speed: point.v * MPH, score: sim.score,
      conserved: reduced >= .4, repaired: repairedParts.size > 0, usedNitrous: point.gas < us.gas,
      medal: win ? (margin / rival.value > .07 ? "gold" : margin / rival.value > .025 ? "silver" : "bronze") : "",
    };
    return sim.result;
  }

  function failure(key) {
    const name = faults[key][2];
    incident = { key: savedKey(key), name, cause: faults[key][0], fix: "Service the car before racing again", severity: 1 };
    health[key] = 0;
    return finish("DNF · " + name + ". No trackside repair possible.", true);
  }

  const wearRate = (section, key, safe) => (safe ? .4 : 1)
    * (losses[key] + (section?.key===key ? section.extra / section.length : 0));
  const hazardRate = (section, safe) => section.risk * (safe ? .15 : 1) / section.length;

  function remainingRisk(section, safe) {
    const left = Math.max(0, section.end - sim.progress);
    // Finishing this section on a part that will wear through is impossible
    // even when the random fault roll is favourable.
    if (parts.some(k => health[k] - wearRate(section,k,safe) * left <= .005)) return 1;
    // Having survived the first part of this section rules out the portion
    // of the failure roll already spent. Changing pace only affects what
    // remains. Never disclose the roll itself.
    return clamp(hazardRate(section,safe) * left / (1 - section.spent));
  }

  function plan(power, delay = 0, work = null) {
    const start = {
      ...point, t: Math.max(sim.elapsed, point.t) + delay,
      v: delay ? 0 : point.v,
    };
    const adjusted = work ? { ...health, [work.key]: work.value } : health;
    return runAtPower(road, playerCar(stats, adjusted, prep), power, start, thermal,
      work ? 0 : sim.stress, !work && sim.limit < 1);
  }

  function prompt() {
    if (drift) drift.held=false;
    const fullRisk = flatRisk();
    const alert = warning(stats, event, health, leg, repairedParts, rng, fullRisk, warningNow?.key);
    const { key, mechanical, copy } = alert;
    const end = gates[++leg] || 1;
    const section = {
      key, risk: partRisk(fullRisk), extra: (mechanical ? 4 : 1.8) + 2 * clamp((sim.stress - .7) / .3),
      length: end - sim.progress, end, spent: 0,
    };
    // A tactical lift protects the car without conceding the whole race.
    // A slipping clutch or a leaking hose needs a larger power reduction.
    lowPower = mechanical && health[key] < 74 ? .68 : mechanical ? .82 : event.level === 0 ? .9 : .84;
    const repair = mechanical && repairs[key];
    const work = repair && { key, value: Math.min(100, health[key] + 8) };
    const plans = { push: plan(1), ease: plan(lowPower) };
    if (repair) plans.repair = plan(1, repair[1], work);
    // Estimate the actual time, score or trap speed through this section.
    // A stop includes the time in the pits and getting back up to speed.
    const estimate = id => {
      const finish = sample(plans[id], "x", end * road.total);
      // Drift estimates include only the points already earned plus the
      // remaining potential with a competent angle. Actual control is live.
      return drift ? drift.score + Math.max(0,finish.score-point.score) : metric(sim.unit,finish);
    };
    const baseline = estimate("push");
    const change = id => {
      const delta = estimate(id) - baseline;
      const magnitude = sim.unit === "s" ? Math.abs(delta).toFixed(2) : Math.round(Math.abs(delta));
      return (Number(magnitude) ? delta > 0 ? "+" : "−" : "±") + magnitude + " " + sim.unit;
    };
    function drivingChoice(safe) {
      const id = safe ? "ease" : "push";
      const dnf = remainingRisk(section, safe);
      const wear = wearRate(section, key, safe) * section.length;
      // On a healthy car the two breakdown odds may both round below 1%.
      // The extra wear still matters when deciding whether to defend a lead.
      const loss = names[key] + " −" + wear.toFixed(1) + "%";
      const risk = pct(dnf) + " DNF risk";
      const outcome = !dnf ? loss : dnf < .01 ? loss + " · " + risk : risk;
      const stress = projectStress(section.length, safe);
      const power = safe ? pct(sim.limit * lowPower) + " power · " + change(id)
        : sim.limit < 1 ? pct(sim.limit) + " cap" : "Full power";
      const effect = stress >= 1 ? pct(protection) + " power limit" : pct(stress) + " stress";
      const hint = power + " · " + outcome + (sim.limit < 1 && !safe ? "" : " · " + effect);
      return { id, label: safe ? easeLabel : "Push on", hint, risk: dnf >= .1 || stress >= 1,
        dnf, wear, stress, estimate: estimate(id) };
    }
    const choices = [
      drivingChoice(false), drivingChoice(true),
    ];
    sim.risk = choices[0].dnf;
    if (repair) {
      const fails = parts.some(k => (k===key ? work.value : health[k]) - losses[k]*section.length <= .005);
      const stress = projectStress(section.length, false, 0);
      choices.push({ id: "repair", label: repair[0],
        hint: repair[1] + " s stop · " + change("repair") + (fails ? " · 100% DNF risk" : " · fix and cool"),
        risk: fails, dnf: fails ? 1 : 0, stress, estimate: estimate("repair") });
    }
    choices.push({ id: "retire", label: "Retire", hint: "Save the car · DNF", risk: false });
    warningNow = { key, mechanical, copy, section, repair, work, plans };
    const tyre = weakestTyre(stats, health);
    const status = key === "engine" && stats.oil < 30
      ? "Oil life " + pct(stats.oil / 100) + " · Engine at " + pct(health.engine / 100)
      : key === "tyres" && tyre < health.tyres - 1
      ? "Weakest tyre at " + pct(tyre / 100)
      : names[key] + " at " + pct(health[key] / 100);
    sim.issue = {
      title: copy[0], choices, mechanical, metres: Math.round(section.length * road.total),
      toFinish: end===1,
      text: copy[1] + " " + status + " · " + pct(sim.stress) + " stress."
        + (sim.limit < 1 ? " Ease off to " + pct(release) + " stress to restore power."
          : choices[0].stress >= 1 ? " Push and the engine will hit its thermal limit."
          : mechanical && !repair ? " No trackside fix." : ""),
    };
  }

  function setPace(pace, route) {
    sim.pace = pace;
    sim.power = sim.limit * (pace === "safe" ? lowPower : 1);
    for (const step of path) {
      if (step.x >= point.x) break;
      if (!history.length || step.x > history.at(-1).x) history.push(step);
    }
    if (!history.length || point.x > history.at(-1).x) history.push(point);
    path = route || plan(pace === "safe" ? lowPower : 1);
    traces[0] = path;
    update();
    if (exposure) sim.risk = remainingRisk(exposure, pace==="safe");
  }

  function act(id) {
    if (sim.result) return false;
    if (id === "retire") {
      finish("Retired · the car came back on its own wheels.", true);
      return true;
    }
    if (!sim.issue) {
      if (sim.stop || !["safe", "full"].includes(id) || sim.pace === id) return false;
      setPace(id);
      sim.notice = id === "safe" ? (boosted ? "Boost reduced" : "Backing off") : "Running at " + pct(sim.power);
      return true;
    }
    if (!sim.issue.choices.some(choice => choice.id === id)) return false;
    const { key, mechanical, copy, section, repair, work, plans } = warningNow;
    const choice = sim.issue.choices.find(choice => choice.id === id);
    log.push([copy[0], choice.label + (id === "repair" ? " · " + repair[1] + " s" : "")]);
    sim.issue = null;
    warningNow = { key };
    if (id === "repair") {
      pitTime += repair[1];
      pendingRepair = work;
      setPace("full", plans.repair);
    } else {
      if (mechanical) {
        incident = { key: savedKey(key), name: copy[0], cause: "Fault left untreated", fix: "Service the car", severity: .22 };
      }
      // Charge exposure by distance, not frame count. Choosing low boost and
      // immediately switching back to full does not evade the risk.
      exposure = { ...section, roll: rng() };
      const easing = id === "ease";
      sim.notice = easing ? "Cooling down · less wear" : names[key] + " under load";
      setPace(easing ? "safe" : "full", plans[id]);
    }
    return true;
  }

  function advance(t) {
    const old = sim.progress;
    const safe = sim.pace === "safe";
    // Award the work only on rejoining. Apply the restored condition
    // before charging for any driving in the same, possibly long, frame.
    if (pendingRepair && t >= path[0].t) {
      const { key, value } = pendingRepair;
      health[key] = value;
      repairedParts.add(key);
      pendingRepair = null;
      sim.stress = 0;
      sim.limit = sim.power = 1;
      if (incident?.key === savedKey(key)) incident = null;
      sim.notice = "Fault cleared · rejoining at full power";
    }
    const hazard = exposure ? hazardRate(exposure,safe) : 0;
    const rate = key => wearRate(exposure,key,safe);

    // Resolve the first actual failure point inside the frame. A large
    // step must never move a broken car all the way to the finish line.
    let distance = sample(path, "t", t).x / road.total - old;
    let broken;
    if (hazard && exposure.roll < exposure.spent + hazard * distance) {
      distance = Math.max(0, (exposure.roll - exposure.spent) / hazard);
      broken = exposure.key;
    }
    for (const key of parts) {
      if (health[key] - rate(key) * distance <= .005) {
        distance = Math.max(0, (health[key] - .005) / rate(key));
        broken = key;
      }
    }
    const nextTime = broken ? sample(path, "x", (old + distance) * road.total).t : t;
    if (drift) advanceDrift(sim.elapsed,nextTime);
    sim.elapsed = nextTime;
    update();
    heatUp(distance, safe);
    if (safe) reduced += distance;
    for (const key of parts) health[key] -= rate(key) * distance;
    if (exposure) {
      exposure.spent += hazard * distance;
      sim.risk = remainingRisk(exposure, safe);
    }
    if (broken) failure(broken);
  }

  function step(seconds) {
    if (sim.result || sim.issue || !(seconds > 0) || !Number.isFinite(seconds)) return;
    const gate = gates[leg] || 1;
    const next = sample(path, "x", gate * road.total).t;
    // Never skip a decision when a browser frame is late. Even a very large
    // step may reach only the next decision or the finish, never both.
    advance(Math.min(sim.elapsed + seconds, next));
    if (sim.result || sim.elapsed < next) return;
    exposure = null;
    if (gate === 1) finish();
    else prompt();
  }

  update();
  const broken = parts.find(key => health[key] <= 0);
  if (broken) failure(broken);
  return sim;
}
