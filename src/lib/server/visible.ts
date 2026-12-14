import type { ClientData, DatabaseData, PublicUser, User } from '@/types/fleet';
import type { Session } from './session';

export const publicUser = ({ passwordHash: _h, tokenVersion: _v, totpSecret, totpLastStep: _s, ...u }: User): PublicUser => {
  void _h;
  void _v;
  void _s;
  return { ...u, twoFactor: !!totpSecret };
};

/** Whether the logged-in account has two-step login on (admin's lives in meta). */
export const hasTwoFactor = (db: DatabaseData, id: string) =>
  id === 'admin' ? !!db.meta.adminTotp && process.env.ADMIN_2FA_RESET !== 'true' : !!db.users.find((u) => u.id === id)?.totpSecret;

const features = () => ({ email: !!process.env.SMTP_HOST, gps: (process.env.GPS_TOKEN?.length ?? 0) >= 24, backup: process.env.BACKUP !== 'off' });

/**
 * The slice of the database a user may see. Never sends password hashes.
 * - owner: everything
 * - dispatcher: operations, no invoices / user accounts
 * - driver: only own orders (without rates), own vehicle(s) and own reports
 */
export function visibleData(db: DatabaseData, user: Session): ClientData {
  const me = { id: user.id, name: user.name, role: user.role, driverId: user.driverId, twoFactor: hasTwoFactor(db, user.id) };
  const { users, meta, ...rest } = db;

  if (user.role === 'owner') {
    return { ...rest, users: users.map(publicUser), me, features: { ...features(), lastBackup: meta.lastBackup, lastReminder: meta.lastReminder } };
  }
  if (user.role === 'dispatcher') return { ...rest, invoices: [], users: [], me, features: features() };

  const orders = db.orders
    .filter((o) => o.assignedDriverId === user.driverId)
    .map((o) => ({ ...o, rate: 0, clientId: undefined }));
  const vehicleIds = new Set([
    ...orders.map((o) => o.assignedVehicleId),
    ...db.vehicles.filter((v) => v.assignedDriverId === user.driverId).map((v) => v.id),
  ]);
  const vehicles = db.vehicles
    .filter((v) => vehicleIds.has(v.id))
    .map((v) => ({ ...v, ocCost: 0, acCost: undefined, documents: [] }));
  const trailerIds = new Set(vehicles.map((v) => v.assignedTrailerId));

  return {
    vehicles,
    trailers: db.trailers.filter((t) => trailerIds.has(t.id)).map((t) => ({ ...t, ocCost: 0, documents: [] })),
    drivers: db.drivers.filter((d) => d.id === user.driverId),
    orders,
    services: [],
    clients: [],
    costs: [],
    invoices: [],
    issues: db.issues.filter((i) => i.driverId === user.driverId),
    users: [],
    settings: { company: { ...db.settings.company, bankAccount: '' }, reminderEmails: [] },
    me,
    features: { email: false, gps: false, backup: false },
  };
}
