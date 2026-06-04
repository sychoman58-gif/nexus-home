import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HAProvider } from './src/context/HAContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <HAProvider>
        <StatusBar style="light" />
        <AppNavigator />
      </HAProvider>
    </SafeAreaProvider>
  );
}
