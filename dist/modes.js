// The odds screen, the live race and the balance tests all drive this same
// course model. No wall clocks, save writes or DOM access in the simulation.
export { raceScreen } from "./race-view.js";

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
const defaultLength = {
  roll: 804.672, mile: 1609.344, sprint: 160, hill: 2800, time: 2100,
  circuit: 6300, endurance: 18000, drift: 1250,
};
const surface = { rain: .82, heavy: .67, snow: .48, strip: 1.13, street: .87, heat: .98, cold: .89 };

function course(e) {
  const laps = e.mode === "endurance" ? 6 : e.mode === "circuit" ? 3 : 1;
  const total = e.distance || defaultLength[e.mode] || 402.336;
  const bends = { endurance: 6, circuit: 5, drift: 9, time: 6, hill: 8 }[e.mode] || 0;
  const count = Math.max(120, Math.ceil(total / 6));
  const dx = total / count;
  const turns = new Float64Array(count + 1);
  // A lap repeats the same mix of hairpins and faster sweepers, including
  // their braking points. Straights have no artificial corner speed cap.
  if (bends) {
    for (let i = 0; i <= count; i++) {
      const section = (i / count * laps % 1) * bends;
      const n = Math.floor(section);
      const apex = 1 - Math.abs(section - n - .61) * (e.mode === "drift" ? 2.2 : 4.4);
      if (apex > 0) turns[i] = (n % 2 ? -1 : 1) * [1, .66, .84, .52][n % 4] * apex;
    }
  }
  return {
    mode: e.mode, laps, total, dx, count, turns,
    start: e.mode === "roll" ? (e.from || 40) / MPH : 0,
    gates: laps === 6 ? [.22, .47, .75] : bends || total > 1200 ? [.31, .69] : [.39],
  };
}

function healthOf(stats) {
  return Object.fromEntries(parts.map(k => [k, clamp(stats.condition?.[savedKey(k)] ?? 100, 0, 100)]));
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
    slide: (s.drive === "RWD" ? 1.1 : 1) * (s.compound === "drift" ? 1.13 : 1)
      * (1 + .025 * (s.mods?.differential || 0)) * (power / mass * 6) ** .21,
    watts: power * 745.7 * (s.efficiency || .86),
    drag: .6125 * (s.aero || .65),
    shiftDelay: (s.shiftDelay || .26) + (100 - health.clutch) * .001,
    gas: s.nitrous || 0,
    gasPower: s.nitrousPower || 1,
  };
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
  const cornerSpeed = mode === "drift" ? 15 : mode === "hill" ? 19 : 24;
  const vmax = car.vMax * Math.cbrt(power);
  cap[count] = vmax;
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
    const dt = 2 * ds / (v + nextV) + (nextGear > gear ? car.shiftDelay : 0);
    if (spraying) gas = Math.max(0, gas - dt);
    if (mode === "drift")
      score += ds * Math.abs(turns[i]) * 5.5 * car.slide * Math.sqrt(power)
        * clamp((nextV + v) / 42, .45, 1.4);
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

function opponent(e) {
  const rank = e.opponentTier ?? e.district ?? 0;
  const weather = surface[e.weather] || 1;
  const hp = e.hp || 140;
  // The rival runs a dry-biased track compound. In the rain its AWD
  // advantage narrows against a car on proper wet-weather rubber.
  const tyres = ["rain", "heavy", "snow"].includes(e.weather) ? .88 : 1;
  return {
    hp,
    weight: 1210 + 45 * rank,
    topSpeed: Math.cbrt(hp * 1530) * 2.13,
    drive: rank >= 4 ? "AWD" : "RWD",
    grip: weather * (.91 + .042 * rank) * tyres,
    handling: Math.sqrt(weather) * (.9 + .032 * rank),
    braking: weather * (.88 + .035 * rank),
    shiftDelay: .35 - .021 * rank,
    finalDrive: 3.93 - rank * .22,
    redline: 7000 + 130 * rank,
  };
}

const hasBoost = s => !!(s.boost || s.blower || s.turbo);
function riskAt(s, e, health) {
  const worst = Math.min(...Object.values(health));
  const wear = clamp((82 - worst) / 75);
  const excess = clamp((s.hp - 425) / 1650);
  const heat = e.weather === "heat" ? .035 : 0;
  const length = e.mode === "endurance" ? .065 : e.mode === "circuit" ? .025 : 0;
  const reliability = Math.max(.7, s.reliability || 1);
  const load = (excess * .12 + heat + length) / Math.max(.6, s.cooling || 1);
  return worst <= 0 ? 1 : clamp((.88 * wear ** 1.7 + load) / reliability, 0, .96);
}

function grid(stats, e, variation) {
  const road = course(e);
  const health = healthOf(stats);
  const rival = opponent(e);
  const us = vehicle(stats, health);
  const them = vehicle(rival, healthOf(rival));
  const first = e.id === "d0-0";
  const tier = e.opponentTier ?? e.district ?? 0;
  // Lower tiers leave more grip in reserve. Scatter is drawn once on entry,
  // never per frame. Rivals follow fixed builds, never rubber-band to us.
  const pace = (first ? .67 : .78 + tier * .018) + (e.boss || e.tour ? .04 : 0)
    - (e.mode === "roll" ? .043 : 0);
  const opponentPower = clamp(pace + variation * .085, .55, 1);
  const start = { x: 0, v: road.start, t: 0, score: 0 };
  const player = trajectory(road, us, 1, { ...start, gas: us.gas });
  const rivalTrace = trajectory(road, them, opponentPower, { ...start, gas: 0 });
  const delay = first ? .74 : Math.max(.07, .48 - tier * .06);
  const gap = e.mode === "bracket" ? (player.at(-1).t - rivalTrace.at(-1).t) * .82 : 0;
  if (gap < 0) for (const step of player) step.t -= gap;
  for (const step of rivalTrace) step.t += delay + Math.max(0, gap);
  const unit = e.mode === "drift" ? "pts" : e.mode === "trap" ? "mph" : "s";
  const mark = (trace) => {
    const end = trace.at(-1);
    return unit === "pts" ? end.score : unit === "mph" ? end.v * MPH : end.t;
  };
  const estimate = mark(player), target = mark(rivalTrace);
  const ratio = unit === "s" ? target / estimate : estimate / target;
  const risk = riskAt(stats, e, health);
  const chance = risk === 1 ? 0 : clamp((1 - risk) / (1 + Math.exp(-39 * (ratio - 1))), .01, .99);
  return {
    road, health, us, them, player, rivalTrace,
    prediction: { unit, estimate, target, chance, risk, opponentTime: rivalTrace.at(-1).t },
  };
}

export function forecast(stats, e) {
  return grid(stats, e, 0).prediction;
}

// A warning is an opportunity to intervene. A failure is permanent for this
// run. No choice can repair a snapped shaft or a warped clutch at the kerb.
const faults = {
  shaft: ["Driveline knock", "A vibration is coming through the floor under load.", "Broken driveshaft"],
  clutch: ["Clutch slip", "The revs flare on each shift. The friction plate is running hot.", "Distorted clutch plate"],
  engine: ["Oil pressure falling", "Pressure drops at high revs. The engine is running hot.", "Seized engine"],
  tyres: ["Slow puncture", "Rear pressure is falling. The tyre could let go under load.", "Tyre blowout"],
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
function warning(s, e, health, gate, repaired, rng) {
  const weakest = parts.filter(k => !repaired.has(k)).reduce((a, b) => health[a] < health[b] ? a : b);
  if (health[weakest] < 74) return { key: weakest, mechanical: true, copy: faults[weakest] };
  const weather = opportunities[e.weather];
  if (gate === 0 && weather && rng() < .55) {
    const key = e.weather === "heat" ? "cooling" : e.weather === "strip" ? "shaft" : "tyres";
    return { key, mechanical: false, copy: weather };
  }
  // High load makes a real fault more likely. Healthy cars can still face
  // strategic choices without inventing a breakdown every few hundred metres.
  if (rng() < .23 + .35 * riskAt(s, e, health)) {
    const repairable = ["cooling", "tyres", "engine"].filter(k => !repaired.has(k));
    const key = repairable[Math.min(repairable.length - 1, Math.floor(rng() * repairable.length))];
    return { key, mechanical: true, copy: faults[key] };
  }
  const rolling = e.mode === "roll" || e.mode === "mile";
  const corners = ["drift", "circuit", "hill", "time", "endurance"].includes(e.mode);
  const pool = rolling ? ["engine", "cooling"] : corners ? ["tyres", "cooling", "clutch"] : ["clutch", "shaft"];
  const key = pool[(gate + Math.floor(rng() * pool.length)) % pool.length];
  return { key, mechanical: false, copy: durability[key] };
}

// Loss per complete run at full power. Service condition belongs to the
// individual car. No save is mutated until city.finish accepts the result.
function consumption(s, e, road) {
  const upgrades = s.mods || {};
  const factor = (s.wearFactor || 1) / (s.reliability || 1) * (1 + .47 * Math.log(1 + road.total / 750));
  const torqueLoad = clamp((s.torque || s.hp) / 950, .15, 1.8);
  const boost = clamp((s.boost || 0) / 2);
  const tyreWear = [1, .95, .96, 1.16, 1.36, 1.21][upgrades.tyres] || 1;
  return {
    clutch: factor * (.7 + .58 * torqueLoad) / (1 + .16 * (upgrades.clutch || 0)),
    shaft: factor * (.46 + .48 * torqueLoad) / (1 + .08 * (upgrades.differential || 0)),
    tyres: factor * tyreWear * (e.mode === "drift" ? 2.7 : road.laps > 1 ? 1.75 : 1.1),
    engine: factor * (.45 + .29 * boost + .12 * torqueLoad),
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
  const match = grid(stats, event, 2 * rng() - 1);
  const { road, health, us, them, rivalTrace, prediction } = match;
  const losses = consumption(stats, event, road);
  const sim = {
    elapsed: 0, progress: 0, rival: 0, gap: 0, total: road.total,
    // Keep the same race clock and physics at every playback speed.
    rate: Math.max(.4, Math.round(match.player.at(-1).t / (road.laps > 1 ? 43 : 26) * 10) / 10),
    condition: health, unit: prediction.unit, target: prediction.target,
    power: 1, pace: "full", limit: 1, boosted: hasBoost(stats), spraying: false,
    risk: prediction.risk, notice: event.mode === "bracket" ? "Staggered start" : "",
    stop: 0, issue: null, result: null, step, act,
  };
  let path = match.player;
  let point = path[0];
  let leg = 0;
  let warningNow = null, exposure = null, incident = null;
  let reduced = 0, pitTime = 0;
  let pendingRepair = null;
  const repairedParts = new Set();
  const log = [];
  const lowPower = .68;
  const boosted = sim.boosted;
  const easeLabel = boosted ? "Reduce boost" : "Ease off";
  const flatRisk = () => riskAt(stats, event, health);
  const partRisk = (rate) => 1 - (1 - rate) ** (1 / road.gates.length);

  function update() {
    const previousGas = point.gas;
    point = dashboard(sim, path, us, road);
    dashboard(sim, rivalTrace, them, road, true);
    sim.stop = pitTime ? Math.max(0, path[0].t - sim.elapsed) : 0;
    sim.gap = sample(rivalTrace, "x", point.x).t - sim.elapsed;
    sim.spraying = point.gas < previousGas;
    // A completed pit stop restores some condition. Retiring during
    // the stop earns no repair. No new risk until the next warning.
    if (pendingRepair && !sim.stop) {
      const { key, value } = pendingRepair;
      health[key] = value;
      repairedParts.add(key);
      pendingRepair = null;
      sim.notice = "Fault cleared · rejoining at full power";
    }
    const base = exposure?.risk ?? (leg ? 0 : flatRisk());
    sim.risk = sim.pace === "safe" ? base * .15 : base;
  }

  function finish(reason, dnf = false) {
    if (sim.result) return;
    const value = sim.unit === "pts" ? point.score : sim.unit === "mph" ? point.v * MPH : sim.elapsed;
    const margin = sim.unit === "s" ? sim.target - value : value - sim.target;
    const win = !dnf && margin > 0;
    const line = v => sim.unit === "s" ? time(v) : Math.round(v) + " " + sim.unit;
    const details = [
      ["Distance", Math.round(point.x) + " m"],
      ["Race time", time(sim.elapsed)],
      ["Reduced power", pct(reduced)],
      ...log,
    ];
    if (!dnf) {
      details.unshift(["You", line(value)], [event.opponent || "Rival", line(sim.target)]);
      const small = Math.abs(margin) < (sim.unit === "s" ? .01 : 1);
      const gap = small ? (sim.unit === "s" ? "under 0.01 s" : "under 1 " + sim.unit) : line(Math.abs(margin));
      reason = (win ? "Won by " : "Lost by ") + gap + ".";
    }
    const condition = Object.fromEntries(parts.map(k => [savedKey(k), Math.round(health[k] * 100) / 100]));
    sim.issue = null;
    sim.result = {
      win, dnf, reason, details, condition, incident,
      time: sim.elapsed, speed: point.v * MPH, score: sim.score,
      conserved: reduced >= .4, repaired: repairedParts.size > 0, usedNitrous: point.gas < us.gas,
      medal: win ? (margin / sim.target > .07 ? "gold" : margin / sim.target > .025 ? "silver" : "bronze") : "",
    };
    return sim.result;
  }

  function failure(key) {
    const name = faults[key][2];
    incident = { key: savedKey(key), name, cause: faults[key][0], fix: "Service the car before racing again", severity: 1 };
    health[key] = 0;
    return finish("DNF · " + name + ". No trackside repair possible.", true);
  }

  function prompt() {
    const alert = warning(stats, event, health, leg, repairedParts, rng);
    const { key, mechanical, copy } = alert;
    const risk = partRisk(flatRisk());
    sim.risk = risk;
    const extra = mechanical ? 4 : 1.8;
    const choices = [
      { id: "push", label: "Push on", hint: "Full power · " + (risk ? pct(risk) + " DNF risk" : "extra wear"), risk: true },
      { id: "ease", label: easeLabel, hint: pct(lowPower) + " power · " + (risk ? pct(risk * .15) + " DNF risk" : "less wear"), risk: false },
    ];
    const repair = mechanical && repairs[key];
    if (repair) choices.push({ id: "repair", label: repair[0], hint: "Stop " + repair[1] + " s · clear fault", risk: false });
    choices.push({ id: "retire", label: "Retire", hint: "Save the car · DNF", risk: false });
    warningNow = { key, mechanical, copy, risk, extra, repair };
    sim.issue = {
      title: copy[0], choices,
      text: copy[1] + " " + names[key] + " at " + pct(health[key] / 100)
        + (mechanical && !repair ? ". No trackside fix." : "."),
    };
    leg++;
  }

  function setPace(pace, delay = 0) {
    sim.pace = pace;
    sim.power = Math.min(sim.limit, pace === "safe" ? lowPower : 1);
    const start = {
      ...point, t: Math.max(sim.elapsed, point.t) + delay,
      v: delay ? 0 : point.v,
    };
    const adjusted = pendingRepair ? { ...health, [pendingRepair.key]: pendingRepair.value } : health;
    path = trajectory(road, vehicle(stats, adjusted), sim.power, start);
    update();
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
    const { key, mechanical, copy, risk, extra, repair } = warningNow;
    const choice = sim.issue.choices.find(choice => choice.id === id);
    log.push([copy[0], choice.label + (id === "repair" ? " · " + repair[1] + " s" : "")]);
    sim.issue = null;
    if (id === "repair") {
      pitTime += repair[1];
      pendingRepair = { key, value: Math.min(100, health[key] + 8) };
      setPace("full", repair[1]);
    } else {
      if (mechanical) {
        incident = { key: savedKey(key), name: copy[0], cause: "Fault left untreated", fix: "Service the car", severity: .22 };
      }
      // Charge exposure by distance, not frame count. Choosing low boost and
      // immediately switching back to full does not evade the risk.
      exposure = {
        key, risk, extra, roll: rng(), spent: 0,
        length: (road.gates[leg] || 1) - sim.progress,
      };
      const easing = id === "ease";
      sim.notice = easing ? "Holding " + pct(lowPower) + " power · less wear" : names[key] + " under load";
      setPace(easing ? "safe" : "full");
    }
    return true;
  }

  function advance(t) {
    const old = sim.progress;
    const safe = sim.pace === "safe";
    const wear = safe ? .4 : 1;
    const hazard = exposure ? exposure.risk * (safe ? .15 : 1) / exposure.length : 0;
    const rate = key => wear * (losses[key] + (exposure?.key === key ? exposure.extra / exposure.length : 0));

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
    sim.elapsed = broken ? sample(path, "x", (old + distance) * road.total).t : t;
    update();
    if (safe) reduced += distance;
    for (const key of parts) health[key] -= rate(key) * distance;
    if (exposure) exposure.spent += hazard * distance;
    if (broken) failure(broken);
  }

  function step(seconds) {
    if (sim.result || sim.issue || !(seconds > 0) || !Number.isFinite(seconds)) return;
    const gate = road.gates[leg] || 1;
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
