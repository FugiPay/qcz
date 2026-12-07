import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Picker } from '@react-native-picker/picker';

export const colors = { brand: '#0a4f66', accent: '#f59e0b', bg: '#f4f8fa' };

export const Field = ({ label, hint, error, children }) => (
  <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    {hint ? <Text style={s.hint}>{hint}</Text> : null}
    {children}
    {error ? <Text style={s.error}>{error}</Text> : null}
  </View>
);

export const Input = (p) => <TextInput style={s.input} placeholderTextColor="#8a99a1" {...p} />;

export const Select = ({ value, onChange, options, placeholder = 'Choose…' }) => (
  <View style={s.pickerWrap}>
    <Picker selectedValue={value} onValueChange={onChange}>
      <Picker.Item label={placeholder} value="" />
      {options.map((o) => <Picker.Item key={o} label={o} value={o} />)}
    </Picker>
  </View>
);

export const Button = ({ title, onPress, disabled, secondary }) => (
  <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.btn, secondary && s.btnSecondary, disabled && { opacity: 0.6 }]}>
    <Text style={[s.btnText, secondary && { color: colors.brand }]}>{title}</Text>
  </TouchableOpacity>
);

export const Check = ({ label, checked, onPress }) => (
  <TouchableOpacity onPress={onPress} style={s.check}>
    <Text style={s.box}>{checked ? '☑' : '☐'}</Text>
    <Text style={{ flex: 1 }}>{label}</Text>
  </TouchableOpacity>
);

export const s = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontWeight: '600', marginBottom: 4 },
  hint: { color: '#5b6b73', fontSize: 12, marginBottom: 4 },
  error: { color: '#b42318', fontSize: 12, marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#c3cfd5', borderRadius: 10, padding: 12, backgroundColor: '#fff' },
  pickerWrap: { borderWidth: 1, borderColor: '#c3cfd5', borderRadius: 8, backgroundColor: '#fff' },
  btn: { backgroundColor: colors.brand, padding: 14, borderRadius: 10, alignItems: 'center', marginVertical: 6 },
  btnSecondary: { backgroundColor: '#e3edf1' },
  btnText: { color: '#fff', fontWeight: '700' },
  check: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6 },
  box: { fontSize: 20, marginRight: 8 },
});

// Terms & Conditions pop-up, loaded from the server so the text always matches the web app
import { Modal, ScrollView, ActivityIndicator } from 'react-native';
import { api } from './api';

export function TermsModal({ visible, onClose }) {
  const [t, setT] = React.useState(null);
  React.useEffect(() => { if (visible && !t) api.terms().then(setT).catch(() => setT({ title: 'Terms & Conditions', sections: [], error: true })); }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, padding: 16, paddingTop: 48, backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 20, fontWeight: '800' }}>{t?.title || 'Terms & Conditions'}</Text>
        {t?.subtitle ? <Text style={{ color: '#5b6b73', marginBottom: 8 }}>{t.subtitle}</Text> : null}
        <ScrollView style={{ flex: 1, marginVertical: 8 }}>
          {!t ? <ActivityIndicator color={colors.brand} /> : t.error ? <Text>Could not load the terms. Check your connection.</Text> : (t.sections || []).map((sec, i) => (
            <View key={i} style={{ marginBottom: 12 }}>
              <Text style={{ fontWeight: '700', marginBottom: 4 }}>{sec.h}</Text>
              <Text>{sec.p}</Text>
            </View>
          ))}
        </ScrollView>
        <Button title="Close" onPress={onClose} />
      </View>
    </Modal>
  );
}

const BOOKING_TEMPLATE = `Hello Quick Connect Zambia, I would like to book a service provider.

Full name:
Phone number:
Service needed (e.g. plumber, driver, domestic help):
Town and area / landmark:
What I need done:
Date and time (or "today / urgent"):`;

// Shown instead of a dead end when the server is down or being updated
export const Outage = ({ onRetry }) => (
  <View style={{ backgroundColor: '#fff8e8', borderColor: '#f2dba6', borderWidth: 1, borderRadius: 14, padding: 16, marginVertical: 12 }}>
    <Text style={{ fontWeight: '800', marginBottom: 6 }}>We are updating Quick Connect Zambia right now.</Text>
    <Text style={{ marginBottom: 12 }}>You can still book. Tap the button, fill in the short WhatsApp message, and our dispatch desk will connect you with a provider.</Text>
    <Button title="💬 Book via WhatsApp" onPress={() => Linking.openURL(`https://wa.me/260976392848?text=${encodeURIComponent(BOOKING_TEMPLATE)}`)} />
    {onRetry ? <View style={{ marginTop: 8 }}><Button title="Try again" secondary onPress={onRetry} /></View> : null}
    <Text style={{ marginTop: 8, color: '#5b6b73' }}>Or call 0976 392 848.</Text>
  </View>
);
