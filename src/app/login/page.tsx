'use client';

import { useState } from 'react';
import { Loader2, Lock, ShieldCheck, Truck } from 'lucide-react';
import { api } from '@/lib/labels';
import { Button, Field, FormError, Input } from '@/components/ui';

export default function LoginPage() {
  const [login, setLogin] = useState('admin');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{ twoFactor?: boolean }>('/api/auth/login', 'POST', { login: login.trim().toLowerCase(), password, code });
      if (res.twoFactor) {
        setNeedCode(true); // password OK — now the code from the authenticator app
        setLoading(false);
        return;
      }
      window.location.replace('/');
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink-900 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500 text-white">
            <Truck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-white">TransLogix</h1>
          <p className="mt-1 text-sm text-side-400">Zaloguj się do panelu firmy</p>
        </div>
        <form onSubmit={submit} className="rounded-2xl bg-surface p-6 shadow-xl">
          <FormError message={error} />
          {!needCode ? (
            <>
              <Field label="Login">
                <Input autoComplete="username" autoCapitalize="none" spellCheck={false} required value={login} onChange={(e) => setLogin(e.target.value)} />
              </Field>
              <Field label="Hasło" className="mt-4">
                <Input type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            </>
          ) : (
            <Field label="Kod z aplikacji uwierzytelniającej">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </Field>
          )}
          <Button type="submit" disabled={loading || !password || !login.trim() || (needCode && code.length !== 6)} className="mt-5 w-full">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : needCode ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {needCode ? 'Potwierdź' : 'Zaloguj'}
          </Button>
          {needCode && (
            <button
              type="button"
              onClick={() => { setNeedCode(false); setCode(''); setPassword(''); setError(''); }}
              className="mt-3 w-full text-center text-xs text-slate-500 hover:text-slate-700"
            >
              Wróć do logowania
            </button>
          )}
        </form>
      </div>
    </main>
  );
}
