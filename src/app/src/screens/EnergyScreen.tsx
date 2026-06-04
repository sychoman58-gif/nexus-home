import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';
import { useHAConnection } from '../context/HAContext';
import { HAService, SolarData } from '../services/HAService';

// ─── COLOURS ──────────────────────────────────────────────────────────────────
const C = {
  bg: '#0d0e10', surface: '#161719', surface2: '#1e2024',
  border: 'rgba(255,255,255,0.07)', accent: '#f5a623', accent2: '#ff6b35',
  text: '#f0ede8', text2: '#8a8882', text3: '#4a4845',
  green: '#4caf7d', blue: '#4a9eff', red: '#ff4f4f', purple: '#9b72cf',
};

// ─── MOCK DATA ─────────────────────────────────────────────────────────────────
const CONSUMERS = [
  { name: 'Air Con',    location: 'Living Room', kw: 2.4, pct: 100, color: C.blue },
  { name: 'Pool Pump',  location: 'Outside',     kw: 1.2, pct: 50,  color: C.purple },
  { name: 'EV Charger', location: 'Garage',      kw: 0.9, pct: 37,  color: C.green },
  { name: 'TV + AV',    location: 'Living Room', kw: 0.4, pct: 17,  color: C.accent },
  { name: 'Lighting',   location: 'Whole Home',  kw: 0.2, pct: 8,   color: '#9b72cf' },
];

// 24 hourly mock data points for the chart
const CHART_SOLAR  = [0,0,0,0,0,0.1,0.4,1.0,1.8,2.6,3.1,3.4,3.5,3.2,2.8,2.2,1.5,0.8,0.3,0.1,0,0,0,0];
const CHART_USAGE  = [0.3,0.3,0.3,0.3,0.4,0.5,0.7,1.0,1.4,1.6,1.7,1.8,1.9,1.8,1.7,1.6,1.8,2.1,2.4,1.8,1.2,0.8,0.5,0.4];
const CHART_EXPORT = CHART_SOLAR.map((s, i) => Math.max(0, s - CHART_USAGE[i]));

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function formatDate(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-AU', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── CHART (SVG line chart) ───────────────────────────────────────────────────
function PowerChart({ width }: { width: number }) {
  const h = 120;
  const pad = { top: 10, right: 8, bottom: 20, left: 28 };
  const W = width - pad.left - pad.right;
  const H = h - pad.top - pad.bottom;
  const maxVal = 4;

  const toX = (i: number) => pad.left + (i / (CHART_SOLAR.length - 1)) * W;
  const toY = (v: number) => pad.top + H - (v / maxVal) * H;

  const makePath = (data: number[]) =>
    data.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');

  const makeAreaPath = (data: number[]) =>
    makePath(data) + ` L${toX(data.length - 1).toFixed(1)},${toY(0).toFixed(1)} L${toX(0).toFixed(1)},${toY(0).toFixed(1)} Z`;

  const hourLabels = [0, 6, 12, 18, 23];

  return (
    <Svg width={width} height={h}>
      <Defs>
        <LinearGradient id="gradSolar" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.accent} stopOpacity="0.25" />
          <Stop offset="1" stopColor={C.accent} stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="gradUsage" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.blue} stopOpacity="0.15" />
          <Stop offset="1" stopColor={C.blue} stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {/* Grid lines */}
      {[0, 1, 2, 3, 4].map(v => (
        <React.Fragment key={v}>
          <Line x1={pad.left} y1={toY(v)} x2={pad.left + W} y2={toY(v)}
            stroke={C.border} strokeWidth="1" />
          <Path d={`M${pad.left - 4} ${toY(v)} L${pad.left} ${toY(v)}`}
            stroke={C.text3} strokeWidth="1" />
        </React.Fragment>
      ))}

      {/* Y labels */}
      {[0, 2, 4].map(v => (
        <Path key={`lbl${v}`} d="" />
      ))}

      {/* Area fills */}
      <Path d={makeAreaPath(CHART_SOLAR)} fill="url(#gradSolar)" />
      <Path d={makeAreaPath(CHART_USAGE)} fill="url(#gradUsage)" />

      {/* Lines */}
      <Path d={makePath(CHART_EXPORT)} stroke={C.green}  strokeWidth="1.5" fill="none" strokeOpacity="0.7" />
      <Path d={makePath(CHART_USAGE)}  stroke={C.blue}   strokeWidth="1.5" fill="none" />
      <Path d={makePath(CHART_SOLAR)}  stroke={C.accent} strokeWidth="2"   fill="none" />

      {/* X axis hour labels */}
      {hourLabels.map(h => (
        <Path key={`x${h}`} d={`M${toX(h).toFixed(1)} ${pad.top + H} L${toX(h).toFixed(1)} ${pad.top + H + 4}`}
          stroke={C.text3} strokeWidth="1" />
      ))}
    </Svg>
  );
}

// ─── DONUT RING ───────────────────────────────────────────────────────────────
function SufficiencyRing({ pct }: { pct: number }) {
  const size = 90;
  const r = 36;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const filled = (pct / 100) * circumference;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={r} stroke={C.surface2} strokeWidth="8" fill="none" />
        <Circle cx={cx} cy={cy} r={r}
          stroke={C.accent} strokeWidth="8" fill="none"
          strokeDasharray={`${filled} ${circumference - filled}`}
          strokeLinecap="round"
          rotation="-90" origin={`${cx},${cy}`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={styles.ringPct}>{pct}%</Text>
        <Text style={styles.ringLbl}>SOLAR</Text>
      </View>
    </View>
  );
}

// ─── POWER FLOW DIAGRAM ───────────────────────────────────────────────────────
function PowerFlow({ solar }: { solar: SolarData | null }) {
  const solarKw = solar?.solarKw ?? '3.24';
  const usageKw = solar?.usageKw ?? '1.87';
  const gridKw  = solar?.gridKw  ?? '1.37';
  const batSoc  = solar?.batterySoc ?? 72;
  const exporting = solar?.exporting ?? true;

  return (
    <View style={styles.flowDiagram}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 300 180">
        {/* Solar → Home */}
        <Line x1="150" y1="68" x2="150" y2="112" stroke={C.accent} strokeWidth="1.5" strokeDasharray="4,3" opacity="0.6" />
        {/* Solar → Grid (exporting) or Grid → Home (importing) */}
        <Line x1="116" y1="90" x2="68" y2="90" stroke={exporting ? C.green : C.blue} strokeWidth="1.5" strokeDasharray="4,3" opacity="0.6" />
        {/* Solar → Battery */}
        <Line x1="184" y1="90" x2="232" y2="90" stroke={C.green} strokeWidth="1.5" strokeDasharray="4,3" opacity="0.4" />
      </Svg>

      {/* Solar node — top center */}
      <View style={[styles.flowNode, styles.flowSolar, { top: 0, left: '50%', marginLeft: -34 }]}>
        <Text style={{ fontSize: 16 }}>☀️</Text>
        <Text style={styles.flowNodeLbl}>SOLAR</Text>
        <Text style={[styles.flowNodeVal, { color: C.accent }]}>{solarKw}kW</Text>
      </View>

      {/* Grid node — middle left */}
      <View style={[styles.flowNode, styles.flowGrid, { top: '50%', marginTop: -34, left: 0 }]}>
        <Text style={{ fontSize: 16 }}>🔌</Text>
        <Text style={styles.flowNodeLbl}>GRID</Text>
        <Text style={[styles.flowNodeVal, { color: C.blue }]}>{gridKw}kW</Text>
      </View>

      {/* Home node — bottom center */}
      <View style={[styles.flowNode, styles.flowHome, { bottom: 0, left: '50%', marginLeft: -34 }]}>
        <Text style={{ fontSize: 16 }}>🏠</Text>
        <Text style={styles.flowNodeLbl}>HOME</Text>
        <Text style={[styles.flowNodeVal, { color: C.text }]}>{usageKw}kW</Text>
      </View>

      {/* Battery node — middle right */}
      <View style={[styles.flowNode, styles.flowBattery, { top: '50%', marginTop: -34, right: 0 }]}>
        <Text style={{ fontSize: 16 }}>🔋</Text>
        <Text style={styles.flowNodeLbl}>BATTERY</Text>
        <Text style={[styles.flowNodeVal, { color: C.green }]}>{batSoc}%</Text>
      </View>
    </View>
  );
}

// ─── SCREEN ───────────────────────────────────────────────────────────────────
export default function EnergyScreen() {
  const { connected } = useHAConnection();
  const [solar, setSolar] = useState<SolarData | null>(null);
  const [period, setPeriod] = useState<'DAY' | 'WEEK' | 'MONTH'>('DAY');
  const [dateOffset, setDateOffset] = useState(0);
  const [chartWidth, setChartWidth] = useState(300);

  useEffect(() => {
    // Load immediately on mount
    setSolar(HAService.getSolarData());
    const unsub = HAService.onAnyStateChange(() => setSolar(HAService.getSolarData()));
    return unsub;
  }, []);

  // Live values from Fronius — fall back to 0 if not yet loaded
  const solarKwh  = solar?.dailyYieldKwh ?? '0.0';
  const exportKwh = solar?.gridKw        ?? '0.0';
  const usageKwh  = solar?.usageKw       ?? '0.0';
  const suffPct   = parseFloat(usageKwh) > 0
    ? Math.min(100, Math.round((parseFloat(solarKwh) / parseFloat(usageKwh)) * 100))
    : 0;

  const feedInRate  = 0.06;
  const importRate  = 0.28;
  const solarValue  = (parseFloat(solarKwh) * importRate).toFixed(2);
  const feedIn      = (parseFloat(exportKwh) * feedInRate).toFixed(2);
  const importCost  = '0.00';
  const netSavings  = (parseFloat(solarValue) + parseFloat(feedIn)).toFixed(2);

  return (
    <View style={styles.root}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Text style={styles.pageTitle}>ENERGY</Text>
        </View>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Date navigator */}
        <View style={styles.dateStrip}>
          <TouchableOpacity style={styles.dateNav} onPress={() => setDateOffset(o => o - 1)}>
            <Text style={styles.dateNavText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.dateLabel}>{formatDate(dateOffset)}</Text>
          <TouchableOpacity style={styles.dateNav} onPress={() => setDateOffset(o => Math.min(0, o + 1))}>
            <Text style={styles.dateNavText}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Period tabs */}
        <View style={styles.periodRow}>
          <View style={styles.periodTabs}>
            {(['DAY', 'WEEK', 'MONTH'] as const).map(p => (
              <TouchableOpacity key={p} style={[styles.periodTab, period === p && styles.periodTabActive]} onPress={() => setPeriod(p)}>
                <Text style={[styles.periodTabText, period === p && styles.periodTabTextActive]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Hero stats */}
        <View style={styles.heroRow}>
          {[
            { label: 'Generated', val: solarKwh,  color: C.accent },
            { label: 'Consumed',  val: usageKwh,  color: C.blue },
            { label: 'Exported',  val: exportKwh, color: C.green },
          ].map(({ label, val, color }) => (
            <View key={label} style={styles.heroStat}>
              <View style={[styles.heroAccent, { backgroundColor: color }]} />
              <Text style={styles.heroLabel}>{label.toUpperCase()}</Text>
              <Text style={[styles.heroVal, { color }]}>{val}</Text>
              <Text style={styles.heroUnit}>kWh today</Text>
            </View>
          ))}
        </View>

        {/* Power flow */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>POWER FLOW · NOW</Text>
        </View>
        <View style={styles.card}>
          <PowerFlow solar={solar} />
        </View>

        {/* Chart */}
        <View style={styles.card}>
          <View style={styles.chartHeader}>
            <Text style={styles.sectionTitle}>POWER · TODAY (kW)</Text>
            <View style={styles.legend}>
              {[['Solar', C.accent], ['Usage', C.blue], ['Export', C.green]].map(([l, c]) => (
                <View key={l} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: c }]} />
                  <Text style={styles.legendText}>{l}</Text>
                </View>
              ))}
            </View>
          </View>
          <View onLayout={e => setChartWidth(e.nativeEvent.layout.width)}>
            <PowerChart width={chartWidth} />
          </View>
        </View>

        {/* Self-sufficiency */}
        <View style={[styles.card, styles.sufficiencyCard]}>
          <SufficiencyRing pct={suffPct} />
          <View style={styles.sufficiencyInfo}>
            <Text style={styles.sufficiencyTitle}>Self-Sufficient</Text>
            <Text style={styles.sufficiencySub}>Solar covers {suffPct}% of today's usage</Text>
            <View style={styles.pills}>
              <View style={[styles.pill, { backgroundColor: 'rgba(245,166,35,0.12)' }]}>
                <Text style={[styles.pillText, { color: C.accent }]}>☀️ {solarKwh}kWh</Text>
              </View>
              <View style={[styles.pill, { backgroundColor: 'rgba(76,175,125,0.12)' }]}>
                <Text style={[styles.pillText, { color: C.green }]}>↑ {exportKwh}kWh</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Top consumers */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>TOP CONSUMERS</Text>
        </View>
        <View style={styles.card}>
          {CONSUMERS.map((c, i) => (
            <View key={c.name} style={[styles.consumerRow, i === CONSUMERS.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={styles.consumerRank}>{i + 1}</Text>
              <View style={styles.consumerIcon}>
                <Text style={{ fontSize: 13 }}>
                  {['❄️','🌊','⚡','📺','💡'][i]}
                </Text>
              </View>
              <View style={styles.consumerInfo}>
                <Text style={styles.consumerName}>{c.name}</Text>
                <Text style={styles.consumerLoc}>{c.location}</Text>
              </View>
              <View style={styles.consumerBarWrap}>
                <View style={styles.consumerTrack}>
                  <View style={[styles.consumerFill, { width: `${c.pct}%`, backgroundColor: c.color }]} />
                </View>
              </View>
              <Text style={styles.consumerKw}>{c.kw}kW</Text>
            </View>
          ))}
        </View>

        {/* Financial summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>FINANCIAL SUMMARY</Text>
        </View>
        <View style={styles.card}>
          {[
            { label: 'Solar value (avoided import)', val: `+$${solarValue}`, color: C.green },
            { label: 'Feed-in earnings',             val: `+$${feedIn}`,    color: C.green },
            { label: 'Grid import cost',             val: `-$${importCost}`,color: C.red },
            { label: 'Net savings today',            val: `$${netSavings}`, color: C.accent },
          ].map(({ label, val, color }) => (
            <View key={label} style={styles.tariffRow}>
              <Text style={styles.tariffLabel}>{label}</Text>
              <Text style={[styles.tariffVal, { color }]}>{val}</Text>
            </View>
          ))}
          <Text style={styles.tariffNote}>Synergy tariff: feed-in 6c/kWh · import 28c/kWh</Text>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:               { flex: 1, backgroundColor: C.bg },
  scroll:             { flex: 1 },
  topBar:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  topBarLeft:         { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageTitle:          { color: C.accent, fontSize: 13, letterSpacing: 2 },
  liveBadge:          { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(76,175,125,0.1)', borderWidth: 1, borderColor: 'rgba(76,175,125,0.25)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  liveDot:            { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  liveText:           { color: C.green, fontSize: 10, letterSpacing: 1 },

  dateStrip:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  dateNav:            { width: 28, height: 28, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  dateNavText:        { color: C.text2, fontSize: 18, lineHeight: 22 },
  dateLabel:          { color: C.text2, fontSize: 12, letterSpacing: 1 },

  periodRow:          { alignItems: 'center', marginBottom: 16 },
  periodTabs:         { flexDirection: 'row', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 3, gap: 2 },
  periodTab:          { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 5 },
  periodTabActive:    { backgroundColor: C.surface2 },
  periodTabText:      { color: C.text3, fontSize: 11, letterSpacing: 1 },
  periodTabTextActive:{ color: C.accent },

  heroRow:            { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginBottom: 16 },
  heroStat:           { flex: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 12, overflow: 'hidden' },
  heroAccent:         { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  heroLabel:          { color: C.text3, fontSize: 9, letterSpacing: 1.2, marginBottom: 6 },
  heroVal:            { fontSize: 20, fontWeight: '700', lineHeight: 22 },
  heroUnit:           { color: C.text3, fontSize: 9, marginTop: 3 },
  heroDelta:          { fontSize: 10, marginTop: 6 },

  sectionHeader:      { paddingHorizontal: 20, paddingBottom: 10 },
  sectionTitle:       { color: C.text3, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase' },
  card:               { marginHorizontal: 20, marginBottom: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 16 },

  flowDiagram:        { height: 180, position: 'relative' },
  flowNode:           { position: 'absolute', width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', gap: 2 },
  flowSolar:          { backgroundColor: 'rgba(245,166,35,0.1)', borderWidth: 1.5, borderColor: 'rgba(245,166,35,0.35)' },
  flowGrid:           { backgroundColor: 'rgba(74,158,255,0.08)', borderWidth: 1.5, borderColor: 'rgba(74,158,255,0.3)' },
  flowHome:           { backgroundColor: 'rgba(240,237,232,0.05)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.12)' },
  flowBattery:        { backgroundColor: 'rgba(76,175,125,0.08)', borderWidth: 1.5, borderColor: 'rgba(76,175,125,0.3)' },
  flowNodeLbl:        { color: C.text3, fontSize: 8, letterSpacing: 0.8 },
  flowNodeVal:        { fontSize: 11, fontWeight: '700' },

  chartHeader:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  legend:             { flexDirection: 'row', gap: 10 },
  legendItem:         { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot:          { width: 7, height: 7, borderRadius: 4 },
  legendText:         { color: C.text3, fontSize: 10 },

  sufficiencyCard:    { flexDirection: 'row', alignItems: 'center', gap: 20 },
  ringCenter:         { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringPct:            { color: C.accent, fontSize: 18, fontWeight: '700' },
  ringLbl:            { color: C.text3, fontSize: 9, letterSpacing: 1 },
  sufficiencyInfo:    { flex: 1 },
  sufficiencyTitle:   { color: C.text, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  sufficiencySub:     { color: C.text2, fontSize: 12, lineHeight: 18 },
  pills:              { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  pill:               { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  pillText:           { fontSize: 10, fontWeight: '700' },

  consumerRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  consumerRank:       { color: C.text3, fontSize: 10, width: 16, textAlign: 'center' },
  consumerIcon:       { width: 30, height: 30, borderRadius: 8, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  consumerInfo:       { width: 90 },
  consumerName:       { color: C.text, fontSize: 12, fontWeight: '500' },
  consumerLoc:        { color: C.text3, fontSize: 10 },
  consumerBarWrap:    { flex: 1 },
  consumerTrack:      { height: 4, backgroundColor: C.surface2, borderRadius: 2, overflow: 'hidden' },
  consumerFill:       { height: '100%', borderRadius: 2 },
  consumerKw:         { color: C.text2, fontSize: 11, minWidth: 40, textAlign: 'right' },

  tariffRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  tariffLabel:        { color: C.text2, fontSize: 13, flex: 1 },
  tariffVal:          { fontSize: 13, fontWeight: '700' },
  tariffNote:         { color: C.text3, fontSize: 10, marginTop: 10, letterSpacing: 0.5 },
});
