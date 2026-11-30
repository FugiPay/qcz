import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TouchableOpacity, Linking, ActivityIndicator, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api } from './api';
import { colors, Button } from './ui';
import ClientScreen from './ClientScreen';
import ArtisansScreen from './ArtisansScreen';
import ProviderScreen from './ProviderScreen';

export default function App() {
  const [tab, setTab] = useState('home');
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');
  const [prefill, setPrefill] = useState({ service: '', provider: null });
  const requestService = (service = '', provider = null) => { setPrefill({ service, provider }); setTab('client'); };

  const load = () => { setErr(''); api.meta().then(setMeta).catch(() => setErr('Cannot reach the server. Check your connection.')); };
  useEffect(load, []);

  const Tab = ({ id, label }) => (
    <TouchableOpacity onPress={() => setTab(id)} style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderBottomColor: tab === id ? colors.accent : 'transparent' }}>
      <Text style={{ textAlign: 'center', fontWeight: '700', color: colors.brand }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#073a4c', paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0, }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: '#073a4c', paddingTop: 12 }}>
        <Text style={{ textAlign: 'center', fontSize: 20, fontWeight: '800', color: '#fff', paddingBottom: 10 }}>
          Quick Connect <Text style={{ color: colors.accent }}>Zambia</Text>
        </Text>
        <View style={{ backgroundColor: '#fff', flexDirection: 'row' }}>
          <Tab id="home" label="Home" />
          <Tab id="artisans" label="Browse" />
          <Tab id="client" label="Request" />
          <Tab id="provider" label="Join" />
        </View>
      </View>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {err ? (
          <View><Text style={{ color: '#b42318', marginBottom: 8 }}>{err}</Text><Button title="Retry" onPress={load} /></View>
        ) : !meta ? (
          <ActivityIndicator color={colors.brand} />
        ) : tab === 'home' ? (
          <View>
            <Text style={{ fontSize: 24, fontWeight: '800', marginBottom: 8 }}>Verified service providers across Zambia</Text>
            <Text style={{ marginBottom: 16 }}>No fee for clients. Agree the price and pay the provider directly. We connect you within 30 minutes during working hours.</Text>
            <Button title="Browse artisans" onPress={() => setTab('artisans')} />
            <Button title="Request a provider" secondary onPress={() => requestService('')} />
            <Button title="I am an artisan" secondary onPress={() => setTab('provider')} />
            <Button title="Call / WhatsApp 0976392848" secondary onPress={() => Linking.openURL('tel:0976392848')} />
            <Text style={{ color: '#5b6b73', marginTop: 8 }}>Sun–Thu 08:00–17:00 · Fri 08:00–14:00 · Sat off</Text>
          </View>
        ) : tab === 'artisans' ? (
          <ArtisansScreen meta={meta} onRequest={requestService} />
        ) : tab === 'client' ? (
          <ClientScreen key={`${prefill.service}-${prefill.provider?.id || ''}`} meta={meta} prefillService={prefill.service} prefillProvider={prefill.provider} />
        ) : (
          <ProviderScreen meta={meta} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
