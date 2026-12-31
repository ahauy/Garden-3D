'use client';

import { useCallback, useSyncExternalStore } from 'react';

export const GRAPHICS_STORAGE_KEY = 'greenspace.graphics.v1';

export const GRAPHICS_QUALITY_TIERS = ['high', 'balanced', 'low', '2d-fallback'] as const;

export type GraphicsQualityTier = (typeof GRAPHICS_QUALITY_TIERS)[number];

export const DEFAULT_GRAPHICS_TIER: GraphicsQualityTier = 'balanced';

export interface GraphicsStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const listeners = new Set<() => void>();
let inMemoryFallbackTier: GraphicsQualityTier | null = null;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isUsableStorage(candidate: unknown): candidate is GraphicsStorageLike {
  if (typeof candidate !== 'object' || candidate === null) {
    return false;
  }
  const record = candidate as Partial<GraphicsStorageLike>;
  return (
    typeof record.getItem === 'function' &&
    typeof record.setItem === 'function' &&
    typeof record.removeItem === 'function'
  );
}

function getSafeLocalStorage(): GraphicsStorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const candidate: unknown = window.localStorage;
    return isUsableStorage(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function resolveStorage(storage?: GraphicsStorageLike | null): GraphicsStorageLike | null {
  return storage === undefined ? getSafeLocalStorage() : storage;
}

export function parseGraphicsTier(value: unknown): GraphicsQualityTier {
  if (typeof value === 'string' && (GRAPHICS_QUALITY_TIERS as readonly string[]).includes(value)) {
    return value as GraphicsQualityTier;
  }
  return DEFAULT_GRAPHICS_TIER;
}

export function readGraphicsPreference(storage?: GraphicsStorageLike | null): GraphicsQualityTier {
  const isDefaultStorage = storage === undefined;
  const target = resolveStorage(storage);
  if (target === null) {
    return isDefaultStorage && inMemoryFallbackTier !== null
      ? inMemoryFallbackTier
      : DEFAULT_GRAPHICS_TIER;
  }
  try {
    const raw = target.getItem(GRAPHICS_STORAGE_KEY);
    if (raw === null && isDefaultStorage && inMemoryFallbackTier !== null) {
      return inMemoryFallbackTier;
    }
    return parseGraphicsTier(raw);
  } catch {
    return isDefaultStorage && inMemoryFallbackTier !== null
      ? inMemoryFallbackTier
      : DEFAULT_GRAPHICS_TIER;
  }
}

export function writeGraphicsPreference(
  tier: GraphicsQualityTier,
  storage?: GraphicsStorageLike | null,
): GraphicsQualityTier {
  const normalized = parseGraphicsTier(tier);
  const isDefaultStorage = storage === undefined;
  const target = resolveStorage(storage);
  let persisted = false;
  if (target !== null) {
    try {
      target.setItem(GRAPHICS_STORAGE_KEY, normalized);
      persisted = true;
    } catch {
      // Defensive fallback when storage quota is exceeded or blocked by browser privacy settings.
    }
  }
  if (isDefaultStorage) {
    inMemoryFallbackTier = persisted ? null : normalized;
  }
  notifyListeners();
  return normalized;
}

export function resetGraphicsPreference(storage?: GraphicsStorageLike | null): GraphicsQualityTier {
  const isDefaultStorage = storage === undefined;
  const target = resolveStorage(storage);
  if (target !== null) {
    try {
      target.removeItem(GRAPHICS_STORAGE_KEY);
    } catch {
      // Ignore storage access failures in restricted environments.
    }
  }
  if (isDefaultStorage) {
    inMemoryFallbackTier = null;
  }
  notifyListeners();
  return DEFAULT_GRAPHICS_TIER;
}

export function subscribeGraphicsPreference(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === GRAPHICS_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export interface GraphicsPreferenceHookResult {
  readonly tier: GraphicsQualityTier;
  readonly setTier: (next: GraphicsQualityTier) => void;
  readonly resetTier: () => void;
}

function getClientSnapshot(): GraphicsQualityTier {
  return readGraphicsPreference();
}

function getServerSnapshot(): GraphicsQualityTier {
  return DEFAULT_GRAPHICS_TIER;
}

export function useGraphicsPreference(): GraphicsPreferenceHookResult {
  const tier = useSyncExternalStore(
    subscribeGraphicsPreference,
    getClientSnapshot,
    getServerSnapshot,
  );

  const setTier = useCallback((next: GraphicsQualityTier) => {
    writeGraphicsPreference(next);
  }, []);

  const resetTier = useCallback(() => {
    resetGraphicsPreference();
  }, []);

  return { tier, setTier, resetTier };
}
