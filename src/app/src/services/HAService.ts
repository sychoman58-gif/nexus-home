/**
 * NEXUS HOME — Home Assistant WebSocket + REST Integration Layer
 *
 * Handles:
 *  - WebSocket authentication & keep-alive
 *  - Real-time state_changed event subscriptions
 *  - REST API calls (get states, call services)
 *  - Fronius solar sensor mapping
 *  - Camera stream URL resolution
 *  - Reconnection with exponential backoff
 *
 * Usage:
 *   HAService.init('http://homeassistant.local:8123', 'YOUR_LONG_LIVED_TOKEN');
 */

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface HAState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
}

export interface SolarData {
  solarKw: string | null;
  usageKw: string | null;
  gridKw: string | null;
  batterySoc: number | null;
  dailyYieldKwh: string | null;
  exporting: boolean | null;
}

export interface HAArea {
  area_id: string;
  name: string;
}

export interface HADevice {
  id: string;
  area_id: string | null;
  name: string;
  [key: string]: unknown;
}

export interface HAEntityRegistration {
  entity_id: string;
  device_id: string | null;
  area_id: string | null;
  name: string | null;
  [key: string]: unknown;
}

type StateChangeCallback = (state: HAState) => void;
type AnyStateChangeCallback = (entityId: string, state: HAState) => void;
type ConnectionChangeCallback = (connected: boolean, reason?: string) => void;

// ─── CONFIG ───────────────────────────────────────────────────────────────────

interface Config {
  url: string;
  token: string;
  wsReconnectDelay: number;
  wsMaxReconnectDelay: number;
}

// ─── FRONIUS ENTITY IDs ───────────────────────────────────────────────────────
// Edit these to match your actual entity IDs (Settings → Entities in HA)

export const FRONIUS_ENTITIES = {
  solar:           'sensor.solarnet_power_photovoltaics',
  gridExport:      'sensor.solarnet_power_grid_export',
  gridImport:      'sensor.solarnet_power_grid_import',
  load:            'sensor.solarnet_power_load_consumed',
  batteryCharge:   'sensor.solarnet_power_battery_charge',
  batteryDischarge:'sensor.solarnet_power_battery_discharge',
  battery:         'sensor.byd_battery_box_premium_hv_state_of_charge',
  dailyYield:      'sensor.solarnet_solar_daily_yield',
  // Legacy aliases kept for compatibility
  grid:            'sensor.solarnet_power_grid_export',
} as const;

// ─── SERVICE ──────────────────────────────────────────────────────────────────

const createHAService = () => {
  const _config: Config = {
    url: '',
    token: '',
    wsReconnectDelay: 2000,
    wsMaxReconnectDelay: 30000,
  };

  let _ws: WebSocket | null = null;
  let _msgId = 1;
  let _pendingCmds = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  let _stateListeners = new Map<string, Set<StateChangeCallback>>();
  let _globalListeners = new Set<AnyStateChangeCallback>();
  let _entityStates = new Map<string, HAState>();
  let _reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let _reconnectDelay = 2000;
  let _connected = false;
  let _connectionListeners = new Set<ConnectionChangeCallback>();

  const wsUrl = (): string => {
    const base = _config.url.replace(/\/+$/, '');
    const proto = base.startsWith('https') ? 'wss' : 'ws';
    return `${proto}://${base.replace(/^https?:\/\//, '')}/api/websocket`;
  };

  const nextId = () => _msgId++;

  // ─── WEBSOCKET ──────────────────────────────────────────────────────────────

  function connect(): void {
    if (_ws && (_ws.readyState === WebSocket.OPEN || _ws.readyState === WebSocket.CONNECTING)) return;
    console.log('[NEXUS HA] Connecting to', wsUrl());
    _ws = new WebSocket(wsUrl());
    _ws.onopen = () => console.log('[NEXUS HA] Socket open — awaiting auth_required');
    _ws.onmessage = (evt) => _handleMessage(JSON.parse(evt.data as string));
    _ws.onerror = (err) => console.error('[NEXUS HA] Socket error', err);
    _ws.onclose = () => {
      _connected = false;
      _notifyConnectionChange(false);
      console.warn('[NEXUS HA] Socket closed — reconnecting in', _reconnectDelay, 'ms');
      _reconnectTimer = setTimeout(() => {
        _reconnectDelay = Math.min(_reconnectDelay * 2, _config.wsMaxReconnectDelay);
        connect();
      }, _reconnectDelay);
    };
  }

  function disconnect(): void {
    if (_reconnectTimer) clearTimeout(_reconnectTimer);
    if (_ws) _ws.close();
    _ws = null;
    _connected = false;
  }

  // ─── MESSAGE HANDLER ────────────────────────────────────────────────────────

  function _handleMessage(msg: Record<string, unknown>): void {
    switch (msg.type) {
      case 'auth_required':
        _ws!.send(JSON.stringify({ type: 'auth', access_token: _config.token }));
        break;

      case 'auth_ok':
        console.log('[NEXUS HA] Authenticated ✓  HA version:', msg.ha_version);
        _connected = true;
        _reconnectDelay = _config.wsReconnectDelay;
        _notifyConnectionChange(true);
        _subscribeEvents();
        _fetchAllStates();
        break;

      case 'auth_invalid':
        console.error('[NEXUS HA] Auth failed — check your Long-Lived Access Token');
        _notifyConnectionChange(false, 'auth_invalid');
        disconnect();
        break;

      case 'result': {
        const id = msg.id as number;
        if (_pendingCmds.has(id)) {
          const { resolve, reject } = _pendingCmds.get(id)!;
          _pendingCmds.delete(id);
          if (msg.success) {
            resolve(msg.result);
          } else {
            const err = msg.error as Record<string, unknown> | undefined;
            reject(new Error((err?.message as string) || 'HA command failed'));
          }
        }
        break;
      }

      case 'event': {
        const event = msg.event as Record<string, unknown> | undefined;
        if (event?.event_type === 'state_changed') {
          _handleStateChanged(event.data as { entity_id: string; new_state: HAState | null });
        }
        break;
      }
    }
  }

  function _handleStateChanged(data: { entity_id: string; new_state: HAState | null }): void {
    const { entity_id, new_state } = data;
    if (!new_state) return;
    _entityStates.set(entity_id, new_state);
    _stateListeners.get(entity_id)?.forEach(cb => cb(new_state));
    _globalListeners.forEach(cb => cb(entity_id, new_state));
  }

  function _subscribeEvents(): void {
    const id = nextId();
    _ws!.send(JSON.stringify({ id, type: 'subscribe_events', event_type: 'state_changed' }));
    console.log('[NEXUS HA] Subscribed to state_changed events');
  }

  async function _fetchAllStates(): Promise<void> {
    try {
      const id = nextId();
      const states = await _sendCommand({ id, type: 'get_states' }) as HAState[];
      states.forEach(s => _entityStates.set(s.entity_id, s));
      console.log(`[NEXUS HA] Loaded ${states.length} entity states`);
      _globalListeners.forEach(cb => {
        _entityStates.forEach((state, entity_id) => cb(entity_id, state));
      });
    } catch (e) {
      console.error('[NEXUS HA] Failed to fetch all states', e);
    }
  }

  function _sendCommand(msg: Record<string, unknown>): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (!_ws || _ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not connected'));
        return;
      }
      _pendingCmds.set(msg.id as number, { resolve, reject });
      _ws.send(JSON.stringify(msg));
    });
  }

  function _notifyConnectionChange(connected: boolean, reason?: string): void {
    _connectionListeners.forEach(cb => cb(connected, reason));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════════════════

  function init(url: string, token: string): void {
    _config.url = url;
    _config.token = token;
    connect();
  }

  function onStateChange(entityId: string, callback: StateChangeCallback): () => void {
    if (!_stateListeners.has(entityId)) _stateListeners.set(entityId, new Set());
    _stateListeners.get(entityId)!.add(callback);
    const current = _entityStates.get(entityId);
    if (current) callback(current);
    return () => _stateListeners.get(entityId)?.delete(callback);
  }

  function onAnyStateChange(callback: AnyStateChangeCallback): () => void {
    _globalListeners.add(callback);
    return () => _globalListeners.delete(callback);
  }

  function onConnectionChange(callback: ConnectionChangeCallback): () => void {
    _connectionListeners.add(callback);
    return () => _connectionListeners.delete(callback);
  }

  function getState(entityId: string): HAState | null {
    return _entityStates.get(entityId) ?? null;
  }

  function getEntitiesByDomain(domain: string): HAState[] {
    const result: HAState[] = [];
    _entityStates.forEach((state, id) => {
      if (id.startsWith(`${domain}.`)) result.push(state);
    });
    return result;
  }

  function callService(domain: string, service: string, serviceData: Record<string, unknown> = {}): Promise<unknown> {
    const id = nextId();
    return _sendCommand({ id, type: 'call_service', domain, service, service_data: serviceData });
  }

  function toggle(entityId: string): Promise<unknown> {
    return callService(entityId.split('.')[0], 'toggle', { entity_id: entityId });
  }

  function setBrightness(entityId: string, brightnessPct: number): Promise<unknown> {
    return callService('light', 'turn_on', { entity_id: entityId, brightness_pct: Math.round(brightnessPct) });
  }

  function setColorTemp(entityId: string, kelvin: number): Promise<unknown> {
    return callService('light', 'turn_on', { entity_id: entityId, color_temp_kelvin: kelvin });
  }

  function getSolarData(): SolarData {
    const parse = (id: string): number | null => {
      const s = _entityStates.get(id);
      if (!s || s.state === 'unavailable' || s.state === 'unknown') return null;
      return parseFloat(s.state);
    };
    // SolarNet entities are all in Watts
    const solarW      = parse(FRONIUS_ENTITIES.solar);
    const gridExportW = parse(FRONIUS_ENTITIES.gridExport);
    const gridImportW = parse(FRONIUS_ENTITIES.gridImport);
    const loadW       = parse(FRONIUS_ENTITIES.load);
    const batSoc      = parse(FRONIUS_ENTITIES.battery);
    const yieldWh     = parse(FRONIUS_ENTITIES.dailyYield);

    // Net grid = export - import (positive = exporting)
    const netGridW = gridExportW !== null && gridImportW !== null
      ? gridExportW - gridImportW : gridExportW;

    return {
      solarKw:       solarW  !== null ? (solarW  / 1000).toFixed(2) : null,
      usageKw:       loadW   !== null ? (Math.abs(loadW) / 1000).toFixed(2) : null,
      gridKw:        netGridW !== null ? (Math.abs(netGridW) / 1000).toFixed(2) : null,
      batterySoc:    batSoc,
      dailyYieldKwh: yieldWh !== null ? yieldWh.toFixed(1) : null,
      exporting:     netGridW !== null ? netGridW > 0 : null,
    };
  }

  function getCameraStreamUrl(entityId: string): string {
    const state = _entityStates.get(entityId);
    const base = _config.url.replace(/\/+$/, '');
    const token = state?.attributes?.access_token as string | undefined;
    return token
      ? `${base}/api/camera_proxy_stream/${entityId}?token=${token}`
      : `${base}/api/camera_proxy_stream/${entityId}`;
  }

  function getCameraImageUrl(entityId: string): string {
    const state = _entityStates.get(entityId);
    const base = _config.url.replace(/\/+$/, '');
    const token = state?.attributes?.access_token as string | undefined;
    return token
      ? `${base}/api/camera_proxy/${entityId}?token=${token}`
      : `${base}/api/camera_proxy/${entityId}`;
  }

  function getAreas(): Promise<HAArea[]> {
    return _sendCommand({ id: nextId(), type: 'config/area_registry/list' }) as Promise<HAArea[]>;
  }

  async function getDevices(areaId: string | null = null): Promise<HADevice[]> {
    const devices = await _sendCommand({ id: nextId(), type: 'config/device_registry/list' }) as HADevice[];
    return areaId ? devices.filter(d => d.area_id === areaId) : devices;
  }

  function getEntityRegistry(): Promise<HAEntityRegistration[]> {
    return _sendCommand({ id: nextId(), type: 'config/entity_registry/list' }) as Promise<HAEntityRegistration[]>;
  }

  function getAutomations(): HAState[] {
    return getEntitiesByDomain('automation');
  }

  function setAutomation(entityId: string, enabled: boolean): Promise<unknown> {
    return callService('automation', enabled ? 'turn_on' : 'turn_off', { entity_id: entityId });
  }

  function triggerAutomation(entityId: string): Promise<unknown> {
    return callService('automation', 'trigger', { entity_id: entityId });
  }

  function activateScene(entityId: string): Promise<unknown> {
    return callService('scene', 'turn_on', { entity_id: entityId });
  }

  function fireEvent(eventType: string, eventData: Record<string, unknown> = {}): Promise<unknown> {
    return _sendCommand({ id: nextId(), type: 'fire_event', event_type: eventType, event_data: eventData });
  }

  return {
    init,
    connect,
    disconnect,
    get connected() { return _connected; },
    onStateChange,
    onAnyStateChange,
    onConnectionChange,
    getState,
    getEntitiesByDomain,
    callService,
    toggle,
    setBrightness,
    setColorTemp,
    getSolarData,
    FRONIUS_ENTITIES,
    getCameraStreamUrl,
    getCameraImageUrl,
    getAreas,
    getDevices,
    getEntityRegistry,
    getAutomations,
    setAutomation,
    triggerAutomation,
    activateScene,
    fireEvent,
  };
};

export const HAService = createHAService();
export default HAService;
