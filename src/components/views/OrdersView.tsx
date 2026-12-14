'use client';

import { useState } from 'react';
import { Download, FileText, Plus, Receipt } from 'lucide-react';
import { downloadCsv } from '@/lib/csv';
import type { OrderStatus, TransportOrder } from '@/types/fleet';
import type { ViewProps } from '../types';
import { formatCurrency, formatDate } from '@/lib/date-utils';
import { api, orderStatus, toOptions, today, lookup } from '@/lib/labels';
import { toast } from '../Toaster';
import { formatDuration, ratePerKm } from '@/lib/finance';
import { RouteMap } from '../map/RouteMap';
import { List, Map as MapIcon } from 'lucide-react';
import { Badge, Button, Card, DataTable, EmptyState, PageHeader, RowActions, SearchInput, Segmented, Toolbar, cn, type Column } from '../ui';

type Filter = 'active' | 'done' | 'all';

const statusSelectTone: Record<string, string> = {
  gray: 'bg-slate-100 text-slate-700',
  amber: 'bg-amber-50 text-amber-800',
  blue: 'bg-sky-50 text-sky-800',
  green: 'bg-emerald-50 text-emerald-800',
  red: 'bg-rose-50 text-rose-800',
};

export function OrdersView({ data, open, remove, onChanged }: ViewProps & { onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>('active');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { orders, vehicles, drivers } = data;

  const setStatus = async (o: TransportOrder, status: OrderStatus) => {
    try {
      await api('/api/orders', 'PUT', { ...o, status });
      toast(`Status: ${lookup(orderStatus, status).label}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    onChanged();
  };

  const isDone = (o: TransportOrder) => o.status === 'delivered' || o.status === 'settled';

  const columns: Column<TransportOrder>[] = [
    {
      header: 'Trasa',
      cell: (o) => (
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-900">
            {o.loadingPlace} <span className="text-slate-400">→</span> {o.unloadingPlace}
          </div>
          <div className="text-xs text-slate-500">{o.orderNumber} · {o.clientName}</div>
        </div>
      ),
    },
    {
      header: 'Termin',
      cell: (o) => (
        <div className="text-xs leading-5 text-slate-600 tabular-nums">
          {formatDate(o.loadingDate)}
          <br />
          {formatDate(o.unloadingDate)}
        </div>
      ),
    },
    {
      header: 'Realizacja',
      hideOnMobile: true,
      cell: (o) => {
        const v = vehicles.find((x) => x.id === o.assignedVehicleId);
        const d = drivers.find((x) => x.id === o.assignedDriverId);
        return (
          <div className="text-xs leading-5">
            <span className="font-mono text-slate-700">{v?.registration ?? '—'}</span>
            <br />
            <span className="text-slate-500">{d ? `${d.firstName} ${d.lastName}` : 'bez kierowcy'}</span>
          </div>
        );
      },
    },
    {
      header: 'Dystans',
      hideOnMobile: true,
      cell: (o) =>
        o.route ? (
          <div className="text-xs leading-5 tabular-nums">
            <span className="text-slate-700">{o.route.distanceKm.toLocaleString('pl-PL')} km</span>
            <br />
            <span className="text-slate-500">{formatDuration(o.route.durationH)}</span>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      header: 'Stawka',
      className: 'text-right',
      cell: (o) => (
        <div className="leading-5">
          <div className="font-semibold tabular-nums text-slate-900">{formatCurrency(o.rate, o.currency)}</div>
          {ratePerKm(o) && <div className="text-xs tabular-nums text-slate-500">{ratePerKm(o)}</div>}
        </div>
      ),
    },
    {
      header: 'Status',
      cell: (o) => (
        <select
          value={o.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setStatus(o, e.target.value as OrderStatus)}
          className={cn('h-7 rounded-md border-0 px-2 text-xs font-medium focus:ring-2 focus:ring-brand-500/30 focus:outline-none', statusSelectTone[lookup(orderStatus, o.status).tone])}
        >
          {toOptions(orderStatus).map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      ),
    },
  ];

  const month = today().slice(0, 7);
  const monthOrders = orders.filter((o) => o.unloadingDate.startsWith(month));
  const revenue = (currency: 'PLN' | 'EUR') =>
    monthOrders.filter((o) => isDone(o) && o.currency === currency).reduce((s, o) => s + o.rate, 0);
  const stats = [
    { label: 'Przychód w tym miesiącu', value: formatCurrency(revenue('PLN')) + (revenue('EUR') ? ` + ${formatCurrency(revenue('EUR'), 'EUR')}` : '') },
    { label: 'W trasie', value: orders.filter((o) => o.status === 'in_transit').length },
    { label: 'Do rozliczenia', value: orders.filter((o) => o.status === 'delivered').length },
  ];

  const rows = orders
    .filter((o) => (filter === 'all' ? true : filter === 'done' ? isDone(o) : !isDone(o)))
    .filter((o) => `${o.orderNumber} ${o.clientName} ${o.loadingPlace} ${o.unloadingPlace}`.toLowerCase().includes(q.toLowerCase()));

  const exportCsv = () =>
    downloadCsv(`zlecenia_${today()}.csv`, rows, [
      ['Numer', (o) => o.orderNumber],
      ['Klient', (o) => o.clientName],
      ['Załadunek', (o) => o.loadingPlace],
      ['Data załadunku', (o) => o.loadingDate],
      ['Rozładunek', (o) => o.unloadingPlace],
      ['Data rozładunku', (o) => o.unloadingDate],
      ['Ładunek', (o) => o.cargoDescription],
      ['Waga (kg)', (o) => o.cargoWeightKg],
      ['Dystans (km)', (o) => o.route?.distanceKm],
      ['Stawka', (o) => o.rate],
      ['Waluta', (o) => o.currency],
      ['Pojazd', (o) => vehicles.find((v) => v.id === o.assignedVehicleId)?.registration],
      ['Kierowca', (o) => { const d = drivers.find((x) => x.id === o.assignedDriverId); return d ? `${d.firstName} ${d.lastName}` : ''; }],
      ['Status', (o) => lookup(orderStatus, o.status).label],
    ]);

  return (
    <div className="animate-in">
      <PageHeader
        title="Zlecenia"
        subtitle="Przewozy od przyjęcia do rozliczenia"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" icon={Download} onClick={exportCsv} title="Eksportuj widoczne zlecenia do CSV">CSV</Button>
            <Button icon={Plus} onClick={() => open({ kind: 'order' })}>Nowe zlecenie</Button>
          </div>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {stats.map((st, i) => (
          <Card key={st.label} className={i === 0 ? 'col-span-2 p-4 sm:p-5 lg:col-span-1' : 'p-4 sm:p-5'}>
            <div className="text-xs text-slate-500 sm:text-sm">{st.label}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">{st.value}</div>
          </Card>
        ))}
      </div>

      <Toolbar>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: 'Aktywne', count: orders.filter((o) => !isDone(o)).length },
            { value: 'done', label: 'Zakończone', count: orders.filter(isDone).length },
            { value: 'all', label: 'Wszystkie', count: orders.length },
          ]}
        />
        <div className="flex gap-2 sm:ml-auto">
          <div className="flex-1 sm:w-72">
            <SearchInput value={q} onChange={setQ} placeholder="Szukaj: klient, miasto, numer…" />
          </div>
          <div className="flex shrink-0 rounded-lg bg-slate-200/60 p-1">
            {([['list', List, 'Lista'], ['map', MapIcon, 'Mapa']] as const).map(([v, Icon, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-label={label}
                title={label}
                className={cn('flex h-8 w-9 items-center justify-center rounded-md', view === v ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </Toolbar>
      {view === 'map' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="overflow-hidden lg:col-span-2">
            <RouteMap orders={rows} vehicles={vehicles} drivers={drivers} selectedId={selectedId} onSelect={(o) => setSelectedId(o.id)} height="h-[55vh] lg:h-[65vh]" />
          </Card>
          <Card className="overflow-hidden">
            {rows.length === 0 ? (
              <EmptyState icon={FileText} text="Brak zleceń w tym widoku." />
            ) : (
              <ul className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto">
                {rows.map((o) => {
                  const selected = o.id === selectedId;
                  const perKm = ratePerKm(o);
                  return (
                    <li key={o.id} className={cn('transition-colors', selected && 'bg-brand-50')}>
                      <button onClick={() => setSelectedId(selected ? null : o.id)} className="w-full px-4 py-3 text-left hover:bg-slate-50">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900">
                            {o.loadingPlace.split(',')[0]} <span className="text-slate-400">→</span> {o.unloadingPlace.split(',')[0]}
                          </span>
                          <Badge tone={lookup(orderStatus, o.status).tone}>{lookup(orderStatus, o.status).label}</Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                          <span>{formatDate(o.loadingDate)}</span>
                          {o.route && <span>{o.route.distanceKm.toLocaleString('pl-PL')} km · {formatDuration(o.route.durationH)}</span>}
                          <span className="font-medium text-slate-700">{formatCurrency(o.rate, o.currency)}{perKm ? ` · ${perKm}` : ''}</span>
                        </div>
                      </button>
                      {selected && (
                        <div className="px-4 pb-3">
                          <Button size="sm" variant="secondary" onClick={() => open({ kind: 'order', item: o })}>Otwórz zlecenie</Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      ) : (
      <DataTable
        rows={rows}
        columns={columns}
        onRowClick={(o) => open({ kind: 'order', item: o })}
        actions={(o) => (
          <>
            {data.me.role === 'owner' && o.status === 'delivered' && !data.invoices.some((i) => i.orderId === o.id) && (
              <Button variant="ghost" size="icon" title="Wystaw fakturę" aria-label="Wystaw fakturę" onClick={() => open({ kind: 'invoice', order: o })}>
                <Receipt className="h-4 w-4 text-brand-600" />
              </Button>
            )}
            <RowActions onEdit={() => open({ kind: 'order', item: o })} onDelete={() => remove('orders', o.id, `zlecenie ${o.orderNumber}`)} />
          </>
        )}
        empty={<EmptyState icon={FileText} text="Brak zleceń w tym widoku." />}
      />
      )}
    </div>
  );
}
