import type { Trailer } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { deleteStoredFiles, filesOf, removedFiles } from '@/lib/server/files';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { trailerSchema } from '@/lib/server/schemas';

export const POST = route(async (req) => {
  const input = await body(req, trailerSchema);
  return mutate((db) => {
    if (db.trailers.some((t) => t.registration === input.registration)) fail(409, `Naczepa ${input.registration} już istnieje`);
    const trailer = { ...input, id: newId('trl'), createdAt: nowIso(), updatedAt: nowIso() } as Trailer;
    db.trailers.push(trailer);
    return trailer;
  });
});

export const PUT = route(async (req) => {
  const input = await body(req, trailerSchema);
  let removed: (string | undefined)[] = [];
  const result = await mutate((db) => {
    const i = db.trailers.findIndex((t) => t.id === input.id);
    if (i === -1) fail(404, 'Naczepa nie istnieje');
    removed = removedFiles(db.trailers[i], input);
    if (db.trailers.some((t) => t.registration === input.registration && t.id !== input.id)) fail(409, `Naczepa ${input.registration} już istnieje`);
    return (db.trailers[i] = { ...db.trailers[i], ...input, updatedAt: nowIso() } as Trailer);
  });
  await deleteStoredFiles(removed);
  return result;
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  const files = await mutate((db) => {
    const files = filesOf(db.trailers.find((t) => t.id === id));
    db.trailers = db.trailers.filter((t) => t.id !== id);
    for (const v of db.vehicles) if (v.assignedTrailerId === id) v.assignedTrailerId = '';
    return files;
  });
  await deleteStoredFiles(files);
});
