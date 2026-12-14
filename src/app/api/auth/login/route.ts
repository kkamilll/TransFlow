import { NextResponse } from 'next/server';
import {
  ADMIN_ID, SESSION_COOKIE, checkPassword, clientKey, cookieOptions, createSessionToken,
  isConfigured, rateLimit, resetRateLimit, verifyAdminPassword,
} from '@/lib/server/auth';
import { getDatabase, mutate } from '@/lib/server/db';
import { body, fail, route } from '@/lib/server/http';
import { loginSchema } from '@/lib/server/schemas';
import { verifyTotp } from '@/lib/server/totp';

const adminTwoFactor = () => process.env.ADMIN_2FA_RESET !== 'true';

/**
 * Login. Accounts with two-step login need a 6-digit code from the authenticator app:
 * after a correct password without a code the response is { twoFactor: true } (no session yet).
 * Whether an account uses 2FA is only revealed after the correct password.
 */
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

    const { login, password, code } = await body(req, loginSchema);
    const db = await getDatabase();

    // 1) password
    let uid: string | null = null;
    let totp: { secret: string; lastStep?: number } | undefined;
    if (login === ADMIN_ID) {
      if (verifyAdminPassword(password)) {
        uid = ADMIN_ID;
        totp = adminTwoFactor() ? db.meta.adminTotp : undefined;
      }
    } else {
      const user = db.users.find((u) => u.login === login);
      // checkPassword runs even for unknown logins — same timing either way
      const ok = checkPassword(password, user?.passwordHash);
      if (ok && user?.active) {
        uid = user.id;
        totp = user.totpSecret ? { secret: user.totpSecret, lastStep: user.totpLastStep } : undefined;
      }
    }
    if (!uid) fail(401, 'Nieprawidłowy login lub hasło');

    // 2) code from the authenticator app
    if (totp) {
      if (!code) return { twoFactor: true };
      // checked under the DB lock and the step stored, so the same code cannot be used twice
      const ok = await mutate((d) => {
        if (uid === ADMIN_ID) {
          const t = d.meta.adminTotp;
          const step = t ? verifyTotp(t.secret, code, t.lastStep) : null;
          if (t && step !== null) t.lastStep = step;
          return step !== null;
        }
        const u = d.users.find((x) => x.id === uid);
        const step = u?.totpSecret ? verifyTotp(u.totpSecret, code, u.totpLastStep) : null;
        if (u && step !== null) u.totpLastStep = step;
        return step !== null;
      });
      if (!ok) fail(401, 'Nieprawidłowy kod weryfikacyjny');
    }

    const user = uid === ADMIN_ID ? null : db.users.find((u) => u.id === uid)!;
    const token = createSessionToken(uid!, user ? user.tokenVersion : 0);

    resetRateLimit(ip);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, cookieOptions(req));
    return res;
  },
  { public: true },
);
