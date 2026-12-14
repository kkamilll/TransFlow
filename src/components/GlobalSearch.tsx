'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Container, FileText, Receipt, Search, Truck, User } from 'lucide-react';
import type { ClientData } from '@/types/fleet';
import type { ModalState } from './types';
import { cn } from './ui';

interface Hit {
  key: string;
  group: string;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  modal?: ModalState;
  href?: string;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');

/** Command-palette style search (Ctrl/⌘ + K). */
export function GlobalSearch({ data, open, onClose }: { data: ClientData; open: (m: ModalState) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  const hits = useMemo<Hit[]>(() => {
    const t = norm(q.trim());
    if (!t) return [];
    const m = (...f: (string | undefined)[]) => f.some((x) => x && norm(x).includes(t));
    return [
      ...data.vehicles.filter((v) => m(v.registration, v.brand, v.model, v.vin)).map((v) => ({
        key: v.id, group: 'Pojazdy', icon: Truck, title: v.registration, subtitle: `${v.brand} ${v.model}`, modal: { kind: 'vehicleDetail', item: v } as ModalState,
      })),
      ...data.trailers.filter((t2) => m(t2.registration, t2.brand, t2.vin)).map((t2) => ({
        key: t2.id, group: 'Naczepy', icon: Container, title: t2.registration, subtitle: t2.brand, modal: { kind: 'trailer', item: t2 } as ModalState,
      })),
      ...data.drivers.filter((d) => m(`${d.firstName} ${d.lastName}`, d.phone, d.email)).map((d) => ({
        key: d.id, group: 'Kierowcy', icon: User, title: `${d.firstName} ${d.lastName}`, subtitle: d.phone, modal: { kind: 'driver', item: d } as ModalState,
      })),
      ...data.orders.filter((o) => m(o.orderNumber, o.clientName, o.loadingPlace, o.unloadingPlace)).map((o) => ({
        key: o.id, group: 'Zlecenia', icon: FileText, title: `${o.loadingPlace.split(',')[0]} → ${o.unloadingPlace.split(',')[0]}`, subtitle: `${o.orderNumber} · ${o.clientName}`, modal: { kind: 'order', item: o } as ModalState,
      })),
      ...data.clients.filter((c) => m(c.name, c.nip, c.address)).map((c) => ({
        key: c.id, group: 'Klienci', icon: Building2, title: c.name, subtitle: [c.nip, c.address].filter(Boolean).join(' · '), modal: { kind: 'client', item: c } as ModalState,
      })),
      ...data.invoices.filter((i) => m(i.number, i.buyer.name, i.buyer.nip)).map((i) => ({
        key: i.id, group: 'Faktury', icon: Receipt, title: i.number, subtitle: `${i.buyer.name} · ${i.totalGross.toLocaleString('pl-PL')} ${i.currency}`, href: `/invoice/${encodeURIComponent(i.id)}`,
      })),
    ].slice(0, 30);
  }, [q, data]);

  const choose = (h: Hit) => {
    onClose();
    if (h.href) window.open(h.href, '_blank', 'noopener');
    else if (h.modal) open(h.modal);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === 'Enter' && hits[active]) choose(hits[active]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/50 px-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div role="dialog" aria-label="Szukaj" onMouseDown={(e) => e.stopPropagation()} className="animate-in w-full max-w-xl overflow-hidden rounded-2xl bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={onKey}
            placeholder="Szukaj pojazdu, kierowcy, zlecenia…"
            className="h-14 w-full bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-400 sm:block">Esc</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {!q.trim() && <p className="px-3 py-6 text-center text-sm text-slate-400">Wpisz rejestrację, nazwisko, klienta lub miasto.</p>}
          {q.trim() && hits.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-500">Brak wyników.</p>}
          {hits.map((h, i) => (
            <div key={h.group + h.key}>
              {(i === 0 || hits[i - 1].group !== h.group) && <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{h.group}</div>}
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(h)}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', i === active && 'bg-slate-100')}
              >
                <h.icon className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">{h.title}</span>
                  <span className="block truncate text-xs text-slate-500">{h.subtitle}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
