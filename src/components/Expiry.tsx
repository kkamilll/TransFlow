import { calculateDaysRemaining, formatDate } from '@/lib/date-utils';
import { daysLabel } from '@/lib/labels';
import { cn } from './ui';

/** Date with a coloured "days left" hint. */
export function Expiry({ date, compact }: { date?: string; compact?: boolean }) {
  if (!date) return <span className="text-slate-400">—</span>;
  const days = calculateDaysRemaining(date);
  const color = days < 0 || days <= 14 ? 'text-rose-600' : days <= 30 ? 'text-amber-600' : 'text-slate-500';
  return (
    <div className="leading-tight">
      <div className="text-slate-800 tabular-nums">{formatDate(date)}</div>
      {!compact && <div className={cn('text-xs', color, days <= 14 && 'font-medium')}>{daysLabel(days)}</div>}
    </div>
  );
}
