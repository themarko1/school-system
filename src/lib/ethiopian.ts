/** Ethiopian (Amete Mihret) calendar conversions and Addis Ababa local time helpers. */
const ERA = 1723856;
export const MONTHS = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];
export const MONTHS_AM = ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const SCHOOL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // Meskerem..Sene
export const TZ = 'Africa/Addis_Ababa';

export type EthDate = { year: number; month: number; day: number };

const toJDN = (y: number, m: number, d: number) => ERA + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31;
const fromJDN = (j: number): EthDate => {
  const r = (j - ERA) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460);
  return { year: 4 * Math.floor((j - ERA) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), month: Math.floor(n / 30) + 1, day: (n % 30) + 1 };
};
const isoToJDN = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5) + 2440588; };
const jdnToISO = (j: number) => new Date((j - 2440588) * 864e5).toISOString().slice(0, 10);

export const toEth = (iso: string): EthDate => fromJDN(isoToJDN(iso));
export const toISO = (y: number, m: number, d: number) => jdnToISO(toJDN(y, m, d));
export const monthDays = (y: number, m: number) => (m < 13 ? 30 : y % 4 === 3 ? 6 : 5);
export const addDays = (iso: string, n: number) => jdnToISO(isoToJDN(iso) + n);
export const weekday = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay();
export const isValidEth = (y: number, m: number, d: number) => m >= 1 && m <= 13 && d >= 1 && d <= monthDays(y, m);

export function formatEth(iso: string | null | undefined, style: 'long' | 'short' | 'month' = 'long', lang: 'en' | 'am' = 'en') {
  if (!iso) return '—';
  const e = toEth(iso);
  if (style === 'short') return `${String(e.day).padStart(2, '0')}/${String(e.month).padStart(2, '0')}/${e.year}`;
  if (style === 'month') return `${MONTHS[e.month - 1]} ${e.year}`;
  return lang === 'am' ? `${MONTHS_AM[e.month - 1]} ${e.day} ቀን ${e.year} ዓ.ም.` : `${MONTHS[e.month - 1]} ${e.day}, ${e.year}`;
}
export const formatGreg = (iso: string | null | undefined) =>
  iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';

/** Today's date in Addis Ababa as YYYY-MM-DD. */
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
/** Current time in Addis Ababa as HH:MM (24h). */
export function nowHM(now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
}
export function ageOn(dob: string, on = todayISO()) {
  const a = toEth(dob), b = toEth(on);
  let y = b.year - a.year; if (b.month < a.month || (b.month === a.month && b.day < a.day)) y--; return y;
}
/** Ethiopian school month (1 = Meskerem … 10 = Sene) a date falls in, relative to an academic year. */
export function schoolMonthOf(iso: string, ecYear: number) {
  const e = toEth(iso); if (e.year < ecYear) return 0; if (e.year > ecYear) return 10; return Math.min(e.month, 10);
}
