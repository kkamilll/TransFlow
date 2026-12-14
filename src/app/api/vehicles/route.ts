import type { DatabaseData, Vehicle } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { vehicleSchema } from '@/lib/server/schemas';
import type { z } from 'zod';
import { deleteStoredFiles, filesOf, removedFiles } from '@/lib/server/files';

type Input = z.infer<typeof vehicleSchema>;

/** Keeps driver/trailer assignments consistent: one vehicle per driver and per trailer. */
function syncAssignments(db: DatabaseData, v: Vehicle) {
  if (v.assignedDriverId && !db.drivers.some((d) => d.id === v.assignedDriverId)) v.assignedDriverId = '';
  if (v.type === 'van' || (v.assignedTrailerId && !db.trailers.some((t) => t.id === v.assignedTrailerId))) v.assignedTrailerId = '';

  for (const other of db.vehicles) {
    if (other.id === v.id) continue;
    if (v.assignedDriverId && other.assignedDriverId === v.assignedDriverId) other.assignedDriverId = '';
    if (v.assignedTrailerId && other.assignedTrailerId === v.assignedTrailerId) other.assignedTrailerId = '';
  }

  for (const t of db.trailers) {
    const owner = db.vehicles.find((x) => x.assignedTrailerId === t.id);
    t.currentVehicleId = owner?.id ?? '';
    if (owner && t.status === 'available') t.status = 'attached';
    if (!owner && t.status === 'attached') t.status = 'available';
  }
  for (const d of db.drivers) d.assignedVehicleId = db.vehicles.find((x) => x.assignedDriverId === d.id)?.id ?? '';
}

async function save(input: Input, mode: 'create' | 'update') {
  let removed: (string | undefined)[] = [];
  const result = await mutate((db) => {
    const duplicate = db.vehicles.find((v) => v.registration === input.registration && v.id !== input.id);
    if (duplicate) fail(409, `Pojazd ${input.registration} już istnieje`);

    let vehicle: Vehicle;
    if (mode === 'create') {
      vehicle = { ...input, id: newId('veh'), createdAt: nowIso(), updatedAt: nowIso() } as Vehicle;
      db.vehicles.push(vehicle);
    } else {
      const i = db.vehicles.findIndex((v) => v.id === input.id);
      if (i === -1) fail(404, 'Pojazd nie istnieje');
      removed = removedFiles(db.vehicles[i], input);
      vehicle = db.vehicles[i] = { ...db.vehicles[i], ...input, updatedAt: nowIso() } as Vehicle;
    }
    syncAssignments(db, vehicle);
    return vehicle;
  });
  await deleteStoredFiles(removed);
  return result;
}

export const POST = route(async (req) => save(await body(req, vehicleSchema), 'create'));
export const PUT = route(async (req) => {
  const input = await body(req, vehicleSchema);
  if (!input.id) fail(400, 'Brak identyfikatora');
  return save(input, 'update');
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  const files = await mutate((db) => {
    const files = filesOf(db.vehicles.find((v) => v.id === id));
    db.vehicles = db.vehicles.filter((v) => v.id !== id);
    for (const t of db.trailers) if (t.currentVehicleId === id) Object.assign(t, { currentVehicleId: '', status: t.status === 'attached' ? 'available' : t.status });
    for (const d of db.drivers) if (d.assignedVehicleId === id) d.assignedVehicleId = '';
    return files;
  });
  await deleteStoredFiles(files);
});
