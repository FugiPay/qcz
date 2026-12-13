import React, { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api.js';

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const today = () => new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10); // Lusaka is UTC+2

// ---------------------------------------------------------------- Needs Attention
const ICON = { overdue: '⏰', new: '🆕', kyc: '🪪', matched: '🤝', lowrating: '⭐', payment: '💳', approval: '✅' };
const PILLS = [['all', 'All'], ['unmatched', 'Unmatched'], ['kyc', 'KYC'], ['matched', 'Matched'], ['lowrating', 'Low ratings'], ['payment', 'Payments'], ['approval', 'Approvals']];
const inFilter = (f, t) => f === 'all' || (f === 'unmatched' ? ['new', 'overdue'].includes(t) : f === t);

export function Attention({ token, senior, actions, onChanged, full }) {
  const [data, setData] = useState(null);
  const [f, setF] = useState('all');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const load = useCallback(() => api.attention(token).then((d) => { setData(d); setErr(''); }).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); const t = setInterval(load, 45000); return () => clearInterval(t); }, [load]);
  const run = (fn) => async () => { try { setErr(''); const r = await fn(); if (r?.message) setMsg(r.message); await load(); onChanged?.(); } catch (e) { setErr(e.message); } };
  if (!data) return <p className="muted">{err || 'Loading…'}</p>;
  const c = data.cards;
  const cards = [
    ['New requests', c.new, 'new', 'unmatched'], [`Over ${data.slaMinutes} min`, c.overdue, 'overdue', 'unmatched'],
    ['KYC to review', c.kyc, 'kyc', 'kyc'], ['Matched jobs', c.matched, 'matched', 'matched'],
  ];
  const extra = senior ? [['Low ratings', c.lowRatings, 'lowrating'], ['USSD payments', c.payments, 'payment'], ['Approvals', c.approvals, 'approval']] : [['Low ratings', c.lowRatings, 'lowrating']];
  const pills = PILLS.filter(([k]) => senior || !['payment', 'approval', 'kyc'].includes(k));
  const items = data.items.filter((i) => inFilter(f, i.type)).slice(0, full ? 200 : 6);
  return (
    <div>
      <div className="stats four">
        {cards.map(([label, n, , filt]) => <button key={label} className={`stat warn${n && label.startsWith('Over') ? ' hot' : ''}`} onClick={() => { setF(filt); actions.openAttention?.(filt); }}><span className="stat-n">{n}</span><span>{label}</span></button>)}
      </div>
      {full && <div className="stats four" style={{ marginTop: 8 }}>{extra.map(([label, n, k]) => <button key={label} className="stat warn" onClick={() => setF(k)}><span className="stat-n">{n}</span><span>{label}</span></button>)}</div>}
      {full && <div className="pillbar">{pills.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l}</button>)}</div>}
      {err && <p className="error">{err}</p>}
      {msg && <p className="note">{msg}</p>}
      <div className="att-list">
        {items.map((i) => (
          <div key={`${i.type}${i.id}`} className={`att-item t-${i.type}`}>
            <span className="att-ic">{ICON[i.type]}</span>
            <div className="att-main">
              <strong>{i.code ? `${i.code} · ` : ''}{i.title}</strong>
              <span className="rc-sub">{i.sub}</span>
              <span className="rc-time">{i.at ? fmt(i.at) : ''}</span>
            </div>
            <div className="att-act">
              {['new', 'overdue'].includes(i.type) && <button className="btn btn-sm" onClick={() => actions.assign(i)}>Assign provider</button>}
              {i.type === 'kyc' && <button className="btn btn-sm" onClick={() => actions.reviewKyc(i.id)}>Review KYC</button>}
              {i.type === 'matched' && <button className="btn btn-sm" onClick={run(() => api.complete(token, i.id))}>Mark completed</button>}
              {i.type === 'lowrating' && <button className="btn btn-sm" onClick={run(() => api.ratingFollowup(token, i.id))}>Mark followed up</button>}
              {i.type === 'payment' && <button className="btn btn-sm" onClick={run(async () => { const ref = window.prompt('Type the mobile-money transaction ID from the SMS:'); if (!ref) return null; await api.confirmManual(token, i.id, ref); return { message: 'Payment confirmed. The request is now dispatched.' }; })}>Confirm payment</button>}
              {i.type === 'approval' && (i.mine
                ? <span className="hint">Waiting for a second person</span>
                : <><button className="btn btn-sm" onClick={run(() => api.approve(token, i.id))}>Approve</button><button className="link-danger" onClick={run(async () => { const n = window.prompt('Reason for rejecting (optional):') ; return api.reject(token, i.id, n || ''); })}>Reject</button></>)}
            </div>
          </div>
        ))}
        {!items.length && <div className="empty-rows">Nothing needs attention here. 🎉</div>}
      </div>
      {!full && data.items.length > 6 && <button className="link-btn" onClick={() => actions.openAttention?.('all')}>See all {data.items.length} items</button>}
    </div>
  );
}

// ---------------------------------------------------------------- Home: performance & insights
export function Performance({ token, senior, catName }) {
  const [period, setPeriod] = useState('day');
  const [d, setD] = useState(null);
  useEffect(() => { api.performance(token, period).then(setD).catch(() => setD(null)); }, [token, period]);
  return (
    <div>
      <div className="seg">{[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['all', 'All-time']].map(([k, l]) => <button key={k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>{l}</button>)}</div>
      {d && (
        <div className="stats four" style={{ marginTop: 10 }}>
          <div className="stat ok"><span className="stat-n">{d.completed}</span><span>Completed requests</span></div>
          <div className="stat ok"><span className="stat-n small">{d.topService ? catName(d.topService) : '—'}</span><span>Most requested{d.topCount ? ` (${d.topCount})` : ''}</span></div>
          {senior && <div className="stat ok"><span className="stat-n">{money(d.totalReceived)}</span><span>Total received</span></div>}
        </div>
      )}
      {d && <small className="muted">{d.label}</small>}
    </div>
  );
}

// ---------------------------------------------------------------- Money & Ledger
function csvDownload(name, rows) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
export function Money({ token }) {
  const [period, setPeriod] = useState('day');
  const [date, setDate] = useState(today());
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api.money(token, period, period === 'all' ? '' : date).then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message)); }, [token, period, date]);
  const tiles = d && [
    ['Booking fees earned', d.bookingFeesEarned], ['Lead fees earned', d.leadFeesEarned], ['Provider top-ups & bundles', d.topups],
    ['Cash refunds', d.cashRefunds], ['Provider wallets held', d.walletsHeld], ['Client credits owed', d.creditsOwed],
  ];
  return (
    <div>
      <div className="seg">{[['day', 'Daily'], ['month', 'Monthly'], ['all', 'All-time']].map(([k, l]) => <button key={k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>{l}</button>)}</div>
      {period !== 'all' && <input type="date" className="datepick" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />}
      {err && <p className="error">{err}</p>}
      {d && (<>
        <p className="muted">{d.period}</p>
        <div className="stats four">{tiles.map(([l, n]) => <div key={l} className="stat ok"><span className="stat-n">{money(n)}</span><span>{l}</span></div>)}</div>
        <details className="how-adds"><summary>How do these add up?</summary>
          <ul>
            <li><b>Booking fees earned</b> = booking fees received {money(d.bookingGross)} − credits issued {money(d.creditsIssued)} + credits used − cash refunds {money(d.cashRefunds)}.</li>
            <li><b>Lead fees earned</b> = lead fees charged − lead refunds.</li>
            <li>Provider top-ups are <b>float</b> held for providers, not income. Only lead fees taken from them are earned.</li>
            <li>Wallets held {money(d.walletsHeld)} and credits owed {money(d.creditsOwed)} are money QCZ owes back as service.</li>
          </ul>
        </details>
        <div className="result-bar"><span>{d.transactions.length} transactions</span>
          <button className="link-btn" onClick={() => csvDownload(`qcz-ledger-${period}-${date}.csv`, [['Date', 'Type', 'Who', 'Detail', 'Method', 'Amount'], ...d.transactions.map((t) => [new Date(t.at).toISOString(), t.label, t.who, t.detail, t.method || '', t.amount])])}>Export CSV</button></div>
        <ul className="ledger tx">{d.transactions.map((t) => (
          <li key={t.id}><span>{fmt(t.at)}</span><span><b>{t.label}</b>{t.who ? ` · ${t.who}` : ''}{t.detail ? <small> · {t.detail}</small> : null}</span>
            <strong className={t.direction < 0 ? 'neg' : t.direction > 0 ? 'pos' : ''}>{t.direction < 0 ? '−' : t.direction > 0 ? '+' : ''}{money(t.amount)}</strong></li>
        ))}{!d.transactions.length && <li className="muted">No transactions in this period.</li>}</ul>
      </>)}
    </div>
  );
}

// ---------------------------------------------------------------- Treasury & Escrow
export function Treasury({ token }) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [actual, setActual] = useState(''); const [amt, setAmt] = useState(''); const [why, setWhy] = useState('');
  const load = useCallback(() => api.treasury(token).then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  if (!d) return <p className="muted">{err || 'Loading…'}</p>;
  const r = d.reconciliation; const last = r.last;
  const variance = actual !== '' ? Number(actual) - r.expectedCash : null;
  const go = async (fn) => { try { setErr(''); setMsg(''); const x = await fn(); if (x?.message) setMsg(x.message); await load(); } catch (e) { setErr(e.message); } };
  return (
    <div>
      <div className="stats four">
        <div className="stat ok"><span className="stat-n">{money(d.day.net)}</span><span>Net earned today (after est. {d.gatewayFeePct}% gateway fees)</span></div>
        <div className="stat ok"><span className="stat-n">{money(d.month.gross)}</span><span>Gross earned · {d.month.label}</span></div>
        <div className="stat ok"><span className="stat-n">{money(d.allTime.gross)}</span><span>Gross earned · all time</span></div>
        <div className="stat warn"><span className="stat-n">{money(d.locked.total)}</span><span>Locked escrow (not ours)</span></div>
      </div>
      <p className="note">Provider top-ups are <b>float</b>, not revenue. Locked escrow = provider wallets {money(d.locked.walletsHeld)} + client credits owed {money(d.locked.creditsOwed)}. Never spend it.</p>

      <h4>Reconcile cash</h4>
      <p className="hint">Count what is really in the bank and the mobile-money wallets, then compare it with what the ledger says should be there ({money(r.expectedCash)}).</p>
      <div className="row2">
        <input type="number" inputMode="decimal" placeholder="Actual cash counted (K)" value={actual} onChange={(e) => setActual(e.target.value)} />
        <button className="btn btn-sm" disabled={actual === ''} onClick={() => go(async () => { await api.reconcile(token, Number(actual)); return { message: `Saved. Variance ${money(variance)}.` }; })}>Save reconciliation</button>
      </div>
      {variance !== null && <p className={Math.abs(variance) < 1 ? 'pos' : 'neg'}><b>Variance: {variance >= 0 ? '+' : '−'}{money(Math.abs(variance))}</b> {Math.abs(variance) < 1 ? '(matches)' : variance < 0 ? '(money is missing)' : '(more than the ledger shows)'}</p>}
      {last && <small className="muted">Last check {fmt(last.createdAt)}: counted {money(last.amount)} vs ledger {money(last.expected)} ({last.amount - last.expected >= 0 ? '+' : '−'}{money(Math.abs(last.amount - last.expected))}) by {last.by?.name}</small>}

      <h4>Safe to sweep: {money(r.safeSweep)}</h4>
      <p className="hint">Expected cash {money(r.expectedCash)} − locked escrow {money(d.locked.total)}. Gateway fees est. {money(r.gatewayFees)}, cash refunds {money(r.cashRefunds)}, already swept {money(r.swept)}. A second person must approve a sweep.</p>
      <div className="row3">
        <input type="number" inputMode="decimal" placeholder="Amount (K)" value={amt} max={r.safeSweep} onChange={(e) => setAmt(e.target.value)} />
        <input placeholder="Reason" value={why} onChange={(e) => setWhy(e.target.value)} />
        <button className="btn btn-sm" disabled={!amt || r.safeSweep <= 0} onClick={() => go(async () => { const x = await api.sweep(token, Number(amt), why); setAmt(''); setWhy(''); return x; })}>Request sweep</button>
      </div>
      {err && <p className="error">{err}</p>}
      {msg && <p className="note">{msg}</p>}
      {!!d.recent.length && <><h4>Recent treasury records</h4><ul className="ledger">{d.recent.map((e) => <li key={e._id}><span>{fmt(e.createdAt)}</span><span>{e.kind === 'sweep' ? 'Sweep' : 'Reconcile'}{e.note ? `: ${e.note}` : ''}</span><strong>{money(e.amount)}</strong></li>)}</ul></>}
    </div>
  );
}

// ---------------------------------------------------------------- Payment settings (booking fee, USSD, gateway fee)
export function PaySettings({ token, isAdmin, onSaved }) {
  const [s, setS] = useState(null); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  useEffect(() => { api.settings(token).then(setS).catch((e) => setErr(e.message)); }, [token]);
  if (!s) return <p className="muted">{err || 'Loading…'}</p>;
  const net = (k, field, v) => setS({ ...s, ussd: { ...s.ussd, networks: { ...s.ussd.networks, [k]: { ...s.ussd.networks[k], [field]: v } } } });
  async function save() {
    if (String(s.bookingFee).trim() === '') { setErr('Type the booking fee. Use 0 only if you want requests to be free.'); return; }
    try { setErr(''); const r = await api.saveSettings(token, { bookingFee: Number(s.bookingFee), ussd: s.ussd, gatewayFeePct: Number(s.gatewayFeePct) }); setS(r); setOk('Saved. The new fee shows on the public site within a minute.'); onSaved?.(); } catch (e) { setErr(e.message); setOk(''); }
  }
  const NAMES = { mtn: 'MTN', airtel: 'Airtel', zamtel: 'Zamtel' };
  return (
    <div>
      <h4>Booking fee</h4>
      <p className="hint">What every client pays per request. Set K0 for a free promotion (requests go straight to dispatch). The Terms and Q&amp;A update by themselves.</p>
      <input type="number" min="0" max="500" disabled={!isAdmin} value={s.bookingFee} onChange={(e) => setS({ ...s, bookingFee: e.target.value })} />
      <h4>Manual payment by USSD (optional)</h4>
      <p className="hint">Fill in the QCZ merchant number for each network you accept. Networks left blank are hidden from clients and providers. Clients and providers then see these steps and your team confirms payments in Needs Attention.</p>
      {Object.keys(NAMES).map((k) => (
        <div key={k} className="note">
          <strong>{NAMES[k]}</strong>
          <div className="row2"><input disabled={!isAdmin} placeholder="Merchant / MoMo number" value={s.ussd.networks[k].number} onChange={(e) => net(k, 'number', e.target.value)} /><input disabled={!isAdmin} placeholder="Account name shown to payers" value={s.ussd.networks[k].name} onChange={(e) => net(k, 'name', e.target.value)} /></div>
          <textarea disabled={!isAdmin} rows={5} value={s.ussd.networks[k].steps} onChange={(e) => net(k, 'steps', e.target.value)} />
        </div>
      ))}
      <label className="field"><span className="label">Note under the steps</span><textarea disabled={!isAdmin} rows={2} value={s.ussd.note} onChange={(e) => setS({ ...s, ussd: { ...s.ussd, note: e.target.value } })} /></label>
      <h4>Estimated gateway fee (for the Treasury only)</h4>
      <p className="hint">Percent Flutterwave keeps from each online payment. It only affects the Treasury estimate. Check your Flutterwave statement and adjust.</p>
      <input type="number" min="0" max="20" step="0.1" disabled={!isAdmin} value={s.gatewayFeePct} onChange={(e) => setS({ ...s, gatewayFeePct: e.target.value })} />
      {err && <p className="error">{err}</p>}{ok && <p className="note">{ok}</p>}
      {isAdmin ? <button className="btn" onClick={save}>Save payment settings</button> : <p className="hint">Only the Top-Level Admin can change these.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Q&A editor
export function FaqEditor({ token, isAdmin }) {
  const [list, setList] = useState([]); const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null); // {id?, tab, q, a}
  const load = useCallback(() => api.adminFaq(token).then(setList).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  const go = async (fn) => { try { setErr(''); await fn(); setEdit(null); await load(); } catch (e) { setErr(e.message); } };
  const TABS = { clients: 'Clients', providers: 'Providers', hours: 'Hours & Corporate' };
  return (
    <div>
      <p className="hint">These are the public FAQs. Use {'{{fee}}'} for the current booking fee and {'{{coverage}}'} for the live list of services and towns. A line starting with "• " becomes a bullet.</p>
      {isAdmin && <button className="btn btn-sm" onClick={() => setEdit({ tab: 'clients', q: '', a: '' })}>+ Add Q&amp;A</button>}
      {err && <p className="error">{err}</p>}
      {edit && (
        <div className="note">
          <select value={edit.tab} onChange={(e) => setEdit({ ...edit, tab: e.target.value })} disabled={!!edit.id}>{Object.entries(TABS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input placeholder="Question" value={edit.q} onChange={(e) => setEdit({ ...edit, q: e.target.value })} />
          <textarea rows={6} placeholder="Answer" value={edit.a} onChange={(e) => setEdit({ ...edit, a: e.target.value })} />
          <div className="row-actions"><button className="btn btn-sm" onClick={() => go(() => (edit.id ? api.patchFaq(token, edit.id, { q: edit.q, a: edit.a }) : api.addFaq(token, edit)))}>Save</button><button className="link-btn" onClick={() => setEdit(null)}>Cancel</button></div>
        </div>
      )}
      {Object.entries(TABS).map(([k, label]) => (
        <div key={k}><h4>{label}</h4>
          {list.filter((i) => i.tab === k).map((i) => (
            <div key={i._id} className={`row-card${i.hidden ? ' dim' : ''}`}>
              <div className="rc-col rc-what"><strong>{i.q}</strong><p style={{ whiteSpace: 'pre-line' }}>{i.a}</p>{i.hidden && <span className="pill">Hidden</span>}</div>
              {isAdmin && <div className="rc-col rc-act"><div className="row-actions">
                <button className="btn btn-sm btn-light" onClick={() => setEdit({ id: i._id, tab: i.tab, q: i.q, a: i.a })}>Edit</button>
                <button className="link-btn" onClick={() => go(() => api.patchFaq(token, i._id, { hidden: !i.hidden }))}>{i.hidden ? 'Show' : 'Hide'}</button>
                <button className="link-danger" onClick={() => window.confirm('Delete this Q&A?') && go(() => api.delFaq(token, i._id))}>Delete</button>
              </div></div>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
