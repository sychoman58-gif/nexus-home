# NEXUS HOME — Claude Code Handoff
# Paste this entire file as your first message in Claude Code

## PROJECT OVERVIEW
App name: NEXUS HOME
Platform: React Native (Expo), targeting Android (Samsung S24 Ultra)
Hub: Home Assistant (HA) as the central integration layer
Ecosystems: Google Home, Amazon Alexa, SmartThings — all feeding into HA
Solar: Fronius inverter integrated via HA Fronius integration
User location: Brisbane, Australia

---

## DESIGN SYSTEM

Theme: Dark industrial, high-contrast
Fonts: Space Mono (monospace labels/data readouts) + DM Sans (body/UI text)

Colors:
  bg:       #0d0e10   ← page background
  surface:  #161719   ← card background
  surface2: #1e2024   ← inset/secondary surfaces
  border:   rgba(255,255,255,0.07)
  border2:  rgba(255,255,255,0.14)
  accent:   #f5a623   ← primary amber/orange
  accent2:  #ff6b35
  text:     #f0ede8
  text2:    #8a8882
  text3:    #4a4845
  green:    #4caf7d
  blue:     #4a9eff
  red:      #ff4f4f
  purple:   #9b72cf

---

## SCREENS BUILT (HTML prototypes in /prototypes folder)

### 1. home_dashboard.html — Main Dashboard
- Sticky top bar: NEXUS HOME logo, search icon, notification bell with dot
- Greeting: time/date, active device count, status
- Scene strip (horizontal scroll): Morning / Work / Away / Evening / Night
  → each maps to a HA scene entity (scene.morning_routine etc.)
- Fronius solar energy banner:
  → Live: Solar kW / Usage kW / Export kW
  → Progress bar showing solar coverage %
- Horizontal scrollable room cards:
  → Each room shows icon, name, device count, coloured status dots (on/off/camera)
- Camera thumbnail card with live REC badge and motion alert
- 2-column device grid:
  → Light cards: toggle, brightness bar, colour temp
  → Switch cards: toggle, on/off state
  → Camera cards: toggle, recording state
- Automation cards: name, trigger summary, on/off badge
- Bottom tab nav: Home / Cameras / Energy / Automations / Settings

### 2. nexus_energy.html — Energy Screen
- Live badge in top bar
- Date navigator + period tabs: Day / Week / Month
- Hero stats row: Generated / Consumed / Exported (kWh) with delta vs yesterday
- Animated power flow diagram (SVG):
  → Four nodes: Solar (top), Grid (left), Home (bottom), Battery (right)
  → Animated dashed lines showing power direction
- Canvas line+area chart: solar / usage / export over selected period
- Self-sufficiency donut ring (% solar coverage today)
- Top consumers list with proportional bars (Air Con, Pool Pump, EV, TV, Lights)
- Financial summary: solar value, feed-in earnings, import cost, net savings
  → Default tariff: feed-in 6c/kWh, import 28c/kWh (Ausgrid — user should update)

### 3. nexus_cameras.html — Cameras Screen
- Stats strip: Online / Offline / Motion / Recording counts
- Filter tabs: All / Outdoor / Indoor / Motion / Garage
- View toggle: 2-column grid ↔ single column
- Camera cards (7 cameras):
  → Feed area (16:9 aspect ratio) with HA camera proxy image
  → REC badge with animated pulse dot
  → Motion overlay badge when motion detected
  → Offline state (dimmed card, no feed)
  → Tap → fullscreen modal
- Fullscreen modal:
  → Full-height stream via HA camera_proxy_stream URL
  → Auto-refreshes still image every 5s as fallback
  → Info bar: location, resolution, status
  → Controls: Snapshot (opens HA proxy URL), Record button
- Recent motion events list:
  → Thumbnail, camera name, time, event type badge (Person/Vehicle/Animal/Motion)
  → Designed to integrate with Frigate or HA motion sensors

### 4. nexus_automations.html — Automations Screen
- Stats row: Active / Paused / Ran Today / Total
- Category filter tabs: All / Schedule / Motion / Security / Energy / Presence
- Automation cards (expandable):
  → Icon (colour-coded by category), name, trigger summary, toggle
  → Expand → trigger detail chips, last run time, action buttons
  → Actions: Run Now (triggers via HA), Edit (opens HA), Delete (removes from view)
  → Running state: animated "RUNNING" pill appears for 3s on trigger
- Enable/disable toggle → calls HA automation.turn_on / automation.turn_off
- Quick Schedule Builder:
  → On time / Off time pickers
  → Day-of-week selector (M T W T F S S)
  → Save button (ready to wire to HA schedule helper)

---

## HA INTEGRATION LAYER (nexus_ha_integration.js)

Full WebSocket client. Key public API:

  NEXUS_HA.init(url, token)           — connect to HA
  NEXUS_HA.onStateChange(id, cb)      — subscribe to one entity
  NEXUS_HA.onAnyStateChange(cb)       — subscribe to all entities
  NEXUS_HA.onConnectionChange(cb)     — connection status events
  NEXUS_HA.getState(entityId)         — read cached state
  NEXUS_HA.getEntitiesByDomain(d)     — e.g. 'light', 'switch', 'camera'
  NEXUS_HA.callService(domain, svc, data)
  NEXUS_HA.toggle(entityId)
  NEXUS_HA.setBrightness(id, pct)
  NEXUS_HA.setColorTemp(id, kelvin)
  NEXUS_HA.getSolarData()             — returns { solarKw, usageKw, gridKw, batterySoc, dailyKwh, exporting }
  NEXUS_HA.getCameraStreamUrl(id)     — MJPEG stream URL via HA proxy
  NEXUS_HA.getCameraImageUrl(id)      — Still image URL via HA proxy
  NEXUS_HA.getAreas()                 — HA area registry
  NEXUS_HA.getDevices(areaId?)        — HA device registry
  NEXUS_HA.getEntityRegistry()        — all entity registrations
  NEXUS_HA.getAutomations()           — automation entities from cache
  NEXUS_HA.setAutomation(id, bool)    — enable/disable automation
  NEXUS_HA.triggerAutomation(id)      — fire automation immediately
  NEXUS_HA.activateScene(id)          — activate a HA scene
  NEXUS_HA.fireEvent(type, data)      — fire custom HA event

Fronius entity ID defaults (user will update):
  solar:      sensor.fronius_power_photovoltaics
  grid:       sensor.fronius_power_grid
  load:       sensor.fronius_power_load
  battery:    sensor.fronius_state_of_charge_battery
  dailyYield: sensor.fronius_energy_day

---

## DEVICE ENTITY IDs (placeholders — user will update to real IDs)

Lights:
  light.living_room_ceiling
  light.living_room_floor_lamp

Switches:
  switch.tv_power

Cameras:
  camera.front_door
  camera.backyard
  camera.driveway
  camera.living_room
  camera.garage
  camera.side_gate
  camera.back_patio        ← currently offline in UI

Automations:
  automation.morning_routine
  automation.security_night
  automation.solar_export_boost
  automation.motion_lights
  automation.guest_arrival
  automation.away_mode
  automation.evening_scene

Scenes:
  scene.morning_routine
  scene.work_mode
  scene.away_mode
  scene.evening_relax
  scene.night_mode

---

## USER / ENVIRONMENT DETAILS

Device:       Samsung S24 Ultra (Android)
HA version:   2026.5.4
HA access:    Local network — http://homeassistant.local:8123
HA token:     Long-Lived Access Token (stored in AsyncStorage)
Location:     Brisbane, Australia (AEST UTC+10)
Devices:      ~50–100 (lights, switches, cameras)
Solar:        Fronius inverter (~6 kW system)

---

## NEXT STEPS — REACT NATIVE CONVERSION

Step 1 — Scaffold Expo project:
  npx create-expo-app nexus-home --template blank-typescript
  Install dependencies:
    @react-navigation/native @react-navigation/bottom-tabs
    react-native-screens react-native-safe-area-context
    @react-native-async-storage/async-storage
    expo-notifications expo-camera expo-av
    react-native-svg
    ws (or use React Native's built-in WebSocket)

Step 2 — Convert nexus_ha_integration.js to a React Native HAService:
  - React Native has native WebSocket support (no 'ws' package needed)
  - Wrap as a singleton service with React Context for state distribution
  - Use AsyncStorage instead of localStorage for URL/token persistence

Step 3 — Set up navigation:
  - Bottom tab navigator with 5 tabs matching the HTML design
  - Stack navigators within Cameras (for fullscreen modal) and Settings

Step 4 — Convert each screen to React Native components:
  - Use StyleSheet matching the design system colours above
  - Replace canvas charts with react-native-svg or Victory Native
  - Replace HTML toggles with custom RN TouchableOpacity components
  - Camera feeds: use <Image> with auto-refresh interval for HA proxy stills
  - For live streams consider react-native-vlc-media-player or expo-av

Step 5 — Push notifications:
  - Expo Notifications for motion alerts from HA webhooks
  - HA can POST to Expo push endpoint via REST command integration

Step 6 — Test on device:
  - Install Expo Go on Samsung S24 Ultra
  - Run: npx expo start --android
  - Test HA WebSocket connection on local network

Step 7 — Remaining features to add (as requested by user):
  - Notifications screen
  - Settings screen (HA config, entity management, tariff settings)
  - More features TBD

---

## FOLDER STRUCTURE SUGGESTION

nexus-home/
  prototypes/           ← HTML files from this session (reference only)
    home_dashboard.html
    nexus_energy.html
    nexus_cameras.html
    nexus_automations.html
    nexus_ha_integration.js
  src/
    services/
      HAService.ts      ← converted from nexus_ha_integration.js
    context/
      HAContext.tsx     ← React Context for HA state distribution
    screens/
      DashboardScreen.tsx
      EnergyScreen.tsx
      CamerasScreen.tsx
      AutomationsScreen.tsx
      SettingsScreen.tsx
    components/
      DeviceCard.tsx
      RoomCard.tsx
      CameraCard.tsx
      AutomationCard.tsx
      EnergyBanner.tsx
      PowerFlowDiagram.tsx
      BottomNav.tsx
      Toggle.tsx
      SceneStrip.tsx
    theme/
      colors.ts
      typography.ts
    navigation/
      AppNavigator.tsx

---

Please start by:
1. Scaffolding the Expo project with the folder structure above
2. Converting nexus_ha_integration.js into src/services/HAService.ts
3. Setting up src/context/HAContext.tsx
4. Setting up the bottom tab navigator in src/navigation/AppNavigator.tsx
