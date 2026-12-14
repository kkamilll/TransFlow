import type { DatabaseData } from '@/types/fleet';
import { extractAllDeadlines, formatDate } from '@/lib/date-utils';
import { isOverdue } from '@/lib/invoice-math';
import { escapeHtml, sendMail } from './mailer';

/** Days before expiry on which a reminder is due (plus the day of expiry). */
const NOTIFY_AT = new Set([30, 14, 7, 1, 0]);

const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Builds today's digest. Returns null when there is nothing new to report (no daily spam). */
export function buildDigest(db: DatabaseData, force = false) {
  const today = localDate();
  const yesterday = localDate(new Date(Date.now() - 86_400_000));
  const deadlines = extractAllDeadlines(db.vehicles, db.trailers, db.drivers);
  const urgent = deadlines.filter((d) => d.daysRemaining <= 30).sort((a, b) => a.daysRemaining - b.daysRemaining);
  const overdue = db.invoices.filter((i) => isOverdue(i, today));
  const openIssues = db.issues.filter((i) => i.status === 'open');

  const trigger =
    urgent.some((d) => NOTIFY_AT.has(d.daysRemaining)) ||
    db.invoices.some((i) => !i.paidAt && i.dueDate === yesterday); // became overdue today
  if (!force && !trigger) return null;

  const when = (days: number) => (days < 0 ? `${-days} dni po terminie` : days === 0 ? 'dziś' : `za ${days} dni`);
  const rows = urgent.map((d) => ({ text: `${d.title} — ${d.targetName}: ${formatDate(d.expiryDate)} (${when(d.daysRemaining)})`, red: d.daysRemaining <= 7 }));
  const invRows = overdue.map((i) => `${i.number} — ${i.buyer.name}: ${i.totalGross.toFixed(2)} ${i.currency}, termin ${formatDate(i.dueDate)}`);
  const issueRows = openIssues.map((i) => `${db.vehicles.find((v) => v.id === i.vehicleId)?.registration ?? '?'}: ${i.description}`);

  const section = (title: string, items: string[]) =>
    items.length ? `<h3 style="margin:20px 0 8px">${escapeHtml(title)}</h3><ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>` : '';
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0f172a">
<h2 style="margin:0 0 4px">TransLogix — przypomnienia</h2>
<p style="color:#64748b;margin:0">${escapeHtml(formatDate(today))}</p>
${section('Terminy (do 30 dni i przeterminowane)', rows.map((r) => (r.red ? `<b style="color:#be123c">${escapeHtml(r.text)}</b>` : escapeHtml(r.text))))}
${section('Nieopłacone faktury po terminie', invRows.map(escapeHtml))}
${section('Otwarte zgłoszenia usterek', issueRows.map(escapeHtml))}
${!rows.length && !invRows.length && !issueRows.length ? '<p>Brak pilnych spraw.</p>' : ''}
</div>`;
  const text = [
    'TransLogix — przypomnienia',
    ...(rows.length ? ['', 'Terminy:', ...rows.map((r) => `- ${r.text}`)] : []),
    ...(invRows.length ? ['', 'Faktury po terminie:', ...invRows.map((r) => `- ${r}`)] : []),
    ...(issueRows.length ? ['', 'Usterki:', ...issueRows.map((r) => `- ${r}`)] : []),
  ].join('\n');
  const subject = `TransLogix: ${urgent.filter((d) => d.daysRemaining < 0).length} po terminie, ${urgent.filter((d) => d.daysRemaining >= 0).length} wkrótce`;
  return { subject, html, text };
}

export async function sendDigest(db: DatabaseData, force = false): Promise<boolean> {
  const to = db.settings.reminderEmails;
  if (!to.length) return false;
  const digest = buildDigest(db, force);
  if (!digest) return false;
  await sendMail(to, digest.subject, digest.html, digest.text);
  return true;
}

export { localDate };
