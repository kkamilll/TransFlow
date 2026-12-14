import type { Driver } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { deleteStoredFiles, filesOf, removedFiles } from '@/lib/server/files';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { driverSchema } from '@/lib/server/schemas';

export const POST = route(async (req) => {
  const input = await body(req, driverSchema);
  return mutate((db) => {
    const driver = { ...input, id: newId('drv'), createdAt: nowIso(), updatedAt: nowIso() } as Driver;
    db.drivers.push(driver);
    return driver;
  });
});

export const PUT = route(async (req) => {
  const input = await body(req, driverSchema);
  let removed: (string | undefined)[] = [];
  const result = await mutate((db) => {
    const i = db.drivers.findIndex((d) => d.id === input.id);
    if (i === -1) fail(404, 'Kierowca nie istnieje');
    removed = removedFiles(db.drivers[i], input);
    return (db.drivers[i] = { ...db.drivers[i], ...input, updatedAt: nowIso() } as Driver);
  });
  await deleteStoredFiles(removed);
  return result;
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  const files = await mutate((db) => {
    const files = filesOf(db.drivers.find((d) => d.id === id));
    db.drivers = db.drivers.filter((d) => d.id !== id);
    for (const v of db.vehicles) if (v.assignedDriverId === id) v.assignedDriverId = '';
    for (const o of db.orders) if (o.assignedDriverId === id && (o.status === 'draft' || o.status === 'assigned')) o.assignedDriverId = '';
    for (const u of db.users) if (u.driverId === id) {
      u.active = false; // driver account without a driver makes no sense
      u.tokenVersion++;
    }
    return files;
  });
  await deleteStoredFiles(files);
});
