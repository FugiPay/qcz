import React, { useState } from 'react';
import { API_BASE } from '../api.js';

// "Test my connection": shows exactly which part fails on a given phone network (Airtel, Zamtel, MTN).
// Works even when the API is down, so it is linked from the outage notice.
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
async function probe(label, url, opts = {}) {
  const t = now();
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), opts.timeout || 25000);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctl.signal, mode: opts.mode || 'cors' });
    const text = opts.read ? await res.text().catch(() => '') : '';
    return { label, ok: opts.mode === 'no-cors' || res.ok, ms: Math.round(now() - t), note: opts.mode === 'no-cors' ? 'reachable' : `HTTP ${res.status}`, text };
  } catch (e) {
    return { label, ok: false, ms: Math.round(now() - t), note: e.name === 'AbortError' ? 'no answer after 25 seconds' : 'blocked or unreachable', text: '' };
  } finally { clearTimeout(timer); }
}

export default function Check() {
  const [rows, setRows] = useState(null); const [busy, setBusy] = useState(false); const [extra, setExtra] = useState('');
  const apiRoot = API_BASE.replace(/\/api\/?$/, '');
  async function run() {
    setBusy(true); setRows(null);
    const out = [];
    out.push(await probe('Internet (Google)', 'https://www.gstatic.com/generate_204', { mode: 'no-cors', timeout: 12000 }));
    const cf = await probe('Cloudflare', 'https://www.cloudflare.com/cdn-cgi/trace', { read: true, timeout: 12000 });
    out.push(cf);
    out.push(await probe('QCZ website', location.origin + '/favicon.svg', { timeout: 15000 }));
    out.push(await probe('QCZ server (health)', apiRoot + '/health'));
    out.push(await probe('QCZ server (data)', API_BASE + '/meta'));
    const loc = (cf.text.match(/loc=(\w+)/) || [])[1]; const colo = (cf.text.match(/colo=(\w+)/) || [])[1];
    const c = navigator.connection || {};
    setExtra([`Time: ${new Date().toLocaleString()}`, loc ? `Country seen: ${loc}${colo ? ` · via ${colo}` : ''}` : '', c.effectiveType ? `Connection: ${c.effectiveType}${c.downlink ? `, ~${c.downlink} Mbps` : ''}` : '', `Page: ${location.origin}`, `Server: ${apiRoot}`].filter(Boolean).join('\n'));
    setRows(out); setBusy(false);
  }
  const report = rows ? [...rows.map((r) => `${r.ok ? 'OK  ' : 'FAIL'} ${r.label}: ${r.note} (${r.ms} ms)`), extra].join('\n') : '';
  return (
    <div className="container narrow">
      <div className="card">
        <h2>Test my connection</h2>
        <p className="muted">If Quick Connect Zambia will not open or says it cannot reach the server, press the button and send the result to us on WhatsApp. It takes under a minute. Please note which network you are on (MTN, Airtel or Zamtel).</p>
        <button className="btn btn-lg" onClick={run} disabled={busy}>{busy ? 'Testing…' : 'Start test'}</button>
        {rows && (
          <>
            <div className="rows" style={{ marginTop: 14 }}>
              {rows.map((r) => <div key={r.label} className="town-row"><strong>{r.label}</strong><span className={`pill ${r.ok ? 'pill-ok' : ''}`}>{r.ok ? 'OK' : 'Failed'}</span><small className="muted">{r.note} · {r.ms} ms</small></div>)}
            </div>
            <pre className="muted" style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{extra}</pre>
            <a className="btn btn-wa" href={`https://wa.me/260976392848?text=${encodeURIComponent('QCZ connection test\n' + report)}`} target="_blank" rel="noreferrer">Send result on WhatsApp</a>
          </>
        )}
      </div>
    </div>
  );
}
