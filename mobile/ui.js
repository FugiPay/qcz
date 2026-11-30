import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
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
