import type { DatabaseData } from '@/types/fleet';
import { nowIso } from './http';

/** Vehicle status follows its orders: on the road while an order is in transit. */
export function syncVehicleStatus(db: DatabaseData, vehicleIds: (string | undefined)[]) {
  for (const id of new Set(vehicleIds)) {
    const v = db.vehicles.find((x) => x.id === id);
    if (!v || v.status === 'maintenance' || v.status === 'out_of_service') continue;
    const onRoad = db.orders.some((o) => o.assignedVehicleId === id && o.status === 'in_transit');
    const status = onRoad ? 'in_transit' : 'available';
    if (v.status !== status) {
      v.status = status;
      v.updatedAt = nowIso();
    }
  }
}
