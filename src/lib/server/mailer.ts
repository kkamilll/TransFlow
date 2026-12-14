import nodemailer, { type Transporter } from 'nodemailer';

/** SMTP is optional: without SMTP_HOST e-mail features are simply off. */
export const mailEnabled = () => !!process.env.SMTP_HOST;

let transport: Transporter | null = null;

function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      // never downgrade to plain text when the server offers STARTTLS
      requireTLS: port === 587,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  return transport;
}

export async function sendMail(to: string[], subject: string, html: string, text: string) {
  if (!mailEnabled()) throw new Error('SMTP nie jest skonfigurowany');
  await getTransport().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: to.join(', '),
    subject,
    html,
    text,
  });
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
