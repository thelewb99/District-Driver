import { jobs, jobInfo } from "./business.js";

const hour = 3_600_000;
const valid = n => Number.isSafeInteger(n) && n >= 0;

// Reading badges must never advance the workshop clock or settle payments.
// Use the same IDs just before and after settlement, including offline play.
export function workshopNews(ctx, now = Date.now()) {
  const b = ctx.city?.business;
  const news = { jobs: [], orders: [], nextAt: null };
  if (ctx.touring || !b) return news;
  const time = Math.max(now, valid(b.last) ? b.last : 0);
  const period = Math.floor(time / hour);
  news.nextAt = (period + 1) * hour;
  const shift = ctx.city.courier;
  if (valid(shift?.total) && shift.total && valid(shift.last))
    news.jobs.push({ id: "courier:" + shift.total, index: "courier", kind: "done", reward: shift.last });
  const queue = Array.isArray(b.jobs) ? b.jobs : [];
  for (let index = 0; index < jobs.length; index++) {
    const booking = queue.find(j => j?.index === index && valid(j.due));
    const latest = booking || b.jobNews?.[index];
    if (booking && booking.due > time) {
      news.nextAt = Math.min(news.nextAt, booking.due);
    } else if (valid(latest?.due) && latest.due <= time && valid(latest.reward)) {
      news.jobs.push({ id: "paid:" + index + ":" + latest.due, index, kind: "done", reward: latest.reward });
    }

    // A lift enables two separate contracts. Hiring an ECU tuner and later
    // buying the ECU tools must unlock the remap card only once.
    if (!b.gear || !b.staff) continue;
    const { ready, tool } = jobInfo(b, index);
    if (ready && tool)
      news.jobs.push({ id: "job:" + index, index, kind: "unlock" });
    if (ready && period % jobs.length === index)
      news.jobs.push({ id: "feature:" + period, index, kind: "featured" });
  }

  // Restorations live under My cars. A completion supersedes the parts
  // delivery for that same ticket, and follows the actual chassis.
  for (const car of Object.keys(ctx.S.builds)) {
    const used = ctx.city.fleet?.[car]?.used;
    if (!valid(used?.ticket)) continue;
    const order = b.orders?.[car];
    if (order) {
      if (order.ticket !== used.ticket || !valid(order.due) || !valid(order.arrival)) continue;
      if (order.due > time) {
        const arrived = order.arrived || order.arrival <= time;
        news.nextAt = Math.min(news.nextAt, arrived ? order.due : order.arrival);
        if (arrived)
          news.orders.push({ id: "parts:" + order.ticket, car, kind: "arrived" });
        continue;
      }
    } else if (used.completedTicket !== used.ticket) continue;
    news.orders.push({ id: "restored:" + used.ticket, car, kind: "done" });
  }
  return news;
}
