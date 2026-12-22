/** Values typed into an address bar: anything malformed becomes null instead of a database error. */
export function dayParam(v: string | null | undefined) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= '1900-01-01' ? v : null;
}
export function idParam(v: string | null | undefined) {
  const n = Number(v);
  return v && Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}
