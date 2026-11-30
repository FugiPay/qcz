import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from './api';
import { Field, Input, Button, Check } from './ui';

const empty = { fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', area: '', services: [], experienceYears: '', momoNumber: '', agreedToTerms: false };

export default function ProviderScreen({ meta }) {
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (sv) => setF((p) => ({ ...p, services: p.services.includes(sv) ? p.services.filter((x) => x !== sv) : [...p.services, sv] }));

  async function submit() {
    setBusy(true); setErrors({});
    try {
      const res = await api.createProvider(f);
      setDone(res.message); setF(empty);
    } catch (e) {
      setErrors(e.errors || { form: e.message || 'Network error' });
    } finally { setBusy(false); }
  }

  if (done)
    return (
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Thank you!</Text>
        <Text style={{ marginBottom: 12 }}>{done}</Text>
        <Button title="Submit another" onPress={() => setDone('')} />
      </View>
    );

  return (
    <View>
      <Text style={{ color: '#5b6b73', marginBottom: 12 }}>QCZ is a connector, not an employer. You pay QCZ for confirmed leads only; clients pay you directly. No charge if no ACTIVE match.</Text>
      {errors.form ? <Text style={{ color: '#b42318' }}>{errors.form}</Text> : null}
      <Field label="Full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} placeholder="John Banda" /></Field>
      <Field label="Business / trading name (optional)"><Input value={f.businessName} onChangeText={set('businessName')} /></Field>
      <Field label="NRC number *" hint="For verification only. Not shared with clients." error={errors.nrc}><Input value={f.nrc} onChangeText={set('nrc')} /></Field>
      <Field label="Primary WhatsApp number *" error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} /></Field>
      <Field label="Alternative phone (optional)" error={errors.altPhone}><Input keyboardType="phone-pad" value={f.altPhone} onChangeText={set('altPhone')} /></Field>
      <Field label="Where are you based in Mazabuka? *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="Kaonga, Town Centre" /></Field>
      <Field label="Services you offer *" error={errors.services}>
        {meta.services.map((sv) => <Check key={sv} label={sv} checked={f.services.includes(sv)} onPress={() => toggle(sv)} />)}
      </Field>
      <Field label="Years of experience (optional)"><Input keyboardType="number-pad" value={f.experienceYears} onChangeText={set('experienceYears')} /></Field>
      <Field label="MoMo number for settlement (optional)"><Input keyboardType="phone-pad" value={f.momoNumber} onChangeText={set('momoNumber')} /></Field>
      <Check label="I understand QCZ is a connector, not an employer, and accept the lead payment rules." checked={f.agreedToTerms} onPress={() => set('agreedToTerms')(!f.agreedToTerms)} />
      {errors.agreedToTerms ? <Text style={{ color: '#b42318' }}>{errors.agreedToTerms}</Text> : null}
      <Button title={busy ? 'Sending…' : 'Join Quick Connect Zambia'} onPress={submit} disabled={busy} />
    </View>
  );
}
