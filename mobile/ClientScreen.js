import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from './api';
import { Field, Input, Select, Button } from './ui';

const empty = { fullName: '', phone: '', city: '', area: '', landmark: '', service: '', description: '', when: '', budget: '' };
const catOf = (meta, service) => meta.categories.find((c) => c.services.includes(service))?.id || '';

export default function ClientScreen({ meta, prefillService = '', prefillProvider = null }) {
  const [category, setCategory] = useState(catOf(meta, prefillService));
  const [f, setF] = useState({ ...empty, service: prefillService && catOf(meta, prefillService) ? prefillService : '' });
  const [artisan, setArtisan] = useState(prefillProvider);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const cat = meta.categories.find((c) => c.id === category);

  async function submit() {
    setBusy(true); setErrors({});
    try {
      const res = await api.createRequest({ ...f, providerId: artisan?.id });
      setDone(res.message); setF(empty); setCategory(''); setArtisan(null);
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
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Request a provider</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 8 }}>We call to confirm and connect you within 30 minutes during working hours.</Text>
      <Text style={{ backgroundColor: '#fff8e8', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, overflow: 'hidden' }}>
        A once-off K{meta.billing.connectionFee} connection fee applies when we connect you to an active provider. No match, no charge. You agree the job price with the provider and pay them directly.
      </Text>
      {errors.form ? <Text style={{ color: '#b42318' }}>{errors.form}</Text> : null}
      {artisan ? (
        <View style={{ backgroundColor: '#e6f1f5', borderRadius: 12, padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#5b6b73', fontSize: 12 }}>You are requesting</Text>
            <Text style={{ fontWeight: '700', color: '#073a4c' }}>{artisan.name}</Text>
          </View>
          <Text onPress={() => setArtisan(null)} style={{ color: '#0a4f66', fontWeight: '700' }}>Remove</Text>
        </View>
      ) : null}
      {errors.providerId ? <Text style={{ color: '#b42318', marginBottom: 8 }}>{errors.providerId}</Text> : null}
      <Field label="Category *">
        <Select
          value={cat ? cat.name : ''}
          onChange={(name) => { setCategory(meta.categories.find((c) => c.name === name)?.id || ''); set('service')(''); }}
          options={artisan && cat ? [cat.name] : meta.categories.map((c) => c.name)}
        />
      </Field>
      <Field label="Service *" error={errors.service}>
        <Select value={f.service} onChange={set('service')} options={artisan ? [f.service].filter(Boolean) : cat?.services || []} placeholder={cat ? 'Choose…' : 'Choose a category first'} />
      </Field>
      <Field label="Describe what you need *" error={errors.description}>
        <Input multiline numberOfLines={3} value={f.description} onChangeText={set('description')} placeholder="e.g. Kitchen tap is leaking" />
      </Field>
      <Field label="When do you need it? *" error={errors.when}><Select value={f.when} onChange={set('when')} options={meta.when} /></Field>
      <Field label="Budget (optional)" hint="You agree the final price directly with the provider."><Select value={f.budget} onChange={set('budget')} options={meta.budgets} placeholder="Prefer not to say" /></Field>
      <Field label="City / town *" error={errors.city}><Select value={f.city} onChange={set('city')} options={meta.cities} placeholder="Choose your city…" /></Field>
      <Field label="Area / neighbourhood *" error={errors.area}><Input value={f.area} onChangeText={set('area')} placeholder="e.g. Kaonga, Kabulonga, Riverside" /></Field>
      <Field label="Exact location / landmark (optional)"><Input value={f.landmark} onChangeText={set('landmark')} placeholder="Near the main market, House 12" /></Field>
      <Field label="Full name *" error={errors.fullName}><Input value={f.fullName} onChangeText={set('fullName')} placeholder="Mary Phiri" /></Field>
      <Field label="Phone (WhatsApp / Call) *" hint="We call this number to confirm. Only shared with your matched provider." error={errors.phone}>
        <Input keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} placeholder="0976 000 000" />
      </Field>
      <Button title={busy ? 'Sending…' : 'Submit request'} onPress={submit} disabled={busy} />
    </View>
  );
}
