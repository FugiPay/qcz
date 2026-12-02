import React, { useState } from 'react';
import { api, money } from '../api.js';
import { Field } from '../components.jsx';

// Providers top up their prepaid wallet or buy a bundle. Everything rolls over with no expiry; dispatch pauses at K0.
export default function Wallet({ meta }) {
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [info, setInfo] = useState(null);
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function lookup(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const i = await api.walletLookup(phone); setInfo(i); setAmount(String(i.walletMin)); }
    catch (e2) { setErr(e2.message); setInfo(null); } finally { setBusy(false); }
  }
  async function pay(body) {
    setBusy(true); setErr('');
    try { const { link } = await api.walletPay({ phone, email: email || undefined, ...body }); location.href = link; }
    catch (e2) { setErr(e2.code === 'PAYMENTS_OFF' || e2.status === 503 ? 'Online payment is not available yet. Please contact QCZ on 0976 392 848 to top up.' : e2.message); setBusy(false); }
  }
  const unitWord = { seat: 'per seat', worker: 'per worker' }[info?.unit] || 'per lead';

  return (
    <div className="container narrow">
      <div className="page-head">
        <h1>Provider wallet</h1>
        <p>Pay only for confirmed leads. Prepaid wallet balances and bundle leads <strong>roll over automatically and never expire</strong>. Dispatch pauses automatically when your wallet reaches K0.</p>
      </div>
      <form className="card" onSubmit={lookup}>
        <Field label="Phone number you registered with" error={!info && err}>
          <input type="tel" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setInfo(null); }} placeholder="097XXXXXXX" required />
        </Field>
        <button className="btn" disabled={busy}>{busy && !info ? 'Checking…' : 'Continue'}</button>
        <small className="muted">For verified providers. Not verified yet? <a href="#provider">Join as a provider</a> first.</small>
      </form>

      {info && (
        <div className="card">
          <h3>Hello {info.name}</h3>
          <p className="muted">{info.line}: {money(info.leadPrice)} {unitWord} for each confirmed lead.</p>
          <Field label="Email for your receipt (optional)"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>

          <div className="note">
            <strong>Pay as you go: top up your wallet</strong>
            <div className="row2">
              <input type="number" inputMode="numeric" min={info.walletMin} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Top-up amount in kwacha" />
              <button className="btn" disabled={busy} onClick={() => pay({ type: 'topup', amount: Number(amount) })}>Pay {money(amount)}</button>
            </div>
            <small className="muted">Minimum top-up {money(info.walletMin)}.</small>
          </div>

          {info.plans.length > 0 && (
            <div className="plans">
              <strong>Or buy a bundle</strong>
              {info.plans.map((p) => (
                <div key={p.key} className="plan">
                  <div><b>{p.name}</b><small>{p.leads ? `${p.leads} leads` : ''}</small></div>
                  <button className="btn btn-sm" disabled={busy} onClick={() => pay({ type: 'plan', planKey: p.key })}>Pay {money(p.price)}</button>
                </div>
              ))}
            </div>
          )}
          {err && <p className="error">{err}</p>}
          <small className="muted">You are taken to Flutterwave to pay by mobile money (MTN, Airtel, Zamtel) or card. Your wallet is credited automatically.</small>
        </div>
      )}
    </div>
  );
}
