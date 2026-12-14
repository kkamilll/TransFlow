import type { Issue } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { deleteStoredFiles } from '@/lib/server/files';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { issueResolveSchema, issueSchema } from '@/lib/server/schemas';

/** Report a defect. Drivers may only report for a vehicle they drive. */
export const POST = route(
  async (req, user) => {
    const input = await body(req, issueSchema);
    return mutate((db) => {
      if (!db.vehicles.some((v) => v.id === input.vehicleId)) fail(400, 'Wybrany pojazd nie istnieje');
      if (user.role === 'driver') {
        const mine =
          db.vehicles.some((v) => v.id === input.vehicleId && v.assignedDriverId === user.driverId) ||
          db.orders.some((o) => o.assignedVehicleId === input.vehicleId && o.assignedDriverId === user.driverId);
        if (!mine) fail(403, 'To nie jest Twój pojazd');
      }
      const issue: Issue = {
        id: newId('iss'),
        vehicleId: input.vehicleId,
        driverId: user.driverId,
        reportedBy: user.name,
        description: input.description,
        photo: input.photo || undefined,
        status: 'open',
        createdAt: nowIso(),
      };
      db.issues.unshift(issue);
      return issue;
    });
  },
  { roles: ['owner', 'dispatcher', 'driver'] },
);

export const PUT = route(async (req) => {
  const { id, status } = await body(req, issueResolveSchema);
  return mutate((db) => {
    const issue = db.issues.find((i) => i.id === id);
    if (!issue) fail(404, 'Zgłoszenie nie istnieje');
    issue!.status = status;
    issue!.resolvedAt = status === 'resolved' ? nowIso() : undefined;
    return issue;
  });
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  const photo = await mutate((db) => {
    const issue = db.issues.find((i) => i.id === id);
    db.issues = db.issues.filter((i) => i.id !== id);
    return issue?.photo;
  });
  await deleteStoredFiles([photo]);
});
