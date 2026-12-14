import type { User } from '@/types/fleet';
import { hashPassword } from '@/lib/server/auth';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { userSchema } from '@/lib/server/schemas';
import { publicUser } from '@/lib/server/visible';

const OWNER = { roles: ['owner' as const] };

type Input = Awaited<ReturnType<typeof userSchema.parseAsync>>;

function check(db: { users: User[]; drivers: { id: string }[] }, input: Input) {
  if (db.users.some((u) => u.id !== input.id && u.login === input.login)) fail(409, 'Ten login jest już zajęty');
  if (input.role === 'driver') {
    if (!input.driverId || !db.drivers.some((d) => d.id === input.driverId)) fail(400, 'Wybierz kierowcę dla konta kierowcy');
  }
}

export const POST = route(async (req) => {
  const input = await body(req, userSchema);
  if (!input.password) fail(400, 'Hasło: min. 10 znaków');
  const passwordHash = hashPassword(input.password!); // slow (scrypt) — outside the DB lock
  return mutate((db) => {
    check(db, input);
    const user: User = {
      id: newId('usr'),
      login: input.login,
      name: input.name,
      role: input.role,
      driverId: input.role === 'driver' ? input.driverId : undefined,
      active: input.active,
      passwordHash,
      tokenVersion: 1,
      createdAt: nowIso(),
    };
    db.users.push(user);
    return publicUser(user);
  });
}, OWNER);

export const PUT = route(async (req, me) => {
  const input = await body(req, userSchema);
  if (input.id === me.id && (!input.active || input.role !== 'owner')) fail(400, 'Nie możesz odebrać sobie uprawnień właściciela');
  const passwordHash = input.password ? hashPassword(input.password) : undefined;
  return mutate((db) => {
    const user = db.users.find((u) => u.id === input.id);
    if (!user) fail(404, 'Użytkownik nie istnieje');
    check(db, input);
    const u = user!;
    // log the user out everywhere when access changes
    const revoke = !!passwordHash || u.role !== input.role || (u.active && !input.active) || u.login !== input.login;
    Object.assign(u, {
      login: input.login,
      name: input.name,
      role: input.role,
      driverId: input.role === 'driver' ? input.driverId : undefined,
      active: input.active,
    });
    if (passwordHash) u.passwordHash = passwordHash;
    if (input.resetTwoFactor && u.totpSecret) {
      u.totpSecret = undefined;
      u.totpLastStep = undefined;
    }
    if (revoke) u.tokenVersion++;
    return publicUser(u);
  });
}, OWNER);

export const DELETE = route(async (req, me) => {
  const id = idParam(req);
  if (id === me.id) fail(400, 'Nie możesz usunąć własnego konta');
  await mutate((db) => {
    db.users = db.users.filter((u) => u.id !== id);
  });
}, OWNER);
