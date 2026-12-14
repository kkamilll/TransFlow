import type { ServiceRecord } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { serviceSchema } from '@/lib/server/schemas';

export const POST = route(async (req) => {
  const input = await body(req, serviceSchema);
  return mutate((db) => {
    const target = input.targetType === 'vehicle'
      ? db.vehicles.find((v) => v.id === input.targetId)
      : db.trailers.find((t) => t.id === input.targetId);
    if (!target) fail(400, 'Wybrany pojazd lub naczepa nie istnieje');

    const record: ServiceRecord = {
      ...input,
      id: newId('srv'),
      targetRegistration: target!.registration,
      costBrutto: Math.round(input.costNetto * 1.23 * 100) / 100,
      createdAt: nowIso(),
    };
    db.services.unshift(record);

    // keep the odometer up to date
    if (input.targetType === 'vehicle' && input.mileageAtService) {
      const v = db.vehicles.find((x) => x.id === input.targetId)!;
      if (input.mileageAtService > v.mileage) {
        v.mileage = input.mileageAtService;
        v.updatedAt = nowIso();
      }
    }
    return record;
  });
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  await mutate((db) => {
    db.services = db.services.filter((s) => s.id !== id);
  });
});
