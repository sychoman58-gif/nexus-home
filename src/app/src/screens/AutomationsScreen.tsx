import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function AutomationsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Automations</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0d0e10' },
  text: { color: '#f0ede8', fontFamily: 'SpaceMono', fontSize: 18 },
});
