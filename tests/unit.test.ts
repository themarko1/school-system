import test from 'node:test';
import assert from 'node:assert/strict';
import { monthDays, toEth, toISO, addDays, weekday, schoolMonthOf, isValidEth } from '../src/lib/ethiopian';
import { csvCell, parseCsv, toCsv } from '../src/lib/csv';
import { planPayment, penaltyToAdd, type ChargeLite } from '../src/lib/fee-math';
import { promotion, rankRows } from '../src/lib/grading';
import { fasika, publicHolidays } from '../src/lib/holidays';
import { normalizePhone } from '../src/lib/utils';
import { attempt, unwrap, UserError } from '../src/lib/safe';

test('Ethiopian calendar: known dates and a 60-year round trip', () => {
  assert.equal(toISO(2019, 1, 1), '2026-09-11');
  assert.equal(toISO(2016, 1, 1), '2023-09-12'); // the New Year after a leap year
  assert.deepEqual(toEth('2026-12-22'), { year: 2019, month: 4, day: 13 });
  assert.equal(monthDays(2015, 13), 6); assert.equal(isValidEth(2016, 13, 6), false);
  for (let d = '1990-01-01'; d < '2050-01-01'; d = addDays(d, 1)) { const e = toEth(d); assert.ok(isValidEth(e.year, e.month, e.day), d); assert.equal(toISO(e.year, e.month, e.day), d); }
  assert.equal(schoolMonthOf(toISO(2019, 12, 5), 2019), 10);
});

test('Public holidays fall on the right dates', () => {
  assert.equal(fasika(2024), '2024-05-05'); assert.equal(fasika(2025), '2025-04-20'); assert.equal(fasika(2026), '2026-04-12'); assert.equal(fasika(2027), '2027-05-02');
  const h = publicHolidays(2019); assert.equal(h.length, 10);
  assert.equal(h.find(x => x.title.startsWith('Genna'))!.startsOn, '2027-01-07');
  assert.equal(h.find(x => x.title.startsWith('Adwa'))!.startsOn, '2027-03-02');
  assert.equal(weekday(h.find(x => x.title.startsWith('Siklet'))!.startsOn), 5);
});

test('CSV: quoting, spreadsheet paste and formula protection', () => {
  const rows = [['Name', 'Note'], ['Abebe, "Abe"', 'line 1\nline 2'], ['ሐና', '']];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.deepEqual(parseCsv('a\tb, c\r\n1\t2'), [['a', 'b, c'], ['1', '2']]);
  assert.deepEqual(parseCsv('a;b\n1;"x;y"'), [['a', 'b'], ['1', 'x;y']]);
  assert.deepEqual(parseCsv('a,b'), [['a', 'b']]);
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('+251911223344'), '+251911223344'); assert.equal(csvCell(-5), '-5');
});

const c = (id: string, o: Partial<ChargeLite> = {}): ChargeLite => ({ id, academicYearId: 1, kind: 'TUITION', month: 1, amount: 100_00, paid: 0, dueDate: '2026-10-01', voided: false, waived: false, ...o });
const plan = (charges: ChargeLite[], o: Partial<Parameters<typeof planPayment>[0]> = {}) => planPayment({ charges, selected: charges.map(x => x.id), amount: null, today: '2026-12-01', penaltyPct: 5, waive: false, ...o });

test('Payment plan: penalties, part payments and waivers', () => {
  const t1 = c('t1'), t2 = c('t2', { month: 2, dueDate: '2026-11-01' }), future = c('t3', { month: 3, dueDate: '2027-01-01' });
  assert.equal(plan([t1, t2, future]).total, 310_00);
  assert.equal(plan([t1], { today: t1.dueDate }).total, 100_00); // the due date itself is not late
  const part = plan([t2, t1], { amount: 60_00 });
  assert.deepEqual(part.lines.map(l => [l.chargeId, l.pay]), [['t1', 60_00], [null, 0]]); // oldest first; its penalty is billed, the other month untouched
  const billed = c('p1', { kind: 'PENALTY', amount: 5_00, dueDate: '2026-11-20' });
  assert.equal(plan([t1, billed]).total, 105_00); // an already billed penalty is collected once, never added again
  assert.equal(plan([t1, billed], { selected: ['t1'] }).total, 105_00);
  assert.equal(plan([t1, { ...billed, voided: true }]).lines[1].newPenalty!.reuseId, 'p1');
  const w = plan([t1, billed], { waive: true }); assert.equal(w.total, 100_00); assert.equal(w.waived[0].chargeId, 'p1');
  assert.equal(penaltyToAdd([t1, { ...billed, voided: true, waived: true }], t1, 5, '2026-12-01'), 0);
  assert.equal(plan([c('x', { paid: 100_00 })]).total, 0);
  for (let a = 1; a < 215_00; a += 997) { const p = plan([t1, t2], { amount: a }); assert.equal(p.total, Math.min(a, 210_00)); assert.ok(p.lines.every(l => l.pay <= l.outstanding)); }
});

test('Ranks share ties and promotion follows the rules', () => {
  const rows = [70, 90, null, 90, 60].map(average => ({ average, rank: null as number | null })); rankRows(rows);
  assert.deepEqual(rows.map(r => r.rank), [3, 1, null, 1, 4]);
  assert.equal(promotion(50, 2, 50, 2).label, 'Promoted'); assert.equal(promotion(60, 3, 50, 2).label, 'Supplementary exam'); assert.equal(promotion(49.9, 0, 50, 2).label, 'Not promoted'); assert.equal(promotion(null, 0, 50, 2).label, 'Pending');
});

test('Phone numbers, including ones where Excel dropped the zero', () => {
  assert.equal(normalizePhone('+251 911-223344'), '0911223344'); assert.equal(normalizePhone('911223344'), '0911223344'); assert.equal(normalizePhone('0211223344'), null);
});

test('Action results: expected problems keep their message, others do not leak', async () => {
  await assert.rejects(unwrap(attempt(async () => { throw new UserError('Choose a class'); })), /Choose a class/);
  const log = console.error; console.error = () => {};
  await assert.rejects(unwrap(attempt(async () => { throw new Error('password=secret'); })), (e: Error) => !e.message.includes('secret'));
  console.error = log;
  await assert.rejects(attempt(async () => { throw Object.assign(new Error('x'), { digest: 'NEXT_REDIRECT;/login' }); }));
});
