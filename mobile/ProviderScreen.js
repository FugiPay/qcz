import React, { useState } from 'react';
import { Text, View, Linking } from 'react-native';
import { api, WEB_URL } from './api';
import { Field, Input, Select, Button, Check } from './ui';

const empty = { category: '', services: [], details: '', fullName: '', businessName: '', nrc: '', phone: '', altPhone: '', city: '', area: '', experienceYears: '', momoNumber: '', agreedToTerms: false };

export default function ProviderScreen({ meta }) {
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const cat = meta.categories.find((c) => c.id === f.category);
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
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Join as a provider</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 8 }}>QCZ is a connector, not an employer. We verify you, call to confirm you are active, then send you confirmed leads. The client pays you directly and QCZ takes no cut of your job price.</Text>
      <Text style={{ backgroundColor: '#fff8e8', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, overflow: 'hidden' }}>Providers take a monthly subscription (Basic, Standard or Premium). Once you are verified you can pay by mobile money or card.</Text>
      <Button title="View plans and pay subscription" onPress={() => Linking.openURL(`${WEB_URL}/#subscribe`)} />
      <View style={{ height: 12 }} />
      {errors.form ? <Text style={{ color: '#b42318' }}>{errors.form}</Text> : null}
      <Field label="Category *" error={errors.category}>
        <Select value={cat ? cat.name : ''} onChange={(name) => setF((p) => ({ ...p, category: meta.categories.find((c) => c.name === name)?.id || '', services: [] }))} options={meta.categories.map((c) => c.name)} />
      </Field>
      {cat ? (
        <Field label="Services *" hint="Tick everything you offer" error={errors.services}>
          {cat.services.map((sv) => <Check key={sv} label={sv} checked={f.services.includes(sv)} onPress={() => toggle(sv)} />)}
        </Field>
      ) : null}
      <Field label="Details (optional)" hint="Rates, availability, travel days and times"><Input multiline numberOfLines={3} maxLength={400} value={f.details} onChangeText={set('details')} placeholder="e.g. Leaving Mazabuka every Friday 06:00, 4 seats" /></Field>
      <Field label="Full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} placeholder="John Banda" /></Field>
      <Field label="Business / trading name (optional)"><Input value={f.businessName} onChangeText={set('businessName')} /></Field>
      <Field label="NRC number *" hint="For verification only. Not shared with clients." error={errors.nrc}><Input value={f.nrc} onChangeText={set('nrc')} /></Field>
      <Field label="Primary WhatsApp number *" hint="We call this number for leads. Keep it on." error={errors.phone}><Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} /></Field>
      <Field label="Alternative phone (optional)" error={errors.altPhone}><Input keyboardType="phone-pad" value={f.altPhone} onChangeText={set('altPhone')} /></Field>
      <Field label="City / town you are based in *" error={errors.city}><Select value={f.city} onChange={set('city')} options={meta.cities} placeholder="Choose your city…" /></Field>
      <Field label="Area / neighbourhood *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Kaonga, Kabulonga, Riverside" /></Field>
      <Field label="Years of experience (optional)"><Input keyboardType="number-pad" value={f.experienceYears} onChangeText={set('experienceYears')} /></Field>
      <Field label="MoMo number (optional)" hint="For subscription payments and receipts"><Input keyboardType="phone-pad" value={f.momoNumber} onChangeText={set('momoNumber')} /></Field>
      <Check label="I understand QCZ is a connector, not an employer, and I agree to the subscription terms once I am verified." checked={f.agreedToTerms} onPress={() => set('agreedToTerms')(!f.agreedToTerms)} />
      {errors.agreedToTerms ? <Text style={{ color: '#b42318' }}>{errors.agreedToTerms}</Text> : null}
      <Button title={busy ? 'Sending…' : 'Join Quick Connect Zambia'} onPress={submit} disabled={busy} />
    </View>
  );
}
