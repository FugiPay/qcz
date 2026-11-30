import React, { useEffect, useState } from 'react';
import { api, money, tierOf } from '../api.js';

export default function PayResult({ meta }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    api.verifyPayment(location.search.replace(/^\?/, ''))
      .then((r) => setState({ r }))
      .catch((e) => setState({ err: e.message }));
  }, []);

  const { r, err, loading } = state;
  let title, body, tone = 'ok';
  if (loading) { title = 'Confirming your payment…'; body = 'Please wait a moment.'; tone = ''; }
  else if (err) { title = 'We could not confirm this payment'; body = `${err}. If money left your account, contact QCZ with your phone number and we will sort it out.`; tone = 'bad'; }
  else if (r.status === 'successful') {
    title = 'Payment received. Thank you!';
    body = r.purpose === 'subscription'
      ? `Your ${tierOf(meta, r.tier)?.name || ''} subscription for ${r.months} month${r.months > 1 ? 's' : ''} (${money(r.amount)}) is now active.`
      : `Your connection fee of ${money(r.amount)} is paid. QCZ will now share your details with your provider.`;
  } else if (r.status === 'cancelled') { title = 'Payment cancelled'; body = 'No money was taken. You can try again any time.'; tone = 'bad'; }
  else if (r.status === 'failed') { title = 'Payment failed'; body = 'No money was taken. Please try again, or use another method.'; tone = 'bad'; }
  else { title = 'Payment pending'; body = 'We have not received confirmation yet. If you approved it on your phone, it will update shortly. Do not pay twice.'; tone = ''; }

  return (
    <div className="container narrow">
      <div className={`card pay-result ${tone}`}>
        <h2>{title}</h2>
        <p>{body}</p>
        <a className="btn" href="/#home">Back to home</a>
      </div>
    </div>
  );
}
