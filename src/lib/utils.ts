import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

export const formatBirr = (cents: number, opts: { decimals?: boolean } = {}) =>
  'ETB ' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: opts.decimals ? 2 : 0, maximumFractionDigits: opts.decimals ? 2 : 0 });
export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const toCents = (birr: number | string) => Math.round(Number(birr) * 100);

export const fullName = (s: { firstName: string; fatherName: string; grandfatherName: string }) => `${s.firstName} ${s.fatherName} ${s.grandfatherName}`;
export const fullNameAm = (s: { firstNameAm: string; fatherNameAm: string; grandfatherNameAm: string }) =>
  [s.firstNameAm, s.fatherNameAm, s.grandfatherNameAm].filter(Boolean).join(' ');
export const initials = (name: string) => name.replace(/^(Ato|W\/ro|W\/rt|Dr\.?|Sr\.?)\s+/i, '').split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

/** Normalise Ethiopian phone numbers to 09XXXXXXXX / 07XXXXXXXX. Returns null if invalid. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[\s\-()]/g, '');
  const m = d.match(/^(?:\+?251|0)?([79]\d{8})$/);
  return m ? '0' + m[1] : null;
}

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export const letterGrade = (v: number | null) => (v === null ? '—' : v >= 90 ? 'A' : v >= 80 ? 'B' : v >= 60 ? 'C' : v >= 50 ? 'D' : 'F');
