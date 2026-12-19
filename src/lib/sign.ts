import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

/** Short HMAC signature (12 url-safe chars) used inside QR codes. */
export function sign(value: string) {
  return createHmac('sha256', env.secret).update(value).digest('base64url').slice(0, 12);
}
export function verify(value: string, sig: string) {
  const a = Buffer.from(sign(value)), b = Buffer.from(sig || '');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Student card: /v/<studentNo>-<year>-<sig>. Student numbers like ABC/0012/19 are encoded with '.' for '/'. */
export function cardToken(studentNo: string, ecYear: number) {
  const no = studentNo.replace(/\//g, '.');
  return `${no}~${ecYear}~${sign(`card|${studentNo}|${ecYear}`)}`;
}
export function cardUrl(studentNo: string, ecYear: number) { return `${env.appUrl}/v/${cardToken(studentNo, ecYear)}`; }
export function parseCardToken(token: string) {
  const parts = decodeURIComponent(token).split('~');
  if (parts.length !== 3) return null;
  const studentNo = parts[0].replace(/\./g, '/'), ecYear = Number(parts[1]);
  if (!Number.isInteger(ecYear)) return null;
  return { studentNo, ecYear, valid: verify(`card|${studentNo}|${ecYear}`, parts[2]) };
}
export function receiptToken(receiptNo: string, amount: number) { return `${receiptNo}~${sign(`rcpt|${receiptNo}|${amount}`)}`; }
export function receiptUrl(receiptNo: string, amount: number) { return `${env.appUrl}/v/r/${receiptToken(receiptNo, amount)}`; }
export function photoSig(studentId: string, updated: string) { return sign(`photo|${studentId}|${updated}`); }
