import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Admin({ meta }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('qcz_token') || '');
  const [pw, setPw] = useState('');
  const [tab, setTab] = useState('requests');
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setRows(await (tab === 'requests' ? api.adminRequests(token) : api.adminProviders(token)));
      setErr('');
    } catch (e) {
      if (e.status === 401) { sessionStorage.removeItem('qcz_token'); setToken(''); }
      setErr(e.message);
    }
  }, [tab, token]);

  useEffect(() => { if (token) load(); }, [token, load]);

  async function login(e) {
    e.preventDefault();
    try {
      const { token } = await api.login(pw);
      sessionStorage.setItem('qcz_token', token); setToken(token); setErr('');
    } catch (e) { setErr(e.message); }
  }

  async function setStatus(row, status) {
    const fn = tab === 'requests' ? api.patchRequest : api.patchProvider;
    const upd = await fn(token, row._id, { status });
    setRows(rows.map((r) => (r._id === row._id ? { ...r, ...upd } : r)));
  }

  if (!token)
    return (
      <form className="card" onSubmit={login}>
        <h2>Admin</h2>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" />
        {err && <p className="error">{err}</p>}
        <button>Sign in</button>
      </form>
    );

  const statuses = tab === 'requests' ? meta.statuses : meta.providerStatuses;
  return (
    <div className="card wide">
      <div className="tabs">
        <button className={tab === 'requests' ? '' : 'secondary'} onClick={() => setTab('requests')}>Client requests</button>
        <button className={tab === 'providers' ? '' : 'secondary'} onClick={() => setTab('providers')}>Providers</button>
        <button className="secondary" onClick={load}>Refresh</button>
      </div>
      {err && <p className="error">{err}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Name</th><th>Phone</th><th>Area</th>
              <th>{tab === 'requests' ? 'Job' : 'Services'}</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id}>
                <td>{new Date(r.createdAt).toLocaleString()}</td>
                <td>{r.fullName}{r.nrc && <small><br />NRC {r.nrc}</small>}</td>
                <td><a href={`https://wa.me/${r.phone.replace(/^0/, '260').replace('+', '')}`} target="_blank" rel="noreferrer">{r.phone}</a></td>
                <td>{r.area}</td>
                <td>{tab === 'requests' ? <>{r.service}<small><br />{r.description} · {r.when}</small></> : r.services.join(', ')}</td>
                <td>
                  <select value={r.status} onChange={(e) => setStatus(r, e.target.value)}>
                    {statuses.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
