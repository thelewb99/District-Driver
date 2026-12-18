import { engineSpec, motor } from "./engine.js";

// One draw per invite. Exhausting a price band never increases the odds of
// another band. The draw is independent of points, wins and paid contracts.
export const giftBands = [
  { max: 200, chance: 3500 },
  { max: 500, chance: 500 },
  { max: 1000, chance: 100 },
  { max: Infinity, chance: 25 },
];

export function pickGift(catalogue, build, draw = Math.random(), random = Math.random) {
  let ticket = Math.floor(draw * 10000);
  let min = 0;
  for (const { max, chance } of giftBands) {
    if (ticket < chance) {
      const pool = [];
      for (const [key, category, group, names, prices] of catalogue) {
        const owned = build.owned[key];
        for (let value = 1; value < names.length; value++) {
          const cost = prices[value];
          if (cost > min && cost <= max && Number.isFinite(cost) &&
              build.parts[key] !== value && owned && !owned.includes(value))
            pool.push({ key, value, category, group, name: names[value], cost });
        }
      }
      return pool.length ? pool[Math.floor(random() * pool.length)] : null;
    }
    ticket -= chance;
    min = max;
  }
  return null;
}

// This second roll only occurs for an eligible offer. Neither outcome can
// target existing inventory. The unsaved showroom can rehearse either ending.
export function sponsorOutcome(offer, demo = false, random = Math.random) {
  const stolen = Boolean(offer && (demo ? demo === "theft" : random() < .10));
  return {stolen, reward: stolen ? null : offer};
}

export function interest(seconds, motion) {
  return 3 * seconds + 9 * motion.load + 16 * motion.rise;
}

// Opposite bays alternate full pulls, double blips and pauses. Each rev uses
// that car's own inertia, limiter and overrun. Split steps on pedal edges so
// the score and RPM agree at low and high refresh rates.
const sequences = [
  [1.36, 0.48, 0.42, 2.24, 0.86, 0.32, 1.19, 1.63],
  [0.62, 0.32, 1.24, 1.73, 1.48, 0.69, 0.54, 1.19],
];
export function rivalDriver(build, side, target) {
  const spec = engineSpec(build);
  const drive = motor(spec);
  const sequence = sequences[side];
  let step = -1, remaining = side ? 1.62 : 0.23;
  let score = Math.round(target * (side ? 0.35 : 0.29));
  return {
    spec, drive, target,
    get points() { return Math.floor(score); },
    get pressed() { return step >= 0 && step % 2 === 0; },
    advance(dt, judging, lift) {
      while (dt > 0) {
        const span = Math.min(dt, remaining);
        const motion = drive.advance(span, this.pressed);
        if (judging && this.pressed)
          score = Math.min(target, score + interest(span, motion) * 0.86);
        dt -= span;
        remaining -= span;
        if (remaining <= 0) {
          if (this.pressed) lift(drive.rev);
          step = (step + 1) % sequence.length;
          remaining = sequence[step];
        }
      }
    },
  };
}

export function leader(scores) {
  const best = Math.max(...scores);
  const first = scores.indexOf(best);
  return first === scores.lastIndexOf(best) ? first : -1;
}

// Only the player's throttle counts. The motor bounces between .943 and
// 1 on the fuel cut. Up to 60% the meter fills in one second, then takes
// two more to reach 100%. Integrate the point where the rate changes so
// frame frequency and repeated tiny releases can't reset the warning.
export const noiseWarning = 50, noiseDanger = 80, policeFine = 250;
export const redlineFraction = .94;
export function complaintLevel(level, seconds, onLimiter) {
  if (!onLimiter) return Math.max(0, level - 12 * seconds);
  const fast = Math.min(seconds, Math.max(0, (60 - level) / 60));
  const next = level + fast * 60 + (seconds - fast) * 20;
  return next >= 100 - 1e-8 ? 100 : next;
}
