'use client';

import { useState } from 'react';
import { Download, Plus, Wrench } from 'lucide-react';
import { downloadCsv } from '@/lib/csv';
import { today } from '@/lib/labels';
import type { ServiceRecord } from '@/types/fleet';
import type { ViewProps } from '../types';
import { formatCurrency, formatDate } from '@/lib/date-utils';
import { serviceType } from '@/lib/labels';
import { Badge, Button, Card, DataTable, EmptyState, PageHeader, SearchInput, Toolbar, type Column } from '../ui';
import { Trash2 } from 'lucide-react';

export function ServicesView({ data, open, remove }: ViewProps) {
  const [q, setQ] = useState('');
  const { services } = data;

  const year = new Date().getFullYear();
  const month = new Date().toISOString().slice(0, 7);
  const sum = (list: ServiceRecord[]) => list.reduce((s, x) => s + (x.costNetto || 0), 0);
  const ytd = sum(services.filter((s) => s.date.startsWith(String(year))));
  const mtd = sum(services.filter((s) => s.date.startsWith(month)));

  const rows = [...services]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((s) => `${s.targetRegistration} ${s.description} ${s.workshopName}`.toLowerCase().includes(q.toLowerCase()));

  const columns: Column<ServiceRecord>[] = [
    {
      header: 'Opis',
      cell: (s) => (
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-900">{s.description}</div>
          <div className="text-xs text-slate-500">
            <span className="font-mono">{s.targetRegistration}</span> · {s.workshopName}
          </div>
        </div>
      ),
    },
    { header: 'Data', cell: (s) => <span className="tabular-nums text-slate-700">{formatDate(s.date)}</span> },
    { header: 'Rodzaj', cell: (s) => <Badge>{(serviceType[s.serviceType] ?? s.serviceType)}</Badge> },
    { header: 'Koszt netto', className: 'text-right', cell: (s) => <span className="font-semibold tabular-nums text-slate-900">{formatCurrency(s.costNetto)}</span> },
  ];

  return (
    <div className="animate-in">
      <PageHeader
        title="Serwis"
        subtitle="Historia napraw i koszty utrzymania"
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon={Download}
              title="Eksportuj widoczne wpisy do CSV"
              onClick={() =>
                downloadCsv(`serwis_${today()}.csv`, rows, [
                  ['Data', (s) => s.date],
                  ['Rejestracja', (s) => s.targetRegistration],
                  ['Rodzaj', (s) => serviceType[s.serviceType] ?? s.serviceType],
                  ['Opis', (s) => s.description],
                  ['Warsztat', (s) => s.workshopName],
                  ['Nr faktury', (s) => s.invoiceNumber],
                  ['Netto', (s) => s.costNetto],
                  ['Brutto', (s) => s.costBrutto],
                  ['Przebieg', (s) => s.mileageAtService],
                ])
              }
            >
              CSV
            </Button>
            <Button icon={Plus} onClick={() => open({ kind: 'service' })}>Dodaj wpis</Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <div className="text-xs text-slate-500 sm:text-sm">Ten miesiąc</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">{formatCurrency(mtd)}</div>
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="text-xs text-slate-500 sm:text-sm">Rok {year}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">{formatCurrency(ytd)}</div>
        </Card>
        <Card className="col-span-2 p-4 sm:p-5 lg:col-span-1">
          <div className="text-xs text-slate-500 sm:text-sm">Liczba wpisów</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">{services.length}</div>
        </Card>
      </div>

      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Szukaj: rejestracja, warsztat…" />
      </Toolbar>
      <DataTable
        rows={rows}
        columns={columns}
        actions={(s) => (
          <Button variant="danger" size="icon" aria-label="Usuń" title="Usuń" onClick={() => remove('services', s.id, 'ten wpis serwisowy')}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
        empty={<EmptyState icon={Wrench} text={q ? 'Brak wyników wyszukiwania.' : 'Brak wpisów serwisowych.'} />}
      />
    </div>
  );
}
