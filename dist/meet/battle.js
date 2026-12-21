import { engineSpec, motor } from "./engine.js";

// The full sponsor draw at 100 notoriety this visit. A sold-out price band
// never increases the odds of a different band.
export const giftBands = [
  { max: 200, chance: 3500 },
  { max: 500, chance: 500 },
  { max: 1000, chance: 100 },
  { max: Infinity, chance: 25 },
];

const maxChance = giftBands.reduce((sum, band) => sum + band.chance, 0) / 10000;
const fraction = (value, scale) => Number.isFinite(value)
  ? Math.max(0, Math.min(1, value / scale)) : 0;

// A build and a reputation help get noticed earlier, but neither earns an
// offer for an idle visit. The bonus tapers to zero at full attention.
function attentionShare(pts, style, total) {
  const p = fraction(pts, 100);
  const bonus = .2 * (fraction(style, 125) + fraction(total, 1000));
  return p + p * (1 - p) * bonus;
}

export function sponsorChance(pts, style, total) {
  return maxChance * attentionShare(pts, style, total);
}

// Rescale one draw instead of rerolling each time the driver blips the
// throttle. All price bands retain their relative weights.
export function sponsorTicket(draw, pts, style, total) {
  const share = attentionShare(pts, style, total);
  if (!(draw >= 0 && draw < share * maxChance)) return 1;
  return draw / share;
}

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
// the revs sound the same at low and high refresh rates.
const sequences = [
  [1.36, 0.48, 0.42, 2.24, 0.86, 0.32, 1.19, 1.63],
  [0.62, 0.32, 1.24, 1.73, 1.48, 0.69, 0.54, 1.19],
];
export function rivalDriver(build, side) {
  const spec = engineSpec(build);
  const drive = motor(spec);
  const sequence = sequences[side];
  let step = -1, remaining = side ? 1.62 : 0.23;
  return {
    spec, drive,
    get pressed() { return step >= 0 && step % 2 === 0; },
    advance(dt, lift) {
      while (dt > 0) {
        const span = Math.min(dt, remaining);
        drive.advance(span, this.pressed);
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

// Only sustained noise from the player's car can end a C2 visit. Work in
// seconds, so waiting at idle is safe forever and brief lifts don't wipe out
// a long pull. A second of quiet cancels two seconds of noise.
export const policeFine = 250, redlineFraction = .94, complaintLimit = 12;
export function complaintLevel(level, seconds, loud) {
  if (!Number.isFinite(seconds) || seconds <= 0) return level;
  const next = level + seconds * (loud ? 1 : -2);
  return next >= complaintLimit - 1e-8 ? complaintLimit : Math.max(0, next);
}
