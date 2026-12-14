import type { DatabaseData, TransportOrder } from '@/types/fleet';
import { getDatabase, mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { orderSchema } from '@/lib/server/schemas';
import { resolveGeo } from '@/lib/server/order-geo';
import { deleteStoredFiles, filesOf, removedFiles } from '@/lib/server/files';
import { syncVehicleStatus } from '@/lib/server/vehicle-status';

/** ZL/2026/12/001 — sequential within a month. */
function nextOrderNumber(db: DatabaseData) {
  const d = new Date();
  const prefix = `ZL/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/`;
  const max = db.orders
    .filter((o) => o.orderNumber.startsWith(prefix))
    .reduce((m, o) => Math.max(m, parseInt(o.orderNumber.slice(prefix.length), 10) || 0), 0);
  return prefix + String(max + 1).padStart(3, '0');
}

/** Orders keep the typed client name; link it to a client record when the name matches. */
function clientIdFor(db: DatabaseData, name: string) {
  return db.clients.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())?.id;
}

function validateRefs(db: DatabaseData, o: { assignedVehicleId?: string; assignedDriverId?: string }) {
  if (o.assignedVehicleId && !db.vehicles.some((v) => v.id === o.assignedVehicleId)) fail(400, 'Wybrany pojazd nie istnieje');
  if (o.assignedDriverId && !db.drivers.some((d) => d.id === o.assignedDriverId)) fail(400, 'Wybrany kierowca nie istnieje');
}

export const POST = route(async (req) => {
  const { orderNumber: _ignored, ...input } = await body(req, orderSchema);
  void _ignored;
  const geo = await resolveGeo(input); // outside the DB lock — may call external services
  return mutate((db) => {
    validateRefs(db, input);
    const order: TransportOrder = { ...input, ...geo, clientId: clientIdFor(db, input.clientName), id: newId('ord'), orderNumber: nextOrderNumber(db), createdAt: nowIso(), updatedAt: nowIso() };
    db.orders.unshift(order);
    syncVehicleStatus(db, [order.assignedVehicleId]);
    return order;
  });
});

export const PUT = route(async (req) => {
  const { orderNumber: _ignored, ...input } = await body(req, orderSchema);
  void _ignored;
  const existing = (await getDatabase()).orders.find((o) => o.id === input.id);
  const geo = await resolveGeo(input, existing);
  let removed: (string | undefined)[] = [];
  const result = await mutate((db) => {
    const i = db.orders.findIndex((o) => o.id === input.id);
    if (i === -1) fail(404, 'Zlecenie nie istnieje');
    validateRefs(db, input);
    removed = removedFiles(db.orders[i], input);
    const prevVehicle = db.orders[i].assignedVehicleId;
    const order = (db.orders[i] = { ...db.orders[i], ...input, ...geo, clientId: clientIdFor(db, input.clientName), updatedAt: nowIso() });
    syncVehicleStatus(db, [prevVehicle, order.assignedVehicleId]);
    return order;
  });
  await deleteStoredFiles(removed);
  return result;
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  const files = await mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    db.orders = db.orders.filter((o) => o.id !== id);
    if (order) syncVehicleStatus(db, [order.assignedVehicleId]);
    return filesOf(order);
  });
  await deleteStoredFiles(files);
});
