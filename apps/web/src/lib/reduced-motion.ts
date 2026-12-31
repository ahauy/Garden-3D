'use client';

import { useSyncExternalStore } from 'react';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function getMotionDurationMs(baseMs: number, reducedMotion: boolean): number {
  if (reducedMotion || !Number.isFinite(baseMs) || baseMs <= 0) {
    return 0;
  }
  return baseMs;
}

function getMediaQueryList(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

function getClientSnapshot(): boolean {
  return getMediaQueryList()?.matches ?? false;
}

function getServerSnapshot(): boolean {
  return false;
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  const mediaQuery = getMediaQueryList();
  if (mediaQuery === null) {
    return () => {};
  }

  const listener = () => {
    onStoreChange();
  };

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', listener);
    return () => {
      mediaQuery.removeEventListener('change', listener);
    };
  }

  mediaQuery.addListener(listener);
  return () => {
    mediaQuery.removeListener(listener);
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getClientSnapshot, getServerSnapshot);
}
