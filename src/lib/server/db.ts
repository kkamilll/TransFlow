import fs from 'node:fs/promises';
import path from 'node:path';
import type { DatabaseData, Settings } from '@/types/fleet';
import { initialSeedData } from '../seed-data';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const DB_FILE = path.join(DATA_DIR, 'translogix_db.json');

export const defaultSettings = (): Settings => ({
  company: { name: '', nip: '', address: '', bankAccount: '', email: '', phone: '', invoicePlace: '' },
  reminderEmails: [],
});

const emptyDb = (): DatabaseData => ({
  vehicles: [], trailers: [], drivers: [], services: [], orders: [],
  clients: [], costs: [], invoices: [], issues: [], users: [],
  settings: defaultSettings(),
  meta: {},
});

/** Older data files lack newer collections — fill them in. */
function normalize(parsed: Partial<DatabaseData>): DatabaseData {
  const base = emptyDb();
  const settings = parsed.settings ?? base.settings;
  return {
    ...base,
    ...parsed,
    settings: { ...base.settings, ...settings, company: { ...base.settings.company, ...settings.company } },
    meta: parsed.meta ?? {},
  } as DatabaseData;
}

/** Demo data only when explicitly requested (always on in development). */
const shouldSeed = () => process.env.SEED_DEMO === 'true' || (process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO !== 'false');

async function read(): Promise<DatabaseData> {
  try {
    return normalize(JSON.parse(await fs.readFile(DB_FILE, 'utf-8')));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      // never silently overwrite a corrupted file — keep a copy for recovery
      const backup = `${DB_FILE}.corrupt-${Date.now()}`;
      await fs.copyFile(DB_FILE, backup).catch(() => {});
      console.error(`[db] Nie można odczytać bazy, kopia: ${backup}`, err);
      throw new Error('Database read error');
    }
    const initial = shouldSeed() ? normalize(structuredClone(initialSeedData)) : emptyDb();
    await write(initial);
    return initial;
  }
}

async function write(data: DatabaseData) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tmp, DB_FILE);
}

// Serialize all access so concurrent requests can't lose writes.
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

export const getDatabase = () => exclusive(read);

/** Read-modify-write under a lock. Return value of `fn` is passed through. */
export function mutate<T>(fn: (db: DatabaseData) => T): Promise<T> {
  return exclusive(async () => {
    const db = await read();
    const result = fn(db);
    await write(db);
    return result;
  });
}
