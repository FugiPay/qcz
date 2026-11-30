import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, waLink, money, tierOf } from '../api.js';

const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const isActive = (p) => p.paidUntil && new Date(p.paidUntil) > new Date();
const tierName = (meta, id) => tierOf(meta, id)?.name || id || '';
const CityCell = ({ row, meta, onSet }) => row.city ? <>{row.area}, {row.city}</> : (
  <>{row.area}<select className="city-fix" value="" onChange={(e) => e.target.value && onSet(row, e.target.value)}><option value="">Set city…</option>{meta.cities.map((c) => <option key={c}>{c}</option>)}</select></>
);
const provName = (p) => p.businessName || p.fullName;

function SubscriptionModal({ provider, meta, token, onClose, onSaved }) {
  const [plan, setPlan] = useState(provider.plan || meta.tiers[0].id);
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [ledger, setLedger] = useState([]);
  const [link, setLink] = useState(null);
  const [copied, setCopied] = useState(false);
  const due = (tierOf(meta, plan)?.monthly || 0) * Number(months || 0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.providerPayments(token, provider._id).then(setLedger).catch(() => {}); }, [token, provider._id]);

  async function save(e) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const upd = await api.subscribe(token, provider._id, { plan, months: Number(months), amount: Number(amount), note });
      onSaved(upd);
      setLedger(await api.providerPayments(token, provider._id));
      setAmount(''); setNote('');
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  async function makeLink() {
    setBusy(true); setErr(''); setLink(null); setCopied(false);
    try { setLink(await api.providerPayLink(token, provider._id, { tier: plan, months: Number(months) })); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }
  const linkMsg = link && `Hello ${provider.fullName.split(' ')[0]}, here is your Quick Connect Zambia ${tierName(meta, plan)} subscription link (${money(link.amount)}). You can pay by mobile money or card: ${link.link}`;

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-head">
          <h3>Subscription: {provName(provider)}</h3>
          <button className="btn btn-light" onClick={onClose}>Close</button>
        </div>
        <p className="muted">
          {isActive(provider) ? `Active until ${fmtDate(provider.paidUntil)} (${tierName(meta, provider.plan)})` : provider.paidUntil ? `Expired on ${fmtDate(provider.paidUntil)}` : 'No subscription yet'}
        </p>
        <form onSubmit={save} className="modal-form">
          <label>Tier<select value={plan} onChange={(e) => setPlan(e.target.value)}>{meta.tiers.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.monthly)}/month)</option>)}</select></label>
          <label>Months<select value={months} onChange={(e) => setMonths(e.target.value)}>{meta.months.map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''}</option>)}</select></label>
          <p className="muted" style={{ margin: 0 }}>Price: <strong>{money(due)}</strong></p>
          <div className="pay-online">
            <strong>Collect online (Flutterwave)</strong>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={makeLink}>Create payment link</button>
            {link && (
              <div className="paylink">
                <input readOnly value={link.link} onFocus={(e) => e.target.select()} />
                <div className="row-actions">
                  <button type="button" className="btn btn-sm" onClick={() => { navigator.clipboard?.writeText(link.link); setCopied(true); }}>{copied ? 'Copied' : 'Copy link'}</button>
                  <a className="btn btn-sm btn-wa" href={`${waLink(provider.phone)}?text=${encodeURIComponent(linkMsg)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
                </div>
                <small>The subscription extends automatically once they pay.</small>
              </div>
            )}
          </div>
          <strong>Or record a payment you received another way</strong>
          <label>Amount received (K)<input type="number" min="0" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>Note (optional, e.g. MoMo reference)<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Record payment and extend'}</button>
        </form>
        <h4>Payment history</h4>
        {!ledger.length && <p className="muted">No payments yet.</p>}
        <ul className="ledger">
          {ledger.map((p) => (
            <li key={p._id}>
              <span>{fmtDate(p.createdAt)}</span>
              <span>{p.kind === 'subscription' ? `${tierName(meta, p.plan)}, ${p.months} month${p.months > 1 ? 's' : ''}` : 'Connection fee'}</span>
              <strong>{money(p.amount)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Admin({ meta }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('qcz_token') || '');
  const [pw, setPw] = useState('');
  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [providers, setProviders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [err, setErr] = useState('');
  const [matching, setMatching] = useState(null); // { id, providerId }
  const [subFor, setSubFor] = useState(null);

  const load = useCallback(async () => {
    try {
      const [r, p, s] = await Promise.all([api.adminRequests(token), api.adminProviders(token), api.summary(token)]);
      setRequests(r); setProviders(p); setSummary(s); setErr('');
    } catch (e) {
      if (e.status === 401) { sessionStorage.removeItem('qcz_token'); setToken(''); }
      setErr(e.message);
    }
  }, [token]);

  useEffect(() => { if (token) load(); }, [token, load]);
  useEffect(() => { setStatusFilter(''); setQ(''); setCatFilter(''); }, [tab]);

  async function login(e) {
    e.preventDefault();
    try {
      const { token } = await api.login(pw);
      sessionStorage.setItem('qcz_token', token); setToken(token); setErr('');
    } catch (e2) { setErr(e2.message); }
  }

  const guard = (fn) => async (...a) => { try { setErr(''); await fn(...a); } catch (e) { setErr(e.message); } };

  const setReqStatus = guard(async (row, status) => {
    const upd = await api.patchRequest(token, row._id, { status });
    setRequests((rs) => rs.map((r) => (r._id === row._id ? upd : r)));
  });
  const setProvStatus = guard(async (row, status) => {
    const upd = await api.patchProvider(token, row._id, { status });
    setProviders((ps) => ps.map((p) => (p._id === row._id ? { ...p, ...upd } : p)));
  });
  const doMatch = guard(async (row, providerId) => {
    try {
      await api.match(token, row._id, providerId, false);
    } catch (e) {
      if (!['SUBSCRIPTION_INACTIVE', 'CITY_MISMATCH'].includes(e.code) || !window.confirm(`${e.message} Match anyway?`)) throw e;
      await api.match(token, row._id, providerId, true);
    }
    setMatching(null); await load();
  });
  const doUnmatch = guard(async (row) => {
    if (!window.confirm('Unmatch this request? The connection fee will no longer be due.')) return;
    await api.unmatch(token, row._id); await load();
  });
  const setReqCity = guard(async (row, city) => { await api.patchRequest(token, row._id, { city }); await load(); });
  const setProvCity = guard(async (row, city) => { await api.patchProvider(token, row._id, { city }); await load(); });
  const doFeeLink = guard(async (row) => {
    const { link, amount } = await api.requestPayLink(token, row._id);
    const msg = `Hello ${row.fullName.split(' ')[0]}, we have connected you with ${provName(row.matchedProvider || {})} for ${row.service}. Please pay the Quick Connect Zambia connection fee of ${money(amount)} here (mobile money or card): ${link}`;
    window.open(`${waLink(row.phone)}?text=${encodeURIComponent(msg)}`, '_blank');
  });
  const doFeePaid = guard(async (row) => { await api.feePaid(token, row._id); await load(); });

  const catName = (id) => meta.categories.find((c) => c.id === id)?.name || '';
  const rows = tab === 'requests' ? requests : providers;
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) &&
      (!catFilter || r.category === catFilter) &&
      (!cityFilter || r.city === cityFilter) &&
      (!t || [r.fullName, r.businessName, r.phone, r.city, r.area, r.service, r.description, ...(r.services || [])].join(' ').toLowerCase().includes(t))
    );
  }, [rows, q, statusFilter, catFilter, cityFilter]);

  if (!token)
    return (
      <form className="card login" onSubmit={login}>
        <h2>Admin sign in</h2>
        <p className="muted">Quick Connect Zambia staff only.</p>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoFocus />
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign in</button>
      </form>
    );

  const count = (list, s) => list.filter((r) => r.status === s).length;
  const jump = (t, status = '') => { setTab(t); setTimeout(() => setStatusFilter(status), 0); };
  const attention = [
    ['New requests', count(requests, 'new'), () => jump('requests', 'new')],
    ['Providers to review', count(providers, 'pending'), () => jump('providers', 'pending')],
    ['Connection fees due', money(summary?.feesDue), () => jump('requests', 'matched')],
  ];
  const revenue = [
    ['Connection fees collected', money(summary?.connectionFees)],
    ['Subscriptions collected', money(summary?.subscriptions)],
    ['Active subscriptions', summary?.activeSubscriptions ?? 0],
  ];
  const statuses = tab === 'requests' ? meta.statuses : meta.providerStatuses;
  const tierRank = (p) => (isActive(p) ? (tierOf(meta, p.plan)?.rank || 0) : 0);
  // Highest active tier first, so Premium providers get first pick of new leads
  const eligible = (r) => providers.filter((p) => p.status === 'verified' && p.services.includes(r.service) && (r.category === 'transport' || !r.city || !p.city || r.city === p.city)).sort((a, b) => tierRank(b) - tierRank(a));
  const filtersOn = q || statusFilter || catFilter || cityFilter;
  const clearFilters = () => { setQ(''); setStatusFilter(''); setCatFilter(''); setCityFilter(''); };
  const when = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const SubPill = ({ p }) => isActive(p)
    ? <span className="pill pill-ok">{tierName(meta, p.plan)} until {fmtDate(p.paidUntil)}</span>
    : p.paidUntil ? <span className="pill pill-warn">Expired {fmtDate(p.paidUntil)}</span> : <span className="pill">No subscription</span>;

  const RequestRow = ({ r }) => (
    <article className="row-card">
      <div className="rc-col rc-who">
        <strong>{r.fullName}</strong>
        <a href={waLink(r.phone)} target="_blank" rel="noreferrer">{r.phone}</a>
        <span className="rc-sub"><CityCell row={r} meta={meta} onSet={setReqCity} />{r.landmark ? `, ${r.landmark}` : ''}</span>
        <span className="rc-time">{when(r.createdAt)}</span>
      </div>
      <div className="rc-col rc-what">
        <div className="rc-tags"><span className="tag">{catName(r.category)}</span><strong>{r.service}</strong></div>
        <p>{r.description}</p>
        <span className="rc-sub">{r.when}{r.budget ? ` · ${r.budget}` : ''}</span>
        {r.requestedProvider && <span className="req-artisan">Asked for: {provName(r.requestedProvider)}</span>}
      </div>
      <div className="rc-col rc-act">
        {r.status === 'matched' ? (
          <>
            <span className="status s-matched">Matched</span>
            <strong>{provName(r.matchedProvider || {})}</strong>
            {r.matchedProvider && <a href={waLink(r.matchedProvider.phone)} target="_blank" rel="noreferrer">{r.matchedProvider.phone}</a>}
            {r.feeStatus === 'paid' ? <span className="pill pill-ok">{money(r.connectionFee)} fee paid</span> : (
              <>
                <span className="pill pill-warn">{money(r.connectionFee)} fee due</span>
                <div className="row-actions">
                  <button className="btn btn-sm" onClick={() => doFeeLink(r)}>Payment link</button>
                  <button className="btn btn-sm btn-light" onClick={() => doFeePaid(r)}>Mark paid</button>
                  <button className="link-danger" onClick={() => doUnmatch(r)}>Unmatch</button>
                </div>
              </>
            )}
          </>
        ) : matching?.id === r._id ? (
          <div className="match-box">
            <select value={matching.providerId} onChange={(e) => setMatching({ id: r._id, providerId: e.target.value })}>
              <option value="">Choose provider…</option>
              {eligible(r).map((p) => <option key={p._id} value={p._id}>{provName(p)} {isActive(p) ? `· ${tierName(meta, p.plan)}` : '(no active subscription)'}</option>)}
            </select>
            {!eligible(r).length && <small>No verified provider offers this service{r.city ? ` in ${r.city}` : ''} yet.</small>}
            <div className="row-actions">
              <button className="btn btn-sm" disabled={!matching.providerId} onClick={() => doMatch(r, matching.providerId)}>Confirm match</button>
              <button className="link-danger" onClick={() => setMatching(null)}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <select className={`status s-${r.status}`} value={r.status} onChange={(e) => setReqStatus(r, e.target.value)}>
              {['new', 'contacted', 'closed'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {r.status !== 'closed' && <button className="btn btn-sm" onClick={() => setMatching({ id: r._id, providerId: r.requestedProvider && eligible(r).some((p) => p._id === r.requestedProvider._id) ? r.requestedProvider._id : '' })}>Match to provider</button>}
          </>
        )}
      </div>
    </article>
  );

  const ProviderRow = ({ p }) => (
    <article className="row-card">
      <div className="rc-col rc-who">
        <strong>{provName(p)}</strong>
        {p.businessName && <span className="rc-sub">{p.fullName}</span>}
        <a href={waLink(p.phone)} target="_blank" rel="noreferrer">{p.phone}</a>
        <span className="rc-sub"><CityCell row={p} meta={meta} onSet={setProvCity} /></span>
        {p.nrc && <span className="rc-time">NRC {p.nrc}</span>}
      </div>
      <div className="rc-col rc-what">
        <span className="tag">{catName(p.category)}</span>
        <div className="chips">{p.services.map((x) => <span key={x} className="chip">{x}</span>)}</div>
        {p.details && <p>{p.details}</p>}
        <span className="rc-time">Joined {fmtDate(p.createdAt)}</span>
      </div>
      <div className="rc-col rc-act">
        <select className={`status s-${p.status}`} value={p.status} onChange={(e) => setProvStatus(p, e.target.value)}>
          {meta.providerStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <SubPill p={p} />
        <button className="btn btn-sm" onClick={() => setSubFor(p)}>Subscription</button>
      </div>
    </article>
  );

  return (
    <div className="admin">
      <div className="admin-head">
        <div><h2>Dashboard</h2><span className="muted">Requests, providers and payments</span></div>
        <div className="row-actions">
          <button className="btn btn-light btn-sm" onClick={load}>Refresh</button>
          <button className="btn btn-light btn-sm" onClick={() => { sessionStorage.removeItem('qcz_token'); setToken(''); }}>Sign out</button>
        </div>
      </div>

      <div className="stat-groups">
        <div>
          <h4 className="group-title">Needs attention</h4>
          <div className="stats">
            {attention.map(([label, n, fn]) => (
              <button key={label} className="stat warn" onClick={fn}><span className="stat-n">{n}</span><span>{label}</span></button>
            ))}
          </div>
        </div>
        <div>
          <h4 className="group-title">Revenue</h4>
          <div className="stats">
            {revenue.map(([label, n]) => (
              <div key={label} className="stat ok"><span className="stat-n">{n}</span><span>{label}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="card admin-panel">
        <div className="seg">
          <button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Client requests <b>{requests.length}</b></button>
          <button className={tab === 'providers' ? 'on' : ''} onClick={() => setTab('providers')}>Providers <b>{providers.length}</b></button>
        </div>
        <div className="toolbar">
          <input className="search" placeholder="Search name, phone, area or job…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
            <option value="">All cities</option>
            {meta.cities.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">All categories</option>
            {meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="result-bar">
          <span>{filtered.length} {filtered.length === 1 ? 'result' : 'results'}</span>
          {filtersOn && <button className="link-btn" onClick={clearFilters}>Clear filters</button>}
        </div>
        {err && <p className="error">{err}</p>}

        <div className="rows">
          {filtered.map((r) => (tab === 'requests' ? <RequestRow key={r._id} r={r} /> : <ProviderRow key={r._id} p={r} />))}
          {!filtered.length && <div className="empty-rows">{filtersOn ? 'Nothing matches these filters.' : 'Nothing here yet.'}</div>}
        </div>
      </div>

      {subFor && (
        <SubscriptionModal
          provider={subFor} meta={meta} token={token} onClose={() => { setSubFor(null); load(); }}
          onSaved={(upd) => { setSubFor(upd); setProviders((ps) => ps.map((p) => (p._id === upd._id ? { ...p, ...upd } : p))); }}
        />
      )}
    </div>
  );
}
