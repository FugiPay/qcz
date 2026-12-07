import React, { useEffect, useState } from 'react';
import { Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { api, API_URL } from './api';
import { Input, Select, Button, colors } from './ui';

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function BrowseScreen({ meta, initialCategory = '', onRequest }) {
  const [category, setCategory] = useState(initialCategory);
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const cat = meta.categories.find((c) => c.id === category);

  useEffect(() => { setService(''); }, [category]);
  useEffect(() => {
    const t = setTimeout(() => {
      api.providers({ category, service, q, city }).then((l) => { setList(l); setErr(''); }).catch(() => setErr('Could not load the directory.'));
    }, 300);
    return () => clearTimeout(t);
  }, [category, service, q, city]);

  const Chip = ({ id, label }) => (
    <TouchableOpacity onPress={() => setCategory(id)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, marginRight: 8, borderWidth: 1, borderColor: category === id ? colors.brand : '#dde5ea', backgroundColor: category === id ? colors.brand : '#fff' }}>
      <Text style={{ fontWeight: '600', color: category === id ? '#fff' : '#14232b' }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View>
      <Text style={{ fontSize: 22, fontWeight: '800', marginBottom: 4 }}>{cat ? cat.name : 'Browse the directory'}</Text>
      <Text style={{ color: '#5b6b73', marginBottom: 12 }}>{cat ? cat.blurb : 'Verified people offering services.'} Contact details are shared when QCZ connects you.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <Chip id="" label="All" />
        {meta.categories.map((c) => <Chip key={c.id} id={c.id} label={`${c.icon} ${c.name}`} />)}
      </ScrollView>
      <View style={{ marginBottom: 10 }}><Select value={city} onChange={setCity} options={meta.towns.map((t) => t.name)} placeholder="All Towns" /></View>
      <Input value={q} onChangeText={setQ} placeholder="Search by name, area or details" style={{ marginBottom: 10 }} />
      {cat ? <View style={{ marginBottom: 12 }}><Select value={service} onChange={setService} options={cat.services} placeholder={`All in ${cat.name}`} /></View> : null}

      {err ? <Text style={{ color: '#b42318' }}>{err}</Text> : null}
      {!list && !err ? <ActivityIndicator color={colors.brand} /> : null}
      {list && !list.length ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 6 }}>{city ? `Launching Soon in ${city}!` : 'Nobody is listed here yet.'}</Text>
          <Text style={{ color: '#5b6b73', marginBottom: 8, textAlign: 'center' }}>{city ? 'We are verifying providers here. You can still submit a request and we will do our best to connect you.' : 'Try another category, or request a provider.'}</Text>
          <Button title="Request a provider" onPress={() => onRequest(service)} />
        </View>
      ) : null}

      {(list || []).map((a) => {
        const name = a.businessName || a.fullName;
        const provider = { id: a.id, name };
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
                <Text key={sv} onPress={() => onRequest(sv, provider)} style={{ backgroundColor: '#e6f1f5', color: colors.brand, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, marginRight: 6, marginBottom: 6, fontSize: 12, overflow: 'hidden' }}>{sv}</Text>
              ))}
            </View>
            {a.rating ? <Text style={{ color: '#b7791f', marginBottom: 6 }}>{'★'.repeat(Math.round(a.rating.avg))}{'☆'.repeat(5 - Math.round(a.rating.avg))}  <Text style={{ color: '#5b6b73' }}>{a.rating.avg} ({a.rating.count})</Text></Text> : null}
            {a.details ? <Text style={{ marginBottom: 6 }}>{a.details}</Text> : null}
            {a.photos?.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>{a.photos.map((id) => <Image key={id} source={{ uri: `${API_URL}/photos/${id}` }} style={{ width: 84, height: 84, borderRadius: 8, marginRight: 6 }} />)}</ScrollView> : null}
            <Text style={{ color: '#5b6b73', marginBottom: 10 }}>📍 {[a.area, a.city].filter(Boolean).join(', ')}{a.experienceYears ? `  ·  ${a.experienceYears} yrs experience` : ''}</Text>
            <Button title={`Request ${name}`} onPress={() => onRequest(a.services[0], provider)} />
          </View>
        );
      })}
    </View>
  );
}
