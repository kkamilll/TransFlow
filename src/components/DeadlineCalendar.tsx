'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DeadlineItem, DeadlineStatus } from '@/types/fleet';
import { formatDate } from '@/lib/date-utils';
import { daysLabel, isoDate } from '@/lib/labels';
import { Button, Card, cn } from './ui';

const WEEKDAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

const chip: Record<DeadlineStatus, string> = {
  expired: 'bg-rose-50 text-rose-700',
  critical: 'bg-rose-50 text-rose-700',
  warning: 'bg-amber-50 text-amber-700',
  valid: 'bg-emerald-50 text-emerald-700',
};
const dot: Record<DeadlineStatus, string> = {
  expired: 'bg-rose-500',
  critical: 'bg-rose-500',
  warning: 'bg-amber-500',
  valid: 'bg-emerald-500',
};

export function DeadlineCalendar({ deadlines, onRenew }: { deadlines: DeadlineItem[]; onRenew: (d: DeadlineItem) => void }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);
  const todayKey = isoDate(new Date());

  const byDay = useMemo(() => {
    const map = new Map<string, DeadlineItem[]>();
    for (const d of deadlines) map.set(d.expiryDate, [...(map.get(d.expiryDate) ?? []), d]);
    return map;
  }, [deadlines]);

  // Monday-first grid covering the whole month
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - offset + 1));

  const monthKey = isoDate(month).slice(0, 7);
  const listed = selected ? byDay.get(selected) ?? [] : deadlines.filter((d) => d.expiryDate.startsWith(monthKey));

  const shift = (n: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
    setSelected(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-base font-semibold capitalize text-slate-900">
            {month.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}
          </h2>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(todayKey); }}>Dziś</Button>
            <Button size="icon" variant="ghost" aria-label="Poprzedni miesiąc" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Następny miesiąc" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="grid grid-cols-7 border-b border-slate-100 text-center text-xs font-medium text-slate-400">
          {WEEKDAYS.map((w) => <div key={w} className="py-2">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const key = isoDate(d);
            const items = byDay.get(key) ?? [];
            const inMonth = d.getMonth() === month.getMonth();
            return (
              <button
                key={key}
                onClick={() => setSelected(selected === key ? null : key)}
                className={cn(
                  'flex min-h-14 flex-col items-stretch gap-1 border-slate-100 p-1 text-left transition-colors sm:min-h-24 sm:p-1.5',
                  i % 7 !== 6 && 'border-r',
                  i < cells - 7 && 'border-b',
                  !inMonth && 'bg-slate-50/60',
                  selected === key ? 'bg-brand-50 ring-2 ring-inset ring-brand-500' : 'hover:bg-slate-50',
                )}
              >
                <span
                  className={cn(
                    'flex h-6 w-6 items-center justify-center self-center rounded-full text-xs tabular-nums sm:self-start',
                    key === todayKey ? 'bg-primary font-semibold text-white' : inMonth ? 'text-slate-700' : 'text-slate-400',
                  )}
                >
                  {d.getDate()}
                </span>
                {/* mobile: dots */}
                {items.length > 0 && (
                  <span className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                    {items.slice(0, 3).map((it) => <span key={it.id} className={cn('h-1.5 w-1.5 rounded-full', dot[it.status])} />)}
                  </span>
                )}
                {/* desktop: chips */}
                <span className="hidden flex-col gap-0.5 sm:flex">
                  {items.slice(0, 2).map((it) => (
                    <span key={it.id} className={cn('truncate rounded px-1.5 py-0.5 text-[11px] font-medium', chip[it.status])}>
                      {it.title} · {it.targetName}
                    </span>
                  ))}
                  {items.length > 2 && <span className="px-1.5 text-[11px] text-slate-500">+{items.length - 2} więcej</span>}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            {selected ? formatDate(selected) : `W tym miesiącu (${listed.length})`}
          </h2>
        </div>
        {listed.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Brak terminów.</p>
        ) : (
          <ul className="max-h-[32rem] divide-y divide-slate-100 overflow-y-auto">
            {listed.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', dot[d.status])} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-900">{d.title}</div>
                  <div className="truncate text-xs text-slate-500">{d.targetName} · {formatDate(d.expiryDate)} · {daysLabel(d.daysRemaining)}</div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onRenew(d)}>Odnów</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
