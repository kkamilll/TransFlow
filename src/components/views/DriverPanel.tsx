'use client';

import { useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Loader2, LogOut, MapPin, UserCog, Moon, Navigation, Package, Play, Sun, Truck } from 'lucide-react';
import type { ClientData, TransportOrder } from '@/types/fleet';
import type { ModalState } from '../types';
import { extractAllDeadlines, formatDate } from '@/lib/date-utils';
import { formatDuration } from '@/lib/finance';
import { api, daysLabel, deadlineStatus, lookup, orderStatus } from '@/lib/labels';
import { toggleTheme, useIsDark } from '@/lib/theme';
import { Documents, uploadFile } from '../Attachments';
import { toast } from '../Toaster';
import { Badge, Button, Card, CardHeader, EmptyState } from '../ui';

const city = (p: string) => p.split(',')[0];
const mapsUrl = (place: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;

function OrderCard({ order, data, onChanged }: { order: TransportOrder; data: ClientData; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const vehicle = data.vehicles.find((v) => v.id === order.assignedVehicleId);
  const status = lookup(orderStatus, order.status);

  const progress = async (payload: object, ok: string) => {
    setBusy(true);
    try {
      await api('/api/orders/progress', 'POST', { id: order.id, ...payload });
      toast(ok);
      onChanged();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const addCmr = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const docs = [];
      for (const f of Array.from(files)) docs.push(await uploadFile(f));
      await api('/api/orders/progress', 'POST', { id: order.id, addDocuments: docs });
      toast('Dodano dokument');
      onChanged();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const target = order.status === 'in_transit' ? order.unloadingPlace : order.loadingPlace;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="min-w-0">
          <div className="text-base font-semibold text-slate-900">
            {city(order.loadingPlace)} → {city(order.unloadingPlace)}
          </div>
          <div className="text-xs text-slate-500">
            {order.orderNumber}
            {order.route && ` · ${Math.round(order.route.distanceKm)} km · ${formatDuration(order.route.durationH)}`}
          </div>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 text-sm">
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-slate-400">Załadunek</dt>
          <dd className="text-slate-800">{order.loadingPlace}<br /><span className="tabular-nums text-slate-500">{formatDate(order.loadingDate)}</span></dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-slate-400">Rozładunek</dt>
          <dd className="text-slate-800">{order.unloadingPlace}<br /><span className="tabular-nums text-slate-500">{formatDate(order.unloadingDate)}</span></dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-slate-400">Ładunek</dt>
          <dd className="text-slate-800">{order.cargoDescription || '—'}{order.cargoWeightKg ? ` · ${order.cargoWeightKg.toLocaleString('pl-PL')} kg` : ''}</dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-slate-400">Pojazd</dt>
          <dd className="font-mono text-slate-800">{vehicle?.registration ?? '—'}</dd>
        </div>
        {order.notes && (
          <div className="col-span-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{order.notes}</div>
        )}
      </dl>
      {(order.documents?.length ?? 0) > 0 && (
        <div className="px-4 pb-3"><Documents value={order.documents} /></div>
      )}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3">
        <a href={mapsUrl(target)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <Navigation className="h-4 w-4" /> Nawiguj
        </a>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" multiple hidden onChange={(e) => addCmr(e.target.files)} />
        <Button variant="secondary" className="h-11" icon={busy ? Loader2 : Camera} disabled={busy} onClick={() => input.current?.click()}>
          Zdjęcie CMR
        </Button>
        {order.status === 'assigned' && (
          <Button className="col-span-2 h-12" icon={Play} disabled={busy} onClick={() => progress({ status: 'in_transit' }, 'Trasa rozpoczęta')}>
            Rozpocznij trasę
          </Button>
        )}
        {order.status === 'in_transit' && (
          <Button
            className="col-span-2 h-12"
            icon={CheckCircle2}
            disabled={busy}
            onClick={() => confirm('Potwierdzasz dostarczenie ładunku?') && progress({ status: 'delivered' }, 'Dostarczono — dziękujemy!')}
          >
            Dostarczono
          </Button>
        )}
      </div>
    </Card>
  );
}

export function DriverPanel({ data, open, onChanged, onLogout }: { data: ClientData; open: (m: ModalState) => void; onChanged: () => void; onLogout: () => void }) {
  const active = data.orders.filter((o) => o.status === 'assigned' || o.status === 'in_transit').sort((a, b) => a.loadingDate.localeCompare(b.loadingDate));
  const done = data.orders.filter((o) => o.status === 'delivered' || o.status === 'settled').sort((a, b) => b.unloadingDate.localeCompare(a.unloadingDate)).slice(0, 5);
  const deadlines = extractAllDeadlines([], [], data.drivers).filter((d) => d.daysRemaining <= 60);
  const dark = useIsDark();

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-ink-900 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white"><Truck className="h-5 w-5" /></div>
          <div className="leading-tight">
            <div className="font-semibold text-white">{data.me.name}</div>
            <div className="text-[11px] text-side-400">Panel kierowcy</div>
          </div>
        </div>
        <div className="flex gap-1">
          <button onClick={toggleTheme} aria-label="Zmień motyw" className="flex h-10 w-10 items-center justify-center rounded-lg text-side-300 hover:bg-white/10">{dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>
          <button onClick={() => open({ kind: 'account' })} aria-label="Moje konto" className="flex h-10 w-10 items-center justify-center rounded-lg text-side-300 hover:bg-white/10"><UserCog className="h-5 w-5" /></button>
          <button onClick={onLogout} aria-label="Wyloguj" className="flex h-10 w-10 items-center justify-center rounded-lg text-side-300 hover:bg-white/10"><LogOut className="h-5 w-5" /></button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-900">Moje zlecenia</h1>
          <Button variant="secondary" icon={AlertTriangle} disabled={!data.vehicles.length} onClick={() => open({ kind: 'issue' })}>Zgłoś usterkę</Button>
        </div>

        {active.length === 0 ? (
          <Card><EmptyState icon={Package} text="Nie masz aktywnych zleceń." /></Card>
        ) : (
          active.map((o) => <OrderCard key={o.id} order={o} data={data} onChanged={onChanged} />)
        )}

        {deadlines.length > 0 && (
          <Card>
            <CardHeader title="Moje terminy" />
            <ul className="divide-y divide-slate-100">
              {deadlines.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-slate-800">{d.title}</span>
                  <Badge tone={lookup(deadlineStatus, d.status).tone}>{daysLabel(d.daysRemaining)}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {data.issues.length > 0 && (
          <Card>
            <CardHeader title="Moje zgłoszenia" />
            <ul className="divide-y divide-slate-100">
              {data.issues.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0 text-slate-800">{i.description}</span>
                  <Badge tone={i.status === 'open' ? 'amber' : 'green'}>{i.status === 'open' ? 'Otwarte' : 'Naprawione'}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {done.length > 0 && (
          <Card>
            <CardHeader title="Ostatnio dostarczone" />
            <ul className="divide-y divide-slate-100">
              {done.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 text-slate-800"><MapPin className="h-4 w-4 shrink-0 text-slate-400" />{city(o.loadingPlace)} → {city(o.unloadingPlace)}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">{formatDate(o.unloadingDate)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </main>
    </div>
  );
}
