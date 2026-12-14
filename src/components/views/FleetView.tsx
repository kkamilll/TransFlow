'use client';

import { useState } from 'react';
import { Container, Plus, Truck } from 'lucide-react';
import type { Trailer, Vehicle } from '@/types/fleet';
import type { ViewProps } from '../types';
import { trailerStatus, trailerType, vehicleStatus, vehicleType, lookup } from '@/lib/labels';
import { Badge, Button, DataTable, EmptyState, PageHeader, RowActions, SearchInput, Segmented, Toolbar, type Column } from '../ui';
import { Expiry } from '../Expiry';
import { Photo } from '../Attachments';

type Mode = 'vehicles' | 'trailers';

const matches = (q: string, ...fields: (string | undefined)[]) =>
  fields.some((f) => f?.toLowerCase().includes(q.toLowerCase()));

export function FleetView({ data, open, remove }: ViewProps) {
  const [mode, setMode] = useState<Mode>('vehicles');
  const [q, setQ] = useState('');
  const { vehicles, trailers, drivers } = data;

  const vehicleColumns: Column<Vehicle>[] = [
    {
      header: 'Pojazd',
      cell: (v) => (
        <div className="flex items-center gap-3">
          <Photo file={v.photo} className="h-10 w-14 shrink-0 rounded-md" />
          <div className="min-w-0">
          <div className="font-mono text-sm font-semibold tracking-wide text-slate-900">{v.registration}</div>
          <div className="truncate text-xs text-slate-500">{v.brand} {v.model} · {(vehicleType[v.type] ?? v.type)}</div>
          </div>
        </div>
      ),
    },
    { header: 'Status', cell: (v) => <Badge tone={lookup(vehicleStatus, v.status).tone}>{lookup(vehicleStatus, v.status).label}</Badge> },
    {
      header: 'Kierowca',
      cell: (v) => {
        const d = drivers.find((x) => x.id === v.assignedDriverId);
        return d ? <span className="text-slate-700">{d.firstName} {d.lastName}</span> : <span className="text-slate-400">—</span>;
      },
    },
    {
      header: 'Naczepa',
      hideOnMobile: true,
      cell: (v) => <span className="font-mono text-xs text-slate-600">{trailers.find((t) => t.id === v.assignedTrailerId)?.registration ?? '—'}</span>,
    },
    { header: 'Przebieg', hideOnMobile: true, className: 'text-right', cell: (v) => <span className="tabular-nums text-slate-700">{(v.mileage ?? 0).toLocaleString('pl-PL')} km</span> },
    { header: 'Przegląd', cell: (v) => <Expiry date={v.inspectionExpiry} /> },
    { header: 'OC', cell: (v) => <Expiry date={v.ocExpiry} /> },
  ];

  const trailerColumns: Column<Trailer>[] = [
    {
      header: 'Naczepa',
      cell: (t) => (
        <div className="flex items-center gap-3">
          <Photo file={t.photo} className="h-10 w-14 shrink-0 rounded-md" />
          <div className="min-w-0">
          <div className="font-mono text-sm font-semibold tracking-wide text-slate-900">{t.registration}</div>
          <div className="truncate text-xs text-slate-500">{t.brand} · {(trailerType[t.type] ?? t.type)}</div>
          </div>
        </div>
      ),
    },
    { header: 'Status', cell: (t) => <Badge tone={lookup(trailerStatus, t.status).tone}>{lookup(trailerStatus, t.status).label}</Badge> },
    {
      header: 'Ciągnik',
      cell: (t) => {
        const v = vehicles.find((x) => x.assignedTrailerId === t.id);
        return <span className="font-mono text-xs text-slate-600">{v?.registration ?? '—'}</span>;
      },
    },
    { header: 'Rok', hideOnMobile: true, cell: (t) => <span className="text-slate-700">{t.year}</span> },
    { header: 'Przegląd', cell: (t) => <Expiry date={t.inspectionExpiry} /> },
    { header: 'OC', cell: (t) => <Expiry date={t.ocExpiry} /> },
  ];

  const filteredVehicles = vehicles.filter((v) => matches(q, v.registration, v.brand, v.model, v.vin));
  const filteredTrailers = trailers.filter((t) => matches(q, t.registration, t.brand, t.vin));

  return (
    <div className="animate-in">
      <PageHeader
        title="Flota"
        subtitle="Pojazdy i naczepy z najważniejszymi terminami"
        action={
          <Button icon={Plus} onClick={() => open({ kind: mode === 'vehicles' ? 'vehicle' : 'trailer' })}>
            {mode === 'vehicles' ? 'Dodaj pojazd' : 'Dodaj naczepę'}
          </Button>
        }
      />

      <Toolbar>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'vehicles', label: 'Pojazdy', count: vehicles.length },
            { value: 'trailers', label: 'Naczepy', count: trailers.length },
          ]}
        />
        <div className="sm:ml-auto sm:w-72">
          <SearchInput value={q} onChange={setQ} placeholder="Szukaj po rejestracji, marce…" />
        </div>
      </Toolbar>

      {mode === 'vehicles' ? (
        <DataTable
          rows={filteredVehicles}
          columns={vehicleColumns}
          onRowClick={(v) => open({ kind: 'vehicleDetail', item: v })}
          actions={(v) => <RowActions onEdit={() => open({ kind: 'vehicle', item: v })} onDelete={() => remove('vehicles', v.id, `pojazd ${v.registration}`)} />}
          empty={<EmptyState icon={Truck} text={q ? 'Brak wyników wyszukiwania.' : 'Nie dodano jeszcze pojazdów.'} />}
        />
      ) : (
        <DataTable
          rows={filteredTrailers}
          columns={trailerColumns}
          onRowClick={(t) => open({ kind: 'trailer', item: t })}
          actions={(t) => <RowActions onEdit={() => open({ kind: 'trailer', item: t })} onDelete={() => remove('trailers', t.id, `naczepę ${t.registration}`)} />}
          empty={<EmptyState icon={Container} text={q ? 'Brak wyników wyszukiwania.' : 'Nie dodano jeszcze naczep.'} />}
        />
      )}
    </div>
  );
}
