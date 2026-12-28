import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

// Opened from a one-time link: #reset?t=...  Works without the directory data.
export default function ResetPassword({ token }) {
  const [valid, setValid] = useState(null); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [err, setErr] = useState(''); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { api.resetCheck(token).then((r) => setValid(!!r.valid)).catch(() => setValid(false)); }, [token]);
  async function submit(e) {
    e.preventDefault(); setErr('');
    if (pw.length < 8) return setErr('Use at least 8 characters');
    if (pw !== pw2) return setErr('The two passwords do not match');
    setBusy(true);
    try { await api.resetPassword(token, pw); setDone(true); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }
  return (
    <div className="container narrow">
      <div className="card login">
        <h2>Choose a new password</h2>
        {valid === null && <p className="muted">Checking your link…</p>}
        {valid === false && !done && <p className="error">This link has expired or was already used. Ask a Super Admin for a new one.</p>}
        {done && <><p>Your password has been changed.</p><a className="btn" href="#admin">Go to staff sign in</a></>}
        {valid && !done && (
          <form onSubmit={submit}>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (8+ characters)" autoComplete="new-password" autoFocus />
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Type it again" autoComplete="new-password" />
            {err && <p className="error">{err}</p>}
            <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
