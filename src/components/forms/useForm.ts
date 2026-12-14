'use client';

import { useState } from 'react';

/** Minimal form state + async submit with error handling. */
export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set =
    <K extends keyof T>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const raw = e.target.value;
      const value = (e.target as HTMLInputElement).type === 'number' ? (raw === '' ? '' : Number(raw)) : raw;
      setValues((v) => ({ ...v, [key]: value }));
    };

  const submit = (fn: (values: T) => Promise<void>, validate?: (values: T) => string | void) => async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = validate?.(values);
    if (msg) return setError(msg);
    try {
      setSaving(true);
      setError('');
      await fn(values);
    } catch (err) {
      setError((err as Error).message || 'Wystąpił błąd');
    } finally {
      setSaving(false);
    }
  };

  return { values, setValues, set, submit, error, saving };
}
