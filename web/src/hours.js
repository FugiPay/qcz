// QCZ dispatch hours are in Zambia time, whatever country the visitor is in.
// Weekly rest: Friday 14:00 until Saturday 18:00. Requests are queued and attended to when dispatch resumes.
export function inRestWindow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lusaka', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const day = get('weekday'); const mins = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
  return (day === 'Fri' && mins >= 14 * 60) || (day === 'Sat' && mins < 18 * 60);
}

export const HOURS_TEXT = 'Sun–Thu 08:00–17:00 · Fri 08:00–14:00 · Sat: Off (Reopens 18:00)';
export const QUEUE_NOTICE = 'Our dispatch team is currently off for Saturday rest and resumes at 18:00. You can still submit your request below—we will prioritize and connect you as soon as we open at 18:00!';
export const TARGET_NOTICE = 'Target connection within QCZ work hours · Transport & Emergency Desk open outside standard hours (T&Cs apply).';
