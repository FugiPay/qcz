import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Linking } from 'react-native';
import { api, money } from './api';
import { Field, Input, Select, Button, Check, TermsModal, Outage } from './ui';

const empty = { fullName: '', phone: '', city: '', area: '', description: '', service: '' };
const lineOf = (meta, service) => meta.categories.find((c) => c.services.includes(service))?.id || '';
const Err = ({ t }) => (t ? <Text style={{ color: '#b42318', marginBottom: 6 }}>{t}</Text> : null);

function DynamicField({ def, value, onChange, error }) {
  const label = `${def.label}${def.required ? ' *' : ''}`;
  return (
    <Field label={label} error={error}>
      {def.type === 'select' ? <Select value={value || ''} onChange={onChange} options={def.options || []} />
        : <Input keyboardType={def.type === 'number' ? 'number-pad' : 'default'} value={String(value ?? '')} onChangeText={onChange} placeholder={def.type === 'date' || def.type === 'datetime' ? 'e.g. 2026-12-20 08:00' : def.placeholder} />}
    </Field>
  );
}

export default function ClientScreen({ meta, prefillService = '', prefillProvider = null }) {
  const fee = money(meta.billing.bookingFee);
  const [category, setCategory] = useState(lineOf(meta, prefillService));
  const [f, setF] = useState({ ...empty, service: prefillService && lineOf(meta, prefillService) ? prefillService : '' });
  const [details, setDetails] = useState({});
  const [artisan, setArtisan] = useState(prefillProvider);
  const [agreed, setAgreed] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [down, setDown] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [other, setOther] = useState(false);
  const [ussdPay, setUssdPay] = useState(false);
  const [manual, setManual] = useState(null);
  const [net, setNet] = useState('');
  const [waiting, setWaiting] = useState(null); // { id, url } while the client pays in the browser
  const timer = useRef(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const line = meta.categories.find((c) => c.id === category);
  const sub = line?.subServices.find((s) => s.name === f.service);
  const town = meta.towns.find((t) => t.name === f.city);

  useEffect(() => () => clearInterval(timer.current), []);
  function watch(id, url) {
    setWaiting({ id, url });
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      try {
        const r = await api.requestStatus(id);
        if (r.status === 'submitted') { clearInterval(timer.current); setWaiting(null); setDone('Payment received. Your request is in. Our dispatch desk will call you to confirm and connect you with a verified provider.'); }
      } catch (e) { /* keep polling */ }
    }, 4000);
  }

  async function submit() {
    setBusy(true); setErrors({});
    try {
      const res = await api.createRequest({ ...f, category, details, quickTasks: tasks, payMethod: ussdPay ? 'ussd' : 'online', providerId: artisan?.id, agreedToTerms: agreed });
      if (res.manual) { setManual(res); setNet(meta.ussd?.networks?.[0]?.key || ''); }
      else if (res.payUrl) { Linking.openURL(res.payUrl); watch(res.id, res.payUrl); }
      else { setDone(res.message); }
      setF(empty); setDetails({}); setCategory(''); setArtisan(null); setAgreed(false); setTasks([]); setOther(false); setUssdPay(false);
    } catch (e) {
      setErrors(e.errors || { form: e.down ? '' : e.message || 'Network error' }); setDown(!!e.down);
    } finally { setBusy(false); }
  }

  if (manual) {
    const n = (meta.ussd?.networks || []).find((x) => x.key === net);
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Pay by phone menu (USSD)</Text>
        <Text style={{ marginBottom: 8 }}>{manual.message}</Text>
        <Text style={{ fontWeight: '700', marginBottom: 4 }}>Amount: {money(manual.amount)}   Reference: {manual.reference}</Text>
        <Select value={n ? n.name : ''} onChange={(name) => setNet((meta.ussd.networks.find((x) => x.name === name) || {}).key || '')} options={(meta.ussd?.networks || []).map((x) => x.name)} placeholder="Choose your network…" />
        {n ? <Text style={{ backgroundColor: '#e6f1f5', padding: 10, borderRadius: 10, marginVertical: 10, overflow: 'hidden' }}>Send to {n.name}: {n.number}{n.accountName ? `\nAccount name: ${n.accountName}` : ''}{`\n\n${n.steps}`}</Text> : null}
        <Text style={{ marginBottom: 6 }}>Using a button phone? These steps work on any phone. Paying from someone else's phone? Quote the reference above.</Text>
        {meta.ussd?.note ? <Text style={{ marginBottom: 10 }}>{meta.ussd.note}</Text> : null}
        <Button title="I have paid. Done" onPress={() => { setManual(null); setDone('Thank you. Our team will confirm your payment and then dispatch your request.'); }} />
      </View>
    );
  }

  if (waiting)
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Complete your payment</Text>
        <Text style={{ marginBottom: 12 }}>Finish paying the {fee} booking fee in the browser (mobile money or card). This screen updates by itself once payment is confirmed. Do not pay twice.</Text>
        <Button title="Reopen payment page" secondary onPress={() => Linking.openURL(waiting.url)} />
        <Button title="Cancel" secondary onPress={() => { clearInterval(timer.current); setWaiting(null); }} />
      </View>
    );

  if (done)
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Thank you!</Text>
        <Text style={{ marginBottom: 12 }}>{done}</Text>
        <Button title="Make another request" onPress={() => setDone('')} />
      </View>
    );

  return (
    <View>
      <TermsModal visible={terms} onClose={() => setTerms(false)} />
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Request a provider</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 8 }}>Target: connected within 30 minutes during QCZ working hours.</Text>
      <Text style={{ backgroundColor: '#fff8e8', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, overflow: 'hidden' }}>
        {fee} Client Connecting / Booking Fee, paid by Mobile Money before your request is submitted. It rolls over as credit if QCZ cannot match you. Pay the service fee directly to the provider.
      </Text>
      <Err t={errors.form} />
      {down ? <Outage /> : null}
      {artisan ? (
        <View style={{ backgroundColor: '#e6f1f5', borderRadius: 12, padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Text style={{ color: '#5b6b73', fontSize: 12 }}>You are requesting</Text><Text style={{ fontWeight: '700', color: '#073a4c' }}>{artisan.name}</Text></View>
          <Text onPress={() => setArtisan(null)} style={{ color: '#0a4f66', fontWeight: '700' }}>Remove</Text>
        </View>
      ) : null}
      <Err t={errors.providerId} />
      <Field label="Service category *" error={errors.category}>
        <Select value={line ? line.name : ''} onChange={(name) => { setCategory(meta.categories.find((c) => c.name === name)?.id || ''); set('service')(''); setDetails({}); }} options={artisan && line ? [line.name] : meta.categories.map((c) => c.name)} />
      </Field>
      <Field label="Specific sub-service *" error={errors.service}>
        <Select value={f.service} onChange={set('service')} options={artisan ? [f.service].filter(Boolean) : line?.services || []} placeholder={line ? 'Choose…' : 'Choose a category first'} />
      </Field>
      {sub?.guide ? <Text style={{ backgroundColor: '#eef8ee', padding: 10, borderRadius: 10, marginBottom: 12, overflow: 'hidden' }}>Price guide: {sub.guide}. This is only a guide: you agree the final price directly with the provider.</Text> : null}
      {sub?.highlight ? <Text style={{ backgroundColor: '#e6f1f5', padding: 10, borderRadius: 10, marginBottom: 12, overflow: 'hidden' }}>Pre-08:00 departures are handled by our After-Hours Transport & Emergency Desk (T&Cs apply).</Text> : null}
      {sub?.boarding && town?.boardingMin != null && town?.boardingMax != null ? <Text style={{ backgroundColor: '#e6f1f5', padding: 10, borderRadius: 10, marginBottom: 12, overflow: 'hidden' }}>Boarding houses in {town.name} typically cost {money(town.boardingMin)} – {money(town.boardingMax)} per month.</Text> : null}
      {line?.fields.map((d) => <DynamicField key={d.key} def={d} value={details[d.key]} onChange={(v) => setDetails((p) => ({ ...p, [d.key]: v }))} error={errors[`details.${d.key}`]} />)}
      {line?.quickTasks?.length ? (
        <Field label="Quick select (tick what applies)">
          {line.quickTasks.map((t) => <Check key={t} label={t} checked={tasks.includes(t)} onPress={() => setTasks(tasks.includes(t) ? tasks.filter((x) => x !== t) : [...tasks, t].slice(0, 4))} />)}
          <Check label="Other (describe below)" checked={other} onPress={() => setOther(!other)} />
        </Field>
      ) : null}
      <Field label={`Describe what you need${!line?.quickTasks?.length || other || !tasks.length ? ' *' : ' (optional)'}`} error={errors.description}>
        <Input multiline numberOfLines={3} value={f.description} onChangeText={set('description')} placeholder={line?.placeholder || 'Tell us what you need'} />
      </Field>
      <Field label="Town / City *" error={errors.city}><Select value={f.city} onChange={set('city')} options={meta.towns.filter((t) => t.status === 'active').map((t) => t.name)} placeholder="Choose your town…" /></Field>
      <Field label="Area / Landmark *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Near the Main Market, House 12" /></Field>
      <Field label="Full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} placeholder="Mary Phiri" /></Field>
      <Field label="WhatsApp / call number *" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} placeholder="0976 000 000" /></Field>
      {meta.ussd ? <Field label="How will you pay the booking fee?"><Check label="Pay online now (mobile money or card)" checked={!ussdPay} onPress={() => setUssdPay(false)} /><Check label="Pay by phone menu (USSD), works on button phones" checked={ussdPay} onPress={() => setUssdPay(true)} /></Field> : null}
      <Check label={`I agree to the QCZ Terms & Conditions, including the ${fee} booking fee and paying the provider directly.`} checked={agreed} onPress={() => setAgreed(!agreed)} />
      <Text onPress={() => setTerms(true)} style={{ color: '#0a4f66', fontWeight: '700', marginBottom: 8 }}>Read the Terms & Conditions</Text>
      <Err t={errors.agreedToTerms} />
      <Button title={busy ? 'Please wait…' : ussdPay ? 'Submit and show payment steps' : `Pay ${fee} via Mobile Money & Submit`} onPress={submit} disabled={busy || !agreed} />
      <Text style={{ color: '#5b6b73', fontSize: 12 }}>QCZ is a connector, not an employer. Agree prices and terms directly with the provider.</Text>
    </View>
  );
}
