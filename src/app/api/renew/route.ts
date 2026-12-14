import { mutate } from '@/lib/server/db';
import { body, fail, newId, nowIso, route, todayIso } from '@/lib/server/http';
import { renewSchema } from '@/lib/server/schemas';

const vehicleField = { inspection: 'inspectionExpiry', oc: 'ocExpiry', ac: 'acExpiry', ocpd: 'ocpdExpiry', tachograph: 'tachographCalibrationExpiry' } as const;
const trailerField = { inspection: 'inspectionExpiry', oc: 'ocExpiry', atp: 'atpExpiry' } as const;
const driverField = { medical: 'medicalCheckupExpiry', psychological: 'psychologicalCheckupExpiry', driver_card: 'driverCardExpiry', code95: 'code95Expiry' } as const;

const titles: Record<string, string> = {
  inspection: 'Przegląd techniczny', oc: 'Polisa OC', ac: 'Polisa AC', ocpd: 'Polisa OCPD', tachograph: 'Legalizacja tachografu', atp: 'Certyfikat ATP',
};

export const POST = route(async (req) => {
  const input = await body(req, renewSchema);

  await mutate((db) => {
    if (input.targetType === 'driver') {
      const d = db.drivers.find((x) => x.id === input.targetId);
      if (!d) return fail(404, 'Kierowca nie istnieje');
      Object.assign(d, { [driverField[input.deadlineType]]: input.newExpiryDate, updatedAt: nowIso() });
      return;
    }

    const target = input.targetType === 'vehicle'
      ? db.vehicles.find((x) => x.id === input.targetId)
      : db.trailers.find((x) => x.id === input.targetId);
    if (!target) return fail(404, 'Pojazd lub naczepa nie istnieje');

    const field = input.targetType === 'vehicle'
      ? vehicleField[input.deadlineType]
      : trailerField[input.deadlineType];
    Object.assign(target, { [field]: input.newExpiryDate, updatedAt: nowIso() });

    if (input.deadlineType === 'inspection' && 'inspectionDate' in target) target.inspectionDate = todayIso();
    if (input.deadlineType === 'oc') {
      if (input.policyNumber) target.ocNumber = input.policyNumber;
      if (input.insurer) target.ocInsurer = input.insurer;
      if (input.cost) target.ocCost = input.cost;
    }
    if (input.deadlineType === 'ac') {
      const v = target as { acNumber?: string; acInsurer?: string; acCost?: number };
      if (input.policyNumber) v.acNumber = input.policyNumber;
      if (input.insurer) v.acInsurer = input.insurer;
      if (input.cost) v.acCost = input.cost;
    }

    // record the cost in the service/cost history
    if (input.cost) {
      db.services.unshift({
        id: newId('srv'),
        targetType: input.targetType,
        targetId: target.id,
        targetRegistration: target.registration,
        date: todayIso(),
        serviceType: input.deadlineType === 'inspection' ? 'inspection' : 'other',
        description: `Odnowienie: ${titles[input.deadlineType]} (do ${input.newExpiryDate})`,
        workshopName: input.insurer ?? '',
        costNetto: input.cost,
        costBrutto: Math.round(input.cost * 1.23 * 100) / 100,
        invoiceNumber: input.policyNumber,
        createdAt: nowIso(),
      });
    }
  });
});
