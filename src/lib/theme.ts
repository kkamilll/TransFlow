'use client';

import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

export function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {}
  listeners.forEach((l) => l());
}

export function useIsDark() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => document.documentElement.classList.contains('dark'),
    () => false,
  );
}
