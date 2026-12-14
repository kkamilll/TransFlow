'use client';

import { useSyncExternalStore } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from './ui';

type Toast = { id: number; message: string; type: 'success' | 'error' };

let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(message: string, type: Toast['type'] = 'success') {
  const id = Date.now() + Math.random();
  toasts = [...toasts, { id, message, type }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, type === 'error' ? 6000 : 3000);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const empty: Toast[] = [];

export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts, () => empty);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className="animate-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl bg-ink-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          {t.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-400" />}
          <span className={cn('flex-1')}>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
