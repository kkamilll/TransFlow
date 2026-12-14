import { NextResponse } from 'next/server';
import {
  ADMIN_ID, SESSION_COOKIE, checkPassword, clientKey, cookieOptions, createSessionToken,
  isConfigured, rateLimit, resetRateLimit, verifyAdminPassword,
} from '@/lib/server/auth';
import { getDatabase } from '@/lib/server/db';
import { body, fail, route } from '@/lib/server/http';
import { loginSchema } from '@/lib/server/schemas';

export const POST = route(
  async (req) => {
    if (!isConfigured()) fail(503, 'Serwer nie jest skonfigurowany (APP_PASSWORD / SESSION_SECRET)');

    const ip = clientKey(req.headers);
    const limit = rateLimit(ip);
    if (!limit.ok) {
      return NextResponse.json(
        { error: `Zbyt wiele prób. Spróbuj ponownie za ${Math.ceil(limit.retryAfter / 60)} min.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
      );
    }

    const { login, password } = await body(req, loginSchema);
    let token: string | null = null;

    if (login === ADMIN_ID) {
      if (verifyAdminPassword(password)) token = createSessionToken(ADMIN_ID, 0);
    } else {
      const user = (await getDatabase()).users.find((u) => u.login === login);
      // checkPassword runs even for unknown logins — same timing either way
      const ok = checkPassword(password, user?.passwordHash);
      if (ok && user?.active) token = createSessionToken(user.id, user.tokenVersion);
    }
    if (!token) fail(401, 'Nieprawidłowy login lub hasło');

    resetRateLimit(ip);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token!, cookieOptions(req));
    return res;
  },
  { public: true },
);
