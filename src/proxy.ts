import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/server/auth';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/api/health', '/manifest.webmanifest'];
/** Called by GPS trackers with a Bearer token (no cookies → no CSRF risk); auth is checked in the route. */
const TOKEN_PATHS = ['/api/gps'];
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Host of an Origin header; null for "null" (sandboxed iframes, file://) or malformed values. */
function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (TOKEN_PATHS.includes(pathname)) return NextResponse.next();

  // CSRF: state-changing requests must come from our own origin.
  if (isApi && !SAFE_METHODS.has(req.method)) {
    const origin = req.headers.get('origin');
    const forwardedHost = process.env.TRUST_PROXY === 'true' ? req.headers.get('x-forwarded-host')?.split(',')[0].trim() : null;
    const host = forwardedHost || req.headers.get('host');
    if (!origin || !host || originHost(origin) !== host) {
      return NextResponse.json({ error: 'Niedozwolone źródło żądania' }, { status: 403 });
    }
  }

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  if (!verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)) {
    if (isApi) return NextResponse.json({ error: 'Sesja wygasła — zaloguj się ponownie' }, { status: 401 });
    return NextResponse.redirect(new URL('/login', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icons/).*)'],
};
