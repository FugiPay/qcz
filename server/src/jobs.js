import Request from './models/Request.js';
import { SLA_MINUTES } from './meta.js';
import { slaStart } from './hours.js';
import { alertStaff } from './services/notify.js';

// Runs every minute:
//  - 20-minute SLA: alert staff once for each request still unmatched (clock starts when dispatch is open, see hours.js)
//  - removes requests that were never paid for (the K5 fee) after 24 hours
export function startJobs() {
  const tick = async () => {
    try {
      const open = await Request.find({ status: 'new', slaAlertSent: false }).limit(200);
      for (const r of open) {
        if (Date.now() - slaStart(r.createdAt, r.category).getTime() < SLA_MINUTES * 60000) continue;
        r.slaAlertSent = true;
        await r.save();
        alertStaff('QCZ request UNMATCHED for 20+ minutes', `${r.service} in ${r.area}, ${r.city || ''}\n${r.fullName} · ${r.phone}\nMatch a provider in the dashboard now.`);
      }
      await Request.deleteMany({ status: 'awaiting_payment', createdAt: { $lt: new Date(Date.now() - 864e5) } });
    } catch (e) { console.error('Job failed', e.message); }
  };
  setInterval(tick, 60 * 1000).unref();
}
