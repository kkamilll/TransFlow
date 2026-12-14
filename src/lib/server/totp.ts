import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';

/** RFC 6238 time-based one-time codes (Google Authenticator, Microsoft Authenticator, 1Password…). */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

export const TOTP_SECRET = /^[A-Z2-7]{32}$/;

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(s: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** 160-bit random secret, base32 (32 characters). */
export const newTotpSecret = () => base32Encode(randomBytes(20));

function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = h[h.length - 1] & 15;
  const n = (h.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(n).padStart(DIGITS, '0');
}

/**
 * Checks a code (±1 step for clock drift). Returns the matched time step, or null.
 * Codes from a step at or before `lastStep` are rejected, so a code cannot be used twice.
 */
export function verifyTotp(secret: string, code: string, lastStep = -1): number | null {
  if (!TOTP_SECRET.test(secret) || !/^\d{6}$/.test(code)) return null;
  const now = Math.floor(Date.now() / 1000 / STEP_SECONDS);
  let match: number | null = null;
  for (const step of [now - 1, now, now + 1]) {
    // check every window (no early exit) to keep timing uniform
    if (timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code)) && step > lastStep) match = step;
  }
  return match;
}

/** otpauth:// link and its QR code (SVG data URL) for the authenticator app. */
export async function totpSetup(secret: string, account: string) {
  const label = encodeURIComponent(`TransLogix:${account}`);
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=TransLogix&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
  const svg = await QRCode.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return { secret, uri, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}
