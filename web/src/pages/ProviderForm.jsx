import React, { useState, useEffect } from 'react';
import { api, money } from '../api.js';
import { Field, Section, Success, TermsLink, PhotoInput, Outage } from '../components.jsx';

const empty = { category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', momoNetwork: '', guarantorName: '', guarantorPhone: '', agreedToTerms: false, acceptedStrikePolicy: false };
const emptyWork = [];
const emptyKyc = { nrcFront: '', nrcBack: '', selfie: '', proof: [] };

export default function ProviderForm({ meta }) {
  // The phone camera can reload the page when it returns; keep typed answers (not photos) in this tab
  const [f, setF] = useState(() => { try { return { ...empty, ...JSON.parse(sessionStorage.getItem('qcz_join_draft') || '{}') }; } catch { return empty; } });
  useEffect(() => { try { sessionStorage.setItem('qcz_join_draft', JSON.stringify({ ...f, agreedToTerms: false, acceptedStrikePolicy: false })); } catch { /* ignore */ } }, [f]);
  const [kyc, setKyc] = useState(emptyKyc);
  const [work, setWork] = useState(emptyWork);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [down, setDown] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const line = meta.categories.find((c) => c.id === f.category);
  const toggle = (s) => setF({ ...f, services: f.services.includes(s) ? f.services.filter((x) => x !== s) : [...f.services, s] });
  const unitWord = { seat: 'per seat', worker: 'per worker' }[line?.unit] || 'per lead';

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await api.createProvider({ ...f, kyc, workPhotos: work });
      setDone(res.message); try { sessionStorage.removeItem('qcz_join_draft'); } catch { /* ignore */ } setF(empty); setKyc(emptyKyc); setWork(emptyWork);
    } catch (err) {
      setErrors(err.errors || { form: err.down ? '' : err.message });
      setDown(!!err.down);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setBusy(false); }
  }

  if (done) return <Success message={done} onAgain={() => setDone('')} again="Register another provider" />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Join as a verified provider</h2>
      <p className="muted">Get found, and get confirmed clients sent to you. QCZ is a connector, not an employer.</p>
      <div className="note">
        <strong>How it works</strong>
        <ol>
          <li>Join and upload your ID documents. We verify you.</li>
          <li>Top up your wallet. You pay only for confirmed leads.</li>
          <li>We call to confirm a client request, then connect you.</li>
          <li>You do the job. The client pays you directly. QCZ takes no cut of your job price.</li>
        </ol>
      </div>
      {down && <Outage compact />}
      {!down && Object.keys(errors).length > 0 && <p className="alert">Please fix the highlighted items below.{errors.form ? ` ${errors.form}` : ''}</p>}

      <Section title="1. What you offer">
        <Field label="Service category *" error={errors.category}>
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, services: [] })}>
            <option value="">Choose a category…</option>
            {meta.categories.map((c, i) => <option key={c.id} value={c.id}>{String(i + 1).padStart(2, '0')}. {c.name}</option>)}
          </select>
        </Field>
        {line && (
          <>
            <Field label="Sub-services you offer *" error={errors.services}>
              <div className="checks">
                {line.subServices.map((s, i) => (
                  <label key={s.name} className="check"><input type="checkbox" checked={f.services.includes(s.name)} onChange={() => toggle(s.name)} /><span>{i + 1}. {s.name}{s.hint ? <small className="hint"> ({s.hint})</small> : null}</span></label>
                ))}
              </div>
            </Field>
            <div className="note">
              <strong>What providers pay</strong>
              <p>{money(line.leadPrice)} {unitWord} for each confirmed lead (minimum wallet {money(line.walletMin)}). Prepaid wallet balances and bundle leads roll over with no expiry. Dispatch pauses when your wallet reaches K0.</p>
              {line.plans.length > 0 && <p>Bundles: {line.plans.map((p) => `${p.name} ${money(p.price)}${p.leads ? ` (${p.leads} leads)` : ''}`).join(' · ')}</p>}
            </div>
          </>
        )}
        <Field label="Rates, availability or route (optional)" hint="Shown to clients in the directory."><textarea rows={3} value={f.details} onChange={set('details')} /></Field>
      </Section>

      <Section title="2. About you">
        <Field label="Full name (as on your NRC) *" error={errors.fullName}><input value={f.fullName} onChange={set('fullName')} /></Field>
        <Field label="Business / trading name (optional)"><input value={f.businessName} onChange={set('businessName')} /></Field>
        <Field label="Primary WhatsApp number *" hint="We call this number for leads. Keep it on." error={errors.phone}><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Alternative phone (optional)" error={errors.altPhone}><input type="tel" inputMode="tel" value={f.altPhone} onChange={set('altPhone')} /></Field>
        <Field label="Town / City you work in *" error={errors.city}>
          <select value={f.city} onChange={set('city')}>
            <option value="">Choose your town…</option>
            {meta.towns.map((t) => <option key={t._id} value={t.name}>{t.name}{t.status === 'coming_soon' ? ' (launching soon)' : ''}</option>)}
          </select>
        </Field>
        <Field label="Area / neighbourhood *" error={errors.area}><input list="areas" value={f.area} onChange={set('area')} placeholder="e.g. Kaonga, Kabulonga, Riverside" /><datalist id="areas">{(meta.towns.find((t) => t.name === f.city)?.areas || []).map((a) => <option key={a} value={a} />)}</datalist></Field>
        <Field label="Years of experience (optional)"><input type="number" min="0" value={f.experienceYears} onChange={set('experienceYears')} /></Field>
      </Section>

      <Section title="3. Online ID verification (KYC)">
        <p className="hint">Your documents are stored securely and seen only by QCZ verification staff. They are never shown to clients. See our <a href="#privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</p>
        <div className="kyc-grid">
          <PhotoInput label="Slot 1: NRC front *" value={kyc.nrcFront} onChange={(v) => setKyc({ ...kyc, nrcFront: v })} error={errors.nrcFront} />
          <PhotoInput label="Slot 1: NRC back *" value={kyc.nrcBack} onChange={(v) => setKyc({ ...kyc, nrcBack: v })} error={errors.nrcBack} />
        </div>
        <PhotoInput label="Slot 2: Selfie holding your NRC *" hint="Hold the NRC next to your face so we can see both clearly." capture="user" value={kyc.selfie} onChange={(v) => setKyc({ ...kyc, selfie: v })} error={errors.selfie} />
        <Field label="Slot 3: Registered Mobile Money number *" hint="The registered name must match your NRC name." error={errors.momoNumber || errors.momoNetwork}>
          <div className="row2">
            <select value={f.momoNetwork} onChange={set('momoNetwork')}><option value="">Network…</option>{meta.momoNetworks.map((n) => <option key={n}>{n}</option>)}</select>
            <input type="tel" inputMode="tel" value={f.momoNumber} onChange={set('momoNumber')} placeholder="09XX XXX XXX" />
          </div>
        </Field>
        <PhotoInput label="Slot 4: Skill / licence / asset proof *" hint="Trade certificate, driver's licence with vehicle plate photo, or photos of your equipment or property. Up to 3." multiple value={kyc.proof} onChange={(v) => setKyc({ ...kyc, proof: v })} error={errors.proof} />
        <Field label="Local guarantor name *" error={errors.guarantorName}><input value={f.guarantorName} onChange={set('guarantorName')} /></Field>
        <Field label="Guarantor phone *" error={errors.guarantorPhone}><input type="tel" inputMode="tel" value={f.guarantorPhone} onChange={set('guarantorPhone')} /></Field>
        <Field label="NRC number *" hint="Type it exactly as on your NRC card." error={errors.nrc}><input value={f.nrc} onChange={set('nrc')} placeholder="000000/00/1" /></Field>
      </Section>

      <Section title="4. Show your work (optional)">
        <PhotoInput label="Photos of jobs you have done" hint="Up to 4 clear photos of your best work. Our team checks them, then they appear on your public profile so clients can see what you do. Never include people's faces or house numbers." multiple max={4} value={work} onChange={setWork} error={errors.workPhotos} />
      </Section>

      <div className="terms">
        <label className="check">
          <input type="checkbox" checked={f.acceptedStrikePolicy} onChange={(e) => setF({ ...f, acceptedStrikePolicy: e.target.checked })} />
          <span>I accept QCZ's <strong>3-Strike Accountability Policy</strong>: 1st strike, formal warning. 2nd strike, 7-day suspension from receiving leads. 3rd strike, permanent delisting and forfeiture of any remaining prepaid wallet credit.</span>
        </label>
        {errors.acceptedStrikePolicy && <span className="error">{errors.acceptedStrikePolicy}</span>}
        <label className="check">
          <input type="checkbox" checked={f.agreedToTerms} onChange={(e) => setF({ ...f, agreedToTerms: e.target.checked })} />
          <span>I agree to the QCZ <TermsLink>Terms &amp; Conditions</TermsLink>. I understand QCZ is a connector, not an employer, and that clients pay me directly.</span>
        </label>
        {errors.agreedToTerms && <span className="error">{errors.agreedToTerms}</span>}
      </div>
      <button className="btn btn-lg" disabled={busy || !f.agreedToTerms || !f.acceptedStrikePolicy}>{busy ? 'Uploading…' : 'Submit application'}</button>
    </form>
  );
}
