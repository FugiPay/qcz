import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Linking, BackHandler, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, money } from './api';
import { Field, Input, Select, Button, Check, Chip, Card, Banner, TopBar, StepBar, FlowFrame, Page, TermsModal, Outage, UssdSteps, colors, radius, tiles } from './ui';

const STEPS = ['Service', 'Details', 'You', 'Review & pay'];
const empty = { fullName: '', phone: '', city: '', area: '', description: '', service: '' };
const lineOf = (meta, service) => meta.categories.find((c) => c.services.includes(service))?.id || '';
// which step each server error key belongs to
const stepOf = (k) => (/^(category|service|providerId)/.test(k) ? 0 : /^(details|description)/.test(k) ? 1 : /^(city|area|fullName|phone)/.test(k) ? 2 : 3);

function DynamicField({ def, value, onChange, error }) {
  return (
    <Field label={`${def.label}${def.required ? ' *' : ''}`} error={error}>
      {def.type === 'select' ? <Select value={value || ''} onChange={onChange} options={def.options || []} title={def.label} />
        : <Input keyboardType={def.type === 'number' ? 'number-pad' : 'default'} value={String(value ?? '')} onChangeText={onChange} placeholder={def.type === 'date' || def.type === 'datetime' ? 'e.g. 2026-12-20 08:00' : def.placeholder} />}
    </Field>
  );
}

const Row = ({ k, v }) => (v ? <View style={{ flexDirection: 'row', paddingVertical: 6 }}><Text style={{ width: 96, color: colors.muted }}>{k}</Text><Text style={{ flex: 1, fontWeight: '600' }}>{v}</Text></View> : null);

export default function RequestFlow({ meta, prefillService = '', prefillProvider = null, prefillCategory = '', prefillCity = '', onClose }) {
  const fee = Number(meta.billing.bookingFee);
  const feeText = money(fee);
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(lineOf(meta, prefillService) || prefillCategory);
  const [f, setF] = useState({ ...empty, city: meta.towns.some((t) => t.name === prefillCity && t.status === 'active') ? prefillCity : '', service: prefillService && lineOf(meta, prefillService) ? prefillService : '' });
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
  const [waiting, setWaiting] = useState(null);
  const timer = useRef(null);
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const line = meta.categories.find((c) => c.id === category);
  const sub = line?.subServices.find((s) => s.name === f.service);
  const town = meta.towns.find((t) => t.name === f.city);
  const finished = !!(done || manual || waiting);

  // Android back button goes one step back, then closes
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (finished) { onClose(); return true; }
      if (step > 0) { setStep(step - 1); return true; }
      onClose(); return true;
    });
    return () => h.remove();
  }, [step, finished]);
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

  // light checks per step so people are not sent to the server just to be told a field is empty
  function check(s) {
    const e = {};
    if (s === 0) { if (!category) e.category = 'Choose a service category.'; else if (!f.service) e.service = 'Choose the service you need.'; }
    if (s === 1) {
      (line?.fields || []).forEach((d) => { if (d.required && !String(details[d.key] ?? '').trim()) e[`details.${d.key}`] = 'Required.'; });
      if ((!line?.quickTasks?.length || other || !tasks.length) && !f.description.trim()) e.description = 'Tell us what you need.';
    }
    if (s === 2) {
      if (!f.city) e.city = 'Choose your town.'; if (!f.area.trim()) e.area = 'Add an area or landmark.';
      if (!f.fullName.trim()) e.fullName = 'Type your name.'; if (f.phone.replace(/\D/g, '').length < 9) e.phone = 'Type a valid phone number.';
    }
    setErrors(e);
    return !Object.keys(e).length;
  }
  const next = () => { if (check(step)) setStep(step + 1); };

  async function submit() {
    setBusy(true); setErrors({}); setDown(false);
    try {
      const res = await api.createRequest({ ...f, category, details, quickTasks: tasks, payMethod: ussdPay ? 'ussd' : 'online', providerId: artisan?.id, agreedToTerms: agreed });
      if (res.manual) setManual(res);
      else if (res.payUrl) { Linking.openURL(res.payUrl); watch(res.id, res.payUrl); }
      else setDone(res.message);
    } catch (e) {
      const errs = e.errors || { form: e.down ? '' : e.message || 'Network error' };
      setErrors(errs); setDown(!!e.down);
      const keys = Object.keys(errs).filter((k) => k !== 'form');
      if (keys.length) setStep(Math.min(...keys.map(stepOf)));
    } finally { setBusy(false); }
  }

  // ---- end states
  if (manual)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <TopBar title="Payment steps" onBack={onClose} />
        <Page><UssdSteps meta={meta} message={manual.message} amount={manual.amount} reference={manual.reference} onDone={() => { setManual(null); setDone('Thank you. Our team will confirm your payment and then dispatch your request.'); }} /></Page>
      </View>
    );
  if (waiting)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <TopBar title="Complete your payment" onBack={() => { clearInterval(timer.current); setWaiting(null); onClose(); }} />
        <Page>
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Ionicons name="card" size={44} color={colors.brand} />
            <Text style={{ fontSize: 20, fontWeight: '800', marginTop: 12, marginBottom: 6 }}>Waiting for your payment</Text>
            <Text style={{ textAlign: 'center', color: colors.muted, lineHeight: 21 }}>Finish paying the {feeText} booking fee in the browser (mobile money or card). This screen updates by itself once payment is confirmed. Do not pay twice.</Text>
          </Card>
          <Button title="Reopen payment page" icon="open-outline" onPress={() => Linking.openURL(waiting.url)} />
          <Button title="Cancel" variant="ghost" onPress={() => { clearInterval(timer.current); setWaiting(null); }} />
        </Page>
      </View>
    );
  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 }}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.okBg, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Ionicons name="checkmark-circle" size={64} color={colors.ok} /></View>
          <Text style={{ fontSize: 26, fontWeight: '800', marginBottom: 8 }}>Request sent</Text>
          <Text style={{ textAlign: 'center', color: colors.muted, lineHeight: 22, marginBottom: 24 }}>{done}</Text>
        </View>
        <Button title="Back to home" onPress={onClose} />
        <Button title="Make another request" variant="ghost" onPress={() => { setDone(''); setStep(0); setF(empty); setDetails({}); setCategory(''); setArtisan(null); setAgreed(false); setTasks([]); setOther(false); setUssdPay(false); }} />
      </View>
    );

  // ---- steps
  const errList = Object.entries(errors).filter(([, v]) => v);
  return (
    <FlowFrame
      top={<><TopBar title="Request a provider" onBack={step > 0 ? () => setStep(step - 1) : onClose} /><StepBar steps={STEPS} current={step} /></>}
      footer={
        step < 3
          ? <Button title="Continue" onPress={next} />
          : <Button title={busy ? 'Please wait…' : ussdPay ? 'Submit and show payment steps' : fee > 0 ? `Pay ${feeText} & submit` : 'Submit request'} onPress={submit} loading={busy} disabled={!agreed} />
      }
    >
      <TermsModal visible={terms} onClose={() => setTerms(false)} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
        {down ? <Outage /> : null}
        {step === 3 && errList.length ? <Banner tone="bad">Please go back and fix: {errList.map(([, v]) => v).join(' ')}</Banner> : null}

        {step === 0 ? (
          <View>
            {artisan ? (
              <Card style={{ backgroundColor: colors.tint, borderColor: colors.tint, flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="person-circle" size={34} color={colors.brand} />
                <View style={{ flex: 1, marginLeft: 10 }}><Text style={{ color: colors.muted, fontSize: 12 }}>You are requesting</Text><Text style={{ fontWeight: '800', color: colors.brandDark }}>{artisan.name}</Text></View>
                <Text onPress={() => setArtisan(null)} style={{ color: colors.brand, fontWeight: '700' }}>Change</Text>
              </Card>
            ) : null}
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>What do you need?</Text>
            <Text style={{ color: colors.muted, marginBottom: 14 }}>Target: connected within 30 minutes during QCZ working hours.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {(artisan && line ? [line] : meta.categories).map((c) => {
                const i = meta.categories.indexOf(c); const t = tiles[i % tiles.length]; const on = category === c.id;
                return (
                  <Pressable key={c.id} onPress={() => { setCategory(c.id); setF((p) => ({ ...p, service: '' })); setDetails({}); setTasks([]); setErrors({}); }} style={{ width: '48.5%', borderRadius: radius.lg, padding: 12, marginBottom: 10, backgroundColor: on ? t.bg : '#fff', borderWidth: 2, borderColor: on ? t.fg : colors.line }}>
                    <Text style={{ fontSize: 26 }}>{c.icon}</Text>
                    <Text numberOfLines={2} style={{ fontWeight: '800', fontSize: 13, marginTop: 6, color: on ? t.fg : colors.text }}>{c.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.category ? <Text style={{ color: colors.bad, marginBottom: 8 }}>{errors.category}</Text> : null}
            {line ? (
              <View style={{ marginTop: 6 }}>
                <Text style={{ fontWeight: '800', fontSize: 16, marginBottom: 8 }}>Which service?</Text>
                {(artisan ? [f.service].filter(Boolean) : line.services).map((s) => {
                  const on = f.service === s; const g = line.subServices.find((x) => x.name === s)?.guide;
                  return (
                    <Pressable key={s} onPress={() => { set('service')(s); }} style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.md, marginBottom: 8, backgroundColor: on ? colors.tint : '#fff', borderWidth: 1.5, borderColor: on ? colors.brand : colors.line }}>
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.brand : '#9fb0b8'} />
                      <View style={{ flex: 1, marginLeft: 10 }}><Text style={{ fontWeight: '700', fontSize: 15 }}>{s}</Text>{g ? <Text style={{ color: colors.muted, fontSize: 12 }}>Guide: {g}</Text> : null}</View>
                    </Pressable>
                  );
                })}
                {errors.service ? <Text style={{ color: colors.bad }}>{errors.service}</Text> : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>{f.service}</Text>
            <Text style={{ color: colors.muted, marginBottom: 14 }}>A few details help us pick the right provider.</Text>
            {sub?.guide ? <Banner tone="ok" icon="pricetag">Price guide: {sub.guide}. This is only a guide: you agree the final price directly with the provider.</Banner> : null}
            {sub?.highlight ? <Banner>Pre-08:00 departures are handled by our After-Hours Transport & Emergency Desk (T&Cs apply).</Banner> : null}
            {line?.fields.map((d) => <DynamicField key={d.key} def={d} value={details[d.key]} onChange={(v) => { setDetails((p) => ({ ...p, [d.key]: v })); setErrors((e) => ({ ...e, [`details.${d.key}`]: undefined })); }} error={errors[`details.${d.key}`]} />)}
            {line?.quickTasks?.length ? (
              <Field label="Quick select" hint="Tap what applies (up to 4)">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {line.quickTasks.map((t) => <View key={t} style={{ marginBottom: 8 }}><Chip label={t} active={tasks.includes(t)} onPress={() => setTasks(tasks.includes(t) ? tasks.filter((x) => x !== t) : [...tasks, t].slice(0, 4))} /></View>)}
                  <View style={{ marginBottom: 8 }}><Chip label="Other" active={other} onPress={() => setOther(!other)} /></View>
                </View>
              </Field>
            ) : null}
            <Field label={`Describe what you need${!line?.quickTasks?.length || other || !tasks.length ? ' *' : ' (optional)'}`} error={errors.description}>
              <Input multiline value={f.description} onChangeText={set('description')} placeholder={line?.placeholder || 'Tell us what you need'} />
            </Field>
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Where and who?</Text>
            <Text style={{ color: colors.muted, marginBottom: 14 }}>So our desk can call you and find someone nearby.</Text>
            <Field label="Town / City *" error={errors.city}><Select icon="location" value={f.city} onChange={set('city')} options={meta.towns.filter((t) => t.status === 'active').map((t) => t.name)} placeholder="Choose your town…" title="Choose your town" /></Field>
            {sub?.boarding && town?.boardingMin != null && town?.boardingMax != null ? <Banner>Boarding houses in {town.name} typically cost {money(town.boardingMin)} – {money(town.boardingMax)} per month.</Banner> : null}
            <Field label="Area / Landmark *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Near the Main Market, House 12" /></Field>
            <Field label="Your full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} placeholder="Mary Phiri" autoCapitalize="words" textContentType="name" /></Field>
            <Field label="WhatsApp / call number *" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} placeholder="0976 000 000" textContentType="telephoneNumber" /></Field>
          </View>
        ) : null}

        {step === 3 ? (
          <View>
            <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 12 }}>Check and pay</Text>
            <Card>
              <Row k="Service" v={f.service} />
              <Row k="Provider" v={artisan?.name} />
              <Row k="Details" v={[...tasks, f.description].filter(Boolean).join('; ')} />
              {line?.fields.filter((d) => details[d.key]).map((d) => <Row key={d.key} k={d.label} v={String(details[d.key])} />)}
              <Row k="Where" v={[f.area, f.city].filter(Boolean).join(', ')} />
              <Row k="You" v={`${f.fullName} · ${f.phone}`} />
            </Card>
            {fee > 0 ? (
              <Card style={{ backgroundColor: colors.warnBg, borderColor: colors.warnLine }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}><Text style={{ fontWeight: '800' }}>Booking fee</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Rolls over as credit if QCZ cannot match you. Pay the service fee directly to the provider.</Text></View>
                  <Text style={{ fontSize: 26, fontWeight: '800' }}>{feeText}</Text>
                </View>
              </Card>
            ) : <Banner tone="ok">No booking fee right now. Pay the provider directly for the service.</Banner>}
            {meta.ussd && fee > 0 ? (
              <Field label="How will you pay the booking fee?">
                {[[false, 'Mobile money or card', 'Pay online now', 'phone-portrait'], [true, 'Phone menu (USSD)', 'Works on button phones', 'keypad']].map(([v, t, s, ic]) => (
                  <Pressable key={t} onPress={() => setUssdPay(v)} style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.md, marginBottom: 8, backgroundColor: ussdPay === v ? colors.tint : '#fff', borderWidth: 1.5, borderColor: ussdPay === v ? colors.brand : colors.line }}>
                    <Ionicons name={ic} size={22} color={colors.brand} />
                    <View style={{ flex: 1, marginLeft: 12 }}><Text style={{ fontWeight: '700' }}>{t}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{s}</Text></View>
                    <Ionicons name={ussdPay === v ? 'radio-button-on' : 'radio-button-off'} size={22} color={ussdPay === v ? colors.brand : '#9fb0b8'} />
                  </Pressable>
                ))}
              </Field>
            ) : null}
            <Check label={`I agree to the QCZ Terms & Conditions${fee > 0 ? `, including the ${feeText} booking fee` : ''} and paying the provider directly.`} checked={agreed} onPress={() => setAgreed(!agreed)} />
            <Text onPress={() => setTerms(true)} style={{ color: colors.brand, fontWeight: '700', marginLeft: 36, marginBottom: 8 }}>Read the Terms & Conditions</Text>
            {errors.agreedToTerms ? <Text style={{ color: colors.bad }}>{errors.agreedToTerms}</Text> : null}
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>QCZ is a connector, not an employer. Agree prices and terms directly with the provider.</Text>
          </View>
        ) : null}
      </ScrollView>
    </FlowFrame>
  );
}
