import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'tl_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12h

const isProd = process.env.NODE_ENV === 'production';
const DEV_PASSWORD = 'admin';
const DEV_SECRET = 'dev-only-insecure-secret-change-me-0000000000';

let warned = false;

/** Returns auth config, or null when the server is misconfigured (production without secrets). */
function config(): { password: string; secret: string } | null {
  const password = process.env.APP_PASSWORD;
  const secret = process.env.SESSION_SECRET;

  if (password && secret && secret.length >= 32 && (password.length >= 10 || !isProd)) {
    // Changing the admin password changes the signing key → all existing sessions become invalid.
    return { password, secret: secret + createHash('sha256').update(password).digest('hex') };
  }

  if (isProd) {
    if (!warned) {
      console.error('[auth] W produkcji wymagane: APP_PASSWORD (min. 10 znaków) i SESSION_SECRET (min. 32 znaki).');
      warned = true;
    }
    return null; // fail closed
  }

  if (!warned) {
    console.warn(`[auth] Brak APP_PASSWORD/SESSION_SECRET — tryb deweloperski, login "admin", hasło: "${DEV_PASSWORD}".`);
    warned = true;
  }
  return { password: password || DEV_PASSWORD, secret: secret && secret.length >= 32 ? secret : DEV_SECRET };
}

export const isConfigured = () => config() !== null;

const sha256 = (s: string) => createHash('sha256').update(s).digest();
const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url');

/** Built-in owner account: login "admin" + APP_PASSWORD. Always available (recovery access). */
export const ADMIN_ID = 'admin';

export function verifyAdminPassword(input: string): boolean {
  const cfg = config();
  if (!cfg) return false;
  // compare fixed-length digests to avoid leaking length/timing
  return timingSafeEqual(sha256(input), sha256(cfg.password));
}

/* ---- per-user passwords (scrypt) ---- */

const SCRYPT_OPTS = { N: 16384, r: 8, p: 1 };
const KEYLEN = 32;
const DUMMY_HASH = `scrypt$${Buffer.alloc(16).toString('base64url')}$${Buffer.alloc(KEYLEN).toString('base64url')}`;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN, SCRYPT_OPTS);
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

/** Constant-time check. Unknown users are checked against a dummy hash so timing doesn't reveal logins. */
export function checkPassword(password: string, stored: string | undefined): boolean {
  const [kind, salt, hash] = (stored || DUMMY_HASH).split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = scryptSync(password, Buffer.from(salt, 'base64url'), KEYLEN, SCRYPT_OPTS);
  return !!stored && expected.length === actual.length && timingSafeEqual(expected, actual);
}

/* ---- session token: <userId>.<tokenVersion>.<exp>.<signature> ---- */

export interface SessionClaims {
  uid: string;
  ver: number;
}

const UID = /^[A-Za-z0-9_-]{1,64}$/;
const DIGITS = /^[0-9]{1,12}$/;

export function createSessionToken(uid: string, ver: number): string {
  const cfg = config();
  if (!cfg) throw new Error('Auth not configured');
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${uid}.${ver}.${exp}`;
  return `${payload}.${sign(payload, cfg.secret)}`;
}

/** Checks signature and expiry only. Whether the user still exists / is active is checked per request (http.ts). */
export function verifySessionToken(token: string | undefined): SessionClaims | null {
  const cfg = config();
  if (!cfg || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [uid, ver, exp, sig] = parts;
  if (!UID.test(uid) || !DIGITS.test(ver) || !DIGITS.test(exp)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  const expected = Buffer.from(sign(`${uid}.${ver}.${exp}`, cfg.secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { uid, ver: Number(ver) };
}

/**
 * Session cookie options. The cookie is HTTPS-only whenever the request came over HTTPS
 * (directly or via the reverse proxy), so the same build works on http://localhost and on a
 * server with a certificate. COOKIE_SECURE=true/false overrides the detection.
 */
export function cookieOptions(req: { headers: Headers; nextUrl: URL }) {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim() || req.nextUrl.protocol.replace(':', '');
  const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : proto === 'https';
  return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: SESSION_TTL_SECONDS };
}

/* ---- simple in-memory rate limiter for login (per IP) ---- */

const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const PER_CLIENT = 10; // attempts per client IP
const GLOBAL = 300; // all clients together — caps guessing even if IPs are spoofed/rotated
const PER_ACCOUNT = 10; // password / code checks inside the app (password change, 2FA)

function hit(key: string, max: number, now: number) {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    if (attempts.size > 10_000) for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  entry.count++;
  return { ok: entry.count <= max, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

/**
 * Client IP for rate limiting. X-Forwarded-For is only trusted behind a reverse proxy
 * (TRUST_PROXY=true) — otherwise anyone could fake it. The LAST entry is the one added by our
 * proxy (earlier ones come from the client). X-Real-IP is only a fallback: Caddy does not set it,
 * so a client-sent value would pass through untouched and allow bypassing the per-IP limit.
 */
export function clientKey(headers: Headers): string {
  if (process.env.TRUST_PROXY !== 'true') return 'direct';
  return headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || headers.get('x-real-ip') || 'unknown';
}

export function rateLimit(key: string): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const global = hit('__global__', GLOBAL, now);
  const client = hit(key, PER_CLIENT, now);
  return global.ok && client.ok ? client : { ok: false, retryAfter: Math.max(global.retryAfter, client.retryAfter) };
}

export const resetRateLimit = (key: string) => attempts.delete(key);

/** Limit for password / code checks made by a logged-in user (password change, 2FA settings). */
export function accountRateLimit(userId: string) {
  const r = hit(`acct:${userId}`, PER_ACCOUNT, Date.now());
  return r.ok ? null : `Zbyt wiele prób. Spróbuj ponownie za ${Math.ceil(r.retryAfter / 60)} min.`;
}
