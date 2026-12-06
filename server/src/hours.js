// QCZ dispatch hours, in Africa/Lusaka time (UTC+2, no daylight saving).
//   Sun-Thu 08:00-17:00 | Fri 08:00-14:00 | weekly rest Fri 14:00 until Sat 18:00 (requests queue, dispatch resumes Sat 18:00)
// The After-Hours Transport & Emergency Desk works outside standard hours, but never during the weekly rest.
const OFFSET = 2 * 3600e3;
const parts = (d) => { const l = new Date(d.getTime() + OFFSET); return { day: l.getUTCDay(), mins: l.getUTCHours() * 60 + l.getUTCMinutes() }; };

export function inRestWindow(d = new Date()) {
  const { day, mins } = parts(d);
  return (day === 5 && mins >= 14 * 60) || (day === 6 && mins < 18 * 60);
}

export function inStandardHours(d = new Date()) {
  const { day, mins } = parts(d);
  if (day >= 0 && day <= 4) return mins >= 8 * 60 && mins < 17 * 60;
  if (day === 5) return mins >= 8 * 60 && mins < 14 * 60;
  return day === 6 && mins >= 18 * 60; // Saturday evening: queue is being worked
}

// The moment from which the 20-minute "unmatched" clock should run for a request.
export function slaStart(createdAt, category) {
  const start = new Date(createdAt);
  const ok = (d) => (category === 'transport' ? !inRestWindow(d) : inStandardHours(d));
  if (ok(start)) return start;
  const t = new Date(Math.ceil(start.getTime() / 60000) * 60000);
  for (let i = 0; i < 5 * 24 * 12; i++) { // step 5 minutes, up to 5 days
    t.setTime(t.getTime() + 5 * 60000);
    if (ok(t)) return t;
  }
  return start;
}

// Minutes of dispatch working time between two moments. The clock is paused outside standard hours and during the weekly rest.
// Transport also runs on the After-Hours Desk (everything except the weekly rest window).
export function workedMinutes(from, to = new Date(), category) {
  const ok = (d) => (category === 'transport' ? !inRestWindow(d) : inStandardHours(d));
  let n = 0;
  const end = Math.min(to.getTime(), new Date(from).getTime() + 7 * 864e5);
  for (let t = Math.floor(new Date(from).getTime() / 60000) * 60000; t < end; t += 60000) if (ok(new Date(t))) n++;
  return n;
}

// Only urgent requests get the red "over 20 minutes" alert: 'Emergency (today)', or lines with no urgency question
// unless the job is dated more than a day ahead (for example a maid starting next week).
export function needsFastResponse(r, now = new Date()) {
  const d = r.details && typeof r.details === 'object' ? r.details : {};
  if (d.urgency) return d.urgency === 'Emergency (today)';
  for (const k of ['startDate', 'dateTime', 'preferredDateTime']) {
    const t = d[k] && new Date(d[k]);
    if (t && !isNaN(t) && t.getTime() - now.getTime() > 864e5) return false;
  }
  return true;
}

export const isOverdue = (r, minutes, now = new Date()) =>
  r.status === 'new' && needsFastResponse(r, now) && workedMinutes(r.submittedAt || r.createdAt, now, r.category) >= minutes;
