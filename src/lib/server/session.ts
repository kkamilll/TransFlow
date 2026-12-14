import type { NextRequest } from 'next/server';
import type { Role } from '@/types/fleet';
import { ADMIN_ID, SESSION_COOKIE, verifySessionToken } from './auth';
import { getDatabase } from './db';

export interface Session {
  id: string;
  name: string;
  role: Role;
  driverId?: string;
}

/** Full session check: valid signature, user still exists, is active and the token version matches. */
export const getSession = (req: NextRequest) => sessionFromToken(req.cookies.get(SESSION_COOKIE)?.value);

export async function sessionFromToken(token: string | undefined): Promise<Session | null> {
  const claims = verifySessionToken(token);
  if (!claims) return null;
  if (claims.uid === ADMIN_ID) return claims.ver === 0 ? { id: ADMIN_ID, name: 'Administrator', role: 'owner' } : null;
  const user = (await getDatabase()).users.find((u) => u.id === claims.uid);
  if (!user || !user.active || user.tokenVersion !== claims.ver) return null;
  if (user.role === 'driver' && !user.driverId) return null;
  return { id: user.id, name: user.name, role: user.role, driverId: user.driverId };
}
