'use client';

import { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Plus, Receipt, Trash2, Undo2 } from 'lucide-react';
import type { Invoice } from '@/types/fleet';
import type { ViewProps } from '../types';
import { downloadCsv } from '@/lib/csv';
import { formatDate } from '@/lib/date-utils';
import { isOverdue } from '@/lib/invoice-math';
import { api, today } from '@/lib/labels';
import { toast } from '../Toaster';
import { Badge, Button, Card, DataTable, EmptyState, PageHeader, SearchInput, Segmented, Toolbar, type Column } from '../ui';

type Filter = 'unpaid' | 'overdue' | 'all';

const money = (n: number, cur: string) => `${n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur === 'EUR' ? '€' : 'zł'}`;

export function InvoicesView({ data, open, remove, onChanged }: ViewProps & { onChanged: () => void }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const now = today();
  const { invoices } = data;

  const unpaid = invoices.filter((i) => !i.paidAt);
  const overdue = invoices.filter((i) => isOverdue(i, now));
  const sumPln = (list: Invoice[]) => list.filter((i) => i.currency === 'PLN').reduce((s, i) => s + i.totalGross, 0);
  const sumEur = (list: Invoice[]) => list.filter((i) => i.currency === 'EUR').reduce((s, i) => s + i.totalGross, 0);
  const both = (list: Invoice[]) => {
    const parts = [sumPln(list) ? money(sumPln(list), 'PLN') : '', sumEur(list) ? money(sumEur(list), 'EUR') : ''].filter(Boolean);
    return parts.length ? parts.join(' + ') : money(0, 'PLN');
  };
  const month = now.slice(0, 7);

  const rows = (filter === 'unpaid' ? unpaid : filter === 'overdue' ? overdue : invoices).filter((i) =>
    `${i.number} ${i.buyer.name} ${i.buyer.nip}`.toLowerCase().includes(q.toLowerCase()),
  );

  const setPaid = async (i: Invoice, paid: boolean) => {
    try {
      await api('/api/invoices', 'PUT', { id: i.id, paidAt: paid ? today() : '' });
      toast(paid ? `${i.number} — opłacona` : `${i.number} — cofnięto płatność`);
      onChanged();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const status = (i: Invoice) =>
    i.paidAt ? <Badge tone="green">Opłacona {formatDate(i.paidAt)}</Badge> : isOverdue(i, now) ? <Badge tone="red">Po terminie</Badge> : <Badge tone="amber">Do zapłaty</Badge>;

  const columns: Column<Invoice>[] = [
    {
      header: 'Faktura',
      cell: (i) => (
        <div className="min-w-0">
          <div className="font-mono text-sm font-medium text-slate-900">{i.number}</div>
          <div className="truncate text-xs text-slate-500">{i.buyer.name}</div>
        </div>
      ),
    },
    { header: 'Wystawiona', cell: (i) => <span className="tabular-nums text-slate-700">{formatDate(i.issueDate)}</span>, hideOnMobile: true },
    { header: 'Termin', cell: (i) => <span className="tabular-nums text-slate-700">{formatDate(i.dueDate)}</span> },
    { header: 'Status', cell: status },
    { header: 'Brutto', className: 'text-right', cell: (i) => <span className="font-semibold tabular-nums text-slate-900">{money(i.totalGross, i.currency)}</span> },
  ];

  return (
    <div className="animate-in">
      <PageHeader
        title="Faktury"
        subtitle="Sprzedaż i należności"
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon={Download}
              onClick={() =>
                downloadCsv(`faktury_${today()}.csv`, rows, [
                  ['Numer', (i) => i.number],
                  ['Nabywca', (i) => i.buyer.name],
                  ['NIP', (i) => i.buyer.nip],
                  ['Data wystawienia', (i) => i.issueDate],
                  ['Termin', (i) => i.dueDate],
                  ['Netto', (i) => i.totalNet],
                  ['VAT', (i) => i.totalVat],
                  ['Brutto', (i) => i.totalGross],
                  ['Waluta', (i) => i.currency],
                  ['Zapłacono', (i) => i.paidAt],
                ])
              }
            >
              CSV
            </Button>
            <Button icon={Plus} onClick={() => open({ kind: 'invoice' })}>Nowa faktura</Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <div className="text-xs text-slate-500 sm:text-sm">Do zapłaty ({unpaid.length})</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 sm:text-2xl">{both(unpaid)}</div>
        </Card>
        <Card className={overdue.length ? 'border-rose-200 p-4 sm:p-5' : 'p-4 sm:p-5'}>
          <div className="text-xs text-slate-500 sm:text-sm">Po terminie ({overdue.length})</div>
          <div className={`mt-1 text-lg font-semibold tabular-nums sm:text-2xl ${overdue.length ? 'text-rose-600' : 'text-slate-900'}`}>{both(overdue)}</div>
        </Card>
        <Card className="col-span-2 p-4 sm:p-5 lg:col-span-1">
          <div className="text-xs text-slate-500 sm:text-sm">Wystawione w tym miesiącu</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 sm:text-2xl">{both(invoices.filter((i) => i.issueDate.startsWith(month)))}</div>
        </Card>
      </div>

      <Toolbar>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'unpaid', label: 'Do zapłaty', count: unpaid.length },
            { value: 'overdue', label: 'Po terminie', count: overdue.length },
            { value: 'all', label: 'Wszystkie', count: invoices.length },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Szukaj: numer, nabywca, NIP…" />
      </Toolbar>

      <DataTable
        rows={rows}
        columns={columns}
        onRowClick={(i) => window.open(`/invoice/${encodeURIComponent(i.id)}`, '_blank', 'noopener')}
        actions={(i) => (
          <>
            <Button variant="ghost" size="icon" title="Podgląd / PDF" aria-label="Podgląd / PDF" onClick={() => window.open(`/invoice/${encodeURIComponent(i.id)}`, '_blank', 'noopener')}>
              <ExternalLink className="h-4 w-4" />
            </Button>
            {i.paidAt ? (
              <Button variant="ghost" size="icon" title="Cofnij płatność" aria-label="Cofnij płatność" onClick={() => setPaid(i, false)}>
                <Undo2 className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="ghost" size="icon" title="Oznacz jako opłaconą" aria-label="Oznacz jako opłaconą" onClick={() => setPaid(i, true)}>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </Button>
            )}
            <Button variant="danger" size="icon" title="Usuń" aria-label="Usuń" onClick={() => remove('invoices', i.id, `fakturę ${i.number}`)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        )}
        empty={<EmptyState icon={Receipt} text={q ? 'Brak wyników wyszukiwania.' : filter === 'all' ? 'Brak faktur. Wystaw ją z dostarczonego zlecenia albo ręcznie.' : 'Brak faktur w tej kategorii.'} />}
      />
    </div>
  );
}
