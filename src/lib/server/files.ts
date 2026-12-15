import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Attachment } from '@/types/fleet';
import { DATA_DIR, getDatabase } from './db';

export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Stored names are always <uuid>.<ext> — nothing user-controlled ever reaches the filesystem path. */
export const STORED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/;

const TYPES = {
  jpg: { mime: 'image/jpeg', test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: 'image/png', test: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  webp: { mime: 'image/webp', test: (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
  pdf: { mime: 'application/pdf', test: (b: Buffer) => b.toString('latin1', 0, 5) === '%PDF-' },
} as const;

export type Ext = keyof typeof TYPES;

/** Detects the real type from file content (magic bytes), ignoring the client-sent MIME type. */
export function detectType(buf: Buffer): { ext: Ext; mime: string } | null {
  for (const [ext, t] of Object.entries(TYPES) as [Ext, (typeof TYPES)[Ext]][]) {
    if (t.test(buf)) return { ext, mime: t.mime };
  }
  return null;
}

export const mimeOf = (file: string) => TYPES[file.split('.').pop() as Ext]?.mime ?? 'application/octet-stream';

const recentUploads = new Map<string, { userId: string; expiresAt: number }>();

/** Remember who uploaded a file so its preview works before the parent record is saved. */
export function rememberUpload(name: string, userId: string) {
  const now = Date.now();
  if (recentUploads.size > 2000) for (const [k, v] of recentUploads) if (v.expiresAt < now) recentUploads.delete(k);
  recentUploads.set(name, { userId, expiresAt: now + 24 * 60 * 60 * 1000 });
}

export function isRecentUploadBy(name: string, userId: string): boolean {
  const entry = recentUploads.get(name);
  if (!entry) return false;
  if (entry.expiresAt < Date.now()) {
    recentUploads.delete(name);
    return false;
  }
  return entry.userId === userId;
}

export async function storeFile(buf: Buffer, ext: Ext): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf, { flag: 'wx' });
  return name;
}

export async function readStoredFile(name: string): Promise<Buffer | null> {
  if (!STORED_NAME.test(name)) return null;
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, name));
  } catch {
    return null;
  }
}

export async function deleteStoredFiles(names: (string | undefined)[]) {
  await Promise.all(
    names.filter((n): n is string => !!n && STORED_NAME.test(n)).map((n) => fs.unlink(path.join(UPLOAD_DIR, n)).catch(() => {})),
  );
}

type WithFiles = { photo?: string; documents?: Attachment[] };

export const filesOf = (e: WithFiles | undefined) => (e ? [e.photo, ...(e.documents ?? []).map((d) => d.file)] : []);

/**
 * Files referenced before but not after an update — safe to delete.
 * A field missing from the update means "unchanged" (it is merged from prev).
 */
export function removedFiles(prev: WithFiles | undefined, update: WithFiles) {
  const next: WithFiles = {
    photo: update.photo !== undefined ? update.photo : prev?.photo,
    documents: update.documents !== undefined ? update.documents : prev?.documents,
  };
  const keep = new Set(filesOf(next));
  return filesOf(prev).filter((f) => f && !keep.has(f));
}

let lastSweep = 0;

/**
 * Deletes uploads not referenced anywhere and older than 24h (e.g. form cancelled after upload).
 * Runs at most once per hour.
 */
export async function sweepOrphans() {
  if (Date.now() - lastSweep < 60 * 60 * 1000) return;
  lastSweep = Date.now();
  try {
    const db = await getDatabase();
    const used = new Set([db.vehicles, db.trailers, db.drivers, db.orders, db.issues].flat().flatMap((e) => filesOf(e as WithFiles)));
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const name of await fs.readdir(UPLOAD_DIR)) {
      if (!STORED_NAME.test(name) || used.has(name)) continue;
      const { mtimeMs } = await fs.stat(path.join(UPLOAD_DIR, name));
      if (mtimeMs < cutoff) await fs.unlink(path.join(UPLOAD_DIR, name)).catch(() => {});
    }
  } catch (err) {
    console.error('[files] sweep failed', err);
  }
}
