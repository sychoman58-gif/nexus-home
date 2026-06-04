import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AutomationsScreen from '../screens/AutomationsScreen';
import CamerasScreen from '../screens/CamerasScreen';
import DashboardScreen from '../screens/DashboardScreen';
import EnergyScreen from '../screens/EnergyScreen';
import SettingsScreen from '../screens/SettingsScreen';

export type RootTabParamList = {
  Home: undefined;
  Cameras: undefined;
  Energy: undefined;
  Automations: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

// Simple text icons until vector icons are added
const TAB_ICONS: Record<string, string> = {
  Home:        '⌂',
  Cameras:     '◉',
  Energy:      '⚡',
  Automations: '⚙',
  Settings:    '≡',
};

function Tabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 20, color }}>{TAB_ICONS[route.name]}</Text>
          ),
          tabBarStyle: {
            backgroundColor: '#161719',
            borderTopColor: 'rgba(255,255,255,0.07)',
            borderTopWidth: 1,
            height: 64 + insets.bottom,
            paddingBottom: insets.bottom,
          },
          tabBarActiveTintColor:   '#f5a623',
          tabBarInactiveTintColor: '#4a4845',
          tabBarLabelStyle: {
            fontSize: 10,
            letterSpacing: 1,
            fontFamily: 'SpaceMono',
          },
        })}
      >
        <Tab.Screen name="Home"        component={DashboardScreen} />
        <Tab.Screen name="Cameras"     component={CamerasScreen} />
        <Tab.Screen name="Energy"      component={EnergyScreen} />
        <Tab.Screen name="Automations" component={AutomationsScreen} />
        <Tab.Screen name="Settings"    component={SettingsScreen} />
      </Tab.Navigator>
    );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Tabs />
    </NavigationContainer>
  );
}
