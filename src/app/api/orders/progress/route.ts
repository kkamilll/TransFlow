import { mutate } from '@/lib/server/db';
import { body, fail, nowIso, route } from '@/lib/server/http';
import { orderProgressSchema } from '@/lib/server/schemas';
import { syncVehicleStatus } from '@/lib/server/vehicle-status';

const NEXT: Record<string, string> = { assigned: 'in_transit', in_transit: 'delivered' };

/** Driver panel: next status step and adding documents (CMR). Drivers may only touch their own orders. */
export const POST = route(
  async (req, user) => {
    const input = await body(req, orderProgressSchema);
    return mutate((db) => {
      const order = db.orders.find((o) => o.id === input.id);
      if (!order || (user.role === 'driver' && order.assignedDriverId !== user.driverId)) fail(404, 'Zlecenie nie istnieje');
      if (input.status) {
        if (NEXT[order!.status] !== input.status) fail(409, 'Nie można zmienić statusu tego zlecenia');
        order!.status = input.status;
      }
      if (input.addDocuments?.length) {
        const docs = [...(order!.documents ?? []), ...input.addDocuments];
        if (docs.length > 30) fail(400, 'Za dużo dokumentów');
        order!.documents = docs;
      }
      order!.updatedAt = nowIso();
      syncVehicleStatus(db, [order!.assignedVehicleId]);
      return user.role === 'driver' ? { ...order!, rate: 0 } : order;
    });
  },
  { roles: ['owner', 'dispatcher', 'driver'] },
);
