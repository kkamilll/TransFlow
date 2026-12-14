import { createHash, timingSafeEqual } from 'node:crypto';
import { mutate } from '@/lib/server/db';
import { body, fail, nowIso, route } from '@/lib/server/http';
import { gpsSchema } from '@/lib/server/schemas';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Bearer token from GPS_TOKEN (min. 24 chars). Disabled when not set. */
function authorized(header: string | null) {
  const token = process.env.GPS_TOKEN;
  if (!token || token.length < 24) fail(404, 'Integracja GPS jest wyłączona');
  const given = header?.startsWith('Bearer ') ? header.slice(7) : '';
  return timingSafeEqual(digest(given), digest(token!));
}

/**
 * Position updates from a GPS tracker / telematics platform:
 *   POST /api/gps  Authorization: Bearer <GPS_TOKEN>
 *   { "registration": "WI 4892A", "lat": 52.2, "lng": 21.0, "speedKmh": 82, "at": "2026-12-10T10:00:00Z" }
 * or an array of such points. Only the newest reading per vehicle is kept.
 */
export const POST = route(
  async (req) => {
    if (!authorized(req.headers.get('authorization'))) fail(401, 'Nieprawidłowy token');
    const input = await body(req, gpsSchema);
    const points = Array.isArray(input) ? input : [input];
    const norm = (s: string) => s.replace(/\s+/g, '').toUpperCase();
    return mutate((db) => {
      let updated = 0;
      const unknown: string[] = [];
      for (const p of points) {
        const v = db.vehicles.find((x) => (p.vehicleId ? x.id === p.vehicleId : norm(x.registration) === norm(p.registration!)));
        if (!v) {
          unknown.push(p.vehicleId ?? p.registration!);
          continue;
        }
        const at = p.at ? new Date(p.at).toISOString() : nowIso();
        if (at > nowIso() || (v.position && v.position.at >= at)) continue; // ignore future/older readings
        v.position = { lat: p.lat, lng: p.lng, speedKmh: p.speedKmh, at };
        updated++;
      }
      return { updated, unknown: unknown.slice(0, 20) };
    });
  },
  { public: true },
);
