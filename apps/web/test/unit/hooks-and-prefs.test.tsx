import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_GRAPHICS_TIER,
  GRAPHICS_QUALITY_TIERS,
  GRAPHICS_STORAGE_KEY,
  parseGraphicsTier,
  readGraphicsPreference,
  resetGraphicsPreference,
  subscribeGraphicsPreference,
  useGraphicsPreference,
  writeGraphicsPreference,
  type GraphicsQualityTier,
} from '../../src/lib/graphics-prefs';
import {
  getMotionDurationMs,
  REDUCED_MOTION_QUERY,
  useReducedMotion,
} from '../../src/lib/reduced-motion';

function ReducedMotionProbe() {
  const reduced = useReducedMotion();
  return <span data-testid="reduced-motion">{reduced ? 'reduced' : 'normal'}</span>;
}

function GraphicsPreferenceProbe() {
  const { tier, setTier, resetTier } = useGraphicsPreference();
  return (
    <div>
      <span data-testid="graphics-tier">{tier}</span>
      <button type="button" onClick={() => setTier('low')}>
        Set Low
      </button>
      <button type="button" onClick={() => setTier('2d-fallback')}>
        Set 2D
      </button>
      <button type="button" onClick={() => resetTier()}>
        Reset
      </button>
    </div>
  );
}

interface MockMediaQueryController {
  setMatches: (next: boolean) => void;
  getListenerCount: () => number;
}

function installMatchMediaMock(initialMatches: boolean): MockMediaQueryController {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      media: query,
      get matches() {
        return matches;
      },
      onchange: null,
      addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
      },
      addListener: (listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener);
      },
      removeListener: (listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
      },
      dispatchEvent: () => true,
    })),
  });

  return {
    setMatches(next: boolean) {
      matches = next;
      const event = { matches: next, media: REDUCED_MOTION_QUERY } as MediaQueryListEvent;
      for (const listener of listeners) {
        listener(event);
      }
    },
    getListenerCount() {
      return listeners.size;
    },
  };
}

describe('useReducedMotion & motion duration helpers (REQ-L3-008)', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    cleanup();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('returns 0ms when reduced motion is active and preserves positive base durations otherwise', () => {
    expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
    expect(getMotionDurationMs(120, false)).toBe(120);
    expect(getMotionDurationMs(200, false)).toBe(200);
    expect(getMotionDurationMs(120, true)).toBe(0);
    expect(getMotionDurationMs(200, true)).toBe(0);
    expect(getMotionDurationMs(-10, false)).toBe(0);
  });

  it('renders SSR snapshot safely as false without throwing', () => {
    const html = renderToString(<ReducedMotionProbe />);
    expect(html).toContain('normal');
  });

  it('reads initial media query match, reacts to change events, and cleans up listener on unmount', () => {
    const controller = installMatchMediaMock(false);
    const { unmount } = render(<ReducedMotionProbe />);

    expect(screen.getByTestId('reduced-motion').textContent).toBe('normal');
    expect(controller.getListenerCount()).toBe(1);

    act(() => {
      controller.setMatches(true);
    });
    expect(screen.getByTestId('reduced-motion').textContent).toBe('reduced');

    act(() => {
      controller.setMatches(false);
    });
    expect(screen.getByTestId('reduced-motion').textContent).toBe('normal');

    unmount();
    expect(controller.getListenerCount()).toBe(0);
  });

  it('falls back safely to false when matchMedia is unavailable', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    render(<ReducedMotionProbe />);
    expect(screen.getByTestId('reduced-motion').textContent).toBe('normal');
  });
});

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('device-local graphics preference store (REQ-L3-009)', () => {
  const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: createMemoryStorage(),
    });
  });

  afterEach(() => {
    cleanup();
    if (originalLocalStorageDescriptor) {
      Object.defineProperty(window, 'localStorage', originalLocalStorageDescriptor);
    }
  });

  it('validates all four tiers and falls back to balanced on unknown or corrupt values', () => {
    expect(GRAPHICS_STORAGE_KEY).toBe('greenspace.graphics.v1');
    expect(GRAPHICS_QUALITY_TIERS).toEqual(['high', 'balanced', 'low', '2d-fallback']);
    expect(DEFAULT_GRAPHICS_TIER).toBe('balanced');

    for (const tier of GRAPHICS_QUALITY_TIERS) {
      expect(parseGraphicsTier(tier)).toBe(tier);
    }

    expect(parseGraphicsTier(null)).toBe('balanced');
    expect(parseGraphicsTier(undefined)).toBe('balanced');
    expect(parseGraphicsTier('ultra-4k')).toBe('balanced');
    expect(parseGraphicsTier(42)).toBe('balanced');
  });

  it('persists, reads, and resets tiers in localStorage and notifies subscribers', () => {
    const spy = vi.fn();
    const unsubscribe = subscribeGraphicsPreference(spy);

    expect(readGraphicsPreference()).toBe('balanced');

    const tiers: readonly GraphicsQualityTier[] = ['high', 'balanced', 'low', '2d-fallback'];
    for (const tier of tiers) {
      writeGraphicsPreference(tier);
      expect(window.localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBe(tier);
      expect(readGraphicsPreference()).toBe(tier);
    }

    expect(spy).toHaveBeenCalledTimes(tiers.length);

    resetGraphicsPreference();
    expect(window.localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBeNull();
    expect(readGraphicsPreference()).toBe('balanced');

    unsubscribe();
  });

  it('handles storage read/write/remove exceptions defensively without throwing', () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };

    expect(readGraphicsPreference(throwingStorage)).toBe('balanced');
    expect(writeGraphicsPreference('high', throwingStorage)).toBe('high');
    expect(resetGraphicsPreference(throwingStorage)).toBe('balanced');
    expect(readGraphicsPreference(null)).toBe('balanced');
  });

  it('renders SSR snapshot as balanced and syncs state across hook updates and storage events', () => {
    const html = renderToString(<GraphicsPreferenceProbe />);
    expect(html).toContain('balanced');

    render(<GraphicsPreferenceProbe />);
    expect(screen.getByTestId('graphics-tier').textContent).toBe('balanced');

    act(() => {
      screen.getByText('Set Low').click();
    });
    expect(screen.getByTestId('graphics-tier').textContent).toBe('low');
    expect(window.localStorage.getItem(GRAPHICS_STORAGE_KEY)).toBe('low');

    act(() => {
      window.localStorage.setItem(GRAPHICS_STORAGE_KEY, 'high');
      window.dispatchEvent(new StorageEvent('storage', { key: GRAPHICS_STORAGE_KEY }));
    });
    expect(screen.getByTestId('graphics-tier').textContent).toBe('high');

    act(() => {
      screen.getByText('Reset').click();
    });
    expect(screen.getByTestId('graphics-tier').textContent).toBe('balanced');
  });

  it('retains in-memory session tier when browser localStorage throws on setItem (REL-002)', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {
          throw new Error('SecurityError');
        },
      },
    });

    render(<GraphicsPreferenceProbe />);
    expect(screen.getByTestId('graphics-tier').textContent).toBe('balanced');

    act(() => {
      screen.getByText('Set 2D').click();
    });
    expect(screen.getByTestId('graphics-tier').textContent).toBe('2d-fallback');

    act(() => {
      screen.getByText('Reset').click();
    });
    expect(screen.getByTestId('graphics-tier').textContent).toBe('balanced');
  });
});
