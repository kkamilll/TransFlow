import type { TransportOrder } from '@/types/fleet';
import { getDatabase, mutate } from './db';
import { geocode } from './geo';
import { getRoute } from './routing';

type Places = { loadingPlace: string; unloadingPlace: string };
type Geo = Pick<TransportOrder, 'loadingCoords' | 'unloadingCoords' | 'route'>;

/**
 * Coordinates + road route for an order. Reuses the stored result when the places
 * didn't change, so external services are called once per route, not on every save.
 */
export async function resolveGeo(input: Places, existing?: TransportOrder): Promise<Geo> {
  if (
    existing &&
    existing.loadingPlace === input.loadingPlace &&
    existing.unloadingPlace === input.unloadingPlace &&
    existing.route
  ) {
    return { loadingCoords: existing.loadingCoords, unloadingCoords: existing.unloadingCoords, route: existing.route };
  }
  const [loadingCoords, unloadingCoords] = await Promise.all([geocode(input.loadingPlace), geocode(input.unloadingPlace)]);
  const route = loadingCoords && unloadingCoords ? await getRoute(loadingCoords, unloadingCoords) : null;
  return { loadingCoords, unloadingCoords, route };
}

let lastBackfill = 0;

/**
 * Fills in routes for older orders (a few at a time, at most once a minute).
 * `route === undefined` means "never tried"; a failed attempt stores null and is not retried
 * until the order's places change.
 */
export async function backfillRoutes() {
  if (Date.now() - lastBackfill < 60_000) return;
  lastBackfill = Date.now();
  try {
    const db = await getDatabase();
    const todo = db.orders.filter((o) => o.route === undefined && o.status !== 'settled').slice(0, 5);
    if (!todo.length) return;
    const results = await Promise.all(todo.map(async (o) => [o.id, o.loadingPlace, o.unloadingPlace, await resolveGeo(o)] as const));
    await mutate((fresh) => {
      for (const [id, lp, up, geo] of results) {
        const o = fresh.orders.find((x) => x.id === id);
        // only apply if the order wasn't edited in the meantime
        if (o && o.loadingPlace === lp && o.unloadingPlace === up) Object.assign(o, geo);
      }
    });
  } catch (err) {
    console.error('[routes] backfill failed', err);
  }
}
