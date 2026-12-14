import type { NextRequest } from 'next/server';
import { mimeOf, readStoredFile } from '@/lib/server/files';
import { fail, route } from '@/lib/server/http';

export async function GET(req: NextRequest, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  return route(async () => {
    const buf = await readStoredFile(name);
    if (!buf) fail(404, 'Plik nie istnieje');
    const mime = mimeOf(name);
    return new Response(new Uint8Array(buf!), {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(buf!.length),
        'Cache-Control': 'private, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        // PDFs are downloaded, never rendered inside the app origin
        'Content-Disposition': mime === 'application/pdf' ? `attachment; filename="dokument.pdf"` : 'inline',
      },
    });
  }, { roles: ['owner', 'dispatcher', 'driver'] })(req);
}
