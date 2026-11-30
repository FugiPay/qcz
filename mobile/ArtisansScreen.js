import React, { useEffect, useState } from 'react';
import { Text, View, ActivityIndicator } from 'react-native';
import { api } from './api';
import { Input, Select, Button, colors } from './ui';

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function ArtisansScreen({ meta, onRequest }) {
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api.artisans({ service, q }).then((l) => { setList(l); setErr(''); }).catch(() => setErr('Could not load artisans.'));
    }, 300);
    return () => clearTimeout(t);
  }, [service, q]);

  return (
    <View>
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Browse artisans</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 12 }}>Verified providers. Contact details are shared after we confirm and match your request.</Text>
      <Input value={q} onChangeText={setQ} placeholder="Search by name or area" style={{ marginBottom: 10 }} />
      <View style={{ marginBottom: 12 }}><Select value={service} onChange={setService} options={meta.services} placeholder="All services" /></View>
      {err ? <Text style={{ color: '#b42318' }}>{err}</Text> : null}
      {!list && !err ? <ActivityIndicator color={colors.brand} /> : null}
      {list && !list.length ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: '#5b6b73', marginBottom: 8 }}>No verified artisans match yet.</Text>
          <Button title="Request a provider anyway" onPress={() => onRequest(service)} />
        </View>
      ) : null}
      {(list || []).map((a) => {
        const name = a.businessName || a.fullName;
        return (
          <View key={a.id} style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#dde5ea' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{initials(name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 16 }}>{name}</Text>
                <Text style={{ color: '#157f4b', fontSize: 12, fontWeight: '600' }}>✔ Verified</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
              {a.services.map((sv) => (
                <Text key={sv} onPress={() => onRequest(sv, { id: a.id, name })} style={{ backgroundColor: '#e6f1f5', color: colors.brand, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, marginRight: 6, marginBottom: 6, fontSize: 12, overflow: 'hidden' }}>{sv}</Text>
              ))}
            </View>
            <Text style={{ color: '#5b6b73', marginBottom: 10 }}>📍 {a.area}{a.experienceYears ? `  ·  ${a.experienceYears} yrs experience` : ''}</Text>
            <Button title={`Request ${name}`} onPress={() => onRequest(a.services[0], { id: a.id, name })} />
          </View>
        );
      })}
    </View>
  );
}
