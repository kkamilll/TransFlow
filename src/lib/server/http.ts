import { NextResponse, connection, type NextRequest } from 'next/server';
import { unstable_rethrow } from 'next/navigation';
import { z } from 'zod';
import type { Role } from '@/types/fleet';
import { firstIssue } from './schemas';
import { getSession, type Session } from './session';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const fail = (status: number, message: string) => {
  throw new HttpError(status, message);
};

type Handler = (req: NextRequest, user: Session) => Promise<unknown> | unknown;

const STAFF: Role[] = ['owner', 'dispatcher'];

/**
 * Wraps a route handler: requires a valid session with one of `roles` (default: owner + dispatcher;
 * drivers must be allowed explicitly), converts thrown HttpErrors to JSON and hides internal errors.
 */
export function route(handler: Handler, opts: { public?: boolean; roles?: Role[] } = {}) {
  return async (req: NextRequest) => {
    await connection(); // API is always dynamic — never prerendered or cached
    try {
      let user: Session = { id: 'anonymous', name: '', role: 'driver' };
      if (!opts.public) {
        const session = await getSession(req);
        if (!session) fail(401, 'Sesja wygasła — zaloguj się ponownie');
        if (!(opts.roles ?? STAFF).includes(session!.role)) fail(403, 'Brak uprawnień');
        user = session!;
      }
      const result = await handler(req, user);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (err) {
      unstable_rethrow(err); // let Next.js internal control-flow errors through
      if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
      console.error('[api]', req.method, req.nextUrl.pathname, err);
      return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
    }
  };
}

const MAX_BODY = 64 * 1024;

/** Parse and validate a JSON body. */
export async function body<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  const raw = await req.text();
  if (raw.length > MAX_BODY) fail(413, 'Zbyt duże żądanie');
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    fail(400, 'Nieprawidłowy JSON');
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) fail(400, firstIssue(parsed.error));
  return parsed.data as z.infer<S>;
}

export function idParam(req: NextRequest): string {
  const id = req.nextUrl.searchParams.get('id');
  if (!id || id.length > 64) fail(400, 'Brak identyfikatora');
  return id!;
}

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
export const nowIso = () => new Date().toISOString();
export const todayIso = () => nowIso().slice(0, 10);
