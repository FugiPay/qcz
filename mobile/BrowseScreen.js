import React, { useEffect, useState } from 'react';
import { Text, View, ScrollView, ActivityIndicator, Image, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, API_URL } from './api';
import { Input, Select, Button, Chip, Pill, Card, Avatar, Stars, Empty, TopBar, Banner, colors } from './ui';

export default function BrowseScreen({ meta, initialCategory = '', initialCity = '', onRequest }) {
  const [category, setCategory] = useState(initialCategory);
  const [service, setService] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState(initialCity);
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);
  const cat = meta.categories.find((c) => c.id === category);

  useEffect(() => { setService(''); }, [category]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api.providers({ category, service, q, city })
        .then((l) => { if (live) { setList(l); setErr(''); } })
        .catch(() => live && setErr('Could not load the directory. Pull down to try again.'))
        .finally(() => live && setRefreshing(false));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [category, service, q, city, tick]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Find a provider" subtitle="Verified people offering services" />
      <View style={{ paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <Input value={q} onChangeText={setQ} placeholder="Search name, area or details" returnKeyType="search" style={{ flex: 1, borderWidth: 0, backgroundColor: 'transparent' }} />
          {q ? <Ionicons name="close-circle" size={18} color={colors.muted} onPress={() => setQ('')} /> : null}
        </View>
      </View>
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: 'center' }} style={{ flexGrow: 0 }}>
          <Chip label="All" active={!category} onPress={() => setCategory('')} />
          {meta.categories.map((c) => <Chip key={c.id} icon={c.icon} label={c.name} active={category === c.id} onPress={() => setCategory(c.id)} />)}
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 8 }}>
        <View style={{ flex: 1, marginRight: cat ? 8 : 0 }}><Select icon="location" value={city} onChange={setCity} options={meta.towns.map((t) => t.name)} placeholder="All towns" title="Choose a town" clearable /></View>
        {cat ? <View style={{ flex: 1 }}><Select icon="funnel" value={service} onChange={setService} options={cat.services} placeholder="Any service" title={`${cat.name}`} clearable /></View> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setTick((x) => x + 1); }} />}>
        {err ? <Banner tone="bad">{err}</Banner> : null}
        {!list && !err ? <ActivityIndicator color={colors.brand} style={{ marginTop: 30 }} /> : null}
        {list && !list.length ? (
          <Empty icon={city ? 'time' : 'people'} title={city ? `Launching soon in ${city}` : 'Nobody is listed here yet'} text={city ? 'We are verifying providers here. You can still submit a request and we will do our best to connect you.' : 'Try another category, or request a provider.'}>
            <Button title="Request a provider" onPress={() => onRequest(service)} />
          </Empty>
        ) : null}
        {list && list.length ? <Text style={{ color: colors.muted, marginBottom: 8, fontSize: 13 }}>{list.length} provider{list.length === 1 ? '' : 's'}. Contact details are shared when QCZ connects you.</Text> : null}

        {(list || []).map((a) => {
          const name = a.businessName || a.fullName;
          const provider = { id: a.id, name };
          return (
            <Card key={a.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <Avatar name={name} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontWeight: '800', fontSize: 16 }}>{name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                    <Ionicons name="shield-checkmark" size={14} color={colors.ok} /><Text style={{ color: colors.ok, fontSize: 12, fontWeight: '700', marginLeft: 4 }}>Verified</Text>
                    {a.experienceYears ? <Text style={{ color: colors.muted, fontSize: 12 }}>  ·  {a.experienceYears} yrs experience</Text> : null}
                  </View>
                </View>
              </View>
              {a.rating ? <View style={{ marginBottom: 8 }}><Stars avg={a.rating.avg} count={a.rating.count} /></View> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{a.services.map((sv) => <Pill key={sv} label={sv} />)}</View>
              {a.details ? <Text style={{ marginVertical: 4, lineHeight: 20, color: '#2a3a42' }}>{a.details}</Text> : null}
              {a.photos?.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>{a.photos.map((id) => <Image key={id} source={{ uri: `${API_URL}/photos/${id}` }} style={{ width: 92, height: 92, borderRadius: 12, marginRight: 8 }} />)}</ScrollView> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 6 }}>
                <Ionicons name="location" size={15} color={colors.muted} /><Text style={{ color: colors.muted, marginLeft: 4 }}>{[a.area, a.city].filter(Boolean).join(', ')}</Text>
              </View>
              <Button title={`Request ${name}`} onPress={() => onRequest(a.services[0], provider)} />
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}
