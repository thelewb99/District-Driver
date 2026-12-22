import { compatibleParts } from "./custom.js";
import { ratedPower } from "./physics.js";

// The exhaust system affects power. The tailpipe is cosmetic and stays put.
// Resolve induction first because it also changes cooling and exhaust gains.
const slots = ["compressor", "engine", "turbo", "intake", "crank", "valvetrain", "ecu", "intercooler", "fuel", "manifold", "system"];

export function suggestFit(ctx, e, id = ctx.S.carId) {
  if (!e.noNitrous && !e.cap) return null;
  const { parts, owned } = ctx.build(id);
  const stock = ctx.getCar(id)[4];
  // Use the same donor validation as the live garage on migrated saves.
  const donor = ctx.city?.fleet?.[id]?.swap;
  const swap = donor ? ctx.stats?.(id)?.swap ?? donor : "";
  const power = candidate => ratedPower(id, stock, { ...candidate, swap });
  const start = compatibleParts(id, parts);
  const changes = [];
  if (e.noNitrous && start.nitrous > 0) {
    changes.push({ key: "nitrous", from: start.nitrous, to: 0 });
    start.nitrous = 0;
  }
  const initial = { parts: start, changes, hp: power(start) };
  if (!e.cap || initial.hp <= e.cap) return changes.length ? initial : null;

  // Work on detached parts only. A donor stays installed even if the car
  // cannot enter this class with every performance upgrade removed.
  const keys = slots.filter(key => start[key] > 0);
  const factory = { ...start };
  for (const key of keys) factory[key] = 0;
  if (power(factory) > e.cap) return null;

  // Keep the strongest legal result for each number of changes. Only
  // expand over-limit builds, keeping a short list per count to bound
  // work even if the driver owns every option in the catalogue.
  const legal = [];
  let pending = [initial];
  for (const key of keys) {
    const from = start[key];
    const options = new Set([0, ...(owned?.[key] || [])].filter(to =>
      Number.isInteger(to) && to >= 0 && to < from));
    const rows = [...pending];
    for (const row of pending) {
      for (const to of options) {
        const next = { ...row.parts, [key]: to };
        const hp = power(next);
        // Catalogue indices need not be ordered by horsepower.
        if (hp >= row.hp) continue;
        const candidate = { parts: next, hp, changes: [...row.changes, { key, from, to }] };
        const n = candidate.changes.length;
        if (hp > e.cap) rows.push(candidate);
        else if (!legal[n] || hp > legal[n].hp) legal[n] = candidate;
      }
    }
    const counts = [];
    pending = rows.sort((a, b) => a.hp - b.hp).filter(row => {
      const n = row.changes.length;
      counts[n] = (counts[n] || 0) + 1;
      return counts[n] <= 5;
    });
  }
  // A single refit is preferable to stripping several parts for 1–2 hp.
  const best = Math.max(...legal.filter(Boolean).map(row => row.hp));
  return legal.find(row => row && row.hp >= best - 2) || null;
}
