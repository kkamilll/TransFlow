import { getDatabase } from '@/lib/server/db';
import { fail, route } from '@/lib/server/http';
import { mailEnabled } from '@/lib/server/mailer';
import { sendDigest } from '@/lib/server/reminders';

/** Sends the current digest right away (owner only) — to check SMTP settings. */
export const POST = route(async () => {
  if (!mailEnabled()) fail(400, 'Ustaw SMTP_HOST (i dane logowania) w pliku .env');
  const db = await getDatabase();
  if (!db.settings.reminderEmails.length) fail(400, 'Dodaj co najmniej jeden adres e-mail');
  try {
    await sendDigest(db, true);
  } catch (err) {
    console.error('[mail] test failed', err);
    fail(502, 'Nie udało się wysłać — sprawdź ustawienia SMTP w .env');
  }
  return { ok: true };
}, { roles: ['owner'] });
