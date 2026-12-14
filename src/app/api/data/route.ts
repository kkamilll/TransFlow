import { getDatabase } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { backfillRoutes } from '@/lib/server/order-geo';
import { visibleData } from '@/lib/server/visible';

export const GET = route(
  async (_req, user) => {
    if (user.role !== 'driver') void backfillRoutes(); // background: road routes for older orders
    return visibleData(await getDatabase(), user);
  },
  { roles: ['owner', 'dispatcher', 'driver'] },
);
