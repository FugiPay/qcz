import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';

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
    body = r.purpose === 'booking'
      ? `Your ${money(r.amount)} booking fee is paid and your request has been submitted. Our dispatch desk will call you to confirm and connect you with a verified provider.`
      : r.purpose === 'plan'
        ? `Your ${r.planName || 'bundle'} (${money(r.amount)}) has been added to your wallet.`
        : `Your ${money(r.amount)} top-up has been added to your wallet. Lead dispatch is active.`;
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
