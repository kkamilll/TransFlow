'use client';

import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import type { Driver } from '@/types/fleet';
import type { ViewProps } from '../types';
import { driverStatus, lookup } from '@/lib/labels';
import { Badge, Button, DataTable, EmptyState, PageHeader, RowActions, SearchInput, Toolbar, type Column } from '../ui';
import { Expiry } from '../Expiry';
import { Photo } from '../Attachments';

export function DriversView({ data, open, remove }: ViewProps) {
  const [q, setQ] = useState('');
  const { drivers, vehicles } = data;

  const columns: Column<Driver>[] = [
    {
      header: 'Kierowca',
      cell: (d) => (
        <div className="flex items-center gap-3">
          {d.photo ? (
            <Photo file={d.photo} kind="person" className="h-9 w-9 shrink-0 rounded-full" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
              {d.firstName?.[0]}{d.lastName?.[0]}
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-slate-900">{d.firstName} {d.lastName}</div>
            <a href={`tel:${d.phone}`} onClick={(e) => e.stopPropagation()} className="text-xs text-slate-500 hover:text-slate-900">{d.phone}</a>
          </div>
        </div>
      ),
    },
    { header: 'Status', cell: (d) => <Badge tone={lookup(driverStatus, d.status).tone}>{lookup(driverStatus, d.status).label}</Badge> },
    {
      header: 'Pojazd',
      cell: (d) => {
        const v = vehicles.find((x) => x.assignedDriverId === d.id);
        return <span className="font-mono text-xs text-slate-600">{v?.registration ?? '—'}</span>;
      },
    },
    { header: 'Badania lekarskie', cell: (d) => <Expiry date={d.medicalCheckupExpiry} /> },
    { header: 'Karta kierowcy', cell: (d) => <Expiry date={d.driverCardExpiry} /> },
    { header: 'Kod 95', cell: (d) => <Expiry date={d.code95Expiry} /> },
  ];

  const rows = drivers.filter((d) => `${d.firstName} ${d.lastName} ${d.phone}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="animate-in">
      <PageHeader
        title="Kierowcy"
        subtitle={`${drivers.length} osób w bazie`}
        action={<Button icon={Plus} onClick={() => open({ kind: 'driver' })}>Dodaj kierowcę</Button>}
      />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Szukaj po nazwisku lub telefonie…" />
      </Toolbar>
      <DataTable
        rows={rows}
        columns={columns}
        onRowClick={(d) => open({ kind: 'driver', item: d })}
        actions={(d) => <RowActions onEdit={() => open({ kind: 'driver', item: d })} onDelete={() => remove('drivers', d.id, `kierowcę ${d.firstName} ${d.lastName}`)} />}
        empty={<EmptyState icon={Users} text={q ? 'Brak wyników wyszukiwania.' : 'Nie dodano jeszcze kierowców.'} />}
      />
    </div>
  );
}
