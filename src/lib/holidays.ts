import { addDays, toEth, toISO } from './ethiopian';

/** Orthodox Easter (Fasika) as an ISO date for a Gregorian year (Meeus Julian algorithm, valid 1900–2099). */
export function fasika(gregYear: number) {
  const a = gregYear % 4, b = gregYear % 7, c = gregYear % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return addDays(`${gregYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, 13);
}

/** Ethiopian public holidays with a fixed or computable date in a school year. Eid and Mawlid depend on the moon and are entered by the school. */
export function publicHolidays(ecYear: number): { title: string; startsOn: string; endsOn: string }[] {
  const g = Number(toISO(ecYear, 5, 1).slice(0, 4)); const easter = fasika(g);
  const list: [string, string][] = [
    ['Enkutatash (New Year)', toISO(ecYear, 1, 1)], ['Meskel', toISO(ecYear, 1, 17)], ['Genna (Christmas)', `${g}-01-07`], ['Timket (Epiphany)', toISO(ecYear, 5, 11)],
    ['Adwa Victory Day', toISO(ecYear, 6, 23)], ['Siklet (Good Friday)', addDays(easter, -2)], ['Fasika (Easter)', easter],
    ['International Labour Day', `${g}-05-01`], ["Patriots' Victory Day", `${g}-05-05`], ['Downfall of the Derg', `${g}-05-28`],
  ];
  return list.map(([title, d]) => ({ title, startsOn: d, endsOn: d })).filter(h => toEth(h.startsOn).year === ecYear).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
}
