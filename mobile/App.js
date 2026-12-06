import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TouchableOpacity, Linking, ActivityIndicator, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api, WEB_URL } from './api';
import { colors, Button } from './ui';
import BrowseScreen from './BrowseScreen';
import ClientScreen from './ClientScreen';
import ProviderScreen from './ProviderScreen';

export default function App() {
  const [tab, setTab] = useState('home');
  const [category, setCategory] = useState('');
  const [prefill, setPrefill] = useState({ service: '', provider: null });
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');

  const load = () => { setErr(''); api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Check your connection.')); };
  useEffect(load, []);
  const openCategory = (id) => { setCategory(id); setTab('browse'); };
  const requestService = (service = '', provider = null) => { setPrefill({ service, provider }); setTab('request'); };

  const Tab = ({ id, label }) => (
    <TouchableOpacity
      onPress={() => (id === 'browse' ? openCategory('') : id === 'request' ? requestService() : setTab(id))}
      style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderBottomColor: tab === id ? colors.accent : 'transparent' }}
    >
      <Text style={{ textAlign: 'center', fontWeight: '700', color: colors.brand, fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#073a4c', paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0 }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: '#073a4c', paddingTop: 12 }}>
        <Text style={{ textAlign: 'center', fontSize: 20, fontWeight: '800', color: '#fff', paddingBottom: 10 }}>
          Quick Connect <Text style={{ color: colors.accent }}>Zambia</Text>
        </Text>
        <View style={{ backgroundColor: '#fff', flexDirection: 'row' }}>
          <Tab id="home" label="Home" />
          <Tab id="browse" label="Browse" />
          <Tab id="request" label="Request" />
          <Tab id="provider" label="Join" />
        </View>
      </View>
      {meta?.banner ? <View style={{ backgroundColor: colors.brand, padding: 10 }}><Text style={{ color: '#fff', textAlign: 'center', fontWeight: '600' }}>{meta.banner.text}</Text></View> : null}
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {err ? (
          <View><Text style={{ color: '#b42318', marginBottom: 8 }}>{err}</Text><Button title="Retry" onPress={load} /></View>
        ) : !meta ? (
          <ActivityIndicator color={colors.brand} />
        ) : tab === 'home' ? (
          <View>
            <Text style={{ fontSize: 24, fontWeight: '800', marginBottom: 8 }}>Find people you can trust</Text>
            <Text style={{ marginBottom: 16 }}>Six service lines: Artisans & Technicians, Domestic Workers, Errands & Delivery, Transport & Ride Sharing, Property & Real Estate, and Event & Equipment Hire. Pay a K5 booking fee and we connect you, targeting 30 minutes during working hours.</Text>
            {meta.categories.map((c, i) => (
              <TouchableOpacity key={c.id} onPress={() => openCategory(c.id)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#dde5ea' }}>
                <Text style={{ fontSize: 26, marginRight: 12 }}>{c.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', fontSize: 16 }}>{String(i + 1).padStart(2, '0')}. {c.name}</Text>
                  <Text style={{ color: '#5b6b73', fontSize: 12 }}>{c.blurb}</Text>
                </View>
              </TouchableOpacity>
            ))}
            <Button title="Request a provider" onPress={() => requestService()} />
            <Button title="I am a provider" secondary onPress={() => setTab('provider')} />
            <Button title="Call / WhatsApp 0976392848" secondary onPress={() => Linking.openURL('tel:0976392848')} />
            <Button title="FAQs & Help" secondary onPress={() => Linking.openURL(`${WEB_URL}/#faq`)} />
            <Button title="Privacy Policy" secondary onPress={() => Linking.openURL(`${WEB_URL}/#privacy`)} />
            <Text style={{ color: '#5b6b73', marginTop: 8, fontSize: 12 }}>Sun–Thu 08:00–17:00 · Fri 08:00–14:00. Weekly rest: Fri 14:00 to Sat 18:00 (requests queue and are handled from Sat 18:00). QCZ is a connector, not an employer. We do not employ, supervise or guarantee providers.</Text>
          </View>
        ) : tab === 'browse' ? (
          <BrowseScreen key={category} meta={meta} initialCategory={category} onRequest={requestService} />
        ) : tab === 'request' ? (
          <ClientScreen key={`${prefill.service}-${prefill.provider?.id || ''}`} meta={meta} prefillService={prefill.service} prefillProvider={prefill.provider} />
        ) : (
          <ProviderScreen meta={meta} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
