import type { CostRecord } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { costSchema } from '@/lib/server/schemas';

export const POST = route(async (req) => {
  const input = await body(req, costSchema);
  return mutate((db) => {
    const v = db.vehicles.find((x) => x.id === input.vehicleId);
    if (!v) fail(400, 'Wybrany pojazd nie istnieje');
    if (input.orderId && !db.orders.some((o) => o.id === input.orderId)) fail(400, 'Wybrane zlecenie nie istnieje');
    const fuel = input.category === 'fuel';
    const record: CostRecord = {
      ...input,
      liters: fuel ? input.liters : undefined,
      fullTank: fuel ? input.fullTank : undefined,
      id: newId('cost'),
      createdAt: nowIso(),
    };
    db.costs.unshift(record);
    if (input.mileage && input.mileage > v!.mileage) {
      v!.mileage = input.mileage; // keep the odometer up to date
      v!.updatedAt = nowIso();
    }
    return record;
  });
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  await mutate((db) => {
    db.costs = db.costs.filter((c) => c.id !== id);
  });
});
