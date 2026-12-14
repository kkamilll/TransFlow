import { getDatabase } from '@/lib/server/db';
import { localDate } from '@/lib/server/reminders';
import { route } from '@/lib/server/http';

/** Full database export (owner only) — the same format as the daily backups in data/backups. */
export const GET = route(async () => {
  const db = await getDatabase();
  return new Response(JSON.stringify(db, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="translogix_${localDate()}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}, { roles: ['owner'] });
