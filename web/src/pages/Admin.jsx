import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, waLink, money, slotName } from '../api.js';
import { PhotoInput, Stars } from '../components.jsx';
import { Attention, Performance, Money, Treasury, PaySettings, FaqEditor } from './AdminPanels.jsx';

const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const when = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const provName = (p) => p?.businessName || p?.fullName || '';
const suspended = (p) => p.suspendedUntil && new Date(p.suspendedUntil) > new Date();

function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={`modal${wide ? ' wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="admin-head"><h3>{title}</h3><button className="btn btn-light btn-sm" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}

// WhatsApp welcome message sent after ID approval, with this provider's live rates from Service lines & rates
function WelcomeButton({ p, meta }) {
  const line = meta.categories.find((c) => c.id === p.category);
  if (!line) return null;
  const unit = { seat: 'per seat', worker: 'per worker' }[line.unit] || 'per lead';
  const plans = (line.plans || []).filter((x) => x.online !== false && (!x.scope?.length || x.scope.some((s) => (p.services || []).includes(s))));
  const msg = `Welcome to Quick Connect Zambia, ${p.fullName.split(' ')[0]}! Your ID check is approved and you are now verified.\n\nYour rates for ${line.name}: ${money(line.leadPrice)} ${unit} for each confirmed client lead (minimum wallet top-up ${money(line.walletMin)}).${plans.length ? `\nMonthly packages: ${plans.map((x) => `${x.name} ${money(x.price)}${x.leads ? ` (${x.leads} leads)` : ''}`).join(', ')}.` : ''}\n\nWallet balances and bundle leads never expire. To top up, go to qczambia.web.app/#wallet. QCZ takes no commission from your job earnings.`;
  return <a className="btn btn-sm btn-wa" target="_blank" rel="noreferrer" href={`${waLink(p.phone)}?text=${encodeURIComponent(msg)}`}>Send welcome message with rates</a>;
}

// ---------- provider: wallet, strikes, KYC
function ProviderModal({ provider, meta, token, onClose, onChanged }) {
  const [p, setP] = useState(provider);
  const [kyc, setKyc] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [newWork, setNewWork] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [m, setM] = useState(''); const [l, setL] = useState(''); const [note, setNote] = useState(''); const [cash, setCash] = useState(false);
  const [sNote, setSNote] = useState('');
  const [viaUssd, setViaUssd] = useState(false);
  const [up, setUp] = useState({ nrcFront: '', nrcBack: '', selfie: '', proof: [] });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const loadKyc = useCallback(() => api.kyc(token, p._id).then(setKyc).catch((e) => setErr(e.message)), [token, p._id]);
  const loadLedger = useCallback(() => api.providerPayments(token, p._id).then(setLedger).catch(() => {}), [token, p._id]);
  const loadPhotos = useCallback(() => api.providerPhotos(token, p._id).then(setPhotos).catch(() => {}), [token, p._id]);
  useEffect(() => { loadKyc(); loadLedger(); loadPhotos(); }, [loadKyc, loadLedger, loadPhotos]);

  const [info, setInfo] = useState('');
  const run = async (fn) => { setBusy(true); setErr(''); setInfo(''); try { const r = await fn(); if (r?.pending) setInfo(r.message); if (r && r._id) { setP((o) => ({ ...o, ...r })); onChanged(r); } await loadLedger(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const slot = (s) => kyc?.filter((f) => f.slot === s) || [];
  const del = (id) => window.confirm('Delete this document?') && run(async () => { await api.delKyc(token, id); await loadKyc(); });
  const upload = () => run(async () => { await api.uploadKyc(token, p._id, up); setUp({ nrcFront: '', nrcBack: '', selfie: '', proof: [] }); await loadKyc(); });
  const Img = ({ f }) => <div className="kyc-img"><a href={f.dataUrl} target="_blank" rel="noreferrer">{f.dataUrl.startsWith('data:application/pdf') ? <span className="pdf-tile">PDF</span> : <img src={f.dataUrl} alt={slotName[f.slot] || f.slot} />}</a><button className="link-danger" onClick={() => del(f.id)}>Delete</button></div>;
  const logs = [...(p.strikeLog || [])].reverse();

  return (
    <Modal title={`${provName(p)}`} onClose={onClose} wide>
      <p className="muted">{p.code ? <b>{p.code} · </b> : null}{p.fullName} · {p.phone} · MoMo: {p.momoNumber ? `${p.momoNetwork} ${p.momoNumber}` : 'none'} · Guarantor: {p.guarantorName ? `${p.guarantorName} ${p.guarantorPhone || ''}` : 'none'} · 3-Strike policy {p.acceptedStrikePolicy ? 'accepted' : 'not accepted'}</p>

      <h4>ID verification (staff only)</h4>
      <p className="hint">Check that the face on the selfie matches the NRC and that the Mobile Money name matches the NRC name.</p>
      <div className="kyc-compare">
        <div><b>NRC front</b>{slot('nrcFront').map((f) => <Img key={f.id} f={f} />)}{!slot('nrcFront').length && <em>Missing</em>}</div>
        <div><b>NRC back</b>{slot('nrcBack').map((f) => <Img key={f.id} f={f} />)}{!slot('nrcBack').length && <em>Missing</em>}</div>
        <div><b>Selfie with NRC</b>{slot('selfie').map((f) => <Img key={f.id} f={f} />)}{!slot('selfie').length && <em>Missing</em>}</div>
      </div>
      <div><b>Proof of skill or assets</b><div className="kyc-compare">{slot('proof').map((f) => <Img key={f.id} f={f} />)}{!slot('proof').length && <em>None uploaded</em>}</div></div>
      <details><summary>Upload or replace documents for this provider</summary>
        <div className="kyc-grid">
          <PhotoInput label="NRC front" value={up.nrcFront} onChange={(v) => setUp({ ...up, nrcFront: v })} />
          <PhotoInput label="NRC back" value={up.nrcBack} onChange={(v) => setUp({ ...up, nrcBack: v })} />
          <PhotoInput label="Selfie with NRC" value={up.selfie} onChange={(v) => setUp({ ...up, selfie: v })} />
        </div>
        <PhotoInput label="Proof (up to 3)" multiple value={up.proof} onChange={(v) => setUp({ ...up, proof: v })} />
        <button className="btn btn-sm" disabled={busy} onClick={upload}>Save documents</button>
      </details>

      <h4>Work photos (shown publicly once approved)</h4>
      {p.ratingCount > 0 && <p><Stars avg={Math.round((p.ratingSum / p.ratingCount) * 10) / 10} count={p.ratingCount} /> <span className="hint">{p.ratingCount < 3 ? 'Shown to the public from 3 ratings.' : 'Shown on the public directory.'}</span></p>}
      <div className="photo-admin">
        {photos.map((f) => (
          <div key={f.id} className={`kyc-img${f.approved ? '' : ' hidden-photo'}`}>
            <a href={f.dataUrl} target="_blank" rel="noreferrer"><img src={f.dataUrl} alt="Work" /></a>
            <span className={`pill ${f.approved ? 'pill-ok' : 'pill-warn'}`}>{f.approved ? 'Public' : 'Waiting'}</span>
            <button className="link-btn" onClick={() => run(async () => { await api.patchPhoto(token, f.id, !f.approved); await loadPhotos(); })}>{f.approved ? 'Hide' : 'Approve'}</button>
            <button className="link-danger" onClick={() => window.confirm('Delete this photo?') && run(async () => { await api.delPhoto(token, f.id); await loadPhotos(); })}>Delete</button>
          </div>
        ))}
        {!photos.length && <em>No work photos.</em>}
      </div>
      <details><summary>Add work photos for this provider</summary>
        <PhotoInput label="Up to 4 photos" multiple max={4} value={newWork} onChange={setNewWork} />
        <button className="btn btn-sm" disabled={busy || !newWork.length} onClick={() => run(async () => { await api.addPhotos(token, p._id, newWork); setNewWork([]); await loadPhotos(); })}>Save photos (public straight away)</button>
      </details>

      <h4>Verification and status</h4>
      {p.status === 'verified' && <WelcomeButton p={p} meta={meta} />}
      <div className="row-actions">
        <select className={`status s-${p.status}`} value={p.status} onChange={(e) => run(() => api.patchProvider(token, p._id, { status: e.target.value }))}>
          {meta.providerStatuses.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={p.active !== false} onChange={(e) => run(() => api.patchProvider(token, p._id, { active: e.target.checked }))} /><span>Active (receives leads)</span></label>
      </div>

      <h4>Wallet</h4>
      <p><strong>{money(p.walletBalance)}</strong> balance · <strong>{p.bundleLeads || 0}</strong> bundle leads {p.walletBalance <= 0 && !p.bundleLeads && <span className="pill pill-warn">Paused (K0)</span>}</p>
      <div className="row3">
        <input type="number" step="1" placeholder="Add / remove K (e.g. 50 or -20)" value={m} onChange={(e) => setM(e.target.value)} />
        <input type="number" step="1" placeholder="Leads (+/-)" value={l} onChange={(e) => setL(e.target.value)} />
        <input placeholder="Note (e.g. MoMo ref)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <label className="check"><input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} /><span>This is money QCZ received from the provider (counts as a top-up)</span></label>
      {cash && <label className="check"><input type="checkbox" checked={viaUssd} onChange={(e) => setViaUssd(e.target.checked)} /><span>Received by USSD / mobile money (put the transaction ID in the note)</span></label>}
      {!cash && <p className="hint">Free credit or a deduction is not money received, so a reason is needed and a second admin must approve it.</p>}
      {info && <p className="note">{info}</p>}
      <button className="btn btn-sm" disabled={busy} onClick={() => run(async () => { const r = await api.wallet(token, p._id, { money: Number(m || 0), leads: Number(l || 0), note, receivedCash: cash, method: cash && viaUssd ? 'ussd' : 'manual' }); setM(''); setL(''); setNote(''); setCash(false); return r; })}>Apply to wallet</button>

      <h4>3-Strike policy: {p.strikes || 0} of 3 {suspended(p) && <span className="pill pill-warn">Suspended until {fmtDate(p.suspendedUntil)}</span>}</h4>
      <div className="row2">
        <input placeholder="Reason / note" value={sNote} onChange={(e) => setSNote(e.target.value)} />
        <div className="row-actions">
          <button className="btn btn-sm" disabled={busy || p.strikes >= 3} onClick={() => window.confirm(p.strikes === 2 ? 'A third strike delists this provider permanently and forfeits the wallet. Continue?' : 'Add a strike?') && run(async () => { const r = await api.strike(token, p._id, { action: 'add', note: sNote }); setSNote(''); return r; })}>Add strike</button>
          <button className="btn btn-sm btn-light" disabled={busy || !p.strikes} onClick={() => run(async () => { const r = await api.strike(token, p._id, { action: 'remove', note: sNote }); setSNote(''); return r; })}>Remove strike</button>
        </div>
      </div>
      {logs.length > 0 && <ul className="ledger">{logs.map((s, i) => <li key={i}><span>{fmtDate(s.at)}</span><span>{s.action}{s.note ? `: ${s.note}` : ''}</span></li>)}</ul>}
      <small>1st strike: warning. 2nd: 7-day suspension. 3rd: permanent delisting and wallet forfeited.</small>

      {err && <p className="error">{err}</p>}
      <div className="row-actions"><button className="link-danger" onClick={() => { if (window.confirm(`Permanently remove ${provName(p)} and their ID documents? This cannot be undone. To keep a record, set the status to delisted instead.`)) run(async () => { await api.delProvider(token, p._id); onClose(); }); }}>Remove provider permanently</button></div>
      <h4>Payment history</h4>
      {!ledger.length && <p className="muted">Nothing yet.</p>}
      <ul className="ledger">{ledger.map((x) => <li key={x._id}><span>{fmtDate(x.createdAt)}</span><span>{x.kind}{x.note ? `: ${x.note}` : ''}</span><strong>{x.amount ? money(x.amount) : ''}{x.walletDelta ? ` ${x.walletDelta > 0 ? '+' : ''}${money(x.walletDelta)}` : ''}{x.leadsDelta ? ` ${x.leadsDelta > 0 ? '+' : ''}${x.leadsDelta} leads` : ''}</strong></li>)}</ul>
    </Modal>
  );
}

// ---------- provider: create / edit
function ProviderEditor({ provider, meta, token, onClose, onSaved }) {
  const editing = !!provider;
  const [f, setF] = useState(() => ({ category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', momoNetwork: '', guarantorName: '', guarantorPhone: '', acceptedStrikePolicy: false, status: 'pending', ...(provider || {}) }));
  const [errors, setErrors] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const line = meta.categories.find((c) => c.id === f.category);
  const toggle = (s) => setF({ ...f, services: f.services.includes(s) ? f.services.filter((x) => x !== s) : [...f.services, s] });
  async function save(e) {
    e.preventDefault(); setBusy(true); setErrors({});
    try {
      const body = { ...f, experienceYears: f.experienceYears || undefined };
      const r = editing ? await api.updateProvider(token, provider._id, body) : await api.createProviderAdmin(token, body);
      onSaved(r); onClose();
    } catch (er) { setErrors(er.errors || { form: er.message }); } finally { setBusy(false); }
  }
  const E = ({ k }) => (errors[k] ? <span className="error">{errors[k]}</span> : null);
  return (
    <Modal title={editing ? `Edit ${provName(provider)}` : 'Add a provider'} onClose={onClose}>
      <form className="modal-form" onSubmit={save}>
        {errors.form && <p className="error">{errors.form}</p>}
        <label>Service line<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, services: [] })}><option value="">Choose…</option>{meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><E k="category" /></label>
        {line && <div className="checks">{line.subServices.map((s) => <label key={s.name} className="check"><input type="checkbox" checked={f.services.includes(s.name)} onChange={() => toggle(s.name)} /><span>{s.name}</span></label>)}</div>}
        <E k="services" />
        <label>Full name<input value={f.fullName} onChange={set('fullName')} /><E k="fullName" /></label>
        <label>Business name<input value={f.businessName || ''} onChange={set('businessName')} /></label>
        <label>Phone (WhatsApp)<input value={f.phone} onChange={set('phone')} /><E k="phone" /></label>
        <label>Alt phone<input value={f.altPhone || ''} onChange={set('altPhone')} /><E k="altPhone" /></label>
        <label>Town<select value={f.city} onChange={set('city')}><option value="">Choose…</option>{meta.towns.map((t) => <option key={t._id}>{t.name}</option>)}</select><E k="city" /></label>
        <label>Area<input value={f.area} onChange={set('area')} /><E k="area" /></label>
        <label>NRC number *<input value={f.nrc || ''} onChange={set('nrc')} /><E k="nrc" /></label>
        <label>Years of experience<input type="number" min="0" value={f.experienceYears || ''} onChange={set('experienceYears')} /></label>
        <label>Mobile Money network<select value={f.momoNetwork || ''} onChange={set('momoNetwork')}><option value="">None</option>{meta.momoNetworks.map((n) => <option key={n}>{n}</option>)}</select><E k="momoNetwork" /></label>
        <label>Mobile Money number<input value={f.momoNumber || ''} onChange={set('momoNumber')} /><E k="momoNumber" /></label>
        <label>Guarantor name<input value={f.guarantorName || ''} onChange={set('guarantorName')} /></label>
        <label>Guarantor phone<input value={f.guarantorPhone || ''} onChange={set('guarantorPhone')} /><E k="guarantorPhone" /></label>
        <label>Rates / details<textarea rows={2} value={f.details || ''} onChange={set('details')} /></label>
        {!editing && <label>Status<select value={f.status} onChange={set('status')}>{meta.providerStatuses.map((s) => <option key={s}>{s}</option>)}</select></label>}
        <label className="check"><input type="checkbox" checked={!!f.acceptedStrikePolicy} onChange={(e) => setF({ ...f, acceptedStrikePolicy: e.target.checked })} /><span>3-Strike policy accepted</span></label>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save provider'}</button>
        {!editing && <small>After saving, open the provider to upload their ID documents.</small>}
      </form>
    </Modal>
  );
}

// ---------- service lines
function PlansEditor({ line, token, onSaved }) {
  const [plans, setPlans] = useState(line.plans || []);
  const [err, setErr] = useState('');
  const upd = (i, k, v) => setPlans(plans.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const save = async () => { try { setErr(''); onSaved(await api.patchLine(token, line._id, { plans })); } catch (e) { setErr(e.message); } };
  return (
    <div>
      <b>Bundles</b>
      {plans.map((p, i) => (
        <div key={p.key + i} className="row4">
          <input value={p.name} onChange={(e) => upd(i, 'name', e.target.value)} placeholder="Name" />
          <input type="number" value={p.price} onChange={(e) => upd(i, 'price', e.target.value)} placeholder="Price K" />
          <input type="number" value={p.leads} onChange={(e) => upd(i, 'leads', e.target.value)} placeholder="Leads" />
          <button className="link-danger" onClick={() => setPlans(plans.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div className="row-actions">
        <button className="btn btn-sm btn-light" onClick={() => setPlans([...plans, { key: '', name: '', price: 0, leads: 0, scope: [], online: true }])}>Add bundle</button>
        <button className="btn btn-sm" onClick={save}>Save bundles</button>
      </div>
      {err && <span className="error">{err}</span>}
    </div>
  );
}

function QuickTasksEditor({ line, go, token }) {
  const [t, setT] = useState([...(line.quickTasks || []), '', '', ''].slice(0, 3));
  return (
    <div>
      <b>Quick-select tasks (up to 3)</b>
      <p className="hint">Clients tick these on the request form. A client can also choose "Other" and describe the job.</p>
      {t.map((x, i) => <input key={i} placeholder={`Quick task ${i + 1}`} value={x} maxLength={90} onChange={(e) => setT(t.map((y, k) => (k === i ? e.target.value : y)))} />)}
      <button className="btn btn-sm" onClick={() => go(() => api.patchLine(token, line._id, { quickTasks: t.map((x) => x.trim()).filter(Boolean) }))}>Save quick tasks</button>
    </div>
  );
}

function LineCard({ line, token, onSaved, onErr, canEdit }) {
  const [v, setV] = useState({ leadPrice: line.leadPrice, walletMin: line.walletMin, unit: line.unit });
  const [sub, setSub] = useState({ name: '', hint: '' });
  const [open, setOpen] = useState(false);
  const go = async (fn) => { try { onErr(''); onSaved(await fn()); } catch (e) { onErr(e.message); } };
  return (
    <article className="card line-card">
      <div className="admin-head"><h3>{line.icon} {line.name} {!line.active && <span className="pill">Hidden</span>}</h3><button className="btn btn-light btn-sm" onClick={() => setOpen(!open)}>{open ? 'Hide details' : 'Edit'}</button></div>
      {!canEdit && <p className="hint">Only an Admin can change prices.</p>}
      <fieldset disabled={!canEdit} className="plain">
      <div className="row3">
        <label>Lead price (K)<input type="number" min="0" value={v.leadPrice} onChange={(e) => setV({ ...v, leadPrice: e.target.value })} /></label>
        <label>Min wallet top-up (K)<input type="number" min="0" value={v.walletMin} onChange={(e) => setV({ ...v, walletMin: e.target.value })} /></label>
        <label>Charged<select value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })}><option value="lead">per lead</option><option value="seat">per seat</option><option value="worker">per worker</option></select></label>
      </div>
      <div className="row-actions">
        <button className="btn btn-sm" onClick={() => go(() => api.patchLine(token, line._id, v))}>Save rates</button>
        <button className="btn btn-sm btn-light" onClick={() => go(() => api.patchLine(token, line._id, { active: !line.active }))}>{line.active ? 'Hide from public' : 'Show to public'}</button>
      </div>
      </fieldset>
      {open && canEdit && (
        <>
          <PlansEditor line={line} token={token} onSaved={onSaved} />
          <QuickTasksEditor line={line} go={go} token={token} />
          <b>Sub-services</b>
          <ol className="subs">
            {line.subServices.map((s) => (
              <li key={s._id}><span className={s.active === false ? 'off' : ''}>{s.name}{s.hint ? <small> {s.hint}</small> : null}{s.guide ? <small> · guide: {s.guide}</small> : null}</span>
                <button className="link-btn" onClick={() => go(() => api.patchSub(token, line._id, s._id, { active: s.active === false }))}>{s.active === false ? 'Show' : 'Hide'}</button>
                <button className="link-btn" onClick={() => { const g = window.prompt('Customer price guide shown to clients for this service. Leave empty to hide it. Example: Typically K150 to K400', s.guide || ''); if (g !== null) go(() => api.patchSub(token, line._id, s._id, { guide: g })); }}>{s.guide ? 'Edit price guide' : 'Add price guide'}</button>
                <button className="link-btn" onClick={() => { const n = window.prompt('Rename sub-service', s.name); if (n && n.trim()) go(() => api.patchSub(token, line._id, s._id, { name: n })); }}>Rename</button>
              </li>
            ))}
          </ol>
          <div className="row2"><input placeholder="New sub-service name" value={sub.name} onChange={(e) => setSub({ ...sub, name: e.target.value })} /><input placeholder="Hint (optional)" value={sub.hint} onChange={(e) => setSub({ ...sub, hint: e.target.value })} /></div>
          <button className="btn btn-sm" disabled={!sub.name.trim()} onClick={() => go(async () => { const r = await api.addSub(token, line._id, sub); setSub({ name: '', hint: '' }); return r; })}>Add sub-service</button>
        </>
      )}
    </article>
  );
}

function LinesTab({ token, reloadMeta, canEdit }) {
  const [lines, setLines] = useState([]); const [err, setErr] = useState('');
  const [nl, setNl] = useState({ name: '', icon: '', leadPrice: '', walletMin: '' });
  const load = useCallback(() => api.lines(token).then(setLines).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  const saved = (doc) => { setLines((ls) => ls.map((l) => (l._id === doc._id ? doc : l))); reloadMeta(); };
  async function add(e) {
    e.preventDefault();
    try { setErr(''); const d = await api.createLine(token, nl); setLines([...lines, d]); setNl({ name: '', icon: '', leadPrice: '', walletMin: '' }); reloadMeta(); } catch (e2) { setErr(e2.message); }
  }
  return (
    <div>
      {err && <p className="error">{err}</p>}
      {canEdit && <form className="card row4" onSubmit={add}>
        <input placeholder="New service line name" value={nl.name} onChange={(e) => setNl({ ...nl, name: e.target.value })} />
        <input placeholder="Icon (emoji)" value={nl.icon} onChange={(e) => setNl({ ...nl, icon: e.target.value })} />
        <input type="number" placeholder="Lead price K" value={nl.leadPrice} onChange={(e) => setNl({ ...nl, leadPrice: e.target.value })} />
        <button className="btn btn-sm" disabled={!nl.name.trim()}>+ Add service line</button>
      </form>}
      <div className="lines-grid">{lines.map((l) => <LineCard key={l._id} line={l} token={token} onSaved={saved} onErr={setErr} canEdit={canEdit} />)}</div>
    </div>
  );
}

// ---------- towns
function TownsTab({ token, reloadMeta, canEdit }) {
  const [towns, setTowns] = useState([]); const [err, setErr] = useState(''); const [name, setName] = useState('');
  const load = useCallback(() => api.towns(token).then(setTowns).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  const upd = async (t, body) => { try { setErr(''); const d = await api.patchTown(token, t._id, body); setTowns((ts) => ts.map((x) => (x._id === d._id ? d : x))); reloadMeta(); } catch (e) { setErr(e.message); } };
  const remove = async (t) => { if (!window.confirm(`Delete ${t.name}? This cannot be undone.`)) return; try { setErr(''); await api.delTown(token, t._id); setTowns((ts) => ts.filter((x) => x._id !== t._id)); reloadMeta(); } catch (e) { setErr(e.message); } };
  async function add(e) { e.preventDefault(); try { setErr(''); const d = await api.addTown(token, { name }); setTowns([...towns, d]); setName(''); reloadMeta(); } catch (e2) { setErr(e2.message); } }
  return (
    <div className="card">
      {err && <p className="error">{err}</p>}
      <p className="muted">Active towns take client requests. Coming Soon towns let providers register and upload ID early, but clients cannot request there yet. Hidden towns disappear from the whole public site. Local areas show as suggestions in the forms.</p>
      {!canEdit && <p className="hint">Only an Admin can change towns.</p>}
      <fieldset disabled={!canEdit} className="plain">
      <div className="rows">
        {towns.map((t) => (
          <div key={t._id} className={`town-card${t.hidden ? ' is-hidden' : ''}`}>
            <div className="town-row">
              <strong>{t.name}{t.hidden ? ' (hidden)' : ''}</strong>
              <select className={`status ${t.status === 'active' ? 's-matched' : 's-new'}`} value={t.status} onChange={(e) => upd(t, { status: e.target.value })}>
                <option value="active">Active</option><option value="coming_soon">Coming Soon</option>
              </select>
              <label>Boarding min K<input type="number" min="0" defaultValue={t.boardingMin ?? ''} onBlur={(e) => String(t.boardingMin ?? '') !== e.target.value && upd(t, { boardingMin: e.target.value })} /></label>
              <label>max K<input type="number" min="0" defaultValue={t.boardingMax ?? ''} onBlur={(e) => String(t.boardingMax ?? '') !== e.target.value && upd(t, { boardingMax: e.target.value })} /></label>
            </div>
            <label className="areas">Local areas / compounds (one per line)
              <textarea rows={2} defaultValue={(t.areas || []).join('\n')} onBlur={(e) => { const v = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); if (v.join('|') !== (t.areas || []).join('|')) upd(t, { areas: v }); }} />
            </label>
            <div className="row-actions">
              <button className="btn btn-sm btn-light" onClick={() => upd(t, { hidden: !t.hidden })}>{t.hidden ? 'Show town' : 'Hide town'}</button>
              <button className="link-danger" onClick={() => remove(t)}>Delete (unused towns only)</button>
            </div>
          </div>
        ))}
      </div>
      <form className="row2" onSubmit={add}><input placeholder="Add a town" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-sm" disabled={!name.trim()}>+ Add town</button></form>
      </fieldset>
    </div>
  );
}

// ---------- team logins
const ROLE_NAMES = { superadmin: 'Super Admin', admin: 'Admin', manager: 'Operations Manager', dispatcher: 'Staff / Dispatcher' };
function TeamTab({ token, me }) {
  const [list, setList] = useState([]); const [err, setErr] = useState('');
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'dispatcher' }); const [errs, setErrs] = useState({});
  const load = useCallback(() => api.staff(token).then(setList).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  const iAmSuper = me?.role === 'superadmin';
  const superExists = list.some((x) => x.role === 'superadmin' && x.active);
  // Super Admin manages every login. An Admin manages Operations Managers and Staff (and everything until a Super Admin exists).
  const canManage = (role) => iAmSuper || ['manager', 'dispatcher'].includes(role) || !superExists;
  const levels = Object.entries(ROLE_NAMES).filter(([k]) => canManage(k));
  const isMe = (s) => s.email && me?.email && s.email === me.email;
  const upd = async (s, body) => { try { setErr(''); const d = await api.patchStaff(token, s._id, body); setList((l) => l.map((x) => (x._id === d._id ? d : x))); } catch (e) { setErr(e.message); } };
  const remove = async (s) => {
    if (!window.confirm(`Delete the login for ${s.name} (${s.email})? This cannot be undone. Their past activity stays in the log. To keep the login but block it, use "Switch off" instead.`)) return;
    try { setErr(''); await api.deleteStaff(token, s._id); setList((l) => l.filter((x) => x._id !== s._id)); } catch (e) { setErr(e.message); }
  };
  async function add(e) {
    e.preventDefault(); setErrs({}); setErr('');
    try { const d = await api.addStaff(token, f); setList([...list, d]); setF({ name: '', email: '', password: '', role: 'dispatcher' }); } catch (e2) { setErrs(e2.errors || {}); setErr(e2.errors ? '' : e2.message); }
  }
  return (
    <div>
      {err && <p className="error">{err}</p>}
      <div className="card">
        <p className="muted"><b>Super Admin</b>: the owner level. Creates, edits, switches off and deletes every login (Admins, Operations Managers and Staff), and cannot be changed by an Admin. <b>Admin</b>: runs daily operations, prices, towns, money totals and payment settings, and manages Operations Managers and Staff logins. <b>Operations Manager</b>: ID checks, strikes, wallet top-ups, K5 credits, banner; cannot change prices or logins. <b>Staff / Dispatcher</b>: view requests, update status, match jobs; no prices, wallets, ID photos or company money.</p>
        <div className="rows">
          {list.map((s) => {
            const mine = canManage(s.role) && !isMe(s);
            return (
              <div key={s._id} className="town-row team-row">
                <strong>{s.name}<small className="muted"> {s.email}{isMe(s) ? ' (you)' : ''}</small></strong>
                {mine ? <select value={s.role} onChange={(e) => upd(s, { role: e.target.value })}>{levels.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> : <span className="pill">{ROLE_NAMES[s.role] || s.role}</span>}
                <span className={`pill ${s.active ? 'pill-ok' : ''}`}>{s.active ? 'Active' : 'Switched off'}</span>
                <div className="row-actions">
                  {(mine || isMe(s)) && <button className="link-danger" onClick={async () => { try { const r = await api.resetLink(token, s._id); window.prompt(`Copy this one-time link and send it to ${s.name} (works once, valid ${r.minutes} minutes):`, r.url); } catch (e) { setErr(e.message); } }}>Reset link</button>}
                  {(mine || isMe(s)) && <button className="btn btn-sm btn-light" onClick={() => { const p = window.prompt(`New password for ${s.name} (at least 8 characters)`); if (p) upd(s, { password: p }); }}>Reset password</button>}
                  {mine && <button className="link-danger" onClick={() => upd(s, { active: !s.active })}>{s.active ? 'Switch off' : 'Switch on'}</button>}
                  {mine && <button className="link-danger" onClick={() => remove(s)}>Delete</button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <form className="card modal-form" onSubmit={add}>
        <h4>Add a team member</h4>
        <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />{errs.name && <span className="error">{errs.name}</span>}</label>
        <label>Email (their login)<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />{errs.email && <span className="error">{errs.email}</span>}</label>
        <label>Temporary password<input type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />{errs.password && <span className="error">{errs.password}</span>}</label>
        <label>Access level<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{levels.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{errs.role && <span className="error">{errs.role}</span>}</label>
        <button className="btn">Add team member</button>
      </form>
    </div>
  );
}

// ---------- activity history
// Older log entries stored the raw request; show them in plain words
const rawLog = (r) => /^(POST|PATCH|PUT|DELETE) \//.test(r.target || '');
const friendlyAction = (r) => (rawLog(r) ? (r.target.startsWith('POST') ? 'Added or edited a service' : r.target.startsWith('DELETE') ? 'Deleted a service' : 'Edited a service line or its prices') : r.action);
const friendlyTarget = (r) => (r.target && !rawLog(r) ? ` · ${r.target}` : '');
function friendlyDetail(r) {
  if (!r.detail) return '';
  if (!rawLog(r)) return r.detail.length > 200 ? r.detail.slice(0, 200) + '…' : r.detail;
  try {
    const b = JSON.parse(r.detail); const bits = [];
    if (b.leadPrice !== undefined) bits.push(`lead price K${b.leadPrice}`);
    if (b.walletMin !== undefined) bits.push(`minimum top-up K${b.walletMin}`);
    if (Array.isArray(b.plans)) bits.push('rollover plans');
    if (Array.isArray(b.quickTasks)) bits.push('quick-select tasks');
    if (b.active !== undefined) bits.push(b.active ? 'shown to the public' : 'hidden from the public');
    if (b.guide !== undefined) bits.push('price guide');
    if (b.name) bits.push(`name "${b.name}"`);
    return bits.length ? 'Changed: ' + bits.join('; ') : '';
  } catch { return ''; }
}
function ActivityTab({ token }) {
  const [view, setView] = useState('activity');
  const [rows, setRows] = useState([]); const [staff, setStaff] = useState([]); const [who, setWho] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { api.staff(token).then(setStaff).catch(() => {}); }, [token]);
  useEffect(() => { if (view === 'activity') api.activity(token, who).then(setRows).catch((e) => setErr(e.message)); }, [token, who, view]);
  return (
    <div className="card">
      <div className="seg">{[['activity', 'Activity'], ['shifts', 'Staff shifts']].map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
      {view === 'shifts' ? <ShiftsView token={token} /> : (<>
        <div className="toolbar"><select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{staff.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></div>
        {err && <p className="error">{err}</p>}
        <ul className="ledger">{rows.map((r) => <li key={r._id}><span>{when(r.at)}</span><span><b>{r.staffName}</b> · {friendlyAction(r)}{friendlyTarget(r)}{friendlyDetail(r) ? ` · ${friendlyDetail(r)}` : ''}</span></li>)}</ul>
        {!rows.length && !err && <p className="muted">No activity yet.</p>}
      </>)}
    </div>
  );
}

// Who signed in and out, and when: a simple shift tracker
const hm = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dayName = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
function ShiftsView({ token }) {
  const [date, setDate] = useState(''); const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { setRows(null); api.shifts(token, date).then((r) => { setRows(r); setErr(''); }).catch((e) => setErr(e.message)); }, [token, date]);
  return (
    <div>
      <div className="toolbar"><input type="date" className="datepick" value={date} max={new Date(Date.now() + 2 * 36e5).toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />{date && <button className="link-btn" onClick={() => setDate('')}>Show latest</button>}</div>
      <p className="hint">Each line is one sign-in: the staff member's name, when they signed in, and when they signed out. A shift that was never signed out ends by itself after 12 hours.</p>
      {err && <p className="error">{err}</p>}
      {!rows && !err && <p className="muted">Loading…</p>}
      <ul className="ledger shifts">{(rows || []).map((x) => (
        <li key={x.id}>
          <span><b>{x.name}</b><small> · {ROLE_NAMES[x.role] || x.role}</small></span>
          <span>{dayName(x.loginAt)}: in <b>{hm(x.loginAt)}</b> · out <b>{x.logoutAt ? hm(x.logoutAt) : '…'}</b><small> · {dur(x.minutes)} · {x.how}</small></span>
        </li>
      ))}</ul>
      {rows && !rows.length && <p className="muted">No sign-ins {date ? 'on this day' : 'yet'}.</p>}
    </div>
  );
}

// ---------- homepage banner and downloads
function SettingsTab({ token, isAdmin }) {
  const [b, setB] = useState({ on: false, text: '' }); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { api.banner(token).then(setB).catch((e) => setErr(e.message)); }, [token]);
  const save = async () => { try { setErr(''); setB(await api.saveBanner(token, b)); setMsg('Saved. The public homepage now shows this.'); } catch (e) { setErr(e.message); } };
  const dl = async (what) => { try { setErr(''); setMsg(''); await api.download(token, what); setMsg('Download started. Check your Downloads folder.'); } catch (e) { setErr(e.message); } };
  return (
    <div>
      {err && <p className="error">{err}</p>}
      {msg && <p className="note">{msg}</p>}
      <div className="card modal-form">
        <h4>Homepage announcement banner</h4>
        <p className="muted">Shows on every public page, above the content. For promos, provider recruitment or notices.</p>
        <label className="check"><input type="checkbox" checked={b.on} onChange={(e) => { setB({ ...b, on: e.target.checked }); setMsg(''); }} /><span>Show the banner</span></label>
        <label>Message<textarea rows={2} maxLength={300} value={b.text} onChange={(e) => { setB({ ...b, text: e.target.value }); setMsg(''); }} placeholder="e.g. Plumbers wanted in Mazabuka: join free and get verified this week." /></label>
        <button className="btn btn-sm" onClick={save}>Save banner</button>{msg && <span className="muted"> {msg}</span>}
      </div>
      <div className="card">
        <h4>Download spreadsheets</h4>
        <p className="muted">CSV files open in Excel and Google Sheets. Use them as a backup copy of your records.</p>
        <div className="row-actions">
          <button className="btn btn-sm" onClick={() => dl('requests')}>Requests</button>
          <button className="btn btn-sm" onClick={() => dl('providers')}>Providers</button>
          {isAdmin && <button className="btn btn-sm" onClick={() => dl('payments')}>Money records</button>}
        </div>
        <p className="hint">Database backups: ask your host to turn on automatic daily backups (see the README). These downloads are an extra safety copy.</p>
      </div>
    </div>
  );
}

// ---------- main
export default function Admin({ meta, reloadMeta = () => {} }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('qcz_token') || '');
  const [me, setMe] = useState(() => { try { return JSON.parse(sessionStorage.getItem('qcz_me')) || null; } catch { return null; } });
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [tab, setTab] = useState('requests');
  const [view, setView] = useState('home'); // home | attention | money | manage | more
  const [moneyTab, setMoneyTab] = useState('ledger');
  const [notice, setNotice] = useState('');
  const [alertsHidden, setAlertsHidden] = useState(() => sessionStorage.getItem('qcz_alerts_hidden') === '1');
  const [attFilter, setAttFilter] = useState('all');
  const [requests, setRequests] = useState([]);
  const [providers, setProviders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [q, setQ] = useState(''); const [statusFilter, setStatusFilter] = useState(''); const [catFilter, setCatFilter] = useState(''); const [cityFilter, setCityFilter] = useState('');
  const [err, setErr] = useState('');
  const [matching, setMatching] = useState(null);
  const [provView, setProvView] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined closed, null new, object edit

  const load = useCallback(async () => {
    try {
      const [r, p, s] = await Promise.all([api.adminRequests(token), api.adminProviders(token), api.summary(token).catch((e) => { if (e.status === 401) throw e; return null; })]);
      setRequests(r); setProviders(p); setSummary(s); setErr('');
    } catch (e) { if (e.status === 401) { sessionStorage.removeItem('qcz_token'); sessionStorage.removeItem('qcz_me'); setToken(''); } setErr(e.message); }
  }, [token]);
  useEffect(() => { if (token) load(); }, [token, load]);
  useEffect(() => { if (!token) return undefined; const t = setInterval(load, 60000); return () => clearInterval(t); }, [token, load]);
  useEffect(() => { setStatusFilter(''); setQ(''); setCatFilter(''); }, [tab]);

  async function login(e) {
    e.preventDefault();
    try { const r = await api.login(email, pw); sessionStorage.setItem('qcz_token', r.token); sessionStorage.setItem('qcz_me', JSON.stringify(r.staff)); setToken(r.token); setMe(r.staff); setPw(''); setErr(''); } catch (e2) { setErr(e2.message); }
  }
  const guard = (fn) => async (...a) => { try { setErr(''); await fn(...a); } catch (e) { setErr(e.message); } };
  const patchReq = guard(async (row, body) => { const upd = await api.patchRequest(token, row._id, body); setRequests((rs) => rs.map((r) => (r._id === row._id ? { ...r, ...upd } : r))); });
  const doMatch = guard(async (row, providerId) => {
    try { await api.match(token, row._id, providerId, false); }
    catch (e) {
      if (!['CITY_MISMATCH', 'WALLET_EMPTY'].includes(e.code) || !window.confirm(`${e.message} Match anyway?`)) throw e;
      await api.match(token, row._id, providerId, true);
    }
    setMatching(null); await load();
  });
  const doRate = guard(async (row) => {
    const w = window.open('', '_blank'); // opened first so the browser allows it after the request
    try {
      const { token: t } = await api.ratingLink(token, row._id);
      const link = `${location.origin}/rate/${t}`;
      const text = `Hello ${row.fullName.split(' ')[0]}, thank you for using Quick Connect Zambia. How did ${provName(row.matchedProvider)} do for your ${row.service}? Please rate them (takes 10 seconds): ${link}`;
      if (w) w.location.href = `${waLink(row.phone)}?text=${encodeURIComponent(text)}`; else window.prompt('Send this message to the client:', text);
    } catch (e) { w?.close(); throw e; }
  });
  const doUnmatch = guard(async (row) => { if (!window.confirm('Unmatch this request? The provider is refunded the lead.')) return; await api.unmatch(token, row._id); await load(); });
  const feeLabel = money(meta.billing?.bookingFee ?? 5);
  const doComplete = guard(async (row) => { await api.complete(token, row._id); await load(); });
  const doRefund = guard(async (row) => {
    const reason = window.prompt(`Cash refund of ${feeLabel} to ${row.fullName}. Reason for the audit log (a second admin must approve):`, 'No provider found, client asked for a refund');
    if (!reason) return;
    const r = await api.refundRequest(token, row._id, reason); setNotice(r.message); await load();
  });
  const doUnmatched = guard(async (row) => {
    if (!window.confirm(`Close this request and give ${row.fullName} a ${feeLabel} credit? Use this only when no provider could be found.`)) return;
    const reason = window.prompt('No provider could be found. Reason (shown in the log):', 'No provider available');
    if (reason === null) return;
    await api.unmatched(token, row._id, reason); await load();
  });

  const catName = (id) => meta.categories.find((c) => c.id === id)?.name || id;
  const rows = tab === 'requests' ? requests : providers;
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) && (!catFilter || r.category === catFilter) && (!cityFilter || r.city === cityFilter) &&
      (!t || [r.code, r.fullName, r.businessName, r.phone, ...(r.quickTasks || []), r.city, r.area, r.service, r.description, ...(r.services || []), ...Object.values(r.details && typeof r.details === 'object' ? r.details : {})].join(' ').toLowerCase().includes(t)));
  }, [rows, q, statusFilter, catFilter, cityFilter]);

  const role = me?.role || 'dispatcher';
  const isAdmin = role === 'admin' || role === 'superadmin';
  const senior = isAdmin || role === 'manager';

  if (!token)
    return (
      <form className="card login" onSubmit={login}>
        <h2>Staff sign in</h2><p className="muted">Quick Connect Zambia team only. Use your own email and password.</p>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="username" autoFocus />
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoComplete="current-password" />
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign in</button>
        <p className="muted" style={{ marginTop: 10 }}>
          <button type="button" className="link-btn" onClick={async () => {
            if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Type your email above first, then press "Forgot password?".');
            try { const r = await api.forgot(email); setErr(''); window.alert(r.message); } catch (e2) { setErr(e2.message); }
          }}>Forgot password?</button>
        </p>
      </form>
    );

  const count = (list, s) => list.filter((r) => r.status === s).length;
  const jump = (t, status = '') => { setTab(t); setTimeout(() => setStatusFilter(status), 0); };
  const overdue = requests.filter((r) => r.overdue).length;
  const attention = [
    ['New requests', count(requests, 'new'), () => jump('requests', 'new')],
    [`Over ${meta.slaMinutes} min unmatched`, overdue, () => jump('requests', 'new')],
    ['KYC to review', count(providers, 'pending'), () => jump('providers', 'pending')],
  ];
  const revenue = [
    ['Booking fees', money(summary?.bookingFees)], ['Provider top-ups', money(summary?.providerTopups)],
    ['Provider wallets held', money(summary?.walletBalances)], ['Client credits owed', money(summary?.creditsOutstanding)],
  ];
  const eligible = (r) => providers.filter((p) => p.status === 'verified' && p.active !== false && !suspended(p) && p.category === r.category && p.services.includes(r.service));
  const filtersOn = q || statusFilter || catFilter || cityFilter;
  const clearFilters = () => { setQ(''); setStatusFilter(''); setCatFilter(''); setCityFilter(''); };
  const shareMsg = (r, p) => `Hello ${r.fullName.split(' ')[0]}, Quick Connect Zambia has matched you with ${provName(p)} for ${r.service}. Call or WhatsApp them on ${p.phone}. QCZ is a connector only: you agree the job and pay the provider directly.`;
  const detailText = (r) => Object.entries(r.details && typeof r.details === 'object' ? r.details : {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' · ');

  const RequestRow = ({ r }) => (
    <article className={`row-card${r.overdue ? ' overdue' : ''}`}>
      <div className="rc-col rc-who">
        <strong>{r.fullName}</strong>
        {r.code && <span className="pill">{r.code}</span>}
        <a href={waLink(r.phone)} target="_blank" rel="noreferrer">{r.phone}</a>
        <span className="rc-sub">{r.city}{r.area ? `, ${r.area}` : ''}{r.landmark ? `, ${r.landmark}` : ''}</span>
        <span className="rc-time">{when(r.createdAt)}</span>
        {r.overdue && <span className="pill pill-warn">Over {meta.slaMinutes} min</span>}
      </div>
      <div className="rc-col rc-what">
        <div className="rc-tags"><span className="tag">{catName(r.category)}</span><strong>{r.service}{r.quantity > 1 ? ` ×${r.quantity}` : ''}</strong></div>
        {!!r.quickTasks?.length && <div className="chips">{r.quickTasks.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
        {detailText(r) && <p>{detailText(r)}</p>}
        {r.description && <p>{r.description}</p>}
        <span className="rc-sub">{r.bookingStatus === 'waived' ? 'Booking: fee waived' : r.bookingStatus === 'refunded' ? 'Booking: cash refunded' : r.bookingStatus === 'credit' ? 'Booking: paid with credit' : r.bookingStatus === 'paid' ? `Booking: ${money(r.bookingFee)} paid` : `Booking: ${r.bookingStatus || ''}`}</span>
        {r.creditIssued && <span className="pill pill-ok">{money(r.creditIssued)} credit issued</span>}
        {r.unmatchedReason && <span className="rc-sub">Unmatched: {r.unmatchedReason}</span>}
      </div>
      <div className="rc-col rc-act">
        {r.status === 'matched' ? (
          <>
            <span className="status s-matched">Matched</span>
            <strong>{provName(r.matchedProvider)}</strong>
            {r.matchedProvider && <a href={waLink(r.matchedProvider.phone)} target="_blank" rel="noreferrer">{r.matchedProvider.phone}</a>}
            <div className="row-actions">
              {r.matchedProvider && <a className="btn btn-sm btn-wa" target="_blank" rel="noreferrer" href={`${waLink(r.phone)}?text=${encodeURIComponent(shareMsg(r, r.matchedProvider))}`}>Send provider details</a>}
              <button className="btn btn-sm" onClick={() => doComplete(r)}>Mark completed</button>
              <button className="link-danger" onClick={() => doUnmatch(r)}>Unmatch</button>
            </div>
            {r.rating?.stars && <div><Stars avg={r.rating.stars} count={1} />{r.rating.stars <= 2 && !r.rating.followedUp && <span className="pill pill-low">Low rating: follow up</span>}</div>}
          </>
        ) : r.status === 'closed' ? (
          <>
            <span className="status s-closed">{r.matchedProvider ? 'Completed' : 'Closed'}</span>
            {r.matchedProvider && <strong>{provName(r.matchedProvider)}</strong>}
            {r.matchedProvider && (r.rating?.stars
              ? <div><Stars avg={r.rating.stars} count={1} />{!!r.rating.tags?.length && <span className="rc-sub"> {r.rating.tags.join(' · ')}</span>}{r.rating.stars <= 2 && (r.rating.followedUp ? <span className="pill">Followed up</span> : <><span className="pill pill-low">Low rating: follow up</span> <button className="link-btn" onClick={guard(async () => { await api.ratingFollowup(token, r._id); await load(); })}>Mark followed up</button></>)}{r.rating.comment && <p className="rc-sub">“{r.rating.comment}”</p>}</div>
              : <button className="btn btn-sm btn-wa" onClick={() => doRate(r)}>Send rating link (WhatsApp)</button>)}
          </>
        ) : r.status === 'awaiting_payment' ? <span className="status">Awaiting payment</span> : matching?.id === r._id ? (
          <div className="match-box">
            <select value={matching.providerId} onChange={(e) => setMatching({ id: r._id, providerId: e.target.value })}>
              <option value="">Choose provider…</option>
              {eligible(r).map((p) => <option key={p._id} value={p._id}>{provName(p)} · {p.city} · {money(p.walletBalance)}{p.bundleLeads ? ` + ${p.bundleLeads} leads` : ''}</option>)}
            </select>
            {!eligible(r).length && <small>No verified, active provider offers this service yet.</small>}
            <div className="row-actions">
              <button className="btn btn-sm" disabled={!matching.providerId} onClick={() => doMatch(r, matching.providerId)}>Confirm match</button>
              <button className="link-danger" onClick={() => setMatching(null)}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <div className="row-actions nowrap">
              <select className={`status s-${r.status}`} value={r.status} onChange={(e) => patchReq(r, { status: e.target.value })}>
                {['new', 'contacted'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button className="btn btn-sm" onClick={() => setMatching({ id: r._id, providerId: '' })}>Match to provider</button>
            </div>
            {senior && <div className="row-actions"><button className="link-danger" onClick={() => doUnmatched(r)}>No provider found (credit {feeLabel})</button><button className="link-danger" onClick={() => doRefund(r)}>Unmatched – Issue {feeLabel} Refund</button></div>}
          </>
        )}
      </div>
    </article>
  );

  const ProviderRow = ({ p }) => (
    <article className="row-card">
      <div className="rc-col rc-who">
        <strong>{provName(p)}</strong>
        {p.code && <span className="pill">{p.code}</span>}
        {p.businessName && <span className="rc-sub">{p.fullName}</span>}
        <a href={waLink(p.phone)} target="_blank" rel="noreferrer">{p.phone}</a>
        <span className="rc-sub">{p.area}, {p.city}</span>
        <span className="rc-time">Joined {fmtDate(p.createdAt)}</span>
      </div>
      <div className="rc-col rc-what">
        <span className="tag">{catName(p.category)}</span>
        <div className="chips">{(p.services || []).map((x) => <span key={x} className="chip">{x}</span>)}</div>
        <span className="rc-sub">Wallet {money(p.walletBalance)}{p.bundleLeads ? ` + ${p.bundleLeads} leads` : ''} · Strikes {p.strikes || 0}/3</span>
        {p.ratingCount > 0 && <span className="rc-sub"><Stars avg={Math.round((p.ratingSum / p.ratingCount) * 10) / 10} count={p.ratingCount} /></span>}
        {suspended(p) && <span className="pill pill-warn">Suspended until {fmtDate(p.suspendedUntil)}</span>}
        {p.active === false && <span className="pill">Inactive</span>}
      </div>
      <div className="rc-col rc-act">
        <span className={`status s-${p.status}`}>{p.status}</span>
        <div className="row-actions">
          {senior ? (<>
            <button className="btn btn-sm" onClick={() => setProvView(p)}>Review / wallet</button>
            <button className="btn btn-sm btn-light" onClick={() => setEditing(p)}>Edit</button>
          </>) : <span className="hint">View only</span>}
        </div>
      </div>
    </article>
  );

  const statuses = tab === 'requests' ? meta.statuses.filter((s) => s !== 'awaiting_payment') : meta.providerStatuses;
  const goManage = (t, status = '') => { setView('manage'); setTab(t); setTimeout(() => setStatusFilter(status), 0); };
  const actions = {
    openAttention: (f) => { setAttFilter(f); setView('attention'); },
    assign: (i) => { setView('manage'); setTab('requests'); setTimeout(() => { setStatusFilter(''); setQ(i.code || ''); setMatching({ id: i.id, providerId: '' }); }, 0); },
    reviewKyc: (id) => { const p = providers.find((x) => x._id === id); if (p) setProvView(p); else goManage('providers', 'pending'); },
  };
  const catLabel = (id) => catName(id);
  const MANAGE = [['requests', `Requests`, requests.length], ['providers', 'Providers', providers.length], ...(senior ? [['lines', 'Service lines & rates'], ['towns', 'Towns & regions']] : []), ...(isAdmin ? [['team', 'Team & staff']] : []), ...(senior ? [['faq', 'Q&A'], ['pay', 'Payment settings']] : [])];
  const signOut = async () => { try { await api.logout(token); } catch { /* still sign out locally */ } sessionStorage.removeItem('qcz_token'); sessionStorage.removeItem('qcz_me'); setToken(''); };
  const NAV = [['home', '🏠', 'Home'], ['attention', '🔔', 'Attention'], ...(senior ? [['money', '💰', 'Money']] : []), ['manage', '🗂️', 'Manage'], ['more', '⋯', 'More']];
  const attnCount = overdue + count(requests, 'new') + (senior ? count(providers, 'pending') : 0);

  return (
    <div className="admin">
      <div className="admin-head">
        <div><h2>Staff dashboard</h2><span className="muted">{me ? `${me.name} · ${ROLE_NAMES[me.role] || me.role}` : 'Requests, providers, rates and towns'}</span></div>
        <div className="row-actions"><button className="btn btn-light btn-sm" onClick={load}>Refresh</button></div>
      </div>
      {notice && <p className="note alerts-banner"><span>{notice}</span><button className="link-btn" onClick={() => setNotice('')}>Dismiss</button></p>}
      {err && view !== 'manage' && <p className="error">{err}</p>}

      {view === 'home' && (
        <>
          {meta.alertsConfigured === false && !alertsHidden && (
            <p className="note alerts-banner"><span><b>Alerts aren't set up yet.</b> Staff are not notified of new or overdue requests. Configure the alert settings on the server. Until then, check Needs Attention often.</span><button className="link-btn" onClick={() => { sessionStorage.setItem('qcz_alerts_hidden', '1'); setAlertsHidden(true); }}>Dismiss</button></p>
          )}
          {!meta.paymentsReady && <p className="note">Online payments are off. Booking fees and wallet top-ups cannot be collected until Flutterwave is configured.</p>}
          <section className="dash-sec"><h3>Needs attention</h3><Attention token={token} senior={senior} actions={actions} onChanged={load} /></section>
          <section className="dash-sec"><h3>Performance &amp; insights</h3><Performance token={token} senior={senior} catName={catLabel} /></section>
          {summary && senior && (
            <section className="dash-sec"><h3>Money</h3>
              <div className="stats four">{revenue.map(([label, n]) => <div key={label} className="stat ok"><span className="stat-n">{n}</span><span>{label}</span></div>)}</div>
              <button className="link-btn" onClick={() => { setView('money'); setMoneyTab('ledger'); }}>How do these add up? View breakdown</button>
            </section>
          )}
          <section className="dash-sec"><h3>Management</h3>
            <div className="chipbar">{MANAGE.map(([k, l]) => <button key={k} onClick={() => goManage(k)}>{l}</button>)}</div>
          </section>
        </>
      )}

      {view === 'attention' && <section className="dash-sec"><h3>Needs attention</h3><Attention key={attFilter} token={token} senior={senior} actions={actions} onChanged={load} full /></section>}

      {view === 'money' && senior && (
        <section className="dash-sec">
          <div className="seg" style={{ marginBottom: 12 }}><button className={moneyTab === 'ledger' ? 'on' : ''} onClick={() => setMoneyTab('ledger')}>Money &amp; Ledger</button><button className={moneyTab === 'treasury' ? 'on' : ''} onClick={() => setMoneyTab('treasury')}>Treasury &amp; Escrow</button></div>
          {moneyTab === 'ledger' ? <Money token={token} isAdmin={isAdmin} /> : <Treasury token={token} />}
          {summary?.breakdown && moneyTab === 'ledger' && (() => { const x = summary.breakdown; return (
            <details className="how-adds"><summary>Wallet breakdown</summary><ul>
              <li><b>Provider top-ups {money(summary.providerTopups)}</b> = wallet top-ups {money(x.walletTopups)} + bundles sold {money(x.bundlesSold)}.</li>
              <li><b>Provider wallets held {money(summary.walletBalances)}</b> = wallet top-ups {money(x.walletTopups)} − lead fees used {money(x.leadFeesUsed)}{x.adjustments ? ` + staff adjustments ${money(x.adjustments)}` : ''}{x.forfeited ? ` − forfeited ${money(x.forfeited)}` : ''}.</li>
              <li>Bundle leads left across all providers: {x.bundleLeadsLeft}.</li>
            </ul></details>); })()}
        </section>
      )}

      {view === 'manage' && (
        <div className="card admin-panel">
          <div className="chipbar">{MANAGE.map(([k, l, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}{n !== undefined ? ` (${n})` : ''}</button>)}</div>

          {(tab === 'requests' || tab === 'providers') && (
            <>
              <div className="toolbar">
                <input className="search" placeholder="Search name, phone, code, area or job…" value={q} onChange={(e) => setQ(e.target.value)} />
                <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}><option value="">All towns</option>{meta.towns.map((t) => <option key={t._id}>{t.name}</option>)}</select>
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}><option value="">All lines</option>{meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                {tab === 'providers' && senior && <button className="btn btn-sm" onClick={() => setEditing(null)}>+ Add provider</button>}
              </div>
              <div className="result-bar"><span>{filtered.length} {filtered.length === 1 ? 'result' : 'results'}</span>{filtersOn && <button className="link-btn" onClick={clearFilters}>Clear filters</button>}</div>
              {err && <p className="error">{err}</p>}
              <div className="rows">
                {filtered.map((r) => (tab === 'requests' ? <RequestRow key={r._id} r={r} /> : <ProviderRow key={r._id} p={r} />))}
                {!filtered.length && <div className="empty-rows">{filtersOn ? 'Nothing matches these filters.' : 'Nothing here yet.'}</div>}
              </div>
            </>
          )}
          {tab === 'lines' && senior && <LinesTab token={token} reloadMeta={reloadMeta} canEdit={isAdmin} />}
          {tab === 'towns' && senior && <TownsTab token={token} reloadMeta={reloadMeta} canEdit={isAdmin} />}
          {tab === 'team' && isAdmin && <TeamTab token={token} me={me} />}
          {tab === 'faq' && senior && <FaqEditor token={token} isAdmin={isAdmin} />}
          {tab === 'pay' && senior && <PaySettings token={token} isAdmin={isAdmin} onSaved={reloadMeta} />}
        </div>
      )}

      {view === 'more' && (
        <div className="card admin-panel">
          <h3>Account</h3>
          <p className="muted">{me ? [me.name, me.email, ROLE_NAMES[me.role] || me.role].filter(Boolean).join(' · ') : ''}</p>
          <button className="btn btn-light" onClick={signOut}>Sign out</button>
          {senior && <><h3 style={{ marginTop: 24 }}>Activity log</h3><ActivityTab token={token} /><h3 style={{ marginTop: 24 }}>Banner &amp; downloads</h3><SettingsTab token={token} isAdmin={isAdmin} /></>}
        </div>
      )}

      <nav className="bnav" aria-label="Dashboard sections">
        {NAV.map(([k, ic, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}><span className="ic">{ic}</span>{l}{k === 'attention' && attnCount > 0 && <i>{attnCount > 99 ? '99+' : attnCount}</i>}</button>)}
      </nav>

      {provView && <ProviderModal provider={provView} meta={meta} token={token} onClose={() => { setProvView(null); load(); }} onChanged={(upd) => setProviders((ps) => ps.map((p) => (p._id === upd._id ? { ...p, ...upd } : p)))} />}
      {editing !== undefined && <ProviderEditor provider={editing} meta={meta} token={token} onClose={() => setEditing(undefined)} onSaved={() => load()} />}
    </div>
  );
}
