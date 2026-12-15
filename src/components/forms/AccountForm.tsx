'use client';

import { useState } from 'react';
import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import type { ClientData } from '@/types/fleet';
import { api } from '@/lib/labels';
import { toast } from '../Toaster';
import { Badge, Button, Field, FormError, Input, Modal } from '../ui';
import { useForm } from './useForm';

type Setup = { secret: string; uri: string; qr: string };

const codeInput = { inputMode: 'numeric' as const, autoComplete: 'one-time-code', maxLength: 6, placeholder: '123456' };
const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/** Own password and two-step login — available to every role. */
export function AccountForm({ data, onClose, onSaved }: { data: ClientData; onClose: () => void; onSaved: () => void }) {
  const isAdmin = data.me.id === 'admin';
  const twoFactor = !!data.me.twoFactor;

  const pw = useForm({ current: '', password: '', repeat: '' });
  const changePassword = pw.submit(
    async (v) => {
      await api('/api/account', 'POST', { action: 'password', current: v.current, password: v.password });
      toast('Hasło zmienione — inne urządzenia zostały wylogowane');
      pw.setValues({ current: '', password: '', repeat: '' });
    },
    (v) => {
      if (v.password.length < 10) return 'Nowe hasło musi mieć co najmniej 10 znaków.';
      if (v.password !== v.repeat) return 'Hasła nie są takie same.';
    },
  );

  const [setup, setSetup] = useState<Setup | null>(null);
  const tf = useForm({ code: '', current: '' });
  const startSetup = tf.submit(async () => setSetup(await api<Setup>('/api/account', 'POST', { action: 'totp-setup' })));
  const enable = tf.submit(
    async (v) => {
      await api('/api/account', 'POST', { action: 'totp-enable', current: v.current, secret: setup!.secret, code: v.code });
      toast('Logowanie dwuetapowe włączone');
      onSaved();
    },
    (v) => (!v.current || v.code.length !== 6 ? 'Podaj hasło i 6-cyfrowy kod z aplikacji.' : undefined),
  );
  const disable = tf.submit(
    async (v) => {
      await api('/api/account', 'POST', { action: 'totp-disable', current: v.current, code: v.code });
      toast('Logowanie dwuetapowe wyłączone');
      onSaved();
    },
    (v) => (!v.current || v.code.length !== 6 ? 'Podaj hasło i 6-cyfrowy kod z aplikacji.' : undefined),
  );

  return (
    <Modal title="Moje konto" onClose={onClose}>
      <div className="space-y-8">
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><ShieldCheck className="h-4 w-4 text-slate-400" /> Logowanie dwuetapowe</h3>
            <Badge tone={twoFactor ? 'green' : 'gray'}>{twoFactor ? 'Włączone' : 'Wyłączone'}</Badge>
          </div>
          <FormError message={tf.error} />

          {!twoFactor && !setup && (
            <form onSubmit={startSetup} className="space-y-3">
              <p className="text-sm text-slate-600">
                Przy logowaniu oprócz hasła podasz kod z aplikacji w telefonie (Google Authenticator, Microsoft Authenticator lub podobnej).
                Nawet ktoś, kto pozna hasło, nie zaloguje się bez Twojego telefonu.
              </p>
              <Button type="submit" icon={ShieldCheck} disabled={tf.saving}>Włącz</Button>
            </form>
          )}

          {!twoFactor && setup && (
            <form onSubmit={enable} className="space-y-4">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
                <li>Otwórz aplikację uwierzytelniającą i dodaj konto, skanując kod QR.</li>
                <li>Wpisz 6-cyfrowy kod, który pokaże aplikacja.</li>
              </ol>
              <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={setup.qr} alt="Kod QR do aplikacji uwierzytelniającej" width={168} height={168} className="rounded-lg bg-white p-1" />
                <div className="min-w-0 text-xs text-slate-500">
                  Nie możesz zeskanować? Wpisz w aplikacji klucz:
                  <code className="mt-1 block break-all rounded bg-slate-100 px-2 py-1.5 font-mono text-[13px] text-slate-900">{setup.secret.match(/.{1,4}/g)!.join(' ')}</code>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hasło">
                  <Input type="password" autoComplete="current-password" value={tf.values.current} onChange={tf.set('current')} />
                </Field>
                <Field label="Kod z aplikacji">
                  <Input {...codeInput} autoFocus value={tf.values.code} onChange={(e) => tf.setValues((x) => ({ ...x, code: onlyDigits(e.target.value) }))} />
                </Field>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => { setSetup(null); tf.setValues({ code: '', current: '' }); }}>Anuluj</Button>
                <Button type="submit" disabled={tf.saving}>Potwierdź i włącz</Button>
              </div>
            </form>
          )}

          {twoFactor && (
            <form onSubmit={disable} className="space-y-3">
              <p className="text-sm text-slate-600">Aby wyłączyć, podaj hasło i aktualny kod z aplikacji.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hasło">
                  <Input type="password" autoComplete="current-password" value={tf.values.current} onChange={tf.set('current')} />
                </Field>
                <Field label="Kod z aplikacji">
                  <Input {...codeInput} value={tf.values.code} onChange={(e) => tf.setValues((x) => ({ ...x, code: onlyDigits(e.target.value) }))} />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="secondary" icon={ShieldOff} disabled={tf.saving}>Wyłącz</Button>
              </div>
            </form>
          )}
        </section>

        <section className="border-t border-slate-100 pt-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900"><KeyRound className="h-4 w-4 text-slate-400" /> Zmiana hasła</h3>
          {isAdmin ? (
            <p className="text-sm text-slate-600">Hasło konta <b>admin</b> ustawiasz w pliku <code>.env</code> (<code>APP_PASSWORD</code>), a potem uruchamiasz aplikację ponownie.</p>
          ) : (
            <form onSubmit={changePassword} className="space-y-3">
              <FormError message={pw.error} />
              <Field label="Obecne hasło">
                <Input type="password" autoComplete="current-password" value={pw.values.current} onChange={pw.set('current')} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nowe hasło (min. 10 znaków)">
                  <Input type="password" autoComplete="new-password" value={pw.values.password} onChange={pw.set('password')} />
                </Field>
                <Field label="Powtórz nowe hasło">
                  <Input type="password" autoComplete="new-password" value={pw.values.repeat} onChange={pw.set('repeat')} />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={pw.saving || !pw.values.current || !pw.values.password}>Zmień hasło</Button>
              </div>
            </form>
          )}
        </section>
      </div>
    </Modal>
  );
}
