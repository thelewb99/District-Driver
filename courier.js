// The parts run is separate from the workshop payroll. Only time away
// counts, including short trips that together make up a whole pound.
export const hourlyRate = 15;
const perPound = 3_600_000 / hourlyRate;
const pulse = 30_000;
const valid = n => Number.isSafeInteger(n) && n >= 0;

export function courierPay(record, now) {
  const carry = valid(record?.carry) && record.carry < perPound ? record.carry : 0;
  const at = record?.at;
  // On a hard process kill there may be no final pagehide. Allow one
  // heartbeat for the last open tab to avoid paying for time spent playing.
  const start = at + (record?.away === true ? 0 : pulse);
  const elapsed = valid(at) && at > 0 && valid(now) ? Math.max(0, now - start) : 0;
  const duration = elapsed + carry;
  return { pay: Math.floor(duration / perPound), carry: duration % perPound };
}

export function courierClock(saveKey, stale = () => false) {
  const key = saveKey + ".courier";
  let timer = null, started = false;
  function read() {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }
  function write(at, away, carry, pending = 0) {
    try { localStorage.setItem(key, JSON.stringify({ at, away, carry, pending })); }
    catch { return false; }
    return true;
  }
  function stamp(away) {
    if (stale()) return;
    const old = read();
    if (old) write(Math.max(valid(old.at) ? old.at : 0, Date.now()), away, old.carry, old.pending);
  }
  function leave() {
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    stamp(true);
  }
  // While replaying the tour or test-driving, stop the away clock immediately
  // but keep the credit for the real garage. Practice has its own wallet.
  function resume(practice) {
    if (document.hidden || stale()) return 0;
    const old = read(), now = Date.now();
    const pending = valid(old?.pending) ? old.pending : 0;
    if (timer !== null && (practice || !pending)) return 0;
    const interval = courierPay(old, timer === null ? now : old.at);
    const pay = pending + interval.pay;
    // Claim this interval once, even if pageshow and visibilitychange both fire.
    if (!write(Math.max(valid(old?.at) ? old.at : 0, now), false, interval.carry, practice ? pay : 0)) return 0;
    timer ??= setInterval(() => { if (!document.hidden) stamp(false); }, pulse);
    return pay;
  }
  function practice() {
    if (started) resume(true);
  }
  function arrive(ctx) {
    if (ctx.touring || !ctx.S.carId) return "";
    started = true;
    const pay = resume(false);
    if (!pay) return "";
    const { S, city } = ctx;
    const total = valid(city.courier?.total) ? city.courier.total : 0;
    if (![S.cash + pay, city.earned + pay, total + pay].every(Number.isSafeInteger)) return "";
    S.cash += pay;
    city.earned += pay;
    city.courier = { total: total + pay, last: pay };
    const msg = "Parts courier · +" + ctx.money(pay) + " while you were away";
    ctx.log(msg, {quiet:true});
    return msg;
  }
  function reset() {
    leave();
    started = false;
    try { localStorage.removeItem(key); } catch {}
  }
  return { arrive, leave, practice, reset };
}
