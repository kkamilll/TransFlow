'use client';

import { useMemo, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import type { Client } from '@/types/fleet';
import type { ViewProps } from '../types';
import { formatPln, isDone, toPln } from '@/lib/finance';
import { isOverdue } from '@/lib/invoice-math';
import { today } from '@/lib/labels';
import { Badge, Button, DataTable, EmptyState, PageHeader, RowActions, SearchInput, Toolbar, type Column } from '../ui';

export function ClientsView({ data, open, remove }: ViewProps) {
  const [q, setQ] = useState('');
  const isOwner = data.me.role === 'owner';

  const stats = useMemo(() => {
    const since = new Date();
    since.setFullYear(since.getFullYear() - 1);
    const from = since.toISOString().slice(0, 10);
    const now = today();
    return new Map(
      data.clients.map((c) => {
        const orders = data.orders.filter((o) => o.clientId === c.id || o.clientName === c.name);
        const invoices = data.invoices.filter((i) => i.clientId === c.id || i.buyer.name === c.name);
        return [
          c.id,
          {
            orders: orders.length,
            active: orders.filter((o) => !isDone(o)).length,
            revenue: orders.filter((o) => isDone(o) && o.unloadingDate >= from).reduce((s, o) => s + toPln(o), 0),
            unpaid: invoices.filter((i) => !i.paidAt).reduce((s, i) => s + i.totalGross, 0),
            overdue: invoices.some((i) => isOverdue(i, now)),
          },
        ];
      }),
    );
  }, [data]);

  const rows = data.clients
    .filter((c) => `${c.name} ${c.nip} ${c.address}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (stats.get(b.id)?.revenue ?? 0) - (stats.get(a.id)?.revenue ?? 0));

  const columns: Column<Client>[] = [
    {
      header: 'Klient',
      cell: (c) => (
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
          <div className="truncate text-xs text-slate-500">{[c.nip, c.address].filter(Boolean).join(' · ') || '—'}</div>
        </div>
      ),
    },
    { header: 'Zlecenia', cell: (c) => <span className="tabular-nums text-slate-700">{stats.get(c.id)?.orders ?? 0}{stats.get(c.id)?.active ? ` (${stats.get(c.id)!.active} w toku)` : ''}</span> },
    { header: 'Obrót 12 mies.', className: 'text-right', cell: (c) => <span className="font-semibold tabular-nums text-slate-900">{formatPln(stats.get(c.id)?.revenue ?? 0)}</span> },
    ...(isOwner
      ? [
          {
            header: 'Do zapłaty',
            className: 'text-right',
            cell: (c: Client) => {
              const s = stats.get(c.id);
              if (!s?.unpaid) return <span className="text-slate-400">—</span>;
              return s.overdue ? <Badge tone="red">{s.unpaid.toLocaleString('pl-PL')} · po terminie</Badge> : <span className="tabular-nums">{s.unpaid.toLocaleString('pl-PL')}</span>;
            },
          },
        ]
      : []),
    { header: 'Płatność', cell: (c) => <span className="text-slate-600">{c.paymentDays} dni</span>, hideOnMobile: true },
  ];

  return (
    <div className="animate-in">
      <PageHeader title="Klienci" subtitle="Kontrahenci, obroty i należności" action={<Button icon={Plus} onClick={() => open({ kind: 'client' })}>Nowy klient</Button>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Szukaj: nazwa, NIP, adres…" />
      </Toolbar>
      <DataTable
        rows={rows}
        columns={columns}
        onRowClick={(c) => open({ kind: 'client', item: c })}
        actions={(c) => <RowActions onEdit={() => open({ kind: 'client', item: c })} onDelete={() => remove('clients', c.id, `klienta ${c.name}`)} />}
        empty={<EmptyState icon={Building2} text={q ? 'Brak wyników wyszukiwania.' : 'Brak klientów. Dodaj pierwszego — będzie podpowiadany w zleceniach i fakturach.'} />}
      />
    </div>
  );
}
