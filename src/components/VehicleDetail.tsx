'use client';

import { AlertTriangle, Fuel, Pencil, Trash2, Wrench } from 'lucide-react';
import type { ClientData, DeadlineItem, Vehicle } from '@/types/fleet';
import type { ModalState } from './types';
import { extractAllDeadlines, formatCurrency, formatDate } from '@/lib/date-utils';
import { costCategory, daysLabel, lookup, orderStatus, serviceType, vehicleStatus, vehicleType } from '@/lib/labels';
import { formatPln, fuelConsumption, isDone, toPln } from '@/lib/finance';
import { Badge, Button, Modal, cn } from './ui';
import { Documents, Photo } from './Attachments';
import { RouteMap } from './map/RouteMap';

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      {children}
    </section>
  );
}

function Timeline({ items, onRenew }: { items: DeadlineItem[]; onRenew: (d: DeadlineItem) => void }) {
  if (!items.length) return <p className="text-sm text-slate-400">Brak terminów.</p>;
  return (
    <ol className="relative space-y-4 border-l border-slate-200 pl-5">
      {items.map((d) => (
        <li key={d.id} className="relative">
          <span
            className={cn(
              'absolute -left-[26px] top-1 h-3 w-3 rounded-full ring-4 ring-surface',
              d.status === 'valid' ? 'bg-emerald-500' : d.status === 'warning' ? 'bg-amber-500' : 'bg-rose-500',
            )}
          />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-900">{d.title}</div>
              <div className="text-xs text-slate-500">
                {formatDate(d.expiryDate)} ·{' '}
                <span className={d.status === 'valid' ? '' : d.status === 'warning' ? 'text-amber-600' : 'text-rose-600'}>{daysLabel(d.daysRemaining)}</span>
              </div>
            </div>
            {d.status !== 'valid' && (
              <Button size="sm" variant="secondary" onClick={() => onRenew(d)}>Odnów</Button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function VehicleDetail({
  vehicle,
  data,
  open,
  onDelete,
  onClose,
}: {
  vehicle: Vehicle;
  data: ClientData;
  open: (m: ModalState) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const driver = data.drivers.find((d) => d.id === vehicle.assignedDriverId);
  const trailer = data.trailers.find((t) => t.id === vehicle.assignedTrailerId);
  const deadlines = extractAllDeadlines([vehicle], [], []);
  const orders = data.orders.filter((o) => o.assignedVehicleId === vehicle.id);
  const services = data.services.filter((s) => s.targetType === 'vehicle' && s.targetId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date));
  const activeOrders = orders.filter((o) => o.status === 'assigned' || o.status === 'in_transit');

  const revenue = orders.filter(isDone).reduce((s, o) => s + toPln(o), 0);
  const costs = data.costs.filter((c) => c.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date));
  const issues = data.issues.filter((i) => i.vehicleId === vehicle.id);
  const cost = services.reduce((s, x) => s + (x.costNetto || 0), 0) + costs.reduce((s, c) => s + c.amount, 0);
  const l100 = fuelConsumption(data.costs, vehicle.id);
  const gps = vehicle.position;
  const status = lookup(vehicleStatus, vehicle.status);

  const facts: [string, React.ReactNode][] = [
    ['Typ', vehicleType[vehicle.type] ?? vehicle.type],
    ['Rok', vehicle.year],
    ['Przebieg', `${(vehicle.mileage ?? 0).toLocaleString('pl-PL')} km`],
    ['VIN', <span key="vin" className="font-mono text-xs">{vehicle.vin || '—'}</span>],
    ['Kierowca', driver ? `${driver.firstName} ${driver.lastName}` : '—'],
    ['Naczepa', trailer ? `${trailer.registration} · ${trailer.brand}` : '—'],
    ['Ubezpieczyciel OC', vehicle.ocInsurer || '—'],
    ...(gps
      ? [[
          'Pozycja GPS',
          <a key="gps" href={`https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lng}#map=12/${gps.lat}/${gps.lng}`} target="_blank" rel="noopener noreferrer" className="underline">
            {new Date(gps.at).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
            {gps.speedKmh !== undefined && ` · ${Math.round(gps.speedKmh)} km/h`}
          </a>,
        ] as [string, React.ReactNode]]
      : []),
  ];

  return (
    <Modal
      title={`Karta pojazdu ${vehicle.registration}`}
      onClose={onClose}
      size="xl"
      footer={
        <>
          <Button variant="danger" icon={Trash2} onClick={onDelete} className="mr-auto px-3" aria-label="Usuń pojazd"><span className="hidden sm:inline">Usuń</span></Button>
          <Button variant="secondary" icon={Fuel} title="Dodaj koszt (paliwo, opłaty)" aria-label="Dodaj koszt" className="px-3 sm:px-4" onClick={() => open({ kind: 'cost', vehicleId: vehicle.id })}><span className="hidden sm:inline">Koszt</span></Button>
          <Button variant="secondary" icon={Wrench} onClick={() => open({ kind: 'service', vehicleId: vehicle.id })}><span className="sm:hidden">Serwis</span><span className="hidden sm:inline">Wpis serwisowy</span></Button>
          <Button icon={Pencil} onClick={() => open({ kind: 'vehicle', item: vehicle })}>Edytuj</Button>
        </>
      }
    >
      {/* header */}
      <div className="flex flex-col gap-5 sm:flex-row">
        <Photo file={vehicle.photo} className={cn("w-full shrink-0 rounded-xl sm:aspect-[4/3] sm:w-64", vehicle.photo ? "aspect-[4/3]" : "aspect-[3/1]")} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-300 bg-surface px-2 py-0.5 font-mono text-lg font-bold tracking-wider text-slate-900">{vehicle.registration}</span>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-slate-900">{vehicle.brand} {vehicle.model}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-slate-400">{k}</dt>
                <dd className="truncate text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* money */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Przychód', formatCurrency(revenue)],
          ['Koszty', formatCurrency(cost)],
          ['Wynik', formatCurrency(revenue - cost)],
          ['Spalanie', l100 ? `${l100.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} l/100` : '—'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-50 px-3 py-2.5">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-slate-900 sm:text-lg">{value}</div>
          </div>
        ))}
      </div>

      {issues.some((i) => i.status === 'open') && (
        <ul className="mt-4 space-y-2">
          {issues.filter((i) => i.status === 'open').map((i) => (
            <li key={i.id} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{i.description} <span className="text-amber-700">· {i.reportedBy}, {formatDate(i.createdAt)}</span></span>
            </li>
          ))}
        </ul>
      )}

      {activeOrders.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
          <RouteMap orders={activeOrders} vehicles={data.vehicles} drivers={data.drivers} height="h-56" />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">
        <Section title="Terminy">
          <Timeline items={deadlines} onRenew={(d) => open({ kind: 'renew', item: d })} />
        </Section>

        <Section title={`Zlecenia (${orders.length})`}>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-400">Brak zleceń.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-slate-900">{o.loadingPlace.split(',')[0]} → {o.unloadingPlace.split(',')[0]}</div>
                    <div className="text-xs text-slate-500">{formatDate(o.loadingDate)} · {formatCurrency(o.rate, o.currency)}</div>
                  </div>
                  <Badge tone={lookup(orderStatus, o.status).tone}>{lookup(orderStatus, o.status).label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`Historia serwisowa (${services.length})`}>
          {services.length === 0 ? (
            <p className="text-sm text-slate-400">Brak wpisów.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {services.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-slate-900">{s.description}</div>
                    <div className="text-xs text-slate-500">{formatDate(s.date)} · {serviceType[s.serviceType] ?? s.serviceType}</div>
                  </div>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-slate-900">{formatCurrency(s.costNetto)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`Paliwo i opłaty (${costs.length})`}>
          {costs.length === 0 ? (
            <p className="text-sm text-slate-400">Brak wpisów.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {costs.slice(0, 6).map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-slate-900">{costCategory[c.category]}{c.liters ? ` · ${c.liters.toLocaleString('pl-PL')} l` : ''}</div>
                    <div className="truncate text-xs text-slate-500">{formatDate(c.date)}{c.description ? ` · ${c.description}` : ''}</div>
                  </div>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-slate-900">{formatPln(c.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Dokumenty">
          <Documents value={vehicle.documents} />
        </Section>
      </div>

      {vehicle.notes && (
        <Section title="Notatki" className="mt-8">
          <p className="whitespace-pre-line text-sm text-slate-700">{vehicle.notes}</p>
        </Section>
      )}
    </Modal>
  );
}
