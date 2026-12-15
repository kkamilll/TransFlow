import { NextResponse } from 'next/server';
import {
  ADMIN_ID, SESSION_COOKIE, accountRateLimit, checkPassword, cookieOptions, createSessionToken, hashPassword, verifyAdminPassword,
} from '@/lib/server/auth';
import { getDatabase, mutate } from '@/lib/server/db';
import { body, fail, route } from '@/lib/server/http';
import { accountSchema } from '@/lib/server/schemas';
import { newTotpSecret, totpSetup, verifyTotp } from '@/lib/server/totp';
import { hasTwoFactor } from '@/lib/server/visible';

const ALL = { roles: ['owner' as const, 'dispatcher' as const, 'driver' as const] };

/** "My account" for every role: change own password, turn two-step login on/off. */
export const POST = route(async (req, me) => {
  const input = await body(req, accountSchema);
  const isAdmin = me.id === ADMIN_ID;

  const limited = () => {
    const msg = accountRateLimit(me.id);
    if (msg) fail(429, msg);
  };
  const checkCurrent = async (current: string) => {
    const ok = isAdmin
      ? verifyAdminPassword(current)
      : checkPassword(current, (await getDatabase()).users.find((u) => u.id === me.id)?.passwordHash);
    if (!ok) fail(400, 'Obecne hasło jest nieprawidłowe');
  };

  switch (input.action) {
    case 'password': {
      if (isAdmin) fail(400, 'Hasło konta admin ustawiasz w pliku .env (APP_PASSWORD)');
      limited();
      await checkCurrent(input.current);
      if (input.password === input.current) fail(400, 'Nowe hasło musi być inne niż obecne');
      const passwordHash = hashPassword(input.password); // slow (scrypt) — outside the DB lock
      const version = await mutate((db) => {
        const u = db.users.find((x) => x.id === me.id);
        if (!u) fail(404, 'Konto nie istnieje');
        u!.passwordHash = passwordHash;
        u!.tokenVersion++; // log out every other device…
        return u!.tokenVersion;
      });
      // …but keep this one signed in
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, createSessionToken(me.id, version), cookieOptions(req));
      return res;
    }

    case 'totp-setup': {
      if (hasTwoFactor(await getDatabase(), me.id)) fail(409, 'Logowanie dwuetapowe jest już włączone');
      const login = isAdmin ? ADMIN_ID : (await getDatabase()).users.find((u) => u.id === me.id)?.login ?? me.name;
      return totpSetup(newTotpSecret(), login);
    }

    case 'totp-enable': {
      if (isAdmin && process.env.ADMIN_2FA_RESET === 'true') fail(400, 'Najpierw usuń ADMIN_2FA_RESET z pliku .env');
      limited();
      await checkCurrent(input.current);
      const step = verifyTotp(input.secret, input.code);
      if (step === null) fail(400, 'Nieprawidłowy kod — sprawdź godzinę w telefonie i spróbuj ponownie');
      await mutate((db) => {
        if (hasTwoFactor(db, me.id)) fail(409, 'Logowanie dwuetapowe jest już włączone');
        if (isAdmin) {
          db.meta.adminTotp = { secret: input.secret, lastStep: step! };
        } else {
          const u = db.users.find((x) => x.id === me.id);
          if (!u) fail(404, 'Konto nie istnieje');
          u!.totpSecret = input.secret;
          u!.totpLastStep = step!;
        }
      });
      return { ok: true };
    }

    case 'totp-disable': {
      limited();
      await checkCurrent(input.current);
      await mutate((db) => {
        if (isAdmin) {
          const t = db.meta.adminTotp;
          if (!t || verifyTotp(t.secret, input.code, t.lastStep) === null) fail(400, 'Nieprawidłowy kod weryfikacyjny');
          db.meta.adminTotp = undefined;
        } else {
          const u = db.users.find((x) => x.id === me.id);
          if (!u?.totpSecret || verifyTotp(u.totpSecret, input.code, u.totpLastStep) === null) fail(400, 'Nieprawidłowy kod weryfikacyjny');
          u!.totpSecret = undefined;
          u!.totpLastStep = undefined;
        }
      });
      return { ok: true };
    }
  }
}, ALL);
