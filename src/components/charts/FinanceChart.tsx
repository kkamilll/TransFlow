'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { MonthPoint } from '@/lib/finance';
import { compactPln, EUR_RATE } from '@/lib/finance';
import { formatCurrency } from '@/lib/date-utils';

const H = 220;
const PAD = { top: 12, right: 8, bottom: 26, left: 52 };

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}

/** Rounded-top bar anchored to the baseline. */
function bar(x: number, y: number, w: number, h: number) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Grouped bars: revenue vs service costs per month (one PLN axis). */
export function FinanceChart({ data, showEurNote }: { data: MonthPoint[]; showEurNote?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const max = niceMax(Math.max(...data.flatMap((d) => [d.revenue, d.cost])));
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const groupW = innerW / data.length;
  const barW = Math.min(28, (groupW - 16) / 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  const totals = data.reduce((s, d) => ({ revenue: s.revenue + d.revenue, cost: s.cost + d.cost }), { revenue: 0, cost: 0 });
  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      {/* legend with totals (identity never by colour alone) */}
      <div className="flex flex-wrap gap-x-6 gap-y-2 px-5 pt-4 text-sm">
        <span className="flex items-center gap-2 text-slate-600">
          <span className="h-2.5 w-2.5 rounded-sm bg-series-1" />Przychód
          <strong className="font-semibold tabular-nums text-slate-900">{formatCurrency(totals.revenue)}</strong>
        </span>
        <span className="flex items-center gap-2 text-slate-600">
          <span className="h-2.5 w-2.5 rounded-sm bg-series-2" />Koszty
          <strong className="font-semibold tabular-nums text-slate-900">{formatCurrency(totals.cost)}</strong>
        </span>
        <span className="flex items-center gap-2 text-slate-600">
          Wynik
          <strong className="font-semibold tabular-nums text-slate-900">{formatCurrency(totals.revenue - totals.cost)}</strong>
        </span>
      </div>

      <div ref={ref} className="relative px-3 pb-2" onMouseLeave={() => setHover(null)}>
        <svg width={width} height={H} role="img" aria-label="Przychód i koszty w ostatnich miesiącach" className="block max-w-full overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-slate-100" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
                {compactPln(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const gx = PAD.left + i * groupW;
            const cx = gx + groupW / 2;
            return (
              <g key={d.key}>
                {hover === i && <rect x={gx + 2} y={PAD.top} width={groupW - 4} height={innerH} rx={6} className="fill-slate-50" />}
                <path d={bar(cx - barW - 1, y(d.revenue), barW, PAD.top + innerH - y(d.revenue))} className="fill-series-1" />
                <path d={bar(cx + 1, y(d.cost), barW, PAD.top + innerH - y(d.cost))} className="fill-series-2" />
                <text x={cx} y={H - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">{d.label}</text>
                {/* hit area larger than the marks */}
                <rect x={gx} y={0} width={groupW} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
              </g>
            );
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} className="stroke-slate-300" strokeWidth={1} />
        </svg>

        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-48 rounded-lg border border-slate-200 bg-surface px-3 py-2 text-xs shadow-lg"
            style={{ left: Math.min(width - 200, Math.max(8, PAD.left + hover * groupW + groupW / 2 - 96)) }}
          >
            <div className="mb-1 font-semibold capitalize text-slate-900">{new Date(`${h.key}-01`).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</div>
            <div className="flex justify-between gap-3 text-slate-600"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-series-1" />Przychód</span><span className="tabular-nums text-slate-900">{formatCurrency(h.revenue)}</span></div>
            <div className="flex justify-between gap-3 text-slate-600"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-series-2" />Koszty</span><span className="tabular-nums text-slate-900">{formatCurrency(h.cost)}</span></div>
            <div className="mt-1 flex justify-between gap-3 border-t border-slate-100 pt-1 text-slate-600"><span>Wynik</span><span className="font-semibold tabular-nums text-slate-900">{formatCurrency(h.revenue - h.cost)}</span></div>
          </div>
        )}
      </div>

      {/* accessible table view */}
      <table className="sr-only">
        <caption>Przychód i koszty (PLN)</caption>
        <thead><tr><th>Miesiąc</th><th>Przychód</th><th>Koszty</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.key}><td>{d.key}</td><td>{d.revenue}</td><td>{d.cost}</td></tr>)}</tbody>
      </table>

      <p className="px-5 pb-3 text-[11px] text-slate-400">
        Przychód: zlecenia dostarczone i rozliczone (wg daty rozładunku). Koszty netto: serwis, paliwo, opłaty drogowe i inne.
        {showEurNote && ` EUR przeliczone po ${EUR_RATE.toLocaleString('pl-PL')} zł.`}
      </p>
    </div>
  );
}
