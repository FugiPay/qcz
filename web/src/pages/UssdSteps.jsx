import React, { useState } from 'react';
import { money } from '../api.js';

// Manual mobile-money instructions: pick your network, see the number, steps and the reference to quote.
// Used for the client booking fee and for provider wallet top-ups.
export function UssdSteps({ meta, res, amount, reference, title = 'Pay by phone menu (USSD)', extra, onDone }) {
  const nets = meta.ussd?.networks || [];
  const [key, setKey] = useState(nets[0]?.key || '');
  const net = nets.find((n) => n.key === key);
  const amt = amount ?? res?.amount;
  const ref = reference ?? res?.reference;
  return (
    <div className="card">
      <h2>{title}</h2>
      {res?.message && <p className="muted">{res.message}</p>}
      <div className="note fee">
        <strong>Amount: {money(amt)}</strong>
        <p>Reference to quote: <b style={{ letterSpacing: 1 }}>{ref}</b></p>
      </div>
      <div className="seg" role="tablist">
        {nets.map((n) => <button type="button" key={n.key} className={key === n.key ? 'on' : ''} onClick={() => setKey(n.key)}>{n.name}</button>)}
      </div>
      {net && (
        <div className="note">
          <strong>Send to {net.name}: {net.number}</strong>
          {net.accountName && <p>Account name: {net.accountName}</p>}
          <p style={{ whiteSpace: 'pre-line' }}>{net.steps}</p>
        </div>
      )}
      <div className="note">
        <p><strong>Using a button phone?</strong> The steps above work on any phone: dial your network's mobile money code and follow the menu.</p>
        <p><strong>Someone else paying for you?</strong> Ask them to quote the reference above. If they cannot, they can use your NRC number (no slashes) or QCZ ID instead.</p>
        {meta.ussd?.note && <p>{meta.ussd.note}</p>}
        {extra}
      </div>
      <button className="btn btn-lg" onClick={onDone}>I have paid. Done</button>
      <p className="muted small">Our team confirms your payment, usually within working hours, then continues with your request.</p>
    </div>
  );
}
export default UssdSteps;
