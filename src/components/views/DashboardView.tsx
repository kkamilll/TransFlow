'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, ArrowRight, CalendarCheck, CheckCircle2, FileText, Plus, Receipt, Truck, Users, Wrench } from 'lucide-react';
import type { DeadlineItem, VehicleStatus } from '@/types/fleet';
import type { ActiveTab } from '../Navbar';
import type { ViewProps } from '../types';
import { formatCurrency, formatDate } from '@/lib/date-utils';
import { api, daysLabel, lookup, orderStatus, today, vehicleStatus } from '@/lib/labels';
import { isOverdue } from '@/lib/invoice-math';
import { toast } from '../Toaster';
import { fileUrl } from '../Attachments';
import { monthlyFinance, usesEur, vehicleResults } from '@/lib/finance';
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, cn } from '../ui';
import { RouteMap } from '../map/RouteMap';
import { FinanceChart } from '../charts/FinanceChart';
import { Photo } from '../Attachments';

interface Props extends ViewProps {
  deadlines: DeadlineItem[];
  navigate: (tab: ActiveTab) => void;
  onChanged: () => void;
}

function Stat({ label, value, hint, icon: Icon, accent, onClick }: {
  label: string;
  value: number | string;
  hint: string;
  icon: React.ElementType;
  accent?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group rounded-xl border bg-surface p-4 text-left shadow-xs transition-colors sm:p-5',
        accent ? 'border-rose-200 hover:border-rose-300' : 'border-slate-200 hover:border-slate-300',
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 sm:text-sm">{label}</span>
        <Icon className={cn('h-4 w-4', accent ? 'text-rose-500' : 'text-slate-400')} />
      </div>
      <div className={cn('mt-2 text-2xl font-semibold tabular-nums sm:text-3xl', accent ? 'text-rose-600' : 'text-slate-900')}>{value}</div>
      <div className="mt-1 truncate text-xs text-slate-500">{hint}</div>
    </button>
  );
}

const linkBtn = 'inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900';
const More = ({ onClick, children = 'Wszystkie' }: { onClick: () => void; children?: React.ReactNode }) => (
  <button onClick={onClick} className={linkBtn}>{children} <ArrowRight className="h-3.5 w-3.5" /></button>
);

export function DashboardView({ data, deadlines, navigate, open, onChanged }: Props) {
  const { vehicles, drivers, orders } = data;

  const count = (s: VehicleStatus) => vehicles.filter((v) => v.status === s).length;
  const activeOrders = orders.filter((o) => o.status === 'assigned' || o.status === 'in_transit');
  const urgent = deadlines.filter((d) => d.status !== 'valid');
  const overdue = deadlines.filter((d) => d.status === 'expired').length;
  const activeDrivers = drivers.filter((d) => d.status === 'active').length;

  const finance = useMemo(() => monthlyFinance(data), [data]);
  const results = useMemo(() => vehicleResults(data), [data]);
  const maxResult = Math.max(1, ...results.flatMap((r) => [r.revenue, r.cost]));

  const fleetBars: { status: VehicleStatus; color: string }[] = [
    { status: 'in_transit', color: 'bg-sky-500' },
    { status: 'available', color: 'bg-emerald-500' },
    { status: 'maintenance', color: 'bg-amber-500' },
    { status: 'out_of_service', color: 'bg-slate-300' },
  ];

  const openIssues = data.issues.filter((i) => i.status === 'open');
  const now = today();
  const overdueInvoices = data.invoices.filter((i) => isOverdue(i, now));
  const resolve = async (id: string) => {
    try {
      await api('/api/issues', 'PUT', { id, status: 'resolved' });
      toast('Oznaczono jako naprawione');
      onChanged();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const todayLabel = new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="animate-in">
      <PageHeader
        title="Pulpit"
        subtitle={todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)}
        action={<Button icon={Plus} onClick={() => open({ kind: 'order' })}>Nowe zlecenie</Button>}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Pojazdy w trasie" value={`${count('in_transit')}/${vehicles.length}`} hint={`${count('available')} dostępnych`} icon={Truck} onClick={() => navigate('fleet')} />
        <Stat label="Aktywni kierowcy" value={`${activeDrivers}/${drivers.length}`} hint={`${drivers.length - activeDrivers} niedostępnych`} icon={Users} onClick={() => navigate('drivers')} />
        <Stat label="Zlecenia w realizacji" value={activeOrders.length} hint={`${orders.filter((o) => o.status === 'delivered').length} do rozliczenia`} icon={FileText} onClick={() => navigate('orders')} />
        <Stat label="Pilne terminy" value={urgent.length} hint={overdue ? `${overdue} po terminie` : 'Brak zaległości'} icon={AlertTriangle} accent={urgent.length > 0} onClick={() => navigate('deadlines')} />
      </div>

      {(openIssues.length > 0 || overdueInvoices.length > 0) && (
        <Card className="mt-6 border-amber-200">
          <CardHeader title="Wymaga uwagi" />
          <ul className="divide-y divide-slate-100">
            {overdueInvoices.length > 0 && (
              <li className="flex items-center gap-3 px-5 py-3">
                <Receipt className="h-4 w-4 shrink-0 text-rose-500" />
                <p className="min-w-0 flex-1 text-sm text-slate-800">
                  {overdueInvoices.length === 1 ? '1 faktura' : `${overdueInvoices.length} faktur(y)`} po terminie płatności
                  <span className="text-slate-500"> · {overdueInvoices.slice(0, 3).map((i) => i.buyer.name).join(', ')}</span>
                </p>
                <Button size="sm" variant="secondary" onClick={() => navigate('invoices')}>Zobacz</Button>
              </li>
            )}
            {openIssues.slice(0, 5).map((i) => {
              const v = vehicles.find((x) => x.id === i.vehicleId);
              return (
                <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                  <Wrench className="h-4 w-4 shrink-0 text-amber-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-800">
                      <span className="font-mono font-semibold">{v?.registration ?? '?'}</span> · {i.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      Zgłosił(a): {i.reportedBy} · {formatDate(i.createdAt)}
                      {i.photo && <> · <a href={fileUrl(i.photo)} target="_blank" rel="noopener noreferrer" className="underline">zdjęcie</a></>}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" icon={CheckCircle2} onClick={() => resolve(i.id)}>Naprawione</Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {/* Map */}
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader title="Mapa tras" action={<More onClick={() => navigate('orders')}>Zlecenia</More>} />
          <RouteMap orders={activeOrders} vehicles={vehicles} drivers={drivers} onSelect={(o) => open({ kind: 'order', item: o })} />
        </Card>

        {/* Fleet status */}
        <Card>
          <CardHeader title="Stan floty" action={<More onClick={() => navigate('fleet')}>Flota</More>} />
          <div className="p-5">
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100">
              {fleetBars.map(({ status, color }) =>
                count(status) ? <div key={status} className={color} style={{ width: `${(count(status) / vehicles.length) * 100}%` }} /> : null,
              )}
            </div>
            <ul className="mt-4 space-y-2.5">
              {fleetBars.map(({ status, color }) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={cn('h-2.5 w-2.5 rounded-sm', color)} />
                    {vehicleStatus[status].label}
                  </span>
                  <span className="font-medium tabular-nums text-slate-900">{count(status)}</span>
                </li>
              ))}
            </ul>
          </div>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {vehicles.slice(0, 5).map((v) => (
              <li key={v.id}>
                <button onClick={() => open({ kind: 'vehicleDetail', item: v })} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-slate-50">
                  <Photo file={v.photo} className="h-9 w-12 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-sm font-semibold text-slate-900">{v.registration}</div>
                    <div className="truncate text-xs text-slate-500">{v.brand} {v.model}</div>
                  </div>
                  <Badge tone={lookup(vehicleStatus, v.status).tone}>{lookup(vehicleStatus, v.status).label}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {/* Finance chart */}
        <Card className="xl:col-span-2">
          <CardHeader title="Przychód i koszty — ostatnie 6 miesięcy" />
          <FinanceChart data={finance} showEurNote={usesEur(data)} />
        </Card>

        {/* Result per vehicle */}
        <Card>
          <CardHeader title="Wynik pojazdów — 12 mies." />
          {results.length === 0 ? (
            <EmptyState icon={Truck} text="Brak pojazdów." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {results.map((r) => {
                const v = vehicles.find((x) => x.id === r.id)!;
                return (
                  <li key={r.id}>
                    <button onClick={() => open({ kind: 'vehicleDetail', item: v })} className="w-full px-5 py-3 text-left hover:bg-slate-50">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold text-slate-900">{r.registration}</span>
                        <span className="text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(r.revenue - r.cost)}</span>
                      </div>
                      <div className="mt-2 space-y-1" title={`Przychód ${formatCurrency(r.revenue)} · Koszty ${formatCurrency(r.cost)}`}>
                        <div className="h-1.5 rounded-full bg-series-1" style={{ width: `${Math.max(1, (r.revenue / maxResult) * 100)}%` }} />
                        <div className="h-1.5 rounded-full bg-series-2" style={{ width: `${Math.max(1, (r.cost / maxResult) * 100)}%` }} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex gap-4 border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-series-1" />Przychód</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-series-2" />Koszty</span>
          </div>
        </Card>

        {/* Deadlines */}
        <Card className="xl:col-span-2">
          <CardHeader title="Terminy do 30 dni" action={<More onClick={() => navigate('deadlines')} />} />
          {urgent.length === 0 ? (
            <EmptyState icon={CalendarCheck} text="Wszystkie dokumenty są aktualne." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {urgent.slice(0, 6).map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', d.status === 'warning' ? 'bg-amber-500' : 'bg-rose-500')} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {d.title} <span className="font-normal text-slate-500">· {d.targetName}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(d.expiryDate)} · <span className={d.status === 'warning' ? 'text-amber-600' : 'text-rose-600'}>{daysLabel(d.daysRemaining)}</span>
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => open({ kind: 'renew', item: d })}>Odnów</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Active orders */}
        <Card>
          <CardHeader title="Zlecenia w realizacji" action={<More onClick={() => navigate('orders')} />} />
          {activeOrders.length === 0 ? (
            <EmptyState icon={FileText} text="Brak aktywnych zleceń." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeOrders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <button onClick={() => open({ kind: 'order', item: o })} className="w-full px-5 py-3 text-left hover:bg-slate-50">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-sm font-medium text-slate-900">
                        {o.loadingPlace.split(',')[0]} <span className="text-slate-400">→</span> {o.unloadingPlace.split(',')[0]}
                      </p>
                      <Badge tone={lookup(orderStatus, o.status).tone}>{lookup(orderStatus, o.status).label}</Badge>
                    </div>
                    <p className="mt-0.5 flex justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{o.clientName}</span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-700">{formatCurrency(o.rate, o.currency)}</span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
