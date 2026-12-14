import { NextResponse } from 'next/server';
import { SESSION_COOKIE, cookieOptions } from '@/lib/server/auth';
import { route } from '@/lib/server/http';

export const POST = route(
  async (req) => {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, '', { ...cookieOptions(req), maxAge: 0 });
    return res;
  },
  { public: true },
);
