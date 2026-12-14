import type { CostRecord, DatabaseData, ServiceRecord, TransportOrder } from '@/types/fleet';

type FinanceData = Pick<DatabaseData, 'orders' | 'services' | 'costs' | 'vehicles'>;

/** Fixed EUR→PLN rate for summaries (shown as a caveat on charts). */
export const EUR_RATE = 4.3;

export const isDone = (o: TransportOrder) => o.status === 'delivered' || o.status === 'settled';
export const toPln = (o: TransportOrder) => (o.currency === 'EUR' ? o.rate * EUR_RATE : o.rate);

export interface MonthPoint {
  key: string; // YYYY-MM
  label: string;
  revenue: number;
  cost: number;
}

const serviceCost = (list: ServiceRecord[]) => list.reduce((s, x) => s + (x.costNetto || 0), 0);
const runningCost = (list: CostRecord[]) => list.reduce((s, x) => s + (x.amount || 0), 0);

/** Revenue (completed orders, by unloading date) and costs (service + fuel/tolls/other) for the last N months. */
export function monthlyFinance(data: FinanceData, months = 6): MonthPoint[] {
  const now = new Date();
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: d.toLocaleDateString('pl-PL', { month: 'short' }).replace('.', ''),
      revenue: data.orders.filter((o) => isDone(o) && o.unloadingDate.startsWith(key)).reduce((s, o) => s + toPln(o), 0),
      cost: serviceCost(data.services.filter((s) => s.date.startsWith(key))) + runningCost(data.costs.filter((c) => c.date.startsWith(key))),
    };
  });
}

export const usesEur = (data: Pick<DatabaseData, 'orders'>) => data.orders.some((o) => o.currency === 'EUR' && isDone(o));

export interface VehicleResult {
  id: string;
  registration: string;
  revenue: number;
  cost: number;
}

/** Per-vehicle revenue and costs over the last 12 months. */
export function vehicleResults(data: FinanceData): VehicleResult[] {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);
  const from = since.toISOString().slice(0, 10);
  return data.vehicles
    .map((v) => ({
      id: v.id,
      registration: v.registration,
      revenue: data.orders.filter((o) => o.assignedVehicleId === v.id && isDone(o) && o.unloadingDate >= from).reduce((s, o) => s + toPln(o), 0),
      cost:
        serviceCost(data.services.filter((s) => s.targetType === 'vehicle' && s.targetId === v.id && s.date >= from)) +
        runningCost(data.costs.filter((c) => c.vehicleId === v.id && c.date >= from)),
    }))
    .sort((a, b) => b.revenue - b.cost - (a.revenue - a.cost));
}

export const compactPln = (n: number) =>
  Math.abs(n) >= 1000 ? `${(n / 1000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} tys.` : `${Math.round(n)}`;

/** Rate per kilometre, e.g. "4,12 zł/km" — null without a road distance. */
export function ratePerKm(o: TransportOrder): string | null {
  if (!o.route?.distanceKm) return null;
  const v = o.rate / o.route.distanceKm;
  return `${v.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${o.currency === 'EUR' ? '€' : 'zł'}/km`;
}

export const formatDuration = (h: number) => {
  const hours = Math.floor(h);
  const min = Math.round((h - hours) * 60);
  return min ? `${hours} h ${min} min` : `${hours} h`;
};

/**
 * Average fuel consumption (l/100 km) from refuelling records with odometer readings.
 * Litres of the first refuelling are skipped — they were burned before the measured distance.
 */
export function fuelConsumption(costs: CostRecord[], vehicleId: string): number | null {
  const fills = costs
    .filter((c) => c.vehicleId === vehicleId && c.category === 'fuel' && c.mileage && c.liters)
    .sort((a, b) => a.mileage! - b.mileage!);
  if (fills.length < 2) return null;
  const km = fills.at(-1)!.mileage! - fills[0].mileage!;
  const liters = fills.slice(1).reduce((s, c) => s + c.liters!, 0);
  return km > 0 ? (liters / km) * 100 : null;
}

/** Order margin: rate (PLN) minus costs booked to the order. */
export function orderMargin(order: TransportOrder, costs: CostRecord[]) {
  const cost = runningCost(costs.filter((c) => c.orderId === order.id));
  return { cost, margin: toPln(order) - cost };
}

export const formatPln = (n: number) => `${Math.round(n).toLocaleString('pl-PL')} zł`;
