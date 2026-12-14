import type {
  CostCategory,
  DeadlineStatus,
  Role,
  DriverStatus,
  OrderStatus,
  ServiceType,
  TrailerStatus,
  TrailerType,
  VehicleStatus,
  VehicleType,
} from '@/types/fleet';
import type { Tone } from '@/components/ui';

type LabelMap<K extends string> = Record<K, { label: string; tone: Tone }>;

export const vehicleStatus: LabelMap<VehicleStatus> = {
  available: { label: 'Dostępny', tone: 'green' },
  in_transit: { label: 'W trasie', tone: 'blue' },
  maintenance: { label: 'Serwis', tone: 'amber' },
  out_of_service: { label: 'Wycofany', tone: 'gray' },
};

export const trailerStatus: LabelMap<TrailerStatus> = {
  available: { label: 'Na placu', tone: 'green' },
  attached: { label: 'Podpięta', tone: 'blue' },
  maintenance: { label: 'Serwis', tone: 'amber' },
  out_of_service: { label: 'Wycofana', tone: 'gray' },
};

export const driverStatus: LabelMap<DriverStatus> = {
  active: { label: 'Aktywny', tone: 'green' },
  on_leave: { label: 'Urlop', tone: 'amber' },
  sick_leave: { label: 'L4', tone: 'red' },
  inactive: { label: 'Nieaktywny', tone: 'gray' },
};

export const orderStatus: LabelMap<OrderStatus> = {
  draft: { label: 'Nowe', tone: 'gray' },
  assigned: { label: 'Przydzielone', tone: 'amber' },
  in_transit: { label: 'W trasie', tone: 'blue' },
  delivered: { label: 'Dostarczone', tone: 'green' },
  settled: { label: 'Rozliczone', tone: 'gray' },
};

export const deadlineStatus: LabelMap<DeadlineStatus> = {
  expired: { label: 'Po terminie', tone: 'red' },
  critical: { label: 'Do 14 dni', tone: 'red' },
  warning: { label: 'Do 30 dni', tone: 'amber' },
  valid: { label: 'Ważne', tone: 'green' },
};

export const vehicleType: Record<VehicleType, string> = {
  tractor: 'Ciągnik siodłowy',
  solo: 'Solówka',
  van: 'Bus',
};

export const trailerType: Record<TrailerType, string> = {
  curtainsider: 'Firanka',
  mega: 'Mega',
  reefer: 'Chłodnia',
  tipper: 'Wywrotka',
  flatbed: 'Platforma',
  tanker: 'Cysterna',
  container: 'Podkontenerowa',
};

export const serviceType: Record<ServiceType, string> = {
  inspection: 'Przegląd',
  oil_filters: 'Olej i filtry',
  tires: 'Opony',
  brakes: 'Hamulce',
  repair: 'Naprawa',
  bodywork: 'Blacharka',
  other: 'Inne',
};

export const costCategory: Record<CostCategory, string> = {
  fuel: 'Paliwo',
  toll: 'Opłaty drogowe',
  other: 'Inne',
};

export const roleLabel: Record<Role, string> = {
  owner: 'Właściciel',
  dispatcher: 'Dyspozytor',
  driver: 'Kierowca',
};

/** Safe lookup — unknown values (e.g. from old data) render as a neutral badge instead of crashing. */
export function lookup(map: Record<string, { label: string; tone: Tone }>, key: string | undefined) {
  return map[key ?? ''] ?? { label: key || '—', tone: 'gray' as Tone };
}

export function toOptions<K extends string>(map: Record<K, string | { label: string }>) {
  return (Object.keys(map) as K[]).map((value) => {
    const v = map[value];
    return { value, label: typeof v === 'string' ? v : v.label };
  });
}

export function daysLabel(days: number): string {
  if (days >= 9999) return '—';
  if (days < 0) return `${Math.abs(days)} dni po terminie`;
  if (days === 0) return 'dziś';
  return `za ${days} dni`;
}

/** YYYY-MM-DD in local time (toISOString would shift the day around midnight). */
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = () => isoDate(new Date());

export const inYear = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return isoDate(d);
};

/** JSON fetch helper: throws a readable error, sends the user to /login when the session expired. */
export async function api<T = unknown>(path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/api/auth/')) {
    // full reload on purpose: clears client state after the session expired
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/login';
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Nie udało się zapisać zmian');
  return json as T;
}
