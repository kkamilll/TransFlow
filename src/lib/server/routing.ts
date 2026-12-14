import type { LatLng, RouteInfo } from '@/types/fleet';

const MAX_POINTS = 400;
const cache = new Map<string, RouteInfo | null>();

/** Keep every n-th point so stored routes stay small. */
function downsample(points: LatLng[]): LatLng[] {
  if (points.length <= MAX_POINTS) return points;
  const step = points.length / MAX_POINTS;
  const out = Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * step)]);
  out.push(points[points.length - 1]);
  return out;
}

const valid = (p: LatLng) => Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;

/**
 * Road route between two points via an OSRM-compatible server (ROUTING_URL).
 * Only the two coordinates are sent. Disabled with ROUTING=off. Never throws.
 */
export async function getRoute(from: LatLng, to: LatLng): Promise<RouteInfo | null> {
  if (process.env.ROUTING === 'off' || !valid(from) || !valid(to)) return null;
  const base = (process.env.ROUTING_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
  const coords = `${from[1].toFixed(5)},${from[0].toFixed(5)};${to[1].toFixed(5)},${to[0].toFixed(5)}`;
  if (cache.has(coords)) return cache.get(coords)!;

  try {
    const res = await fetch(`${base}/route/v1/driving/${coords}?overview=simplified&geometries=geojson`, {
      headers: { 'User-Agent': 'TransLogix-TMS/1.0' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 2_000_000) return null; // refuse absurd responses
    const json = JSON.parse(text) as { code: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
    const r = json.code === 'Ok' ? json.routes?.[0] : undefined;
    if (!r || !Array.isArray(r.geometry?.coordinates)) return null;

    const geometry = downsample(
      r.geometry.coordinates
        .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]))
        .map(([lng, lat]) => [Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4] as LatLng),
    );
    const info: RouteInfo = {
      distanceKm: Math.round(r.distance / 1000),
      durationH: Math.round((r.duration / 3600) * 10) / 10,
      geometry,
    };
    if (cache.size > 500) cache.clear();
    cache.set(coords, info);
    return info;
  } catch {
    return null; // routing problems never block saving an order
  }
}
