import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const waLink = (phone) => `https://wa.me/${phone.replace(/^0/, '260').replace('+', '')}`;

export default function Admin({ meta }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('qcz_token') || '');
  const [pw, setPw] = useState('');
  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [providers, setProviders] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([api.adminRequests(token), api.adminProviders(token)]);
      setRequests(r); setProviders(p); setErr('');
    } catch (e) {
      if (e.status === 401) { sessionStorage.removeItem('qcz_token'); setToken(''); }
      setErr(e.message);
    }
  }, [token]);

  useEffect(() => { if (token) load(); }, [token, load]);
  useEffect(() => { setStatusFilter(''); setQ(''); }, [tab]);

  async function login(e) {
    e.preventDefault();
    try {
      const { token } = await api.login(pw);
      sessionStorage.setItem('qcz_token', token); setToken(token); setErr('');
    } catch (e) { setErr(e.message); }
  }

  const isReq = tab === 'requests';
  const rows = isReq ? requests : providers;
  const setRows = isReq ? setRequests : setProviders;
  const statuses = isReq ? meta.statuses : meta.providerStatuses;

  async function setStatus(row, status) {
    const upd = await (isReq ? api.patchRequest : api.patchProvider)(token, row._id, { status });
    setRows(rows.map((r) => (r._id === row._id ? { ...r, ...upd } : r)));
  }

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) &&
      (!t || [r.fullName, r.phone, r.area, r.service, r.description, ...(r.services || [])].join(' ').toLowerCase().includes(t))
    );
  }, [rows, q, statusFilter]);

  if (!token)
    return (
      <form className="card login" onSubmit={login}>
        <h2>Admin sign in</h2>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoFocus />
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign in</button>
      </form>
    );

  const count = (list, s) => list.filter((r) => r.status === s).length;
  const stats = [
    ['New requests', count(requests, 'new'), 'warn'],
    ['Matched', count(requests, 'matched'), 'ok'],
    ['Providers pending', count(providers, 'pending'), 'warn'],
    ['Providers verified', count(providers, 'verified'), 'ok'],
  ];

  return (
    <div className="admin">
      <div className="admin-head">
        <h2>Dashboard</h2>
        <button className="btn btn-light" onClick={load}>Refresh</button>
      </div>

      <div className="stats">
        {stats.map(([label, n, tone]) => (
          <div key={label} className={`stat ${tone}`}><span className="stat-n">{n}</span><span>{label}</span></div>
        ))}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            <button className={isReq ? 'on' : ''} onClick={() => setTab('requests')}>Client requests ({requests.length})</button>
            <button className={!isReq ? 'on' : ''} onClick={() => setTab('providers')}>Providers ({providers.length})</button>
          </div>
          <input className="search" placeholder="Search name, phone, area, job…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {err && <p className="error">{err}</p>}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Received</th><th>Name</th><th>Phone</th><th>Area</th>
                <th>{isReq ? 'Job' : 'Services'}</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r._id}>
                  <td className="nowrap">{new Date(r.createdAt).toLocaleDateString()}<small>{new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></td>
                  <td><strong>{r.fullName}</strong>{r.businessName && <small>{r.businessName}</small>}{r.nrc && <small>NRC {r.nrc}</small>}</td>
                  <td><a href={waLink(r.phone)} target="_blank" rel="noreferrer">{r.phone}</a></td>
                  <td>{r.area}{r.landmark && <small>{r.landmark}</small>}</td>
                  <td>
                    {isReq ? <>{r.service}<small>{r.description}</small><small>{r.when}{r.budget ? ` · ${r.budget}` : ''}</small>{r.requestedProvider && <small className="req-artisan">Requested artisan: <a href={waLink(r.requestedProvider.phone)} target="_blank" rel="noreferrer">{r.requestedProvider.businessName || r.requestedProvider.fullName}</a></small>}</> : r.services.join(', ')}
                  </td>
                  <td>
                    <select className={`status s-${r.status}`} value={r.status} onChange={(e) => setStatus(r, e.target.value)}>
                      {statuses.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan="6" className="center muted">Nothing here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
