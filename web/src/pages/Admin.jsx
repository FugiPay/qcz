import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, waLink } from '../api.js';

export default function Admin({ meta }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('qcz_token') || '');
  const [pw, setPw] = useState('');
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try { setRows(await api.adminListings(token)); setErr(''); }
    catch (e) {
      if (e.status === 401) { sessionStorage.removeItem('qcz_token'); setToken(''); }
      setErr(e.message);
    }
  }, [token]);

  useEffect(() => { if (token) load(); }, [token, load]);

  async function login(e) {
    e.preventDefault();
    try {
      const { token } = await api.login(pw);
      sessionStorage.setItem('qcz_token', token); setToken(token); setErr('');
    } catch (e) { setErr(e.message); }
  }

  async function setStatus(row, status) {
    const upd = await api.patchListing(token, row._id, { status });
    setRows(rows.map((r) => (r._id === row._id ? { ...r, ...upd } : r)));
  }

  async function remove(row) {
    if (!window.confirm(`Permanently delete the listing for ${row.fullName}? This cannot be undone.`)) return;
    await api.deleteListing(token, row._id);
    setRows(rows.filter((r) => r._id !== row._id));
  }

  const catName = (id) => meta.categories.find((c) => c.id === id)?.name || id;

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) &&
      (!catFilter || r.category === catFilter) &&
      (!t || [r.fullName, r.businessName, r.phone, r.area, r.details, ...(r.services || [])].join(' ').toLowerCase().includes(t))
    );
  }, [rows, q, statusFilter, catFilter]);

  if (!token)
    return (
      <form className="card login" onSubmit={login}>
        <h2>Admin sign in</h2>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoFocus />
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign in</button>
      </form>
    );

  const count = (s) => rows.filter((r) => r.status === s).length;
  const stats = [
    ['Awaiting review', count('pending'), 'warn'],
    ['Live in directory', count('verified'), 'ok'],
    ['Rejected', count('rejected'), ''],
    ['Total listings', rows.length, ''],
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
          <input className="search" placeholder="Search name, phone, area, services…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">All categories</option>
            {meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {meta.statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {err && <p className="error">{err}</p>}
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Added</th><th>Listing</th><th>Phone</th><th>Area</th><th>Services</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r._id}>
                  <td className="nowrap">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>
                    <strong>{r.businessName || r.fullName}</strong>
                    {r.businessName && <small>{r.fullName}</small>}
                    <small>{catName(r.category)}</small>
                    {r.nrc && <small>NRC {r.nrc}</small>}
                  </td>
                  <td><a href={waLink(r.whatsapp || r.phone)} target="_blank" rel="noreferrer">{r.phone}</a></td>
                  <td>{r.area}</td>
                  <td>{r.services.join(', ')}{r.details && <small>{r.details}</small>}</td>
                  <td>
                    <select className={`status s-${r.status}`} value={r.status} onChange={(e) => setStatus(r, e.target.value)}>
                      {meta.statuses.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td><button className="link-danger" onClick={() => remove(r)}>Delete</button></td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan="7" className="center muted">Nothing here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
