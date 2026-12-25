import { useEffect, useState } from 'react';

const COLORBLIND_STORAGE_KEY = 'tdp-color-vision-v1';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

function readInitial(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(COLORBLIND_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let currentEnabled = readInitial();

function applyDomAttribute(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-colorblind', enabled ? 'true' : 'false');
}

// Synchronize root attribute immediately on load
applyDomAttribute(currentEnabled);

// Keep multiple tabs / TV & mobile windows in sync when toggled in same browser
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key !== COLORBLIND_STORAGE_KEY) return;
    const next = ev.newValue === '1';
    if (next !== currentEnabled) {
      currentEnabled = next;
      applyDomAttribute(next);
      for (const fn of listeners) fn(next);
    }
  });
}

export function getColorblind(): boolean {
  return currentEnabled;
}

export function setColorblind(next: boolean): void {
  const val = Boolean(next);
  if (val === currentEnabled) {
    applyDomAttribute(val);
    return;
  }
  currentEnabled = val;
  applyDomAttribute(val);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COLORBLIND_STORAGE_KEY, val ? '1' : '0');
    } catch {
      // Ignore storage quota / private-mode restrictions
    }
  }
  for (const fn of listeners) fn(val);
}

export function toggleColorblind(): boolean {
  const next = !currentEnabled;
  setColorblind(next);
  return next;
}

export function subscribeColorblind(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useColorblind(): readonly [
  boolean,
  (next: boolean) => void,
  () => void,
] {
  const [enabled, setEnabled] = useState<boolean>(() => getColorblind());

  useEffect(() => {
    applyDomAttribute(getColorblind());
    return subscribeColorblind(setEnabled);
  }, []);

  return [enabled, setColorblind, toggleColorblind] as const;
}
