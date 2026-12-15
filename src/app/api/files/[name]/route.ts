import type { NextRequest } from 'next/server';
import { getDatabase } from '@/lib/server/db';
import { filesOf, isRecentUploadBy, mimeOf, readStoredFile, STORED_NAME } from '@/lib/server/files';
import { fail, route } from '@/lib/server/http';
import { visibleData } from '@/lib/server/visible';

export async function GET(req: NextRequest, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  return route(async (_req, user) => {
    if (!STORED_NAME.test(name)) fail(404, 'Plik nie istnieje');
    if (user.role === 'driver' && !isRecentUploadBy(name, user.id)) {
      const visible = visibleData(await getDatabase(), user);
      const allowed = [visible.vehicles, visible.trailers, visible.drivers, visible.orders, visible.issues]
        .flat()
        .some((e) => filesOf(e).includes(name));
      if (!allowed) fail(404, 'Plik nie istnieje');
    }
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
