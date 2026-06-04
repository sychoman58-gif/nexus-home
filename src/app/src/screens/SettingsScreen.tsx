import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useHAConnection } from '../context/HAContext';

export default function SettingsScreen() {
  const { connected, connecting, connectionError, connect, disconnect } = useHAConnection();
  const [url, setUrl]     = useState('');
  const [token, setToken] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('@nexus/ha_url').then(v => { if (v) setUrl(v); });
    AsyncStorage.getItem('@nexus/ha_token').then(v => { if (v) setToken(v); });
  }, []);

  const handleConnect = async () => {
    if (!url || !token) {
      Alert.alert('Missing fields', 'Enter both the HA URL and your access token.');
      return;
    }
    await connect(url, token);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>HOME ASSISTANT</Text>

      <Text style={styles.label}>URL</Text>
      <TextInput
        style={styles.input}
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="http://homeassistant.local:8123"
        placeholderTextColor="#4a4845"
      />

      <Text style={styles.label}>Long-Lived Access Token</Text>
      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        placeholder="Paste token here"
        placeholderTextColor="#4a4845"
      />

      {connectionError && <Text style={styles.error}>{connectionError}</Text>}

      <TouchableOpacity
        style={[styles.button, connecting && styles.buttonDisabled]}
        onPress={connected ? disconnect : handleConnect}
        disabled={connecting}
      >
        <Text style={styles.buttonText}>
          {connecting ? 'CONNECTING…' : connected ? 'DISCONNECT' : 'CONNECT'}
        </Text>
      </TouchableOpacity>

      <View style={styles.statusRow}>
        <View style={[styles.dot, { backgroundColor: connected ? '#4caf7d' : '#ff4f4f' }]} />
        <Text style={styles.statusText}>{connected ? 'Connected' : 'Disconnected'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#0d0e10', padding: 24, paddingTop: 60 },
  heading:        { color: '#f5a623', fontFamily: 'SpaceMono', fontSize: 13, letterSpacing: 2, marginBottom: 32 },
  label:          { color: '#8a8882', fontSize: 11, letterSpacing: 1, marginBottom: 6, marginTop: 16 },
  input:          { backgroundColor: '#161719', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 8, color: '#f0ede8', padding: 12, fontSize: 14 },
  button:         { backgroundColor: '#f5a623', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 28 },
  buttonDisabled: { opacity: 0.5 },
  buttonText:     { color: '#0d0e10', fontFamily: 'SpaceMono', fontSize: 13, letterSpacing: 1 },
  error:          { color: '#ff4f4f', fontSize: 13, marginTop: 8 },
  statusRow:      { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  dot:            { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  statusText:     { color: '#8a8882', fontSize: 13 },
});
