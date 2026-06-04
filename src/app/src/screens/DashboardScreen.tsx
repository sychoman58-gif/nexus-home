import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useEntityState, useHAConnection } from '../context/HAContext';
import { HAService, SolarData } from '../services/HAService';

// ─── COLOURS (from design system) ────────────────────────────────────────────
const C = {
  bg:       '#0d0e10',
  surface:  '#161719',
  surface2: '#1e2024',
  border:   'rgba(255,255,255,0.07)',
  border2:  'rgba(255,255,255,0.14)',
  accent:   '#f5a623',
  accent2:  '#ff6b35',
  text:     '#f0ede8',
  text2:    '#8a8882',
  text3:    '#4a4845',
  green:    '#4caf7d',
  blue:     '#4a9eff',
  red:      '#ff4f4f',
};

// ─── MOCK DATA (replaces live HA data until connected) ────────────────────────
const ROOMS = [
  { id: 'lounge',   name: 'Lounge',    devices: 4, dots: ['on','on','cam'] },
  { id: 'bedroom',  name: 'Bedroom',   devices: 4, dots: ['off','off'] },
  { id: 'entrance', name: 'Entrance',  devices: 2, dots: ['cam','cam'] },
  { id: 'carport',  name: 'Carport',   devices: 2, dots: ['off','cam'] },
  { id: 'pergola',  name: 'Pergola',   devices: 1, dots: ['cam'] },
];

const SCENES = ['Morning', 'Work', 'Away', 'Evening', 'Night'];

const DEVICES = [
  // Lights
  { id: 'light.dining_light',              name: 'Dining Light',    type: 'light',  on: false, detail: 'Off' },
  { id: 'light.floorstander',              name: 'Floorstander',    type: 'light',  on: false, detail: 'Off' },
  { id: 'light.lamp',                      name: 'Lamp',            type: 'light',  on: false, detail: 'Off' },
  { id: 'light.candle',                    name: 'Candle',          type: 'light',  on: false, detail: 'Off' },
  { id: 'light.tube',                      name: 'Tube',            type: 'light',  on: false, detail: 'Off' },
  { id: 'light.b1',                        name: 'Bedroom B1',      type: 'light',  on: false, detail: 'Off' },
  { id: 'light.b2',                        name: 'Bedroom B2',      type: 'light',  on: false, detail: 'Off' },
  { id: 'light.d1',                        name: 'D1',              type: 'light',  on: false, detail: 'Off' },
  { id: 'light.d2',                        name: 'D2',              type: 'light',  on: false, detail: 'Off' },
  { id: 'light.d3',                        name: 'D3',              type: 'light',  on: false, detail: 'Off' },
  { id: 'light.controller_rgb_d81bf6',     name: 'RGB D81BF6',      type: 'light',  on: false, detail: 'Off' },
  { id: 'light.controller_rgb_ir_01fdae',  name: 'RGB IR 01FDAE',   type: 'light',  on: false, detail: 'Off' },
  // Cameras
  { id: 'camera.front_entry', name: 'Front Entry', type: 'camera', on: true, detail: 'REC' },
  { id: 'camera.carport',     name: 'Carport',     type: 'camera', on: true, detail: 'REC' },
  { id: 'camera.pergola',     name: 'Pergola',     type: 'camera', on: true, detail: 'REC' },
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTime(): string {
  return new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatDate(): string {
  return new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ─── SUB-COMPONENTS ───────────────────────────────────────────────────────────

function TopBar() {
  return (
    <View style={s.topBar}>
      <Text style={s.logo}>NEXUS <Text style={s.logoSub}>HOME</Text></Text>
      <View style={s.topBarRight}>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={s.iconText}>⌕</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={s.iconText}>🔔</Text>
          <View style={s.notifDot} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Greeting({ connected }: { connected: boolean }) {
  const [time, setTime] = useState(formatTime());
  useEffect(() => {
    const t = setInterval(() => setTime(formatTime()), 30000);
    return () => clearInterval(t);
  }, []);
  const activeCount = DEVICES.filter(d => d.on).length;
  return (
    <View style={s.greeting}>
      <Text style={s.greetingTime}>{time}  ·  {formatDate()}</Text>
      <Text style={s.greetingText}>{getGreeting()}</Text>
      <Text style={s.greetingSub}>
        <Text style={{ color: C.green }}>{activeCount} devices active</Text>
        {connected ? '  ·  Connected to HA' : '  ·  Not connected'}
      </Text>
    </View>
  );
}

function SceneStrip() {
  const [active, setActive] = useState('Morning');
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.sceneScroll} contentContainerStyle={s.sceneContent}>
      {SCENES.map(scene => (
        <TouchableOpacity
          key={scene}
          style={[s.sceneChip, active === scene && s.sceneChipActive]}
          onPress={() => {
            setActive(scene);
            HAService.activateScene(`scene.${scene.toLowerCase()}_mode`).catch(() => {});
          }}
        >
          <Text style={[s.sceneChipText, active === scene && s.sceneChipTextActive]}>{scene}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

function EnergyBanner() {
  const [solar, setSolar] = useState<SolarData | null>(null);
  useEffect(() => {
    const unsub = HAService.onAnyStateChange(() => setSolar(HAService.getSolarData()));
    return unsub;
  }, []);

  const solarKw = solar?.solarKw ?? '3.24';
  const usageKw = solar?.usageKw ?? '1.87';
  const exportKw = solar?.gridKw ?? '1.37';
  // Coverage = solar / usage. Cap at 100% (exporting means >100% coverage).
  const pct = Math.min(100, Math.round((parseFloat(solarKw) / (parseFloat(usageKw) + 0.001)) * 100));

  return (
    <View style={s.energyBanner}>
      <View style={s.energyAccentBar} />
      <Text style={s.energyLabel}>SOLAR  ·  LIVE</Text>
      <View style={s.energyRow}>
        <View>
          <Text style={[s.energyVal, { color: C.accent }]}>{solarKw} <Text style={s.energyUnit}>kW</Text></Text>
          <Text style={s.energyStatLabel}>Generating</Text>
        </View>
        <View>
          <Text style={[s.energyVal, { color: C.text2 }]}>{usageKw} <Text style={s.energyUnit}>kW</Text></Text>
          <Text style={s.energyStatLabel}>Using</Text>
        </View>
        <View>
          <Text style={[s.energyVal, { color: C.blue }]}>{exportKw} <Text style={s.energyUnit}>kW</Text></Text>
          <Text style={s.energyStatLabel}>Exporting</Text>
        </View>
      </View>
      <View style={s.energyTrack}>
        <View style={[s.energyFill, { width: `${Math.min(pct, 100)}%` as any }]} />
      </View>
      <View style={s.energyBarLabels}>
        <Text style={s.energyBarLabel}>Solar coverage</Text>
        <Text style={[s.energyBarLabel, { color: C.accent }]}>{pct}%</Text>
      </View>
    </View>
  );
}

function RoomCards() {
  const [activeRoom, setActiveRoom] = useState('living');
  return (
    <>
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>ROOMS</Text>
        <TouchableOpacity><Text style={s.sectionAction}>See all</Text></TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.roomScroll} contentContainerStyle={s.roomContent}>
        {ROOMS.map(room => (
          <TouchableOpacity
            key={room.id}
            style={[s.roomCard, activeRoom === room.id && s.roomCardActive]}
            onPress={() => setActiveRoom(room.id)}
          >
            <View style={[s.roomIcon, activeRoom === room.id && s.roomIconActive]}>
              <Text style={{ fontSize: 14 }}>🏠</Text>
            </View>
            <Text style={s.roomName}>{room.name}</Text>
            <Text style={s.roomDevices}>{room.devices} devices</Text>
            <View style={s.dotRow}>
              {room.dots.map((d, i) => (
                <View key={i} style={[s.dot, d === 'on' && s.dotOn, d === 'cam' && s.dotCam]} />
              ))}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </>
  );
}

function Toggle({ on, onPress, type = 'light' }: { on: boolean; onPress: () => void; type?: string }) {
  const activeColor = type === 'camera' ? C.blue : C.accent;
  return (
    <TouchableOpacity
      style={[s.toggle, on && { backgroundColor: activeColor, borderColor: activeColor }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[s.toggleThumb, on && s.toggleThumbOn]} />
    </TouchableOpacity>
  );
}

function DeviceCard({ device }: { device: typeof DEVICES[0] }) {
  const haState = useEntityState(device.id);
  const isOn = haState ? haState.state === 'on' : device.on;
  const brightness = haState?.attributes?.brightness_pct as number | undefined;
  const detail = isOn ? (brightness ? `${Math.round(brightness)}%` : 'On') : 'Off';

  const toggle = () => HAService.toggle(device.id).catch(() => {});

  return (
    <TouchableOpacity
      key={device.id}
      style={[s.deviceCard, isOn && (device.type === 'camera' ? s.deviceCardCam : s.deviceCardOn)]}
      onPress={toggle}
      activeOpacity={0.8}
    >
      <View style={s.deviceTop}>
        <View style={[s.deviceIcon, isOn && (device.type === 'camera' ? s.deviceIconCam : s.deviceIconOn)]}>
          <Text style={{ fontSize: 13 }}>
            {device.type === 'light' ? '💡' : device.type === 'camera' ? '📷' : '📺'}
          </Text>
        </View>
        <Toggle on={isOn} onPress={toggle} type={device.type} />
      </View>
      <Text style={s.deviceName}>{device.name}</Text>
      <Text style={[s.deviceDetail, isOn && (device.type === 'camera' ? { color: C.blue } : { color: C.accent })]}>
        {detail}
      </Text>
      {device.type === 'light' && isOn && brightness && (
        <View style={s.brightnessRow}>
          <View style={s.brightnessTrack}>
            <View style={[s.brightnessFill, { width: brightness }]} />
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}

function DeviceGrid() {
  return (
    <>
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>DEVICES</Text>
        <TouchableOpacity><Text style={s.sectionAction}>See all</Text></TouchableOpacity>
      </View>
      <View style={s.deviceGrid}>
        {DEVICES.map(device => (
          <DeviceCard key={device.id} device={device} />
        ))}
      </View>
    </>
  );
}

// ─── SCREEN ───────────────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const { connected } = useHAConnection();
  return (
    <View style={s.root}>
      <TopBar />
      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        <Greeting connected={connected} />
        <SceneStrip />
        <EnergyBanner />
        <RoomCards />
        <DeviceGrid />
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root:               { flex: 1, backgroundColor: C.bg },
  scroll:             { flex: 1 },

  // Top bar
  topBar:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  logo:               { color: C.accent, fontSize: 15, letterSpacing: 2, fontWeight: '700' },
  logoSub:            { color: C.text2, fontWeight: '400' },
  topBarRight:        { flexDirection: 'row', gap: 8 },
  iconBtn:            { width: 36, height: 36, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  iconText:           { fontSize: 15, color: C.text2 },
  notifDot:           { position: 'absolute', top: 6, right: 6, width: 7, height: 7, backgroundColor: C.accent, borderRadius: 4 },

  // Greeting
  greeting:           { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  greetingTime:       { color: C.text3, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 },
  greetingText:       { color: C.text, fontSize: 22, fontWeight: '500', marginBottom: 2 },
  greetingSub:        { color: C.text2, fontSize: 13 },

  // Scenes
  sceneScroll:        { paddingTop: 16 },
  sceneContent:       { paddingHorizontal: 20, gap: 8 },
  sceneChip:          { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 20 },
  sceneChipActive:    { backgroundColor: C.accent, borderColor: C.accent },
  sceneChipText:      { color: C.text2, fontSize: 13, fontWeight: '500' },
  sceneChipTextActive:{ color: '#1a0d00' },

  // Energy banner
  energyBanner:       { marginHorizontal: 20, marginTop: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 16, overflow: 'hidden' },
  energyAccentBar:    { position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundColor: C.accent },
  energyLabel:        { color: C.text3, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 12 },
  energyRow:          { flexDirection: 'row', justifyContent: 'space-between' },
  energyVal:          { fontSize: 18, fontWeight: '700' },
  energyUnit:         { fontSize: 12, fontWeight: '400' },
  energyStatLabel:    { color: C.text3, fontSize: 11, marginTop: 2 },
  energyTrack:        { marginTop: 14, height: 4, backgroundColor: C.surface2, borderRadius: 2, overflow: 'hidden' },
  energyFill:         { height: '100%', backgroundColor: C.accent, borderRadius: 2 },
  energyBarLabels:    { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  energyBarLabel:     { color: C.text3, fontSize: 11 },

  // Section header
  sectionHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 12 },
  sectionTitle:       { color: C.text3, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase' },
  sectionAction:      { color: C.accent, fontSize: 12 },

  // Room cards
  roomScroll:         {},
  roomContent:        { paddingHorizontal: 20, gap: 12 },
  roomCard:           { width: 130, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 14 },
  roomCardActive:     { borderColor: C.accent, backgroundColor: 'rgba(245,166,35,0.08)' },
  roomIcon:           { width: 32, height: 32, backgroundColor: C.surface2, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  roomIconActive:     { backgroundColor: 'rgba(245,166,35,0.15)' },
  roomName:           { color: C.text, fontSize: 13, fontWeight: '500', marginBottom: 2 },
  roomDevices:        { color: C.text3, fontSize: 11 },
  dotRow:             { flexDirection: 'row', gap: 4, marginTop: 8, flexWrap: 'wrap' },
  dot:                { width: 6, height: 6, borderRadius: 3, backgroundColor: C.text3 },
  dotOn:              { backgroundColor: C.green },
  dotCam:             { backgroundColor: C.blue },

  // Device grid
  deviceGrid:         { paddingHorizontal: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  deviceCard:         { flexBasis: '47%', flexGrow: 1, maxWidth: '49%', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 14 },
  deviceCardOn:       { borderColor: 'rgba(245,166,35,0.3)', backgroundColor: 'rgba(245,166,35,0.05)' },
  deviceCardCam:      { borderColor: 'rgba(74,158,255,0.3)', backgroundColor: 'rgba(74,158,255,0.05)' },
  deviceTop:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  deviceIcon:         { width: 28, height: 28, backgroundColor: C.surface2, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  deviceIconOn:       { backgroundColor: 'rgba(245,166,35,0.15)' },
  deviceIconCam:      { backgroundColor: 'rgba(74,158,255,0.12)' },
  deviceName:         { color: C.text, fontSize: 13, fontWeight: '500', marginBottom: 2 },
  deviceDetail:       { color: C.text3, fontSize: 10 },
  brightnessRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  brightnessTrack:    { flex: 1, height: 3, backgroundColor: C.surface2, borderRadius: 2, overflow: 'hidden' },
  brightnessFill:     { height: '100%', backgroundColor: C.accent, borderRadius: 2 },
  brightnessVal:      { color: C.text3, fontSize: 10, minWidth: 24, textAlign: 'right' },

  // Toggle
  toggle:             { width: 32, height: 18, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 9 },
  toggleThumb:        { position: 'absolute', top: 2, left: 2, width: 12, height: 12, backgroundColor: C.text3, borderRadius: 6 },
  toggleThumbOn:      { left: 16, backgroundColor: '#fff' },
});
