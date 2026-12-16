import Request from './models/Request.js';
import { SLA_MINUTES } from './meta.js';
import { isOverdue } from './hours.js';
import { alertStaff } from './services/notify.js';
import { reconcilePending } from './services/payments.js';

// Runs every minute:
//  - 20-minute SLA: alert staff once for each request still unmatched (clock starts when dispatch is open, see hours.js)
//  - removes requests that were never paid for (the K5 fee) after 24 hours
export function startJobs() {
  const tick = async () => {
    try {
      const open = await Request.find({ status: 'new', slaAlertSent: false }).limit(200);
      for (const r of open) {
        if (!isOverdue(r, SLA_MINUTES)) continue;
        r.slaAlertSent = true;
        await r.save();
        alertStaff('QCZ request UNMATCHED for 20+ minutes', `${r.service} in ${r.area}, ${r.city || ''}\n${r.fullName} · ${r.phone}\nMatch a provider in the dashboard now.`);
      }
      await reconcilePending(); // completes any paid-but-unseen Flutterwave payments so Money is always current
      await Request.deleteMany({ status: 'awaiting_payment', payMethod: { $ne: 'ussd' }, createdAt: { $lt: new Date(Date.now() - 864e5) } });
      await Request.deleteMany({ status: 'awaiting_payment', payMethod: 'ussd', createdAt: { $lt: new Date(Date.now() - 3 * 864e5) } }); // manual payers get 3 days
    } catch (e) { console.error('Job failed', e.message); }
  };
  setInterval(tick, 60 * 1000).unref();
}
