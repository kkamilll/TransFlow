import { mutate } from '@/lib/server/db';
import { body, route } from '@/lib/server/http';
import { settingsSchema } from '@/lib/server/schemas';

export const PUT = route(async (req) => {
  const input = await body(req, settingsSchema);
  return mutate((db) => {
    db.settings = { ...db.settings, ...input };
    return db.settings;
  });
}, { roles: ['owner'] });
