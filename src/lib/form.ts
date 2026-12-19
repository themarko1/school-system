import { isValidEth, toISO } from './ethiopian';

export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const int = (f: FormData, k: string) => { const v = Number(f.get(k)); return Number.isFinite(v) ? Math.trunc(v) : 0; };
/** Reads an EthDateInput and returns an ISO date, or null when empty/invalid. */
export function ethDate(f: FormData, name: string): string | null {
  const d = int(f, `${name}_d`), m = int(f, `${name}_m`), y = int(f, `${name}_y`);
  if (!d || !m || !y || !isValidEth(y, m, d)) return null;
  return toISO(y, m, d);
}
export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; message?: string } | undefined;
