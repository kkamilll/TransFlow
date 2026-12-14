'use client';

import { useState } from 'react';
import { Building2, DatabaseBackup, Download, Mail, MapPin, Plus, Send, Smartphone, Users } from 'lucide-react';
import type { PublicUser } from '@/types/fleet';
import type { ViewProps } from '../types';
import { formatDate } from '@/lib/date-utils';
import { api, roleLabel } from '@/lib/labels';
import { toast } from '../Toaster';
import { useForm } from '../forms/useForm';
import { Badge, Button, Card, CardHeader, Field, FormError, Input, RowActions, Textarea } from '../ui';

function Status({ ok, on, off }: { ok: boolean; on: string; off: string }) {
  return <Badge tone={ok ? 'green' : 'gray'}>{ok ? on : off}</Badge>;
}

export function SettingsView({ data, open, remove, onChanged }: ViewProps & { onChanged: () => void }) {
  const { settings, users, features } = data;
  const [testing, setTesting] = useState(false);
  const { values: c, set, submit, error, saving } = useForm({
    ...settings.company,
    reminderEmails: settings.reminderEmails.join(', '),
  });

  const onSubmit = submit(async ({ reminderEmails, ...company }) => {
    await api('/api/settings', 'PUT', {
      company,
      reminderEmails: reminderEmails.split(/[,;\s]+/).map((e) => e.trim()).filter(Boolean),
    });
    toast('Zapisano ustawienia');
    onChanged();
  });

  const testMail = async () => {
    setTesting(true);
    try {
      await api('/api/settings/test-email', 'POST', {});
      toast('Wysłano wiadomość testową');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="animate-in">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Ustawienia</h1>
        <p className="mt-1 text-sm text-slate-500">Dane firmy, konta użytkowników i automatyzacje</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader title="Dane firmy i przypomnienia" action={<Building2 className="h-4 w-4 text-slate-400" />} />
          <form onSubmit={onSubmit} className="space-y-4 p-5">
            <FormError message={error} />
            <p className="text-xs text-slate-500">Dane sprzedawcy drukowane na fakturach.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nazwa firmy" className="sm:col-span-2"><Input value={c.name} onChange={set('name')} /></Field>
              <Field label="NIP"><Input value={c.nip} onChange={set('nip')} /></Field>
              <Field label="Miejsce wystawienia"><Input value={c.invoicePlace} onChange={set('invoicePlace')} placeholder="Warszawa" /></Field>
              <Field label="Adres" className="sm:col-span-2"><Input value={c.address} onChange={set('address')} placeholder="ul. Transportowa 1, 00-001 Warszawa" /></Field>
              <Field label="Nr konta bankowego" className="sm:col-span-2"><Input value={c.bankAccount} onChange={set('bankAccount')} placeholder="PL00 0000 0000 0000 0000 0000 0000" /></Field>
              <Field label="E-mail"><Input type="email" value={c.email} onChange={set('email')} /></Field>
              <Field label="Telefon"><Input value={c.phone} onChange={set('phone')} /></Field>
              <Field label="Przypomnienia e-mail — adresy (po przecinku)" className="sm:col-span-2">
                <Textarea rows={2} value={c.reminderEmails} onChange={set('reminderEmails')} placeholder="szef@firma.pl, biuro@firma.pl" />
              </Field>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" icon={Send} disabled={testing || !features.email} onClick={testMail} title={features.email ? '' : 'Najpierw skonfiguruj SMTP w .env'}>
                {testing ? 'Wysyłanie…' : 'Wyślij test'}
              </Button>
              <Button type="submit" disabled={saving}>{saving ? 'Zapisywanie…' : 'Zapisz'}</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Konta użytkowników"
              action={<Button size="sm" icon={Plus} onClick={() => open({ kind: 'user' })}>Dodaj</Button>}
            />
            <ul className="divide-y divide-slate-100">
              <li className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">Administrator</div>
                  <div className="text-xs text-slate-500">login: admin · hasło z pliku .env (konto awaryjne){data.me.id === 'admin' && data.me.twoFactor && ' · 2FA'}</div>
                </div>
                <Badge tone="blue">{roleLabel.owner}</Badge>
              </li>
              {users.map((u: PublicUser) => (
                <li key={u.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{u.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      login: {u.login}
                      {u.twoFactor && ' · 2FA'}
                      {u.driverId && ` · ${data.drivers.find((d) => d.id === u.driverId)?.lastName ?? 'brak kierowcy'}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {u.active ? <Badge tone={u.role === 'owner' ? 'blue' : 'gray'}>{roleLabel[u.role]}</Badge> : <Badge tone="red">Wyłączone</Badge>}
                    <RowActions onEdit={() => open({ kind: 'user', item: u })} onDelete={() => remove('users', u.id, `konto ${u.login}`)} />
                  </div>
                </li>
              ))}
              {users.length === 0 && (
                <li className="flex items-center gap-3 px-5 py-4 text-sm text-slate-500">
                  <Users className="h-4 w-4 shrink-0" /> Dodaj konta dla dyspozytorów i kierowców — każdy loguje się własnym hasłem.
                </li>
              )}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Automatyzacje i integracje" />
            <ul className="divide-y divide-slate-100 text-sm">
              <li className="flex items-start gap-3 px-5 py-3.5">
                <DatabaseBackup className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">Kopia zapasowa co dobę</span>
                    <Status ok={features.backup} on="Włączona" off="Wyłączona" />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <a href="/api/backup" download className="float-right ml-2 inline-flex items-center gap-1 font-medium text-blue-600 hover:underline">
                      <Download className="h-3.5 w-3.5" /> Pobierz teraz
                    </a>
                    Ostatnia: {features.lastBackup ? formatDate(features.lastBackup) : 'jeszcze nie wykonano'} · folder <code>data/backups</code>
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 px-5 py-3.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">Przypomnienia e-mail</span>
                    <Status ok={features.email && settings.reminderEmails.length > 0} on="Aktywne" off={features.email ? 'Brak adresów' : 'Brak SMTP'} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Codziennie od 7:00, gdy termin wypada za 30, 14, 7, 1 dzień lub dziś, albo faktura przekroczy termin.
                    {features.lastReminder && ` Ostatnio: ${formatDate(features.lastReminder)}.`}
                    {!features.email && ' Ustaw SMTP_HOST, SMTP_USER, SMTP_PASS w pliku .env.'}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 px-5 py-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">Lokalizacja GPS</span>
                    <Status ok={features.gps} on="Włączona" off="Wyłączona" />
                  </div>
                  <p className="mt-0.5 break-words text-xs text-slate-500">
                    {features.gps
                      ? <>System GPS wysyła pozycje na <code>{origin}/api/gps</code> z nagłówkiem <code>Authorization: Bearer &lt;GPS_TOKEN&gt;</code>.</>
                      : 'Ustaw GPS_TOKEN (min. 24 znaki) w .env, aby przyjmować pozycje z lokalizatorów.'}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 px-5 py-3.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-slate-900">Aplikacja na telefon</span>
                  <p className="mt-0.5 text-xs text-slate-500">W przeglądarce telefonu: menu → „Dodaj do ekranu głównego” (Android: „Zainstaluj aplikację”).</p>
                </div>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
