const isQuickStrip = (e) => e.mode === "drag" || e.mode === "sprint";
import { stagedRPM, takeUp } from "./staging.js";
import { engineSpec, raceAudio } from "./engine.js";
import { startingTree, showTree } from "./start.js";
import { launchControl, launchFine, launchGrade, launchFactor, playerShiftTime, startShiftRecovery, shiftDriveLoad, advanceShift } from "./physics.js";
import { incident } from "./engineering.js";

// Career race simulation. Distances in metres, speed m/s internally, clock seconds.
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const MPH = 2.236936,
  toMph = (v) => Math.round(v * MPH),
  seconds = (n) => n.toFixed(3) + " s";
const modes = {
  drag: "Drag race",
  roll: "Rolling start",
  trap: "Speed trap",
  mile: "Standing mile",
  hill: "Hill climb",
  circuit: "Circuit",
  drift: "Drift trial",
  endurance: "Endurance",
  time: "Time attack",
  bracket: "Bracket",
  sprint: "Light sprint",
  pink: "Pink slip",
};
const wet = {
  dry: 1,
  strip: 1.12,
  street: 0.9,
  cold: 0.91,
  rain: 0.78,
  heavy: 0.64,
  heat: 0.97,
  snow: 0.52,
};
const escape = (t) =>
  String(t ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const circuit = (e) => ["endurance", "circuit"].includes(e.mode);
const corners = (e) => ["hill", "time"].includes(e.mode);
const manualStart = e => !circuit(e) && !corners(e) && e.mode !== "drift";
function startLight(r) {
  if (r.falseStart) return "false";
  if (r.phase === "lights") return r.wait > launchControl.amber ? "red" : "amber";
  if (r.phase === "run" && r.reaction === null)
    return r.elapsed <= launchControl.green + 1e-8 ? "green" : "late";
  return "";
}
const distance = (e) => (e.mode === "mile" ? 1609.344 : e.distance || 402.336);
function spec(s) {
  return {
    weight: 1350,
    torque: s.hp * 1.15,
    grip: 1,
    handling: 1,
    braking: 1,
    cooling: 1,
    reliability: 1,
    risk: 0,
    boost: 0,
    nitrous: 0,
    redline: 6800,
    ratios: [3.3, 2.02, 1.44, 1.08, 0.87, 0.7],
    finalDrive: 3.68,
    efficiency: 0.86,
    aero: 0.65,
    downforce: 0,
    front: 0.55,
    tyreTemp: 38,
    ambient: 18,
    radius: 0.32,
    curve: [0.48, 0.72, 0.9, 1, 0.95, 0.84],
    shiftDelay: 0.21,
    turboResponse: 0.35,
    topSpeed: Math.pow(s.hp * 1400, 1 / 3) * 2,
    ...s,
  };
}
// Title defences take place in each district, but the rivals come back
// with a top-tier track setup. Keep the visual start and target in sync.
const rivalTier = (e) => e.opponentTier ?? e.district ?? 0;
const advancedGrid = (e) => clamp(rivalTier(e) - 2, 0, 4);
// A narrower, later band rewards precise shifts only after the introductory
// grids. Use these same thresholds for input, meter, and button feedback.
export const careerShiftTuning = (e) => {
  const level = advancedGrid(e);
  return {
    perfect: 0.9 + level * 0.007,
    good: 0.8 + level * 0.006,
    limiterGrace: 0.34 - level * 0.02,
  };
};
const rivalDelay = (e) => {
  const tier = rivalTier(e),
    allowance = Math.max(0, 5 - tier);
  // Keep the introductory eighth mile forgiving. Later grids reward
  // reacting to green instead of relying on the automatic limiter shift.
  const edge = isQuickStrip(e) ? advancedGrid(e) : 0;
  if (e.tour) return (e.mode === "sprint" ? 0.86 : 0.72) - edge * 0.035;
  if (e.boss) return (e.mode === "mile" ? 0.56 : 0.42) + allowance * 0.12 - edge * 0.025;
  if (!tier || e.id === "d0-0") return 1.1 + allowance * 0.12;
  // Leave time for a manual shift on the Z/28's short first gear.
  if (e.id === "d0-1" && e.mode === "sprint") return 0.74;
  return (e.mode === "sprint" ? 0.66 : 0.62 + allowance * 0.08) - edge * 0.045;
};

function enemy(e) {
  const performanceEdge = isQuickStrip(e) ? advancedGrid(e) : 0;
  const rank = rivalTier(e),
    hp = e.hp || 140,
    weather = wet[e.weather] || 1;
  return spec({
    hp,
    weight: 1210 + rank * 45 - performanceEdge * 20,
    drive: rank >= 4 ? "AWD" : "RWD",
    topSpeed: Math.pow(hp * 1530, 1 / 3) * 2.13,
    grip: weather * (0.99 + 0.055 * rank),
    handling: (1 + 0.045 * rank) * Math.sqrt(weather),
    braking: weather * (1 + 0.075 * rank),
    boost: rank * 0.18,
    finalDrive: 3.95 - rank * 0.16,
    shiftDelay: Math.max(0.14, 0.35 - 0.024 * rank - performanceEdge * 0.009),
  });
}
function car(s, e) {
  const v = e.mode === "roll" ? e.from / MPH : 0;
  return {
    s,
    v,
    x: 0,
    t: 0,
    gear: 1,
    shift: 0,
    shiftCut: 0,
    shiftDuration: 0,
    spin: 0,
    peakSpin: 0,
    rpm: 900,
    rev: 0,
    boost: 0,
    tyre: s.tyreTemp,
    gas: 1,
    heat: 84,
    oil: 88,
    scale: 1,
    perfectStart: false,
    nos: s.nitrous || 0,
    spraying: false,
    used: false,
    limiter: 0,
    a: 0,
    trap: [],
    timing: {},
  };
}
const wheel = (d, g = d.gear) =>
  (d.s.ratios[g - 1] * d.s.finalDrive) / d.s.radius;
const rpmFraction = (d, g) => (d.v * wheel(d, g) * 9.5493) / d.s.redline;
function up(d, grade = 0, responsive = false, automatic = false) {
  if (d.shift > 0 || d.gear >= d.s.ratios.length) return;
  d.gear++;
  const base = automatic ? Math.max(0.06, d.s.shiftDelay * .70)
    : responsive ? playerShiftTime(d.s.shiftDelay) : d.s.shiftDelay;
  startShiftRecovery(d, base + grade, base, responsive, automatic);
  d.limiter = 0;
}
function straight(d, dt) {
  const { s, v, x } = d;
  const locked = rpmFraction(d),
    cut = locked >= 1;
  d.rev = locked;
  d.limiter = cut || d.limiter > 0 ? d.limiter + dt : 0;
  const r = clamp(
    Math.max(locked * (1 + 0.1 * d.spin), d.gear === 1 ? 0.46 : 0.16),
    0.12,
    1,
  );
  // A late release drops out of launch control and bogs before recovering.
  const pickup = d.late ? .28 + .72 * clamp(d.t / .72) : 1;
  const throttle = d.shift > 0 ? d.gas * pickup * shiftDriveLoad(d) : cut ? 0.04 : d.gas * pickup;
  d.rpm = Math.round(r * s.redline);
  advanceShift(d, dt);
  d.boost +=
    (clamp((r - 0.17) * 3.4) * throttle - d.boost) *
    Math.min(1, dt / Math.max(0.05, s.turboResponse));
  const c = r * 5,
    i = Math.min(4, Math.floor(c));
  const torque =
    s.torque * (s.curve[i] + (s.curve[i + 1] - s.curve[i]) * (c - i));
  const crank = Math.min(torque, (s.hp * 7121) / Math.max(800, d.rpm));
  const extra = d.spraying && d.nos > 0 && throttle > 0.25;
  if (extra) {
    d.nos = Math.max(0, d.nos - dt);
    d.used = true;
  }
  const turbo = 1 - clamp(s.boost * 0.23, 0, 0.48) * (1 - d.boost);
  const force =
    crank *
    wheel(d) *
    s.efficiency *
    throttle *
    turbo *
    d.scale *
    (extra ? 1 + 0.27 * (s.nitrousPower || 1) : 1) *
    clamp(1 - (d.heat - 113) * 0.018, 0.6, 1);
  const transfer = clamp(d.a / 9.81, -0.3, 1.3) * 0.185;
  const load =
    s.drive === "FWD"
      ? s.front - transfer
      : s.drive === "AWD"
        ? 0.965
        : 1 - s.front + transfer;
  const grip = s.grip * (1 - 0.002 * Math.abs(60 - d.tyre));
  const limit = Math.max(
    1,
    (s.weight * 9.81 + v * v * 0.5 * s.downforce) * load * grip,
  );
  d.spin +=
    (clamp(force / limit - 1) * (d.assist ? 0.45 : 1) - d.spin) *
    Math.min(1, dt / 0.12);
  d.peakSpin = Math.max(d.peakSpin, d.spin);
  d.tyre += dt * (12 * d.spin + 0.02 * v - 0.04 * (d.tyre - s.ambient));
  const resistance = 0.612 * s.aero * v * v + 0.012 * s.weight * 9.81;
  d.a =
    (Math.min(force, limit * (1 - 0.15 * d.spin)) * launchFactor(d.perfectStart, d.t) - resistance) /
    (1.04 * s.weight);
  d.v = clamp(v + d.a * dt, 0, s.topSpeed / MPH);
  d.x = x + 0.5 * (v + d.v) * dt;
  d.heat +=
    dt *
    (2.85 * throttle +
      0.36 * s.boost +
      (extra ? 0.8 : 0) -
      0.036 * (d.heat - s.ambient) * s.cooling);
  d.oil += dt * (d.heat + 4 - d.oil - 10 * ((s.oilCooling || 1) - 1)) * 0.09;
  for (const gate of [60, 100, 130, 150, 200]) {
    if (v * MPH < gate && d.v * MPH >= gate && !d.timing[gate])
      d.timing[gate] = d.t + (dt * (gate / MPH - v)) / (d.v - v);
  }
  const mark = 201.168 * 2 ** d.trap.length;
  if (x < mark && d.x >= mark)
    d.trap.push([d.t + (dt * (mark - x)) / (d.x - x), toMph(d.v)]);
  d.t += dt;
}
function ahead(d, e) {
  return e.mode === "roll" ? d.v * MPH >= e.to - 0.01 : d.x >= distance(e);
}
function reference(s, e, responsive = false) {
  const d = car(s, e);
  while (d.gear < s.ratios.length && rpmFraction(d) > 0.91) d.gear++;
  d.assist = true;
  while (d.t < 60 && !ahead(d, e)) {
    if (rpmFraction(d) > 0.946) up(d, 0, responsive);
    straight(d, 0.04);
    if (
      d.v * MPH >= s.topSpeed - 0.01 &&
      e.mode === "roll" &&
      e.to > s.topSpeed
    )
      break;
  }
  return { time: ahead(d, e) ? d.t : 60, speed: d.v * MPH };
}
function pace(s, e) {
  const load = clamp(s.hp / s.weight, 0.04, 2);
  const curve = Math.pow(Math.max(0.18, s.handling * s.grip * s.braking), 0.17);
  const balance =
    (1 + Math.min(0.32, (s.torque / s.weight) * 0.2)) *
    (e.mode === "hill" ? 0.89 : 1);
  return (
    (13 + 23 * Math.pow(load, 0.43)) *
    balance *
    curve *
    (1 + Math.min(0.08, s.downforce * 0.01))
  );
}
const driftRate = (s) =>
  clamp(
    0.8 +
      (s.differential - 0.45 || 0) * 0.12 +
      (s.mods?.differential || 0) * 0.012 +
      (s.torque / s.weight) * 0.53 +
      (s.handling - 1) * 0.28 +
      (s.drive === "RWD" ? 0.1 : 0) +
      (s.compound?.toLowerCase().includes("drift") ? 0.2 : 0),
    0.64,
    1.55,
  );
export function forecast(stats, e) {
  const p = spec(stats),
    a = enemy(e),
    rank = rivalTier(e);
  const t = e.boss || e.tour ? 1 : 0.93;
  let unit = "s",
    target,
    estimate;
  if (e.mode === "drift") {
    unit = "pts";
    estimate = driftRate(p) * 2200;
    target = 1320 + rank * 125 + (e.boss || e.tour ? 100 : 0);
  } else if (circuit(e) || corners(e)) {
    estimate = distance(e) / pace(p, e);
    // Time attack has six braking zones and a standing start. Sustained
    // lap pace overstates the win chance against a tightly matched rival.
    if (e.tour && corners(e)) estimate *= 1.17;
    target = distance(e) / pace(a, e) / (t * (0.85 + 0.02 * rank));
  } else {
    const us = reference(p, e, true),
      them = reference(a, e);
    estimate = us.time + 0.28;
    target = them.time + rivalDelay(e);
    if (e.mode === "trap") {
      unit = "mph";
      estimate = us.speed;
      target = them.speed * t;
    }
    if (e.mode === "bracket") {
      // A clean launch must not break out of the suggested dial. Allow
      // a small margin for a reaction quicker than the 280 ms estimate.
      target = Math.floor((estimate - 0.12) * 10) / 10;
    }
    if (e.mode === "roll" && them.time >= 60) target = 32;
  }
  const ratio = unit === "s" ? target / estimate : estimate / target;
  const chance =
    e.mode === "roll" && estimate >= 60
      ? 0
      : clamp(
          (1 / (1 + Math.exp(-8 * (ratio - 0.96)))) * (1 - p.risk * 0.36),
          0.01,
          0.99,
        );
  return {
    chance,
    estimate,
    target,
    unit,
    opponentTime: unit === "s" ? target : 0,
  };
}

// The simulation is pure apart from the injected random stream and incident roll.
// UI, tests and AI use the same state machine.
export function simulation(stats, e, rng = Math.random) {
  const s = spec(stats),
    m = e.mode,
    fc = forecast(s, e),
    len = distance(e),
    d = car(s, e),
    a = car(enemy(e), e);
  const shiftTuning = careerShiftTuning(e);
  const endurance = m === "endurance",
    laps = endurance ? 6 : 3;
  const r = {
    s,
    e,
    d,
    a,
    fc,
    m,
    len,
    laps,
    phase: "grid",
    motor: engineSpec({id:s.id || "350z",mods:s.mods}),
    clock: 0,
    elapsed: 0,
    style: 1,
    rate: 1,
    nudge: 0,
    drift: 0,
    combo: 1,
    clean: 0,
    target: 0,
    grade: 0,
    score: 0,
    chain: 0,
    streak: 0,
    penalty: 0,
    reaction: null,
    shifts: 0,
    perfect: 0,
    miss: 0,
    charge: 0,
    targets: [],
    sectors: [],
    lapTimes: [],
    position: 3,
    others: [0, 0, 0, 0],
    lapsDone: 0,
    pit: 0,
    fuel: 100,
    tyres: 100,
    condition: s.reliability * 100,
    action: "",
    actionUntil: 0,
    weather: e.weather || "dry",
    rounds: [],
    dial: fc.target,
    judgements: [],
    elapsedStyle: 0,
    decision: null,
    held: false,
    nextTurn: 0,
    tactic: 1,
    brake: false,
    roundReady: false,
  };
  while (a.gear < a.s.ratios.length && rpmFraction(a) > 0.91) a.gear++;
  if (m === "roll") d.rpm = Math.round(rpmFraction(d) * s.redline);
  const finish = (win, reason, quality = win ? 1 : 0) => {
    if (r.result) return;
    const details = [
      [
        "Distance",
        Math.round(m === "roll" || m === "drift" ? d.x : Math.min(d.x, len)) +
          " m",
      ],
      ["Finish", toMph(d.v) + " mph"],
    ];
    if (!circuit(e) && !corners(e) && m !== "drift") {
      details.push(
        ["Reaction", seconds(r.reaction || 0) + (d.perfectStart ? " · +5%" : "")],
        ["Perfect shifts", r.perfect + "/" + r.shifts],
      );
      for (const [i, [t, v]] of d.trap.entries())
        details.push([
          ["⅛ mile", "¼ mile", "½ mile", "Mile"][i],
          seconds(t) + " · " + v + " mph",
        ]);
      for (const [key, t] of Object.entries(d.timing))
        details.push([
          (m === "roll" ? e.from : 0) + "–" + key + " mph",
          seconds(t),
        ]);
      if (d.timing[130] && d.timing[60])
        details.push(["60–130 mph", seconds(d.timing[130] - d.timing[60])]);
      if (m === "bracket")
        details.push(
          ["Dial-in", seconds(r.dial)],
          ["Difference", seconds(r.elapsed - r.dial)],
        );
      if (m === "trap") details.push(["Gold", toMph(fc.target / MPH) + " mph"]);
      r.rounds.forEach((round, i) =>
        details.push([
          "Heat " + (i + 1),
          (round.win ? "Win " : "Loss ") + seconds(round.time),
        ]),
      );
    } else if (m === "drift")
      details.push(
        ["Score", Math.floor(r.score) + " pts"],
        ["Longest link", r.streak.toFixed(1) + " s"],
      );
    else {
      r.lapTimes.forEach((t, i) =>
        details.push(["Lap " + (i + 1), seconds(t)]),
      );
      if (corners(e)) details.push(["Clean bends", r.clean + " / 6"]);
      r.sectors
        .slice(circuit(e) ? -3 : 0)
        .forEach((t, i) => details.push(["Sector " + (i + 1), seconds(t)]));
      if (circuit(e))
        details.push(
          ["Position", r.position + " / 5"],
          ["Fuel", Math.round(r.fuel) + "%"],
        );
    }
    details.push(
      ["Coolant", Math.round(d.heat) + "°C"],
      ["Tyres", Math.round(d.tyre) + "°C"],
    );
    if (r.penalty) details.push(["Penalties", seconds(r.penalty)]);
    if (circuit(e))
      details.push(
        ["Oil", Math.round(d.oil) + "°C"],
        ["Tyre life", Math.round(r.tyres) + "%"],
        ["Pit stops", String(r.pits || 0)],
      );
    r.phase = "done";
    r.result = {
      win,
      reason,
      medal:
        quality >= 1
          ? "gold"
          : quality >= 0.94
            ? "silver"
            : quality >= 0.88
              ? "bronze"
              : "",
      time: r.elapsed,
      speed: d.v * MPH,
      opponentTime: fc.opponentTime,
      position: circuit(e) ? r.position : win ? 1 : 2,
      score: Math.floor(r.score),
      stress: clamp(
        0.83 +
          (r.elapsedStyle / Math.max(1, r.elapsed)) * 0.29 +
          r.penalty * 0.05 +
          Math.max(0, d.heat - 105) * 0.015 +
          d.peakSpin * 0.12,
        0.5,
        2,
      ),
      incident: r.incident || null,
      details,
      perfectLaunch:
        !circuit(e) &&
        !corners(e) &&
        m !== "drift" &&
        r.reaction !== null &&
        d.perfectStart &&
        !r.falseStart,
      reaction: r.reaction,
      allPerfect: r.shifts > 0 && r.perfect === r.shifts,
      usedNitrous: d.used,
    };
  };
  function message(text) {
    r.message = text;
    r.until = r.elapsed + 1.85;
  }
  function action(k, value) {
    if (r.result) return;
    if (k === "resolve" && r.decision) {
      const choice = r.decision.options[value];
      if (choice) {
        r.decision = null;
        choice[1]();
      }
      return;
    }
    if (r.decision) return;
    if (r.phase === "grid") {
      if (k === "gear") {
        d.gear = clamp(d.gear + value, 1, s.ratios.length);
        d.rpm = Math.round(rpmFraction(d) * s.redline);
      }
      if (k === "dial")
        r.dial = clamp(Math.round((r.dial + value) * 10) / 10, 1, 60);
      if (k === "start") {
        r.phase = "lights";
        r.falseStart = false;
        r.wait = manualStart(e)
          ? launchControl.red + launchControl.amber + (m === "sprint" ? rng() * 1.15 : 0)
          : 2.5;
      }
      return;
    }
    if (k === "drive" && manualStart(e)) {
      if (r.phase === "lights") {
        // Return to the same grid, keeping entry, stake, dial, earlier
        // sprint heats and any meet bonus. No finish, prize or wear event.
        r.falseStart = true;
        r.phase = "grid";
        r.charge = d.boost = 0;
        d.rpm = m === "roll" ? Math.round(rpmFraction(d) * s.redline) : 900;
        return "falseStart";
      }
      if (r.reaction === null) {
        r.reaction = r.elapsed;
        const grade = launchGrade(r.reaction);
        d.perfectStart = grade === "Perfect";
        d.late = grade === "Late" || grade === "Auto";
        if (d.late) r.charge = d.boost = 0;
        else d.tyre += 16 * (s.launch || 1);
        message(grade + " launch · " + r.reaction.toFixed(3) + "s" + (d.perfectStart ? " · +5%" : ""));
      } else if (!d.shift && d.gear < s.ratios.length && d.rev >= 0.58) {
        const quality =
          d.rev >= shiftTuning.perfect && d.rev < 1
            ? "perfect"
            : d.rev > shiftTuning.good
              ? "good"
              : "early";
        r.shifts++;
        if (quality === "perfect") r.perfect++;
        shiftNow(quality === "perfect" ? 0 : quality === "good" ? 0.09 : 0.28);
        message(quality.toUpperCase() + " SHIFT");
      }
    }
    if (k === "boost") d.gas = d.gas === 1 ? 0.73 : 1;
    if (k === "nos" && d.nos > 0) d.spraying = !d.spraying;
    if (k === "brake") r.brake = !!value;
    if (k === "lean") r.nudge = value;
    if (k === "pace") r.style = value;
    if (k === "rate") r.rate = value;
    if (k === "pit" && !r.pit) {
      r.pit = 4.2;
      r.pits = (r.pits || 0) + 1;
      message("Pit lane · refuel and tyres");
    }
    if ((k === "pass" || k === "defend") && r.elapsed >= r.actionUntil) {
      r.action = k;
      r.actionUntil = r.elapsed + 3.2;
      message(k === "pass" ? "Overtake · higher stress" : "Holding the line");
    }
  }
  function shiftNow(delay, automatic = false) {
    up(d, delay, true, automatic);
  }
  function decide(title, options) {
    r.nudge = 0;
    r.brake = false;
    r.decision = { title, options };
    r.rate = 1;
  }
  function tactics() {
    if (r.checked || (m === "drift" ? r.elapsed < 6 : d.x < len * 0.28)) return;
    r.checked = true;
    const fault = incident(
      s,
      {
        style: ["conservative", "balanced", "attack"][r.style],
        duration: Math.max(1, r.elapsed * 3),
        heat: d.heat,
        spin: d.peakSpin,
        launch: r.charge,
      },
      rng,
    );
    if (fault) {
      r.incident = fault;
      d.scale *= fault.power ?? 0.85;
      s.grip *= fault.grip ?? 1;
      s.braking *= fault.braking ?? 1;
      s.handling *= fault.handling ?? 1;
      decide(fault.name + " · " + fault.cause, [
        [
          "Protect the car · reduce power",
          () => {
            d.scale *= 0.82;
            r.style = 0;
            d.heat -= 10;
            r.elapsedStyle -= 0.55 * r.elapsed;
          },
        ],
        [
          "Stay on it · more wear",
          () => {
            r.elapsedStyle += r.elapsed * 0.7;
            d.heat += 5;
          },
        ],
      ]);
    }
  }
  function tickTrack(dt) {
    const f = d.x / len;
    if (!r.rainAt) {
      r.rainAt = 0.34 + rng() * 0.15;
      r.safety = rng() < 0.22;
    }
    if (f > 0.17 && r.safety) {
      r.safety = false;
      decide("Debris ahead · safety car", [
        [
          "Pit under yellow · 2.1 s",
          () => {
            action("pit");
            r.pit = 2.1;
          },
        ],
        [
          "Hold track position · lift off",
          () => {
            d.heat -= 5;
            r.style = 0;
            r.action = "defend";
            r.actionUntil = r.elapsed + 4;
          },
        ],
      ]);
      return;
    }
    if (f > r.rainAt && !r.rain) {
      r.rain = true;
      r.weather = ["rain", "heavy"].includes(r.weather) ? "heavy" : "rain";
      decide("Rain on the back straight", [
        [
          "Pit for wets · 4.2 s",
          () => {
            action("pit");
            r.tactic = 1.09;
          },
        ],
        [
          "Stay out · less grip",
          () => {
            r.tactic = 0.89;
          },
        ],
      ]);
      return;
    }
    if (f > 0.71 && !r.pass) {
      r.pass = true;
      decide(r.position > 1 ? "A rival runs wide" : "Rival closing behind", [
        [
          "Attack · use tyres",
          () => {
            r.tyres -= 9;
            r.tactic *= 1.13;
            r.style = 2;
          },
        ],
        [
          "Defend · hold position",
          () => {
            r.action = "defend";
            r.actionUntil = r.elapsed + 6;
          },
        ],
      ]);
      return;
    }
    if ((d.heat > 114 || r.fuel < 15 || r.tyres < 15) && !r.warning && !r.pit) {
      r.warning = true;
      decide(
        d.heat > 114 ? "Coolant temperature critical" : "Fuel or tyre warning",
        [
          [
            "Back off and pit",
            () => {
              r.style = 0;
              action("pit");
            },
          ],
          [
            "Maintain pace · risk damage",
            () => {
              r.elapsedStyle += 10;
            },
          ],
          [
            "Attack · high wear",
            () => {
              r.style = 2;
              d.heat += 3;
              r.elapsedStyle += 25;
              r.condition *= 0.95;
            },
          ],
        ],
      );
      return;
    }
    const paceFactor = [0.91, 1, 1.135][r.style],
      attack = r.action === "pass" && r.elapsed < r.actionUntil;
    const corner = Math.cos(f * laps * 6 * Math.PI);
    const ref = len / fc.target;
    for (let i = 0; i < 4; i++) {
      const near = Math.abs(d.x - r.others[i]) < ref * 1.25;
      const defend = near && r.action === "defend" && r.elapsed < r.actionUntil;
      r.others[i] +=
        dt *
        ref *
        (1 - i * 0.032) *
        (1 + 0.11 * Math.sin(f * laps * 6 * Math.PI + i)) *
        (defend ? 0.79 : 1) *
        (near && r.style === 2 ? 1.02 : 1);
    }
    if (r.pit > 0) {
      r.pit = Math.max(0, r.pit - dt);
      d.v = 0;
      if (!r.pit) {
        r.tyres = 100;
        r.fuel = 100;
        d.heat = 85;
        d.oil = 90;
        r.condition += Math.max(0, 95 - r.condition) * 0.5;
      }
    } else {
      const work = paceFactor + (attack ? 0.13 : 0);
      const lapsUnit = (dt * pace(s, e)) / len;
      r.tyres = clamp(
        r.tyres -
          lapsUnit * (endurance ? 136 : 53) * work ** 4 * (s.wearFactor || 1),
        0,
        100,
      );
      r.fuel = clamp(
        r.fuel - lapsUnit * (endurance ? 128 : 48) * work ** 2,
        0,
        100,
      );
      d.heat += dt * ((work - 0.65) * 4.7 - 0.065 * (d.heat - 65) * s.cooling);
      d.oil += dt * (d.heat + 6 - d.oil) * 0.09;
      r.condition = clamp(
        r.condition -
          lapsUnit * 8 * work ** 3 -
          dt * Math.max(0, d.heat - 110) * 0.033,
        0,
        100,
      );
      r.elapsedStyle += dt * (r.style - 1 + (attack ? 0.8 : 0));
      const nitro = d.nos > 0 && d.spraying;
      if (nitro) {
        d.nos = Math.max(0, d.nos - dt);
        d.used = true;
      }
      const state =
        (0.77 + 0.0023 * r.condition) *
        (0.86 + 0.0014 * r.tyres) *
        clamp(1 - (d.heat - 109) * 0.017, 0.63, 1);
      d.v =
        pace(s, e) *
        (1 + 0.19 * corner) *
        work *
        r.tactic *
        state *
        (r.fuel <= 0 ? 0.46 : 1) *
        d.scale *
        (nitro ? 1.3 : 1) *
        (0.62 + 0.38 * d.gas);
      d.x += dt * d.v;
      d.tyre += dt * (work * 3 - 0.04 * (d.tyre - s.ambient));
    }
    r.position = 1 + r.others.filter((x) => x > d.x).length;
    const sector = Math.floor((d.x / len) * laps * 3);
    if (sector > r.sectors.length) {
      r.sectors.push(r.elapsed - (r.lastSector || 0));
      r.lastSector = r.elapsed;
      if (sector % 3 === 0) {
        r.lapTimes.push(r.elapsed - (r.lastLap || 0));
        r.lastLap = r.elapsed;
      }
    }
    if (d.x >= len)
      finish(
        r.position === 1,
        "Finished P" + r.position,
        1 - (r.position - 1) * 0.06,
      );
  }
  function tickHill(dt) {
    const track = pace(s, e);
    const f = d.x / len;
    r.grade = m === "hill" ? Math.round(6 + 4 * Math.sin(f * 9)) : 0;
    const n = r.sectors.length,
      hairpin = n % 3 === 1;
    const cornerLen = len / 6;
    const before = cornerLen * (n + 1) - d.x;
    const target = track * (hairpin ? 0.57 : 0.82);
    const brake = 9.6 * s.braking;
    const approach = (d.v * d.v - target * target) / (2 * brake);
    r.turn = {
      before,
      target,
      hairpin,
      brake: approach >= before - d.v * 0.33 && d.v > target,
    };
    if (r.brake) d.v = Math.max(0, d.v - dt * brake);
    else
      d.v = Math.min(
        s.topSpeed / MPH,
        track * 1.53,
        d.v +
          dt *
            (Math.min(s.grip * 7, (s.hp * 640) / s.weight / Math.max(9, d.v)) -
              0.098 * r.grade),
      );
    d.x += d.v * dt * d.scale;
    if (d.x >= cornerLen * (n + 1)) {
      if (d.v <= target * 1.08) r.clean++;
      if (d.v > target * 1.08) {
        r.penalty += 1.6;
        d.v = target * 0.54;
        message("Wide · +1.60 s");
      } else if (d.v > target * 0.78) {
        r.perfect++;
        message("Apex nailed");
      } else message("Early braking");
      r.sectors.push(r.elapsed - (r.lastSector || 0));
      r.lastSector = r.elapsed;
    }
    if (d.x >= len || r.elapsed > fc.target * 2.2) {
      const t = (r.elapsed += r.penalty);
      const clean = r.clean >= 3;
      finish(
        d.x >= len && clean && t <= fc.target,
        clean ? "Target " + seconds(fc.target) : "Missed three clean bends",
        clean ? fc.target / t : 0,
      );
    }
  }
  function tickDrift(dt) {
    r.target = 0.62 * Math.sin(r.elapsed * 1.15);
    r.drift = clamp(r.drift + (1.4 * r.nudge - r.drift * 0.44) * dt, -1, 1);
    const error = Math.abs(r.target - r.drift);
    const precision = clamp(1 - error * 2.1);
    r.chain = error < 0.29 ? (r.chain || 0) + dt : 0;
    r.streak = Math.max(r.streak, r.chain);
    r.combo = 1 + Math.min(2, r.chain * 0.38);
    d.v = (14 + 9 * Math.abs(r.drift)) * driftRate(s) * d.scale;
    d.x += d.v * dt;
    const smooth = Math.abs(r.nudge - r.prevSteer) < 0.1 ? 1 : 0.75;
    if (r.target * r.lastTarget < 0 && r.chain > 1) {
      r.score += 40 * r.combo;
      message("Linked transition · +" + Math.round(40 * r.combo));
    }
    r.prevSteer = r.nudge;
    r.lastTarget = r.target;
    r.score +=
      precision *
      r.combo *
      d.v *
      dt *
      (3.9 + Math.abs(r.drift) * 1.94) *
      smooth;
    d.spin = 0.47 + Math.abs(r.drift) * 0.43;
    if (r.elapsed >= 19)
      finish(
        r.score >= fc.target,
        "Target " + Math.round(fc.target) + " pts",
        r.score / fc.target,
      );
  }

  function tickStrip(dt) {
    if (ahead(a, e) === false && r.elapsed > rivalDelay(e)) {
      if (rpmFraction(a) > 0.946) up(a);
      straight(a, dt);
    }
    if (r.reaction === null) return;
    d.assist = r.charge > 0.6 || s.mods?.launch > 0;
    if (d.limiter > shiftTuning.limiterGrace && d.gear < s.ratios.length && d.shift <= 0) {
      shiftNow(0.44, true);
      r.shifts++;
      r.miss++;
      message("Limiter · auto shift");
    }
    straight(d, dt);
    if (!ahead(d, e)) {
      if (r.elapsed > 60 || (m === "roll" && r.elapsed > fc.target + 3)) {
        finish(false, "Target not reached");
        r.result.dnf = true;
      }
      return;
    }
    r.elapsed += r.penalty;
    if (m === "sprint") {
      const win = !r.falseStart && r.elapsed < fc.target;
      r.rounds.push({ time: r.elapsed, win });
      const wins = r.rounds.filter((x) => x.win).length;
      if (wins === 2 || r.rounds.length - wins === 2) {
        const total = r.rounds.reduce((n, x) => n + x.time, 0);
        r.elapsed = total;
        finish(wins === 2, wins + " – " + (r.rounds.length - wins) + " heats");
      } else {
        Object.assign(r, {
          phase: "grid",
          elapsed: 0,
          reaction: null,
          charge: 0,
          message: "",
          until: 0,
          falseStart: false,
          penalty: 0,
        });
        const used = d.used,
          remaining = d.nos,
          scale = d.scale;
        Object.assign(d, car(s, e), { used, nos: remaining, scale });
        Object.assign(a, car(a.s, e));
      }
    } else if (m === "bracket") {
      const diff = r.elapsed - r.dial,
        tolerance = Math.max(0.2, 0.88 - (e.district || 0) * 0.075);
      finish(
        diff >= 0 && diff <= tolerance,
        diff < 0
          ? "Breakout · faster than dial"
          : seconds(diff) + " off your dial",
      );
    } else if (m === "trap") {
      const quality = (d.v * MPH) / fc.target;
      finish(
        quality >= 0.94 && !r.falseStart,
        "Speed trap · " + toMph(d.v) + " mph",
        r.falseStart ? 0 : quality,
      );
    } else
      finish(
        r.elapsed <= fc.target,
        "Rival · " + seconds(fc.target),
        fc.target / r.elapsed,
      );
  }
  function tick(dt) {
    if (r.phase === "grid" || r.decision || r.result) return;
    if (r.phase === "lights") {
      r.wait -= dt;
      if (manualStart(e)) r.charge = clamp(r.charge + dt / 1.4);
      d.rpm = Math.round(
        m === "roll"
          ? Math.min(1, rpmFraction(d)) * s.redline
          : stagedRPM(r.motor,r.charge),
      );
      d.boost = r.charge * 0.85;
      if (r.wait <= 0) {
        r.phase = "run";
        if (circuit(e) || m === "drift" || corners(e)) r.reaction = 0;
        else r.charge = 1;
      }
      return;
    }
    r.elapsed += dt;
    if (manualStart(e) && r.reaction === null && r.elapsed >= launchControl.timeout)
      action("drive");
    if (circuit(e)) tickTrack(dt);
    else if (m === "drift") tickDrift(dt);
    else if (corners(e)) tickHill(dt);
    else tickStrip(dt);
    if (!r.result && !r.decision && r.phase === "run" && r.reaction !== null)
      tactics();
    if (corners(e) || circuit(e) || m === "drift") {
      d.gear = clamp(Math.ceil(d.v / 14), 1, s.ratios.length);
      d.rpm = Math.round(
        s.redline * clamp(rpmFraction(d) + d.spin * 0.25, 0.15, 0.98),
      );
    }
  }
  return { r, action, tick };
}

const tip = {
  drag: "Watch the bottom lights. Launch within 0.15 s for a 5% boost. Shift in the blue band.",
  pink: "Your car is on the line. Quitting counts as a loss. Launch on the bottom pair and shift in the blue band.",
  bracket:
    "Predict your time including reaction. Going faster breaks out. Lift with Eco boost if needed.",
  sprint:
    "First to two wins. Watch the bottom lights. Jumping the lights costs £50 and restarts the heat.",
  roll: "Choose a gear above 55% rpm, below the limiter. Launch on the bottom pair.",
  mile: "Watch your heat. Ease off on Eco, then use full power once cool. Shift in the blue band.",
  trap: "Build speed all the way to the camera. Silver or better wins. No early starts.",
  hill: "Automatic throttle. Hold brake at the warning and release at the target speed. Take three clean bends to qualify.",
  time: "Hold brake at the warning. Release at apex speed. Take three clean bends and beat the clock.",
  drift:
    "Hold left or right to follow the moving gate. Smooth transitions build your multiplier.",
  circuit:
    "Run three laps against four rivals. Choose pace, overtake or defend and respond to track calls.",
  endurance:
    "Six laps. Watch fuel, tyres and temperature. Pit to refuel and service. Choose 1×, 2× or 4×.",
};
const button = (k, text, v = "", cls = "") =>
  `<button data-md="${k}" data-val="${v}" class="${cls}">${text}</button>`;
const readout = (id, title) =>
  `<div><small>${title}</small><b data-read="${id}"></b></div>`;
function scenery(e) {
  const skyline = Array.from({ length: 29 }, (_, i) => {
    const h = 11 + Math.sin(4 * i) * 7 + (i % 5) * 7;
    return `<rect x="${i * 18}" y="${76 - h}" width="17" height="${h}"/>`;
  }).join("");
  const road = `<div class="md-world" aria-hidden="true"><svg viewBox="0 0 520 90" preserveAspectRatio="none"><defs><pattern id="mdWindows" width="11" height="9" patternUnits="userSpaceOnUse"><rect width="11" height="9" fill="#0d1727"/><path d="M2 3h2M7 7h3" stroke="#638591" stroke-width=".9"/></pattern></defs><circle cx="385" cy="20" r="12" fill="#ebf4ff"/><path d="M0 44 90 21 157 43 265 12 333 47 487 19 520 43V90H0Z" fill="#243347"/><g fill="url(#mdWindows)">${skyline}</g><path d="M0 71H520V90H0" fill="#111c27"/></svg><div class="md-stripe"></div></div>`;
  return `${road}<div class="md-cars"><div class="md-driver"><i>YOU</i><div></div></div><div class="md-rival"><i>${escape(e.opponent)}</i><div></div></div></div><div class="md-rain"></div>`;
}
function circuitSVG() {
  const path =
    "M44 110 Q12 98 39 76 L140 24 Q160 14 170 38 C192 93 216 80 269 46 Q325 15 339 49 Q352 74 318 95 L253 119 Q232 125 200 99 Q173 82 152 108 Q124 148 44 110Z";
  return `<svg class="md-course" viewBox="0 0 370 152"><path id="md-road" d="${path}" fill="none" stroke="#59707c" stroke-width="12"/><path d="${path}" fill="none" stroke="#12202c" stroke-width="8"/><path d="${path}" fill="none" stroke="#7192a5" stroke-dasharray="2 5"/><path d="M40 120l8-20" stroke="white" stroke-width="4" stroke-dasharray="3"/>${["#f05676", "#81b9ff", "#cb98ff", "#ffc262", "#ff6976"].map((c, i) => `<circle cx="44" cy="110" r="${i === 4 ? 7 : 5}" stroke="#0a0d12" stroke-width="2" fill="${c}"/>`).join("")}</svg><div class="md-rain"></div>`;
}
function choices(r) {
  const { e, m, s } = r;
  const nos = s.nitrous > 0 ? button("nos", "N₂O") : "";
  const extra = button("boost", "Boost") + nos;
  if (circuit(e))
    return `<div class="md-trio">${["Conserve", "Balanced", "Attack"].map((x, i) => button("pace", x, i)).join("")}</div>
   <div class="md-trio">${button("pass", "Overtake")}${button("defend", "Defend")}${button("pit", "Pit stop")}</div>
   <div class="md-trio">${extra}${button("rate", "1×", 1)}${button("rate", "2×", 2)}${button("rate", "4×", 4)}</div>`;
  if (m === "drift")
    return `<div class="md-trio">${button("lean", "‹ Left", -1, "md-big")}${button("lean", "Right ›", 1, "md-big")}</div>`;
  if (corners(e)) return button("brake", "Hold to brake", "", "md-big");
  return `<div class="md-trio">${extra}</div>${button("drive", "Launch", "", "md-big")}`;
}
function grid(r) {
  const { fc, e, m } = r;
  let note = "",
    extra = "";
  if (m === "roll") {
    note = `${e.from}–${e.to} mph`;
    extra = button("gear", "− Gear", -1) + button("gear", "+ Gear", 1);
  } else if (m === "bracket") {
    note =
      "Estimate " +
      seconds(fc.estimate) +
      " · within " +
      Math.max(0.2, 0.88 - (e.district || 0) * 0.075).toFixed(2) +
      " s";
    extra = button("dial", "− 0.1 s", -0.1) + button("dial", "+ 0.1 s", 0.1);
  } else if (m === "trap" || m === "time") {
    note =
      ["Bronze", "Silver", "Gold"]
        .map(
          (k, i) =>
            k +
            " " +
            (m === "trap"
              ? Math.round(fc.target * [0.88, 0.94, 1][i])
              : (fc.target / [0.88, 0.94, 1][i]).toFixed(2)),
        )
        .join(" · ") +
      " " +
      fc.unit;
  } else if (m === "sprint")
    note = `Heat ${r.rounds.length + 1} · ${r.rounds.filter((z) => z.win).length} won`;
  else
    note =
      "Target " +
      (fc.unit === "s" ? seconds(fc.target) : Math.ceil(fc.target) + " pts");
  return `<p>${tip[m]}</p><div class="md-note">${note}</div><div class="md-trio">${extra}</div>${button("start", "Race →", "", "md-big")}`;
}
// Event opponents have a named car and a power target, but no owned parts
// record. Derive a sound-only build from the target, never the player's fleet.
function opponentVoice(ctx, e) {
  if (corners(e) || e.mode === "drift") return;
  const id = ctx.vehicles.some((v) => v[0] === e.carId) ? e.carId : "350z";
  const hp = ctx.getCar(id)[4];
  const gain = Math.max(0, (e.hp || hp) / hp - 1);
  const mods = {
    engine: Math.round(clamp(gain * 6, 0, 6)),
    ecu: Math.round(clamp(gain * 2, 0, 3)),
    powerStage: Math.round(clamp((gain - 0.55) * 2, 0, 6)),
    system: gain < 0.05 ? 0 : gain < 0.35 ? 1 : gain < 0.8 ? 3 : 4,
  };
  const motor = engineSpec({id,mods});
  return { id, mods, motor, idle:motor.idle, redline:motor.limit };
}

function eventTelemetry(r, d, opponent) {
  const track = circuit(r.e);
  const waiting = r.phase === "lights" ||
    (opponent ? !track && !d.t : r.reaction === null);
  const launch = waiting && r.m !== "roll";
  const charge = launch
    ? opponent && r.phase === "run" ? 1 : r.charge
    : 0;
  const pitting = !opponent && r.pit > 0;
  const finished = opponent && !track && ahead(d, r.e);
  const cut = !d.shift && !finished && d.rev >= 1;
  const motor = opponent?.motor || r.motor;
  let rpm = opponent
    ? opponent.redline * clamp(waiting ? rpmFraction(d) : d.rpm/d.s.redline)
    : d.rpm;
  if (launch) rpm = stagedRPM(motor,charge);
  else if (!waiting && manualStart(r.e) && r.m !== "roll")
    rpm = takeUp(motor,stagedRPM(motor,1),rpm,d.t);
  let throttle = d.gas;
  if (waiting) throttle = launch ? 0.12 + charge * 0.52 : 0.24;
  else if (d.late && d.t < .72) throttle *= .28 + .72 * d.t / .72;
  else if (pitting || finished || r.brake) throttle = 0;
  else if (d.shift) throttle *= shiftDriveLoad(d);
  else if (cut) throttle = 0.04;
  else if (track) {
    const attack = r.action === "pass" && r.elapsed < r.actionUntil;
    const lift = Math.max(0, Math.sin(d.x / r.len * r.laps * 6 * Math.PI));
    throttle *= (attack ? 1 : [0.6, 0.84, 1][r.style]) * (1 - 0.85 * lift);
  } else if (r.m === "drift") throttle *= 0.26 + 0.78 * d.spin;
  const boost = waiting ? charge * motor.staging.boost
    : track || corners(r.e) || r.m === "drift"
      ? throttle * clamp((rpm / d.s.redline - 0.17) * 3.4)
      : finished ? 0 : d.boost;
  return {
    rpm: pitting ? 850 : rpm, throttle, gear: d.gear, speed: d.v,
    distance: d.x, spin: finished ? 0 : d.spin, engineTemp: d.heat,
    boost, pressure: boost * d.s.boost, shift: d.shift, shiftCut: d.shiftCut, cut,
    nitrous: !waiting && d.spraying && d.nos > 0 && throttle > 0.25,
    launch, staged: launch, launchCharge: charge, launchControl: launch && charge >= .99,
  };
}

// Circuit opponents are simulated as distances only. Sonify the named car
// in the field from its actual travel; avoid four extra voices on mobile.
function circuitTelemetry(r, rival, last) {
  const { a, elapsed, others: [distance] } = r;
  // A draw can run twice at the same simulated instant on fast displays.
  // Do not drop to first gear and invent another audio shift on the next draw.
  if (elapsed !== last.time) {
    last.speed = elapsed > last.time
      ? Math.max(0, (distance - last.distance) / (elapsed - last.time))
      : 0;
    last.time = elapsed;
    last.distance = distance;
  }
  const speed = last.speed;
  const gear = clamp(Math.ceil(speed / 14), 1, a.s.ratios.length);
  const rpm = clamp(speed * wheel(a, gear) * 9.5493, rival.idle, rival.redline);
  const launch = r.phase === "lights";
  const throttle = launch ? 0.22 : 0.69 + 0.31 * Math.cos(r.d.x / r.len * r.laps * 6 * Math.PI);
  const boost = throttle * clamp((rpm / rival.redline - 0.17) * 3.4);
  return {
    rpm, throttle, gear, speed, distance, boost, pressure: boost * a.s.boost,
    spin: 0, nitrous: false, shift: 0, shiftCut: 0, cut: false, launch, staged: launch,
  };
}

export function raceScreen(host, ctx, e) {
  const s = ctx.stats(ctx.S.carId, e.weather);
  const { r, action, tick } = simulation(s, e),
    { d, m } = r;
  const track = circuit(e),
    bend = corners(e),
    drift = m === "drift";
  const rival = opponentVoice(ctx, e);
  const lastRival = { time: 0, distance: 0, speed: 0 };
  const sound = raceAudio({
    id: ctx.S.carId,
    mods: s.mods,
    rival,
    redline: s.redline,
    enabled: ctx.sound !== false,
    weather: e.weather,
  });
  const root = document.createElement("section");
  root.className = "md-screen";
  host.replaceChildren(root);
  root.innerHTML = `<div class="md-stage">
   <header><div><small>${modes[m]} · ${drift ? "19 s" : m === "roll" ? e.from + "–" + e.to + " mph" : Math.round(r.len) + " m"}</small><h2>${escape(e.name)}</h2></div>${button("pause", "Pause")}</header>
   <div class="md-scene">${track ? circuitSVG() : scenery(e)}${manualStart(e) ? startingTree("eventTree") : ""}</div>
   <div class="md-progress"><i></i></div>
   <div class="md-info"><b data-read="weather"></b><span data-read="place"></span></div>
   <div class="md-line">${readout("speed", "MPH")}${readout("time", "Clock")}${readout("main", track ? "Position" : drift ? "Combo" : bend ? "Apex" : "Gear")}</div></div>
   <div class="md-panel">
   <div class="md-prompt" data-read="prompt"></div>
   <div class="md-gauge"><i></i><b></b></div>
   <div class="md-side" data-read="detail"></div>
   <div class="md-controls"></div></div>
   <div class="md-modal" role="dialog" aria-modal="true" aria-labelledby="md-dialog-title" hidden></div>`;
  const $ = (q) => root.querySelector(q);
  const read = Object.fromEntries(
    [...root.querySelectorAll("[data-read]")].map((el) => [
      el.dataset.read,
      el,
    ]),
  );
  function set(key, value) {
    if (read[key].textContent !== String(value)) read[key].textContent = value;
  }
  const path = $(".md-course #md-road"),
    courseLength = path?.getTotalLength(),
    dots = root.querySelectorAll(".md-course circle");
  const row = $(".md-controls"),
    dialog = $(".md-modal"),
    player = $(".md-driver"),
    opponent = $(".md-rival");
  const lamps = $(".launchLights");
  const gauge = $(".md-gauge"),
    pointer = $(".md-gauge b"),
    zone = $(".md-gauge i"),
    progress = $(".md-progress i");
  const scene = $(".md-scene");
  const stage = $(".md-stage"), panel = $(".md-panel");
  const isSolo = bend || drift;
  if (opponent) opponent.hidden = isSolo;
  scene.dataset.weather = r.weather;
  let sceneWidth = scene.clientWidth;
  const sceneSize = !track && typeof ResizeObserver === "function"
    ? new ResizeObserver(([entry]) => { sceneWidth = entry.contentRect.width; })
    : null;
  sceneSize?.observe(scene);
  let controls = [], displayedSignal = null, lastMotion = null;
  function setStyle(node, key, value) {
    if (node.style[key] !== value) node.style[key] = value;
  }
  function setPressed(button, value) {
    const state = String(value);
    if (button.getAttribute("aria-pressed") !== state)
      button.setAttribute("aria-pressed", state);
  }
  // Pointer IDs and keys have independent lifetimes. Releasing a thumb must
  // not cancel the opposite thumb's steering or a brake held on the keyboard.
  const held = new Map();
  if (isSolo) scene.classList.add("md-solo");
  scene.style.setProperty(
    "--mist",
    String(clamp(1 - (s.visibility ?? 1), 0, 0.45)),
  );
  let raf,
    last,
    lastDraw = -Infinity,
    closed = false,
    paused = false,
    phase = "",
    countdown = 4,
    ready = track,
    decision = null,
    failed = false;
  if (!track) {
    Promise.resolve(
      ctx.raceView(
        player.querySelector("div"),
        opponent.querySelector("div"),
        e.carId,
      ),
    )
      .then((ok) => {
        if (closed) return;
        ready = ok !== false;
        failed = !ready;
        phase = "";
        render();
      })
      .catch(() => {
        if (!closed) {
          failed = true;
          phase = "";
          render();
        }
      });
  }
  const perfectAt = careerShiftTuning(r.e).perfect;
  const canShift = () => !bend && !track && !drift && !d.shift && d.gear < s.ratios.length;
  const perfectShiftReady = () => canShift() && d.rev >= perfectAt && d.rev < 1;
  function prompt() {
    if (r.falseStart) return "False start · £" + r.fine + " fine";
    if (r.phase === "grid") {
      if (m === "roll")
        return (
          "Gear " +
          d.gear +
          " · " +
          Math.round(rpmFraction(d) * s.redline) +
          " rpm"
        );
      if (m === "bracket") return "Dial-in " + r.dial.toFixed(1) + " s";
      return track ? "Strategy briefing" : e.opponent + " · " + e.hp + " hp";
    }
    if (r.phase === "lights" && !manualStart(e)) return "Ready · " + Math.ceil(r.wait);
    if (r.phase === "lights" || r.reaction === null)
      return startLight(r) === "late" ? "Late start" : "Watch the bottom lights";
    if (bend && r.turn?.brake)
      return "BRAKE · " + toMph(r.turn.target) + " mph";
    if (perfectShiftReady()) return "Shift now";
    if (canShift() && d.rev >= 1) return "Limiter · shift";
    if (r.message && r.elapsed < r.until) return r.message;
    if (track)
      return r.pit
        ? "Pit lane · " + r.pit.toFixed(1) + " s"
        : "Lap " +
            Math.min(r.laps, 1 + r.lapTimes.length) +
            " / " +
            r.laps +
            " · " +
            (r.lapTimes.length
              ? "Last " + seconds(r.lapTimes.at(-1))
              : "5 drivers");
    if (bend) return r.brake ? "Release brake" : "Accelerating";
    if (drift)
      return Math.floor(r.score) + " / " + Math.ceil(r.fc.target) + " pts";
    if (d.gear === s.ratios.length) return "Top gear";
    if (d.shift > 0) return "Changing gear";
    return Math.round(d.rpm).toLocaleString("en-GB") + " rpm";
  }
  function render() {
    if (closed) return;
    const gridPhase = r.phase === "grid";
    const light = manualStart(e) && startLight(r);
    if (lamps) {
      showTree(lamps, light || (r.phase === "run" && !d.late ? "away" : "off"), d.x, m === "roll");
      if (gauge.hidden !== !!light) gauge.hidden = !!light;
      const signal = !gridPhase && light || "";
      if (displayedSignal !== signal) {
        root.dataset.startSignal = signal;
        displayedSignal = signal;
      }
    }
    // Preserve captured controls when the countdown crosses zero.
    const layout = gridPhase ? "grid" : "driving";
    if (phase !== layout) {
      phase = layout;
      row.innerHTML = r.falseStart
        ? button("start", "Retry", "", "md-big")
        : gridPhase
        ? ready
          ? grid(r)
          : failed
            ? button("quit", "Return to map")
            : "Preparing your cars…"
        : choices(r);
      controls = Array.from(row.querySelectorAll("button"));
    }
    if (decision !== r.decision || dialog.hidden === (paused || !!r.decision)) {
      decision = r.decision;
      dialog.hidden = !decision && !paused;
      stage.inert = panel.inert = !dialog.hidden;
      if (!dialog.hidden)
        dialog.innerHTML = `<div><small>${paused ? "Paused" : "Pit radio"}</small><h2 id="md-dialog-title">${escape(paused ? modes[m] : decision.title)}</h2><p>${paused ? (m === "pink" ? "Quitting forfeits your car." : "Leaving ends this run.") : Math.round(d.heat) + "°C · " + (track ? "P" + r.position + " · " + Math.round(r.tyres) + "% tyres · " + Math.round(r.fuel) + "% fuel" : toMph(d.v) + " mph")}</p>
    ${paused ? button("resume", "Resume") + button("quit", m === "pink" ? "Forfeit car" : "Leave race") : decision.options.map(([label], i) => button("resolve", label, i)).join("")}</div>`;
    }
    set("speed", toMph(d.v));
    set("time", (r.reaction === null ? 0 : r.elapsed).toFixed(2) + "s");
    set(
      "main",
      track
        ? "P" + r.position
        : drift
          ? "×" + r.combo.toFixed(1)
          : bend
            ? toMph(r.turn?.target || 0)
            : d.gear,
    );
    set("prompt", prompt());
    set("weather", r.weather.toUpperCase());
    const f = drift
      ? r.elapsed / 19
      : m === "roll"
        ? (d.v * MPH - e.from) / (e.to - e.from)
        : d.x / r.len;
    setStyle(progress, "transform", "scaleX(" + clamp(f) + ")");
    const gap = d.x - r.a.x;
    set(
      "place",
      track
        ? "Sector " +
            ((r.sectors.length % 3) + 1) +
            " · " +
            (r.sectors.length ? seconds(r.sectors.at(-1)) : "—")
        : drift
          ? Math.max(0, 19 - r.elapsed).toFixed(1) + "s left"
          : bend
            ? "Bend " +
              Math.min(6, r.sectors.length + 1) +
              " / 6 · " +
              r.clean +
              " clean"
            : m === "trap"
              ? Math.ceil(r.fc.target * 0.94) + " mph for silver"
              : m === "bracket"
                ? "Dial " + r.dial.toFixed(1) + "s"
                : m === "roll"
                  ? e.from + "–" + e.to + " mph"
                  : (gap >= 0 ? "+" : "") + Math.round(gap) + " m",
    );
    set(
      "detail",
      r.falseStart ? "Balance £" + ctx.S.cash.toLocaleString("en-GB") + " · Restart required"
        : light === "late" ? "Auto launch in " + Math.max(0, launchControl.timeout - r.elapsed).toFixed(1) + "s"
        : light ? d.rpm + " rpm · Early launch costs £" + launchControl.fine
        : track
        ? Math.round(r.fuel) +
            "% fuel · " +
            Math.round(r.tyres) +
            "% tyres · " +
            Math.round(d.heat) +
            "°C · Oil " +
            Math.round(d.oil) +
            "°C · " +
            Math.round(r.condition) +
            "% health"
        : bend
          ? (r.turn?.hairpin ? "Hairpin" : "Sweep") +
            " in " +
            Math.ceil(r.turn?.before ?? r.len / 6) +
            "m · " +
            r.grade +
            "% slope · " +
            r.penalty.toFixed(1) +
            "s lost"
          : drift
            ? "Angle " +
              Math.round(r.drift * 51) +
              "° · Link " +
              r.chain.toFixed(1) +
              " s"
            : d.rpm +
              " rpm · " +
              (d.boost * s.boost).toFixed(2) +
              " bar · " +
              Math.round(d.heat) +
              "°C · " +
              Math.round(d.tyre) +
              "°C tyres",
    );
    if (track) {
      [...r.others, d.x].forEach((x, i) => {
        const p = path.getPointAtLength(
          courseLength * (((x / r.len) * r.laps) % 1),
        );
        dots[i].setAttribute("cx", p.x);
        dots[i].setAttribute("cy", p.y);
      });
    } else {
      // Offset the staged positions with transforms, not per-frame layout.
      // Static cars need no canvas render during the starting lights.
      const width = sceneSize ? sceneWidth : scene.clientWidth;
      const lead = clamp(gap / 45, -1, 1) * width * 0.22;
      const offset = isSolo ? width * -0.09 : lead;
      const motion = "translate3d(" + offset + "px," + (drift ? r.drift * 33 : 0) + "%,0)"
        + (drift ? " rotate(" + r.drift * 18 + "deg)" : "");
      setStyle(player, "transform", motion);
      if (!isSolo) setStyle(opponent, "transform", "translate3d(" + -lead + "px,0,0)");
      const roadOffset = -((d.x * 15) % 96) + "px";
      if (scene.style.getPropertyValue("--road") !== roadOffset)
        scene.style.setProperty("--road", roadOffset);
      if (!lastMotion || lastMotion.player !== d.x || lastMotion.rival !== r.a.x) {
        lastMotion = { player: d.x, rival: r.a.x };
        ctx.roll?.(r.elapsed, d.x / 9.5, r.a.x / 9.5);
      }
    }
    const staged = r.phase === "lights";
    root.classList.toggle("md-stage-wait", staged);
    const mark = drift
      ? 0.5 + r.target * 0.48
      : track
        ? 0.84
        : bend
          ? 0.75
          : perfectAt;
    zone.style.left = (mark - (drift ? 0.13 : 0)) * 100 + "%";
    zone.style.width = (drift ? 26 : track ? 16 : bend ? 25 : (1 - mark) * 100) + "%";
    pointer.style.left =
      100 *
        clamp(
          drift
            ? 0.5 + 0.48 * r.drift
            : track
              ? (d.heat - 60) / 65
              : bend
                ? (d.v / (r.turn?.target || 20)) * 0.75
                : staged
                  ? r.charge
                  : d.rev,
        ) +
      "%";
    gauge.classList.toggle("hot", track || bend);
    root.classList.toggle(
      "md-go",
      r.phase === "run" && r.reaction !== null && perfectShiftReady(),
    );
    if (!gridPhase) {
      for (const b of controls) {
        const k = b.dataset.md,
          v = +b.dataset.val;
        function label(text) {
          if (b.textContent !== text) b.textContent = text;
        }
        if (k === "pace" || k === "rate")
          setPressed(b, v === (k === "rate" ? r.rate : r.style));
        if (k === "nos") {
          b.disabled = d.nos <= 0;
          label("N₂O " + d.nos.toFixed(1));
          setPressed(b, d.spraying);
        }
        if (k === "boost") {
          label(d.gas === 1 ? "Full power" : "Eco");
          setPressed(b, d.gas === 1);
        }
        if (k === "pit") b.disabled = r.pit > 0;
        if (k === "pass" || k === "defend")
          b.disabled = r.elapsed < r.actionUntil;
        if (k === "drive")
          label(
            r.reaction === null
              ? "LAUNCH"
                : d.gear === s.ratios.length
                  ? "TOP GEAR"
                  : "SHIFT",
          );
      }
    }
  }

  function releaseControls() {
    for (const b of held.values()) b.classList.remove("pressed");
    held.clear();
    r.brake = false;
    r.nudge = 0;
  }
  function pause() {
    // A pit-radio decision already freezes the clock and suspends audio.
    // Pausing it again on app switch would leave the visible choices inert.
    if (closed || paused || r.decision) return;
    releaseControls();
    paused = true;
    cancelAnimationFrame(raf);
    raf = null;
    sound.pause();
    render();
  }
  function wake() {
    if (paused || closed || r.decision || r.phase === "grid" || raf != null) return;
    last = performance.now();
    lastDraw = -Infinity;
    sound.resume();
    raf = requestAnimationFrame(frame);
  }
  function cleanup() {
    if (closed) return;
    closed = true;
    releaseControls();
    sceneSize?.disconnect();
    sound.close();
    cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("blur", pause);
    window.removeEventListener("pagehide", pause);
    window.removeEventListener("keydown", keys);
    window.removeEventListener("keyup", keys);
    root.remove();
  }
  function invoke(key, val, pressedAt) {
    if (closed) return;
    if (key === "pause") {
      pause();
      return;
    }
    if (key === "resume") {
      paused = false;
      wake();
      render();
      return;
    }
    if (key === "quit") {
      cleanup();
      if (m === "pink")
        ctx.finish({
          win: false,
          dnf: true,
          reason: "Forfeit",
          time: r.elapsed,
          speed: toMph(d.v),
          stress: 1,
          incident: r.incident || null,
          details: [],
        });
      else ctx.go("map");
      return;
    }
    if (paused) return;
    // Apply the part of the frame preceding a tap while the player is
    // still stationary. Otherwise a low frame rate gives a free head start.
    if (key === "drive" && r.phase === "run" && r.reaction === null && manualStart(e)) {
      const now = performance.now();
      // Prefer when the browser recorded the press over when its callback ran.
      // Old/foreign-clock timestamps (including older WebKit epoch timestamps)
      // fall back to this document's monotonic clock.
      const inputTime = Number.isFinite(pressedAt) && pressedAt > 0 &&
        pressedAt <= now && now - pressedAt <= 1000 ? pressedAt : now;
      let dt = clamp((inputTime - last) / 1000, 0, .18);
      while (dt > 0) {
        const step = Math.min(dt, 1 / 90);
        tick(step);
        dt -= step;
      }
      last = Math.max(last, inputTime);
      if (r.reaction !== null) return render();
    }
    const gearBefore = d.gear;
    if (action(key, val) === "falseStart") {
      r.fine = launchFine(ctx.S.cash);
      ctx.S.cash -= r.fine;
      ctx.save();
      cancelAnimationFrame(raf);
      raf = null;
      sound.pause();
    }
    if (d.gear !== gearBefore && ctx.sound !== false) updateRaceSound();
    if (key === "start") countdown = 4;
    if (key === "start" || key === "resolve") wake();
    render();
  }
  root.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-md]");
    if (!b || b.disabled) return;
    if (["lean", "brake"].includes(b.dataset.md)) return;
    if (b.dataset.md === "drive" && ev.detail > 0) return;
    invoke(b.dataset.md, +b.dataset.val, ev.timeStamp);
  });
  function hold(id, b) {
    if (closed || paused || r.decision || !b) return;
    held.set(id, b);
    b.classList.add("pressed");
    invoke(b.dataset.md, +b.dataset.val || 1);
  }
  function release(id) {
    const b = held.get(id);
    if (!b) return;
    held.delete(id);
    const remaining = [...held.values()];
    if (!remaining.includes(b)) b.classList.remove("pressed");
    const other = remaining.at(-1);
    invoke(b.dataset.md, other ? +other.dataset.val || 1 : 0);
  }
  root.addEventListener("pointerdown", (ev) => {
    const b = ev.target.closest("[data-md]");
    if (!b || b.disabled || paused || r.decision || ev.button !== 0) return;
    // Judge one primary press, not the lift or a second thumb brushing the pad.
    if (b.dataset.md === "drive") {
      if (ev.isPrimary === false) return;
      ev.preventDefault();
      invoke("drive", undefined, ev.timeStamp);
      return;
    }
    if (!["lean", "brake"].includes(b.dataset.md)) return;
    ev.preventDefault();
    b.setPointerCapture(ev.pointerId);
    hold(ev.pointerId, b);
  });
  for (const k of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(k, (ev) => release(ev.pointerId));
  function keys(ev) {
    if (ev.repeat || closed || r.decision) return;
    const down = ev.type === "keydown";
    if (ev.code === "Escape" && down) {
      invoke(paused ? "resume" : "pause");
      return;
    }
    if (paused) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      if (r.phase === "grid") {
        if (down && ready) invoke("start");
        return;
      }
      if (bend) down ? hold(ev.code, $('[data-md="brake"]')) : release(ev.code);
      else if (!track && !drift && down) invoke("drive", undefined, ev.timeStamp);
    }
    if (drift && ["ArrowLeft", "ArrowRight"].includes(ev.code)) {
      ev.preventDefault();
      if (down) hold(ev.code, $(ev.code === "ArrowLeft" ? '[data-val="-1"]' : '[data-val="1"]'));
      else release(ev.code);
    }
  }
  function hide() {
    if (document.hidden) pause();
  }
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("blur", pause);
  window.addEventListener("pagehide", pause);
  window.addEventListener("keydown", keys);
  window.addEventListener("keyup", keys);
  function updateRaceSound() {
    sound.update(
      eventTelemetry(r, d),
      track ? circuitTelemetry(r, rival, lastRival)
        : rival && eventTelemetry(r, r.a, rival),
    );
  }
  function frame(now) {
    raf = null;
    if (closed || paused || r.decision || r.phase === "grid") return;
    if (now - lastDraw < 1000 / 60 - 1.5) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;
    if (!paused && !r.decision && r.phase !== "grid") {
      let dt = Math.max(0, Math.min(0.18, (now - last) * 0.001)) * r.rate;
      const pre = r.phase;
      while (dt > 0 && !r.decision && !r.result && r.phase !== "grid") {
        const step = Math.min(dt, 1 / 90);
        tick(step);
        dt -= step;
        // Start the reaction clock on the first visible green frame.
        if (pre === "lights" && r.phase === "run" && r.reaction === null) break;
      }
      if (r.result) {
        cleanup();
        ctx.finish(r.result);
        return;
      }
      if (r.decision) {
        releaseControls();
        if (r.incident && r.decision.title.startsWith(r.incident.name))
          sound.failure();
        sound.pause();
      }
      // Manual starts use the strip tree alone. Keep the countdown tones
      // for automatically started circuits, drift and hill events.
      const count = r.phase === "lights" ? Math.ceil(r.wait) : 0;
      if (!manualStart(e) && count !== countdown) {
        countdown = count;
        sound.countdown(count);
      }
      if (r.phase === "grid" && pre === "run") sound.pause();
      else if (!r.decision && ctx.sound !== false)
        updateRaceSound();
      render();
    }
    last = now;
    if (!paused && !r.decision && r.phase !== "grid") raf = requestAnimationFrame(frame);
  }
  render();
  return cleanup;
}
