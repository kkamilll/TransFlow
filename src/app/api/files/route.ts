import { detectType, MAX_FILE_BYTES, rememberUpload, storeFile, sweepOrphans } from '@/lib/server/files';
import { fail, nowIso, route } from '@/lib/server/http';

/** Per-user upload cap — one account (e.g. a lost driver phone) can't fill the disk. */
const UPLOADS_PER_HOUR = 100;
const uploads = new Map<string, { count: number; resetAt: number }>();

function uploadAllowed(userId: string) {
  const now = Date.now();
  const entry = uploads.get(userId);
  if (!entry || entry.resetAt < now) {
    if (uploads.size > 1000) for (const [k, v] of uploads) if (v.resetAt < now) uploads.delete(k);
    uploads.set(userId, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  return ++entry.count <= UPLOADS_PER_HOUR;
}

/** Upload a photo (JPG/PNG/WebP) or document (PDF). Type is verified from file content. */
export const POST = route(async (req, user) => {
  if (!uploadAllowed(user.id)) fail(429, 'Zbyt wiele plików w krótkim czasie — spróbuj za godzinę');
  const header = req.headers.get('content-length');
  if (!header) fail(411, 'Brak nagłówka Content-Length');
  if (Number(header) > MAX_FILE_BYTES + 64 * 1024) fail(413, 'Plik jest za duży (max 10 MB)');

  const form = await req.formData().catch(() => fail(400, 'Nieprawidłowe dane formularza'));
  const file = form.get('file');
  if (!(file instanceof File)) fail(400, 'Brak pliku');
  const f = file as File;
  if (f.size === 0) fail(400, 'Plik jest pusty');
  if (f.size > MAX_FILE_BYTES) fail(413, 'Plik jest za duży (max 10 MB)');

  const buf = Buffer.from(await f.arrayBuffer());
  const type = detectType(buf);
  if (!type) fail(415, 'Dozwolone formaty: JPG, PNG, WebP, PDF');

  const stored = await storeFile(buf, type!.ext);
  rememberUpload(stored, user.id);
  void sweepOrphans(); // occasional cleanup of abandoned uploads
  return {
    id: crypto.randomUUID(),
    name: f.name.replace(/[^\p{L}\p{N} ._()-]/gu, '_').slice(0, 120) || `plik.${type!.ext}`,
    file: stored,
    mime: type!.mime,
    size: buf.length,
    uploadedAt: nowIso(),
  };
}, { roles: ['owner', 'dispatcher', 'driver'] });
