import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { HAService } from '../services/HAService';

// ─── COLOURS ──────────────────────────────────────────────────────────────────
const C = {
  bg: '#0d0e10', surface: '#161719', surface2: '#1e2024',
  border: 'rgba(255,255,255,0.07)', border2: 'rgba(255,255,255,0.14)',
  accent: '#f5a623', text: '#f0ede8', text2: '#8a8882', text3: '#4a4845',
  green: '#4caf7d', blue: '#4a9eff', red: '#ff4f4f',
};

// ─── DATA ─────────────────────────────────────────────────────────────────────
type CameraStatus = 'online' | 'offline' | 'motion';

interface Camera {
  id: string;
  name: string;
  location: string;
  status: CameraStatus;
  recording: boolean;
  resolution: string;
  filter: string;
}

const CAMERAS: Camera[] = [
  { id: 'camera.front_entry', name: 'Front Entry', location: 'Entrance', status: 'online', recording: true, resolution: '4K', filter: 'outdoor' },
  { id: 'camera.carport',     name: 'Carport',     location: 'Carport',  status: 'online', recording: true, resolution: '4K', filter: 'outdoor' },
  { id: 'camera.pergola',     name: 'Pergola',     location: 'Outdoor',  status: 'online', recording: true, resolution: '4K', filter: 'outdoor' },
];

const FILTERS = ['All', 'Outdoor', 'Indoor', 'Motion', 'Garage'];

const MOTION_EVENTS = [
  { camera: 'Front Entry', time: '6:20 AM', type: 'Person',  icon: '🚶' },
  { camera: 'Carport',     time: '5:48 AM', type: 'Vehicle', icon: '🚗' },
  { camera: 'Pergola',     time: '4:12 AM', type: 'Motion',  icon: '👁' },
];

// ─── CAMERA FEED ──────────────────────────────────────────────────────────────
function CameraFeed({ entityId, offline, refreshMs = 5000 }: { entityId: string; offline: boolean; refreshMs?: number }) {
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = () => {
    const url = HAService.getCameraImageUrl(entityId);
    // Add cache-busting timestamp
    setUri(`${url}&_t=${Date.now()}`);
    setError(false);
  };

  useEffect(() => {
    if (offline) return;
    refresh();
    timerRef.current = setInterval(refresh, refreshMs);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [entityId, offline]);

  if (offline || error || !uri) {
    return (
      <View style={styles.feedPlaceholder}>
        <Text style={{ fontSize: 22, opacity: offline ? 0.3 : 0.5 }}>📷</Text>
        <Text style={styles.feedPlaceholderText}>{offline ? 'OFFLINE' : 'NO SIGNAL'}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={{ width: '100%', height: '100%' }}
      resizeMode="cover"
      onError={() => setError(true)}
    />
  );
}

// ─── CAMERA CARD ─────────────────────────────────────────────────────────────
function CameraCard({ cam, onPress, singleCol }: { cam: Camera; onPress: () => void; singleCol: boolean }) {
  const isMotion  = cam.status === 'motion';
  const isOffline = cam.status === 'offline';
  return (
    <TouchableOpacity
      style={[
        styles.camCard,
        isMotion  && styles.camCardMotion,
        isOffline && styles.camCardOffline,
        singleCol && styles.camCardSingle,
      ]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* Feed area */}
      <View style={[styles.feed, singleCol && styles.feedSingle]}>
        <CameraFeed entityId={cam.id} offline={isOffline} />

        {/* Top overlay */}
        <View style={styles.overlayTop}>
          {cam.recording && !isOffline ? (
            <View style={styles.recBadge}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>REC</Text>
            </View>
          ) : <View />}
          <Text style={styles.camRes}>{cam.resolution}</Text>
        </View>

        {/* Bottom overlay */}
        {(isMotion || isOffline) && (
          <View style={styles.overlayBottom}>
            {isMotion && (
              <View style={styles.motionBadge}>
                <Text style={styles.motionBadgeText}>⚡ MOTION</Text>
              </View>
            )}
            {isOffline && (
              <View style={styles.offlineBadge}>
                <Text style={styles.offlineBadgeText}>OFFLINE</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Card info */}
      <View style={styles.camInfo}>
        <View>
          <Text style={styles.camName}>{cam.name}</Text>
          <Text style={styles.camMeta}>{cam.location}</Text>
        </View>
        <View style={styles.expandBtn}>
          <Text style={{ color: C.text3, fontSize: 12 }}>⤢</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── FULLSCREEN MODAL ─────────────────────────────────────────────────────────
function FullscreenModal({ cam, onClose }: { cam: Camera | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  if (!cam) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.modal}>
        {/* Modal top bar */}
        <View style={styles.modalTopBar}>
          <Text style={styles.modalTitle}>{cam.name.toUpperCase()}</Text>
          <TouchableOpacity style={styles.modalCloseBtn} onPress={onClose}>
            <Text style={{ color: C.text2, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Feed */}
        <View style={[styles.modalFeed, { width, height: height - 160 }]}>
          <CameraFeed entityId={cam.id} offline={cam.status === 'offline'} refreshMs={3000} />
          {cam.recording && (
            <View style={[styles.recBadge, { position: 'absolute', top: 12, left: 16 }]}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>REC</Text>
            </View>
          )}
        </View>

        {/* Info bar */}
        <View style={styles.modalInfoBar}>
          <View style={styles.modalInfoRow}>
            {[
              { label: 'LOCATION',   val: cam.location },
              { label: 'RESOLUTION', val: cam.resolution },
              { label: 'STATUS',     val: cam.status.toUpperCase() },
            ].map(({ label, val }) => (
              <View key={label}>
                <Text style={styles.modalInfoLabel}>{label}</Text>
                <Text style={[styles.modalInfoVal, label === 'STATUS' && cam.status === 'offline' && { color: C.red }]}>{val}</Text>
              </View>
            ))}
          </View>
          <View style={styles.modalControls}>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => HAService.getCameraImageUrl(cam.id)}
            >
              <Text style={styles.modalBtnText}>📸  Snapshot</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalBtn, { borderColor: 'rgba(255,79,79,0.2)' }]}
            >
              <Text style={[styles.modalBtnText, { color: C.red }]}>⏺  Record</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── SCREEN ───────────────────────────────────────────────────────────────────
export default function CamerasScreen() {
  const [filter, setFilter]       = useState('All');
  const [singleCol, setSingleCol] = useState(false);
  const [selected, setSelected]   = useState<Camera | null>(null);

  const online   = CAMERAS.filter(c => c.status !== 'offline').length;
  const offline  = CAMERAS.filter(c => c.status === 'offline').length;
  const motion   = CAMERAS.filter(c => c.status === 'motion').length;
  const recording = CAMERAS.filter(c => c.recording).length;

  const filtered = CAMERAS.filter(c => {
    if (filter === 'All')    return true;
    if (filter === 'Motion') return c.status === 'motion';
    return c.filter === filter.toLowerCase();
  });

  return (
    <View style={styles.root}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <Text style={styles.pageTitle}>CAMERAS</Text>
        <View style={styles.topBarRight}>
          <TouchableOpacity style={[styles.viewBtn, !singleCol && styles.viewBtnActive]} onPress={() => setSingleCol(false)}>
            <Text style={{ color: singleCol ? C.text3 : C.accent, fontSize: 13 }}>⊞</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.viewBtn, singleCol && styles.viewBtnActive]} onPress={() => setSingleCol(true)}>
            <Text style={{ color: singleCol ? C.accent : C.text3, fontSize: 13 }}>☰</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Stats strip */}
        <View style={styles.statsStrip}>
          {[
            { val: online,    label: 'Online',    color: C.green },
            { val: offline,   label: 'Offline',   color: C.red },
            { val: motion,    label: 'Motion',    color: C.accent },
            { val: recording, label: 'Recording', color: C.blue },
          ].map(({ val, label, color }) => (
            <View key={label} style={styles.statPill}>
              <Text style={[styles.statVal, { color }]}>{val}</Text>
              <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
            </View>
          ))}
        </View>

        {/* Filter tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
          {FILTERS.map(f => (
            <TouchableOpacity key={f} style={[styles.filterTab, filter === f && styles.filterTabActive]} onPress={() => setFilter(f)}>
              <Text style={[styles.filterTabText, filter === f && styles.filterTabTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Camera grid */}
        <View style={[styles.camGrid, singleCol && styles.camGridSingle]}>
          {filtered.map(cam => (
            <CameraCard key={cam.id} cam={cam} singleCol={singleCol} onPress={() => setSelected(cam)} />
          ))}
        </View>

        {/* Recent motion events */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>RECENT MOTION</Text>
          <TouchableOpacity><Text style={styles.sectionAction}>See all</Text></TouchableOpacity>
        </View>
        <View style={styles.eventsCard}>
          {MOTION_EVENTS.map((ev, i) => (
            <View key={i} style={[styles.eventRow, i === MOTION_EVENTS.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={styles.eventThumb}>
                <Text style={{ fontSize: 18 }}>📷</Text>
              </View>
              <View style={styles.eventInfo}>
                <Text style={styles.eventCamera}>{ev.camera}</Text>
                <Text style={styles.eventTime}>{ev.time}</Text>
              </View>
              <View style={[styles.eventBadge, ev.type === 'Vehicle' ? { backgroundColor: 'rgba(74,158,255,0.15)' } : ev.type === 'Person' ? { backgroundColor: 'rgba(245,166,35,0.15)' } : { backgroundColor: 'rgba(76,175,125,0.12)' }]}>
                <Text style={styles.eventBadgeText}>{ev.icon} {ev.type}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <FullscreenModal cam={selected} onClose={() => setSelected(null)} />
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:                { flex: 1, backgroundColor: C.bg },
  scroll:              { flex: 1 },
  topBar:              { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  pageTitle:           { color: C.accent, fontSize: 13, letterSpacing: 2 },
  topBarRight:         { flexDirection: 'row', gap: 8 },
  viewBtn:             { width: 30, height: 30, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  viewBtnActive:       { backgroundColor: C.surface2, borderColor: C.border2 },

  statsStrip:          { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingVertical: 14 },
  statPill:            { flex: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 10 },
  statVal:             { fontSize: 16, fontWeight: '700' },
  statLabel:           { color: C.text3, fontSize: 9, letterSpacing: 1, marginTop: 2 },

  filterScroll:        {},
  filterContent:       { paddingHorizontal: 20, gap: 8, paddingBottom: 14 },
  filterTab:           { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 20 },
  filterTabActive:     { backgroundColor: 'rgba(245,166,35,0.1)', borderColor: C.accent },
  filterTabText:       { color: C.text2, fontSize: 12, letterSpacing: 0.5 },
  filterTabTextActive: { color: C.accent },

  camGrid:             { paddingHorizontal: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  camGridSingle:       { flexDirection: 'column' },
  camCard:             { flexBasis: '47%', flexGrow: 1, maxWidth: '49%', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, overflow: 'hidden' },
  camCardMotion:       { borderColor: 'rgba(255,79,79,0.4)' },
  camCardOffline:      { opacity: 0.5 },
  camCardSingle:       { maxWidth: '100%', flexBasis: '100%' },

  feed:                { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#080a0d', position: 'relative' },
  feedSingle:          { aspectRatio: 16 / 9 },
  feedPlaceholder:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  feedPlaceholderText: { color: C.text3, fontSize: 8, letterSpacing: 1.5 },

  overlayTop:          { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  recBadge:            { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  recDot:              { width: 5, height: 5, borderRadius: 3, backgroundColor: C.red },
  recText:             { color: '#fff', fontSize: 8, fontWeight: '700', letterSpacing: 1 },
  camRes:              { color: 'rgba(255,255,255,0.4)', fontSize: 8 },
  overlayBottom:       { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 6, paddingBottom: 4 },
  motionBadge:         { alignSelf: 'flex-start', backgroundColor: 'rgba(255,79,79,0.85)', borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  motionBadgeText:     { color: '#fff', fontSize: 8, fontWeight: '700', letterSpacing: 1 },
  offlineBadge:        { alignSelf: 'flex-start', backgroundColor: 'rgba(74,72,69,0.85)', borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  offlineBadgeText:    { color: C.text3, fontSize: 8, letterSpacing: 1 },

  camInfo:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 8 },
  camName:             { color: C.text, fontSize: 12, fontWeight: '600' },
  camMeta:             { color: C.text3, fontSize: 10, marginTop: 1 },
  expandBtn:           { width: 24, height: 24, backgroundColor: C.surface2, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },

  sectionHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  sectionTitle:        { color: C.text3, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase' },
  sectionAction:       { color: C.accent, fontSize: 12 },

  eventsCard:          { marginHorizontal: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, overflow: 'hidden' },
  eventRow:            { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  eventThumb:          { width: 40, height: 32, backgroundColor: C.surface2, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  eventInfo:           { flex: 1 },
  eventCamera:         { color: C.text, fontSize: 13, fontWeight: '500' },
  eventTime:           { color: C.text3, fontSize: 10, marginTop: 1 },
  eventBadge:          { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  eventBadgeText:      { color: C.text2, fontSize: 10 },

  // Modal
  modal:               { flex: 1, backgroundColor: '#000' },
  modalTopBar:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 12, backgroundColor: 'rgba(0,0,0,0.8)' },
  modalTitle:          { color: C.accent, fontSize: 13, letterSpacing: 2 },
  modalCloseBtn:       { width: 32, height: 32, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modalFeed:           { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  modalInfoBar:        { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 30, backgroundColor: 'rgba(0,0,0,0.8)' },
  modalInfoRow:        { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  modalInfoLabel:      { color: C.text3, fontSize: 10, letterSpacing: 1, marginBottom: 3 },
  modalInfoVal:        { color: C.text, fontSize: 13, fontWeight: '600' },
  modalControls:       { flexDirection: 'row', gap: 10 },
  modalBtn:            { flex: 1, paddingVertical: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modalBtnText:        { color: C.text2, fontSize: 12, fontWeight: '500' },
});
