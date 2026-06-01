import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { HAService } from '../services/HAService';

// ─── COLOURS ──────────────────────────────────────────────────────────────────
const C = {
  bg: '#0d0e10', surface: '#161719', surface2: '#1e2024',
  border: 'rgba(255,255,255,0.07)', border2: 'rgba(255,255,255,0.14)',
  accent: '#f5a623', text: '#f0ede8', text2: '#8a8882', text3: '#4a4845',
  green: '#4caf7d', blue: '#4a9eff', red: '#ff4f4f', purple: '#9b72cf',
};

// ─── TYPES & DATA ─────────────────────────────────────────────────────────────
type Category = 'schedule' | 'motion' | 'security' | 'energy' | 'presence';

interface Automation {
  id: string;
  name: string;
  trigger: string;
  category: Category;
  enabled: boolean;
  lastRun: string;
  chips: string[];
}

const AUTOMATIONS: Automation[] = [
  { id: 'automation.morning_routine',   name: 'Morning Routine',    trigger: 'Daily at 6:30 AM',       category: 'schedule', enabled: true,  lastRun: 'Today 6:30 AM',    chips: ['⏰ 6:30 AM', '📅 Weekdays'] },
  { id: 'automation.security_night',    name: 'Security Night Mode', trigger: 'Daily at 10:00 PM',      category: 'security', enabled: true,  lastRun: 'Yesterday 10:00 PM',chips: ['⏰ 10:00 PM', '🔒 Daily'] },
  { id: 'automation.solar_export_boost',name: 'Solar Export Boost',  trigger: 'Solar > 4 kW',           category: 'energy',   enabled: true,  lastRun: 'Today 12:14 PM',   chips: ['☀️ Solar > 4kW', '⚡ Fronius'] },
  { id: 'automation.motion_lights',     name: 'Motion Lights',       trigger: 'Motion detected',        category: 'motion',   enabled: true,  lastRun: 'Today 3:41 PM',    chips: ['👁 Motion', '💡 Lights'] },
  { id: 'automation.guest_arrival',     name: 'Guest Arrival',       trigger: 'Front door unlocked',    category: 'presence', enabled: false, lastRun: '3 days ago',        chips: ['🚪 Front Door', '🏠 Presence'] },
  { id: 'automation.away_mode',         name: 'Away Mode',           trigger: 'Everyone leaves home',   category: 'presence', enabled: true,  lastRun: 'Today 8:52 AM',    chips: ['📍 Presence', '🔒 Security'] },
  { id: 'automation.evening_scene',     name: 'Evening Scene',       trigger: 'Daily at sunset',        category: 'schedule', enabled: true,  lastRun: 'Yesterday 7:23 PM',chips: ['🌅 Sunset', '💡 Scene'] },
];

const CATEGORY_META: Record<Category, { color: string; bg: string; icon: string }> = {
  schedule: { color: C.accent,  bg: 'rgba(245,166,35,0.1)',  icon: '⏰' },
  motion:   { color: C.red,     bg: 'rgba(255,79,79,0.1)',   icon: '👁' },
  security: { color: C.purple,  bg: 'rgba(155,114,207,0.12)',icon: '🔒' },
  energy:   { color: C.green,   bg: 'rgba(76,175,125,0.1)',  icon: '⚡' },
  presence: { color: C.blue,    bg: 'rgba(74,158,255,0.1)',  icon: '📍' },
};

const FILTERS = ['All', 'Schedule', 'Motion', 'Security', 'Energy', 'Presence'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// ─── TOGGLE ───────────────────────────────────────────────────────────────────
function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[s.toggle, on && s.toggleOn]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[s.toggleThumb, on && s.toggleThumbOn]} />
    </TouchableOpacity>
  );
}

// ─── AUTOMATION CARD ──────────────────────────────────────────────────────────
function AutoCard({ auto, onToggle }: { auto: Automation; onToggle: (id: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [running, setRunning]   = useState(false);
  const meta = CATEGORY_META[auto.category];

  const handleRunNow = () => {
    setRunning(true);
    HAService.triggerAutomation(auto.id).catch(() => {});
    setTimeout(() => setRunning(false), 3000);
  };

  return (
    <View style={[s.autoCard, auto.enabled && s.autoCardActive, running && s.autoCardRunning]}>
      {/* Header row */}
      <TouchableOpacity style={s.autoHeader} onPress={() => setExpanded(e => !e)} activeOpacity={0.7}>
        <View style={[s.autoIcon, { backgroundColor: meta.bg }]}>
          <Text style={{ fontSize: 16 }}>{meta.icon}</Text>
        </View>
        <View style={s.autoMain}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.autoName} numberOfLines={1}>{auto.name}</Text>
            {running && (
              <View style={s.runningPill}>
                <View style={s.runningDot} />
                <Text style={s.runningText}>RUNNING</Text>
              </View>
            )}
          </View>
          <Text style={s.autoTrigger}>{auto.trigger}</Text>
        </View>
        <Toggle on={auto.enabled} onPress={() => onToggle(auto.id)} />
      </TouchableOpacity>

      {/* Expanded body */}
      {expanded && (
        <View style={s.autoBody}>
          <View style={s.chipRow}>
            {auto.chips.map(chip => (
              <View key={chip} style={s.chip}>
                <Text style={s.chipText}>{chip}</Text>
              </View>
            ))}
          </View>
          <Text style={s.lastRun}>Last run: <Text style={{ color: C.text2 }}>{auto.lastRun}</Text></Text>
          <View style={s.actionRow}>
            <TouchableOpacity style={[s.actionBtn, s.actionBtnTrigger]} onPress={handleRunNow}>
              <Text style={[s.actionBtnText, { color: C.accent }]}>▶ Run Now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.actionBtn}>
              <Text style={s.actionBtnText}>✏ Edit in HA</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.actionBtn, s.actionBtnDanger]}
              onPress={() => Alert.alert('Remove', `Remove "${auto.name}" from view?`, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: () => {} },
              ])}
            >
              <Text style={[s.actionBtnText, { color: C.red }]}>✕</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

// ─── SCHEDULE BUILDER ─────────────────────────────────────────────────────────
function ScheduleBuilder() {
  const [onTime,  setOnTime]  = useState('06:30');
  const [offTime, setOffTime] = useState('22:00');
  const [days, setDays] = useState([true, true, true, true, true, false, false]);

  const toggleDay = (i: number) => setDays(prev => prev.map((d, idx) => idx === i ? !d : d));

  return (
    <View style={s.scheduleCard}>
      <Text style={s.scheduleTitle}>QUICK SCHEDULE BUILDER</Text>
      <View style={s.timeRow}>
        <Text style={s.timeLabel}>ON</Text>
        <View style={s.timeInput}>
          <Text style={s.timeInputText}>{onTime}</Text>
        </View>
        <Text style={s.timeSep}>→</Text>
        <Text style={s.timeLabel}>OFF</Text>
        <View style={s.timeInput}>
          <Text style={s.timeInputText}>{offTime}</Text>
        </View>
      </View>
      <View style={s.dayGrid}>
        {DAYS.map((d, i) => (
          <TouchableOpacity
            key={i}
            style={[s.dayBtn, days[i] && s.dayBtnActive]}
            onPress={() => toggleDay(i)}
          >
            <Text style={[s.dayBtnText, days[i] && { color: C.accent }]}>{d}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={s.saveBtn}
        onPress={() => Alert.alert('Saved', 'Schedule saved (ready to wire to HA schedule helper)')}
      >
        <Text style={s.saveBtnText}>💾  Save Schedule</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── SCREEN ───────────────────────────────────────────────────────────────────
export default function AutomationsScreen() {
  const [automations, setAutomations] = useState(AUTOMATIONS);
  const [filter, setFilter] = useState('All');

  const toggleAuto = (id: string) => {
    setAutomations(prev => prev.map(a => {
      if (a.id !== id) return a;
      const next = { ...a, enabled: !a.enabled };
      HAService.setAutomation(id, next.enabled).catch(() => {});
      return next;
    }));
  };

  const active   = automations.filter(a => a.enabled).length;
  const paused   = automations.filter(a => !a.enabled).length;
  const ranToday = 5;
  const total    = automations.length;

  const filtered = automations.filter(a =>
    filter === 'All' ? true : a.category === filter.toLowerCase()
  );

  return (
    <View style={s.root}>
      {/* Top bar */}
      <View style={s.topBar}>
        <Text style={s.pageTitle}>AUTOMATIONS</Text>
        <TouchableOpacity style={s.newBtn}>
          <Text style={s.newBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* Stats row */}
        <View style={s.statsRow}>
          {[
            { val: active,   label: 'Active',    color: C.green },
            { val: paused,   label: 'Paused',    color: C.text2 },
            { val: ranToday, label: 'Ran Today',  color: C.blue },
            { val: total,    label: 'Total',      color: C.accent },
          ].map(({ val, label, color }) => (
            <View key={label} style={s.statBox}>
              <Text style={[s.statVal, { color }]}>{val}</Text>
              <Text style={s.statLabel}>{label.toUpperCase()}</Text>
            </View>
          ))}
        </View>

        {/* Category filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterContent}>
          {FILTERS.map(f => (
            <TouchableOpacity key={f} style={[s.filterTab, filter === f && s.filterTabActive]} onPress={() => setFilter(f)}>
              <Text style={[s.filterTabText, filter === f && s.filterTabTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Section header */}
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>AUTOMATIONS</Text>
          <Text style={s.sectionCount}>{filtered.length} shown</Text>
        </View>

        {/* Automation cards */}
        <View style={s.autoList}>
          {filtered.map(auto => (
            <AutoCard key={auto.id} auto={auto} onToggle={toggleAuto} />
          ))}
        </View>

        {/* Schedule builder */}
        <ScheduleBuilder />

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:               { flex: 1, backgroundColor: C.bg },
  scroll:             { flex: 1 },
  topBar:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  pageTitle:          { color: C.accent, fontSize: 13, letterSpacing: 2 },
  newBtn:             { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(245,166,35,0.1)', borderWidth: 1, borderColor: 'rgba(245,166,35,0.3)', borderRadius: 8 },
  newBtnText:         { color: C.accent, fontSize: 12, fontWeight: '600' },

  statsRow:           { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  statBox:            { flex: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 10, alignItems: 'center' },
  statVal:            { fontSize: 18, fontWeight: '700' },
  statLabel:          { color: C.text3, fontSize: 9, letterSpacing: 1, marginTop: 4 },

  filterContent:      { paddingHorizontal: 20, gap: 8, paddingBottom: 14 },
  filterTab:          { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 20 },
  filterTabActive:    { backgroundColor: 'rgba(245,166,35,0.1)', borderColor: C.accent },
  filterTabText:      { color: C.text2, fontSize: 12, letterSpacing: 0.5 },
  filterTabTextActive:{ color: C.accent },

  sectionHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  sectionTitle:       { color: C.text3, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase' },
  sectionCount:       { color: C.text3, fontSize: 10 },

  autoList:           { gap: 10, paddingHorizontal: 20, marginBottom: 6 },
  autoCard:           { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, overflow: 'hidden' },
  autoCardActive:     { borderColor: 'rgba(76,175,125,0.2)' },
  autoCardRunning:    { borderColor: 'rgba(245,166,35,0.4)' },
  autoHeader:         { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingBottom: 10 },
  autoIcon:           { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  autoMain:           { flex: 1, minWidth: 0 },
  autoName:           { color: C.text, fontSize: 14, fontWeight: '600', marginBottom: 2 },
  autoTrigger:        { color: C.text3, fontSize: 11 },

  toggle:             { width: 38, height: 22, borderRadius: 11, backgroundColor: C.surface2, borderWidth: 1.5, borderColor: C.border2 },
  toggleOn:           { backgroundColor: C.green, borderColor: C.green },
  toggleThumb:        { position: 'absolute', top: 3, left: 3, width: 14, height: 14, borderRadius: 7, backgroundColor: C.text3 },
  toggleThumbOn:      { left: 19, backgroundColor: '#fff' },

  runningPill:        { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(245,166,35,0.1)', borderWidth: 1, borderColor: 'rgba(245,166,35,0.25)', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 2, marginLeft: 8 },
  runningDot:         { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent },
  runningText:        { color: C.accent, fontSize: 9, fontWeight: '700', letterSpacing: 1 },

  autoBody:           { borderTopWidth: 1, borderTopColor: C.border, padding: 12, paddingTop: 12 },
  chipRow:            { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip:               { backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 5 },
  chipText:           { color: C.text2, fontSize: 11 },
  lastRun:            { color: C.text3, fontSize: 10, letterSpacing: 0.5, marginBottom: 10 },
  actionRow:          { flexDirection: 'row', gap: 8 },
  actionBtn:          { flex: 1, paddingVertical: 8, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionBtnTrigger:   { borderColor: 'rgba(245,166,35,0.25)' },
  actionBtnDanger:    { flex: 0, paddingHorizontal: 14, borderColor: 'rgba(255,79,79,0.2)' },
  actionBtnText:      { color: C.text2, fontSize: 11, fontWeight: '500' },

  scheduleCard:       { margin: 16, marginTop: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 16 },
  scheduleTitle:      { color: C.text3, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 14 },
  timeRow:            { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  timeLabel:          { color: C.text2, fontSize: 12, fontWeight: '500', width: 28 },
  timeInput:          { flex: 1, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  timeInputText:      { color: C.text, fontSize: 14, fontWeight: '700' },
  timeSep:            { color: C.text3, fontSize: 12 },
  dayGrid:            { flexDirection: 'row', gap: 6, marginBottom: 14 },
  dayBtn:             { flex: 1, paddingVertical: 7, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, borderRadius: 7, alignItems: 'center' },
  dayBtnActive:       { backgroundColor: 'rgba(245,166,35,0.12)', borderColor: C.accent },
  dayBtnText:         { color: C.text3, fontSize: 10 },
  saveBtn:            { paddingVertical: 10, backgroundColor: 'rgba(245,166,35,0.1)', borderWidth: 1, borderColor: 'rgba(245,166,35,0.3)', borderRadius: 10, alignItems: 'center' },
  saveBtnText:        { color: C.accent, fontSize: 13, fontWeight: '600' },
});
