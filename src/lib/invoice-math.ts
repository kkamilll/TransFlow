import type { InvoiceItem } from '@/types/fleet';

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const vatLabel = (rate: number) => (rate < 0 ? 'np.' : `${rate}%`);

export function lineTotals(item: InvoiceItem) {
  const net = round2(item.quantity * item.netPrice);
  const vat = item.vatRate > 0 ? round2((net * item.vatRate) / 100) : 0;
  return { net, vat, gross: round2(net + vat) };
}

export function invoiceTotals(items: InvoiceItem[]) {
  return items.map(lineTotals).reduce(
    (t, l) => ({ totalNet: round2(t.totalNet + l.net), totalVat: round2(t.totalVat + l.vat), totalGross: round2(t.totalGross + l.gross) }),
    { totalNet: 0, totalVat: 0, totalGross: 0 },
  );
}

/** unpaid + past due date */
export const isOverdue = (i: { paidAt?: string; dueDate: string }, today: string) => !i.paidAt && i.dueDate < today;
