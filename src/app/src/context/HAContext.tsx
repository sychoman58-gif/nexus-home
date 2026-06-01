import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HAService, HAState } from '../services/HAService';

// ─── STORAGE KEYS ────────────────────────────────────────────────────────────

const STORAGE_URL   = '@nexus/ha_url';
const STORAGE_TOKEN = '@nexus/ha_token';

// ─── CONTEXT SHAPE ────────────────────────────────────────────────────────────

interface HAContextValue {
  // Connection
  connected: boolean;
  connecting: boolean;
  connectionError: string | null;
  connect: (url: string, token: string) => Promise<void>;
  disconnect: () => void;

  // Entity state
  getState: (entityId: string) => HAState | null;
  useEntityState: (entityId: string) => HAState | null;
}

const HAContext = createContext<HAContextValue | null>(null);

// ─── PROVIDER ─────────────────────────────────────────────────────────────────

export function HAProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected]         = useState(false);
  const [connecting, setConnecting]       = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Re-render trigger for entity state subscribers
  const [, forceUpdate] = useState(0);
  const entitySubscribers = useRef(new Map<string, Set<() => void>>());

  // ─── CONNECTION ─────────────────────────────────────────────────────────────

  const connect = useCallback(async (url: string, token: string) => {
    setConnecting(true);
    setConnectionError(null);
    await AsyncStorage.setItem(STORAGE_URL, url);
    await AsyncStorage.setItem(STORAGE_TOKEN, token);
    HAService.init(url, token);
  }, []);

  const disconnect = useCallback(() => {
    HAService.disconnect();
    setConnected(false);
  }, []);

  // ─── BOOTSTRAP FROM STORAGE ─────────────────────────────────────────────────

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(STORAGE_URL), AsyncStorage.getItem(STORAGE_TOKEN)]).then(([url, token]) => {
      if (url && token) {
        setConnecting(true);
        HAService.init(url, token);
      }
    });
  }, []);

  // ─── SUBSCRIBE TO SERVICE EVENTS ────────────────────────────────────────────

  useEffect(() => {
    const unsubConn = HAService.onConnectionChange((isConnected, reason) => {
      setConnected(isConnected);
      setConnecting(false);
      setConnectionError(reason === 'auth_invalid' ? 'Invalid access token' : null);
    });

    const unsubState = HAService.onAnyStateChange((entityId) => {
      entitySubscribers.current.get(entityId)?.forEach(cb => cb());
      forceUpdate(n => n + 1);
    });

    return () => {
      unsubConn();
      unsubState();
    };
  }, []);

  // ─── ENTITY STATE ───────────────────────────────────────────────────────────

  const getState = useCallback((entityId: string) => HAService.getState(entityId), []);

  const value: HAContextValue = {
    connected,
    connecting,
    connectionError,
    connect,
    disconnect,
    getState,
    useEntityState: () => null, // implemented below via hook, placeholder satisfies type
  };

  return <HAContext.Provider value={value}>{children}</HAContext.Provider>;
}

// ─── HOOKS ────────────────────────────────────────────────────────────────────

export function useHA(): HAContextValue {
  const ctx = useContext(HAContext);
  if (!ctx) throw new Error('useHA must be used inside <HAProvider>');
  return ctx;
}

/**
 * Subscribe to a single entity's state. Re-renders only when that entity changes.
 *
 * @example
 * const state = useEntityState('light.living_room_ceiling');
 * const isOn = state?.state === 'on';
 */
export function useEntityState(entityId: string): HAState | null {
  const [state, setState] = useState<HAState | null>(() => HAService.getState(entityId));

  useEffect(() => {
    setState(HAService.getState(entityId));
    return HAService.onStateChange(entityId, setState);
  }, [entityId]);

  return state;
}

/**
 * Returns current HA connection status.
 */
export function useHAConnection() {
  const { connected, connecting, connectionError, connect, disconnect } = useHA();
  return { connected, connecting, connectionError, connect, disconnect };
}
