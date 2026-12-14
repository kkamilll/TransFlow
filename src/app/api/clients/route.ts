import type { Client } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { clientSchema } from '@/lib/server/schemas';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const POST = route(async (req) => {
  const input = await body(req, clientSchema);
  return mutate((db) => {
    if (db.clients.some((c) => sameName(c.name, input.name))) fail(409, 'Klient o tej nazwie już istnieje');
    const client: Client = { ...input, id: newId('cli'), createdAt: nowIso(), updatedAt: nowIso() };
    db.clients.push(client);
    // link existing orders typed with this name
    for (const o of db.orders) if (!o.clientId && sameName(o.clientName, client.name)) o.clientId = client.id;
    return client;
  });
});

export const PUT = route(async (req) => {
  const input = await body(req, clientSchema);
  return mutate((db) => {
    const i = db.clients.findIndex((c) => c.id === input.id);
    if (i === -1) fail(404, 'Klient nie istnieje');
    if (db.clients.some((c) => c.id !== input.id && sameName(c.name, input.name))) fail(409, 'Klient o tej nazwie już istnieje');
    const client = (db.clients[i] = { ...db.clients[i], ...input, updatedAt: nowIso() });
    for (const o of db.orders) if (o.clientId === client.id) o.clientName = client.name;
    return client;
  });
});

export const DELETE = route(async (req) => {
  const id = idParam(req);
  await mutate((db) => {
    db.clients = db.clients.filter((c) => c.id !== id);
    for (const o of db.orders) if (o.clientId === id) o.clientId = undefined; // name stays on the order
  });
});
