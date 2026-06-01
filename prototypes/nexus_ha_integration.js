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
 *   NEXUS_HA.init('http://homeassistant.local:8123', 'YOUR_LONG_LIVED_TOKEN');
 */

const NEXUS_HA = (() => {

  // ─── CONFIG ────────────────────────────────────────────────────────────────
  let _config = {
    url: '',
    token: '',
    wsReconnectDelay: 2000,
    wsMaxReconnectDelay: 30000,
  };

  // ─── STATE ─────────────────────────────────────────────────────────────────
  let _ws = null;
  let _msgId = 1;
  let _pendingCmds = new Map();     // id → { resolve, reject }
  let _stateListeners = new Map();  // entity_id → Set<callback>
  let _globalListeners = new Set();
  let _entityStates = new Map();    // entity_id → HA state object
  let _reconnectTimer = null;
  let _reconnectDelay = 2000;
  let _connected = false;
  let _connectionListeners = new Set();

  // ─── URL HELPERS ───────────────────────────────────────────────────────────
  const wsUrl = () => {
    const base = _config.url.replace(/\/+$/, '');
    const proto = base.startsWith('https') ? 'wss' : 'ws';
    return `${proto}://${base.replace(/^https?:\/\//, '')}/api/websocket`;
  };

  const nextId = () => _msgId++;

  // ─── WEBSOCKET CONNECTION ──────────────────────────────────────────────────
  function connect() {
    if (_ws && (_ws.readyState === WebSocket.OPEN || _ws.readyState === WebSocket.CONNECTING)) return;
    console.log('[NEXUS HA] Connecting to', wsUrl());
    _ws = new WebSocket(wsUrl());
    _ws.onopen = () => console.log('[NEXUS HA] Socket open — awaiting auth_required');
    _ws.onmessage = (evt) => _handleMessage(JSON.parse(evt.data));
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

  function disconnect() {
    if (_reconnectTimer) clearTimeout(_reconnectTimer);
    if (_ws) _ws.close();
    _ws = null;
    _connected = false;
  }

  // ─── MESSAGE HANDLER ───────────────────────────────────────────────────────
  function _handleMessage(msg) {
    switch (msg.type) {
      case 'auth_required':
        _ws.send(JSON.stringify({ type: 'auth', access_token: _config.token }));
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

      case 'result':
        if (_pendingCmds.has(msg.id)) {
          const { resolve, reject } = _pendingCmds.get(msg.id);
          _pendingCmds.delete(msg.id);
          msg.success ? resolve(msg.result) : reject(new Error(msg.error?.message || 'HA command failed'));
        }
        break;

      case 'event':
        if (msg.event?.event_type === 'state_changed') {
          _handleStateChanged(msg.event.data);
        }
        break;
    }
  }

  // ─── STATE CHANGE ──────────────────────────────────────────────────────────
  function _handleStateChanged(data) {
    const { entity_id, new_state } = data;
    if (!new_state) return;
    _entityStates.set(entity_id, new_state);
    _stateListeners.get(entity_id)?.forEach(cb => cb(new_state));
    _globalListeners.forEach(cb => cb(entity_id, new_state));
  }

  // ─── SUBSCRIBE TO ALL STATE CHANGES ────────────────────────────────────────
  function _subscribeEvents() {
    const id = nextId();
    _ws.send(JSON.stringify({ id, type: 'subscribe_events', event_type: 'state_changed' }));
    console.log('[NEXUS HA] Subscribed to state_changed events');
  }

  // ─── LOAD ALL ENTITY STATES ON CONNECT ─────────────────────────────────────
  async function _fetchAllStates() {
    try {
      const id = nextId();
      const states = await _sendCommand({ id, type: 'get_states' });
      states.forEach(s => _entityStates.set(s.entity_id, s));
      console.log(`[NEXUS HA] Loaded ${states.length} entity states`);
      // Fire global listeners for initial render pass
      _globalListeners.forEach(cb => {
        _entityStates.forEach((state, entity_id) => cb(entity_id, state));
      });
    } catch (e) {
      console.error('[NEXUS HA] Failed to fetch all states', e);
    }
  }

  // ─── WS COMMAND HELPER ─────────────────────────────────────────────────────
  function _sendCommand(msg) {
    return new Promise((resolve, reject) => {
      if (!_ws || _ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not connected'));
        return;
      }
      _pendingCmds.set(msg.id, { resolve, reject });
      _ws.send(JSON.stringify(msg));
    });
  }

  function _notifyConnectionChange(connected, reason) {
    _connectionListeners.forEach(cb => cb(connected, reason));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Initialise with your HA instance URL and Long-Lived Access Token.
   * To generate a token: Profile → Long-Lived Access Tokens → Create Token.
   *
   * @param {string} url   - e.g. 'http://homeassistant.local:8123'
   *                         or   'https://my.duckdns.org'
   * @param {string} token - Long-Lived Access Token from HA profile page
   */
  function init(url, token) {
    _config.url = url;
    _config.token = token;
    connect();
  }

  /**
   * Subscribe to state changes for a specific entity.
   * Fires immediately with the current state if already loaded.
   * Returns an unsubscribe function.
   *
   * @example
   * const unsub = NEXUS_HA.onStateChange('light.living_room_ceiling', (state) => {
   *   updateLightCard(state.state === 'on', state.attributes.brightness_pct);
   * });
   * // Later: unsub();
   */
  function onStateChange(entityId, callback) {
    if (!_stateListeners.has(entityId)) _stateListeners.set(entityId, new Set());
    _stateListeners.get(entityId).add(callback);
    if (_entityStates.has(entityId)) callback(_entityStates.get(entityId));
    return () => _stateListeners.get(entityId)?.delete(callback);
  }

  /**
   * Subscribe to ALL entity state changes (and initial bulk load).
   * Useful for populating the full dashboard on first connect.
   *
   * @example
   * NEXUS_HA.onAnyStateChange((entityId, state) => {
   *   if (entityId.startsWith('light.')) renderLight(entityId, state);
   * });
   */
  function onAnyStateChange(callback) {
    _globalListeners.add(callback);
    return () => _globalListeners.delete(callback);
  }

  /**
   * Listen for WebSocket connect / disconnect events.
   * callback(isConnected: boolean, reason?: string)
   */
  function onConnectionChange(callback) {
    _connectionListeners.add(callback);
    return () => _connectionListeners.delete(callback);
  }

  /**
   * Get the current cached state of any entity.
   * Returns null if entity is unknown.
   */
  function getState(entityId) {
    return _entityStates.get(entityId) || null;
  }

  /**
   * Get all cached entities belonging to a domain.
   * @param {string} domain - e.g. 'light', 'switch', 'camera', 'sensor'
   */
  function getEntitiesByDomain(domain) {
    const result = [];
    _entityStates.forEach((state, id) => {
      if (id.startsWith(`${domain}.`)) result.push(state);
    });
    return result;
  }

  /**
   * Call any Home Assistant service via WebSocket.
   *
   * @example
   * // Dim a light to 40%
   * await NEXUS_HA.callService('light', 'turn_on', {
   *   entity_id: 'light.bedroom_lamp',
   *   brightness_pct: 40,
   * });
   *
   * // Lock the front door
   * await NEXUS_HA.callService('lock', 'lock', {
   *   entity_id: 'lock.front_door'
   * });
   */
  function callService(domain, service, serviceData = {}) {
    const id = nextId();
    return _sendCommand({ id, type: 'call_service', domain, service, service_data: serviceData });
  }

  /** Toggle a light or switch entity. */
  function toggle(entityId) {
    return callService(entityId.split('.')[0], 'toggle', { entity_id: entityId });
  }

  /** Set light brightness by percentage (0–100). */
  function setBrightness(entityId, brightnessPct) {
    return callService('light', 'turn_on', {
      entity_id: entityId,
      brightness_pct: Math.round(brightnessPct)
    });
  }

  /** Set light colour temperature in Kelvin (e.g. 2700 warm, 6500 cool). */
  function setColorTemp(entityId, kelvin) {
    return callService('light', 'turn_on', { entity_id: entityId, color_temp_kelvin: kelvin });
  }

  // ─── FRONIUS SOLAR ─────────────────────────────────────────────────────────
  /**
   * Fronius HA sensor entity IDs.
   * These are the default names created by the Fronius integration.
   * Edit these to match your actual entity IDs (check Settings → Entities in HA).
   */
  const FRONIUS_ENTITIES = {
    solar:      'sensor.fronius_power_photovoltaics',    // Watts, current solar generation
    grid:       'sensor.fronius_power_grid',              // Watts, + = importing, - = exporting
    load:       'sensor.fronius_power_load',              // Watts, household consumption
    battery:    'sensor.fronius_state_of_charge_battery', // %, battery SoC (if you have storage)
    dailyYield: 'sensor.fronius_energy_day',              // kWh, today's yield
  };

  /**
   * Get current solar data from cached HA sensor states.
   * Returns human-readable kW values and export/import flag.
   *
   * @returns {{
   *   solarKw: string|null,
   *   usageKw: string|null,
   *   gridKw:  string|null,
   *   batterySoc: number|null,
   *   dailyYieldKwh: string|null,
   *   exporting: boolean|null
   * }}
   */
  function getSolarData() {
    const parse = (id) => {
      const s = _entityStates.get(id);
      return s ? parseFloat(s.state) : null;
    };
    const solarW  = parse(FRONIUS_ENTITIES.solar);
    const gridW   = parse(FRONIUS_ENTITIES.grid);
    const loadW   = parse(FRONIUS_ENTITIES.load);
    const batSoc  = parse(FRONIUS_ENTITIES.battery);
    const yieldKwh = parse(FRONIUS_ENTITIES.dailyYield);

    return {
      solarKw:      solarW  !== null ? (solarW  / 1000).toFixed(2) : null,
      usageKw:      loadW   !== null ? (Math.abs(loadW) / 1000).toFixed(2) : null,
      gridKw:       gridW   !== null ? (Math.abs(gridW) / 1000).toFixed(2) : null,
      batterySoc:   batSoc,
      dailyYieldKwh: yieldKwh !== null ? yieldKwh.toFixed(1) : null,
      exporting:    gridW !== null ? gridW < 0 : null, // negative = feeding to grid
    };
  }

  // ─── CAMERAS ───────────────────────────────────────────────────────────────
  /**
   * Get the live MJPEG stream URL for a camera entity.
   * Use as the <img> src for a live feed (refreshes at the camera's FPS).
   * Works with: generic_camera, reolink, unifi, frigate, amcrest, etc.
   *
   * For WebRTC streams (lower latency), use the go2rtc or Frigate card instead.
   */
  function getCameraStreamUrl(entityId) {
    const state = _entityStates.get(entityId);
    const base = _config.url.replace(/\/+$/, '');
    const token = state?.attributes?.access_token;
    return token
      ? `${base}/api/camera_proxy_stream/${entityId}?token=${token}`
      : `${base}/api/camera_proxy_stream/${entityId}`;
  }

  /**
   * Get a static snapshot URL for a camera entity (for thumbnails).
   */
  function getCameraImageUrl(entityId) {
    const state = _entityStates.get(entityId);
    const base = _config.url.replace(/\/+$/, '');
    const token = state?.attributes?.access_token;
    return token
      ? `${base}/api/camera_proxy/${entityId}?token=${token}`
      : `${base}/api/camera_proxy/${entityId}`;
  }

  // ─── REGISTRY & AREAS ──────────────────────────────────────────────────────
  /** Get all areas (rooms) from the HA area registry. Requires HA 2022.4+. */
  function getAreas() {
    return _sendCommand({ id: nextId(), type: 'config/area_registry/list' });
  }

  /** Get all devices, optionally filtered to a specific area. */
  async function getDevices(areaId = null) {
    const devices = await _sendCommand({ id: nextId(), type: 'config/device_registry/list' });
    return areaId ? devices.filter(d => d.area_id === areaId) : devices;
  }

  /** Get all entity registrations (includes area_id, device_id, friendly names). */
  function getEntityRegistry() {
    return _sendCommand({ id: nextId(), type: 'config/entity_registry/list' });
  }

  // ─── AUTOMATIONS & SCENES ──────────────────────────────────────────────────
  /** Get all automations from cache. */
  function getAutomations() {
    return getEntitiesByDomain('automation');
  }

  /** Enable or disable an automation. */
  function setAutomation(entityId, enabled) {
    return callService('automation', enabled ? 'turn_on' : 'turn_off', { entity_id: entityId });
  }

  /** Trigger an automation immediately (for testing). */
  function triggerAutomation(entityId) {
    return callService('automation', 'trigger', { entity_id: entityId });
  }

  /** Activate a HA scene (e.g. scene.morning_routine). */
  function activateScene(entityId) {
    return callService('scene', 'turn_on', { entity_id: entityId });
  }

  /** Fire a custom HA event (useful for Node-RED or custom integrations). */
  function fireEvent(eventType, eventData = {}) {
    return _sendCommand({ id: nextId(), type: 'fire_event', event_type: eventType, event_data: eventData });
  }

  // ─── PUBLIC SURFACE ────────────────────────────────────────────────────────
  return {
    // Lifecycle
    init,
    connect,
    disconnect,
    get connected() { return _connected; },

    // Subscriptions
    onStateChange,
    onAnyStateChange,
    onConnectionChange,

    // State reads
    getState,
    getEntitiesByDomain,

    // Control
    callService,
    toggle,
    setBrightness,
    setColorTemp,

    // Solar
    getSolarData,
    FRONIUS_ENTITIES,

    // Cameras
    getCameraStreamUrl,
    getCameraImageUrl,

    // Registry
    getAreas,
    getDevices,
    getEntityRegistry,

    // Automations & scenes
    getAutomations,
    setAutomation,
    triggerAutomation,
    activateScene,
    fireEvent,
  };
})();

// Support both browser global and CommonJS module contexts
if (typeof module !== 'undefined' && module.exports) module.exports = NEXUS_HA;
