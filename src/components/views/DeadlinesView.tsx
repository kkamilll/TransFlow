'use client';

import { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import type { DeadlineItem } from '@/types/fleet';
import type { ModalState } from '../types';
import { deadlineStatus, lookup } from '@/lib/labels';
import { Badge, Button, DataTable, EmptyState, PageHeader, SearchInput, Segmented, Toolbar, type Column } from '../ui';
import { Expiry } from '../Expiry';
import { DeadlineCalendar } from '../DeadlineCalendar';

type Filter = 'urgent' | 'vehicle' | 'trailer' | 'driver' | 'all';

const targetLabel = { vehicle: 'Pojazd', trailer: 'Naczepa', driver: 'Kierowca' } as const;

export function DeadlinesView({ deadlines, open }: { deadlines: DeadlineItem[]; open: (m: ModalState) => void }) {
  const [filter, setFilter] = useState<Filter>('urgent');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'list' | 'calendar'>('list');

  const urgent = deadlines.filter((d) => d.status !== 'valid');

  const rows = deadlines
    .filter((d) => (filter === 'all' ? true : filter === 'urgent' ? d.status !== 'valid' : d.targetType === filter))
    .filter((d) => `${d.title} ${d.targetName}`.toLowerCase().includes(q.toLowerCase()));

  const columns: Column<DeadlineItem>[] = [
    {
      header: 'Dokument',
      cell: (d) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{d.title}</div>
          <div className="text-xs text-slate-500">{targetLabel[d.targetType]} · {d.targetName}</div>
        </div>
      ),
    },
    { header: 'Ważne do', cell: (d) => <Expiry date={d.expiryDate} /> },
    { header: 'Status', cell: (d) => <Badge tone={lookup(deadlineStatus, d.status).tone}>{lookup(deadlineStatus, d.status).label}</Badge> },
  ];

  return (
    <div className="animate-in">
      <PageHeader
        title="Terminy"
        subtitle="Przeglądy, polisy i uprawnienia kierowców"
        action={
          <Segmented<'list' | 'calendar'>
            value={view}
            onChange={setView}
            options={[{ value: 'list', label: 'Lista' }, { value: 'calendar', label: 'Kalendarz' }]}
          />
        }
      />
      {view === 'calendar' ? (
        <DeadlineCalendar deadlines={deadlines} onRenew={(d) => open({ kind: 'renew', item: d })} />
      ) : (
      <>
      <Toolbar>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'urgent', label: 'Pilne', count: urgent.length },
            { value: 'vehicle', label: 'Pojazdy' },
            { value: 'trailer', label: 'Naczepy' },
            { value: 'driver', label: 'Kierowcy' },
            { value: 'all', label: 'Wszystkie' },
          ]}
        />
        <div className="sm:ml-auto sm:w-72">
          <SearchInput value={q} onChange={setQ} placeholder="Szukaj…" />
        </div>
      </Toolbar>
      <DataTable
        rows={rows}
        columns={columns}
        actions={(d) => (
          <Button size="sm" variant="secondary" onClick={() => open({ kind: 'renew', item: d })}>
            Odnów
          </Button>
        )}
        empty={<EmptyState icon={CalendarCheck} text={filter === 'urgent' ? 'Brak terminów wymagających uwagi.' : 'Brak wyników.'} />}
      />
      </>
      )}
    </div>
  );
}
