// Game settings, not factory specifications. See the launch reference list
// in recordings.html. RPM, hold style, clutch take-up (s), input variation.
const profiles = {
  mustang:    [2450, "hold", .55, 1.16],
  camaro:     [3050, "hold", .42, .91],
  challenger: [1950, "hold", .69, .48],
  corvette:   [4500, "soft", .46, .86],
  "350z":     [3500, "hold", .39, .9],
  r33:        [6000, "hold", .52, .74],
  celica:     [4200, "hold", .34, 1.06],
  e46:        [2850, "hold", .45, .87],
  m3:         [5000, "soft", .43, .91],
  tt:         [2600, "soft", .44, .65],
  alpine:     [2700, "soft", .39, .46],
  mini:       [3200, "soft", .36, .75],
  escort:     [3750, "hold", .4, 1.23],
  vantage:    [3750, "hold", .47, .91],
  rs4:        [3000, "soft", .36, .54],
  trx:        [2400, "soft", .49, .77],
  rs3:        [3800, "soft", .32, .47],
  m3touring:  [3200, "soft", .33, .46],
  gt3rs:      [6300, "soft", .29, .39],
  temerario:  [4500, "soft", .27, .37],
  lc500:      [2550, "soft", .41, .63],
  golfr:      [3700, "soft", .34, .51],
  trackhawk:  [2600, "soft", .41, .68],
  f12:        [3850, "soft", .32, .54],
  "812":      [4000, "soft", .30, .49],
  v12vantage: [3500, "hold", .45, .9],
  k20:        [4400, "soft", .37, .89],
  jz:         [5500, "cut", .46, .78],
  ls:         [3750, "hold", .46, 1.04],
  s85:        [4000, "soft", .39, .82],
  red_eye:    [2700, "soft", .41, .72],
  hellephant: [2800, "soft", .46, .82],
  c2: [2750,"hold",.52,1.1], crz:[3100,"hold",.38,.75],
  clk: [2150,"hold",.61,.55], "406":[2900,"hold",.47,.93],
  laguna:[2650,"hold",.45,.79], rcz:[3000,"hold",.39,.88],
  xk8:[2200,"hold",.62,.52], mgb:[2700,"hold",.56,1.33],
};
const unit = x => Math.min(1,Math.max(0,x));
export function stagingFor(id, mods, turbo) {
  const [rpm, stock, time, wander] = profiles[id] || [3100,"hold",.44,1];
  const race = mods.launch === 2 || mods.ecu === 3;
  const style = race ? "cut" : mods.launch === 1 && stock === "hold" ? "soft" : stock;
  const target = id === "vantage" && mods.launch ? 5000 :
    id === "350z" && race ? 3950 : rpm + (race ? (turbo ? 320 : 180) : 0);
  return {rpm:target, style, time:time*(mods.clutch ? .9 : 1), wander,
    boost:turbo ? (style === "cut" ? .69 : style === "soft" ? .45 : .28) : 0};
}

// Smooth pedal application, slight overshoot and correction. Both the tach
// and the audio follow this curve, even if a frame is skipped.
export function stagedRPM(spec, charge) {
  const {idle,limit,staging} = spec;
  const x=unit(charge), end=Math.min(limit*.81,staging.rpm);
  const overshoot=staging.style==="hold" ? .046*staging.wander : .009;
  const rise=x*x*(3-2*x) + overshoot*Math.sin(Math.PI*x)**2 * x;
  return Math.round(idle + (end-idle)*rise);
}

// The sound follows the flywheel until it couples to the rolling engine.
// The underlying torque solver still uses its own wheel-limited RPM.
export function takeUp(spec, from, running, t) {
  if (!from || t>=spec.staging.time) return running;
  const x=unit(t/spec.staging.time);
  const dip=(spec.turbo ? .061 : .042)*Math.sin(Math.PI*x)**2;
  return Math.round((from + (running-from)*x*x*(3-2*x))*(1-dip));
}
