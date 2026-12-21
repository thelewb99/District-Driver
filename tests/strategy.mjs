// Use only the information a player sees on the warning and the live HUD.
// Settle a hot engine before the last sector. If defending a safe lead,
// take the lower-risk line. A close finish warrants gambling on the sprint.
export function manage(sim) {
  const [push, ease] = sim.issue.choices;
  const sign = sim.unit === "s" ? 1 : -1;
  const cost = (ease.estimate - push.estimate) * sign;
  const leading = sim.place === 1 && sim.gap > Math.max(.05,cost);
  if (push.dnf >= .6 || cost < 0 || (sim.limit < 1 && push.stress === 1)) return "ease";
  if (!sim.issue.toFinish && (push.stress >= .72 || push.dnf >= .13)) return "ease";
  if (sim.unit === "mph" && push.stress === 1) return "ease";
  if (sim.unit === "s" && leading && push.dnf >= .04) return "ease";
  return "push";
}
