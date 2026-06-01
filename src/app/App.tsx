import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { HAProvider } from './src/context/HAContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <HAProvider>
      <StatusBar style="light" />
      <AppNavigator />
    </HAProvider>
  );
}
