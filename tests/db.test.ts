import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '../src/db';
import * as t from '../src/db/schema';
import { toISO, todayISO } from '../src/lib/ethiopian';
import { balances, chargesWithPaid, recordPayment, studentAccount, syncCharges, voidPayment } from '../src/lib/fees';
import { changeStatus, makeYearCurrent, savePlacements, studentHistory, yearSwitchPreview } from '../src/lib/enrollment';
import { IMPORT_COLUMNS, importStudents } from '../src/lib/student-service';
import { sectionResults } from '../src/lib/results';

const EC = 2018, NEXT = 2019; // 2018 E.C. ended in July 2026, so all its fees are overdue
let admin: string, y1: number, y2: number, g9: number, g12: number, a9: number, b9: number, a12: number, sub: number, comp: number;
const IDS = { hana: '', abel: '', liya: '' };
const student = async (id: string) => (await db.select().from(t.students).where(eq(t.students.id, id)))[0];

before(async () => {
  // Start from a database of the previous release that already holds data, then upgrade it.
  const first = fs.readFileSync('drizzle/0000_init.sql', 'utf8').split('--> statement-breakpoint'); for (const s of first) await pool.query(s);
  const journal = JSON.parse(fs.readFileSync('drizzle/meta/_journal.json', 'utf8')).entries[0];
  await pool.query('create schema if not exists drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)');
  await pool.query('insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)', ['0000', journal.when]);
  await pool.query(`insert into school_settings (id, id_prefix, penalty_pct, due_day) values (1, 'EX', 5, 10)`);
  admin = (await pool.query(`insert into users (username, name, role, password_hash) values ('admin', 'Admin', 'ADMIN', 'x') returning id`)).rows[0].id;
  y1 = (await pool.query(`insert into academic_years (ec_year, starts_on, term2_starts_on, ends_on, is_current) values ($1, $2, $3, $4, true) returning id`, [EC, toISO(EC, 1, 1), toISO(EC, 6, 1), toISO(EC, 10, 30)])).rows[0].id;
  const grade = async (n: number) => (await pool.query(`insert into grade_levels (code, name, stage, sort_order) values ($1, $2, 'S', $3) returning id`, [`G${n}`, `Grade ${n}`, n])).rows[0].id;
  g9 = await grade(9); await grade(10); g12 = await grade(12);
  const sec = async (g: number, n: string) => (await pool.query('insert into sections (academic_year_id, grade_level_id, name) values ($1, $2, $3) returning id', [y1, g, n])).rows[0].id;
  a9 = await sec(g9, 'A'); b9 = await sec(g9, 'B'); a12 = await sec(g12, 'A');
  sub = (await pool.query(`insert into subjects (code, name) values ('MAT', 'Mathematics') returning id`)).rows[0].id;
  await pool.query('insert into grade_subjects (grade_level_id, subject_id) select id, $1 from grade_levels', [sub]);
  comp = (await pool.query(`insert into assessment_components (academic_year_id, label, max_score) values ($1, 'Exam', 100) returning id`, [y1])).rows[0].id;
  await pool.query('insert into fee_structures (academic_year_id, grade_level_id, monthly_tuition, registration_fee) select $1, id, 100000, 50000 from grade_levels', [y1]);
  for (const [i, [k, s]] of ([['hana', a9], ['abel', a9], ['liya', a12]] as const).entries())
    IDS[k] = (await pool.query(`insert into students (student_no, first_name, father_name, grandfather_name, sex, date_of_birth, admitted_on, section_id) values ($1, $2, 'Girma', 'Bekele', 'F', '2010-01-01', $3, $4) returning id`, [`EX/000${i + 1}/18`, k, toISO(EC, 1, 1), s])).rows[0].id;
  await pool.query('insert into marks (student_id, subject_id, component_id, term, section_id, score) values ($1, $2, $3, 1, $4, 80), ($5, $2, $3, 1, $4, 40)', [IDS.hana, sub, comp, a9, IDS.abel]);
  await migrate(db, { migrationsFolder: 'drizzle' });
});
after(() => pool.end());

test('upgrade keeps classes and leaves already visible results visible', async () => {
  assert.equal((await db.select().from(t.enrollments)).length, 3);
  const rel = await db.select().from(t.resultReleases); assert.equal(rel.length, 1); assert.ok(rel[0].publishedAt && !rel[0].lockedAt);
  await migrate(db, { migrationsFolder: 'drizzle' }); // running it again changes nothing
  assert.equal((await db.select().from(t.enrollments)).length, 3);
});

test('billing, part payment, stale totals, simultaneous payment and voiding', async () => {
  for (const id of Object.values(IDS)) { await syncCharges(id); await syncCharges(id); }
  const ch = await chargesWithPaid(IDS.hana, y1); assert.equal(ch.length, 11); assert.equal(ch.reduce((a, c) => a + c.amount, 0), 1_050_000);
  const m1 = ch.find(c => c.kind === 'TUITION' && c.month === 1)!;
  const base = { studentId: IDS.hana, chargeIds: [m1.id], method: 'CASH' as const, reference: '', note: '', waivePenalty: false, userId: admin };
  await assert.rejects(recordPayment({ ...base, expectedTotal: 100_000 }), /changed since/); // 5 % penalty makes it 105,000
  await assert.rejects(recordPayment({ ...base, amount: 200_000 }), /more than/); await assert.rejects(recordPayment({ ...base, amount: -5 }), /Enter the amount/);
  const part = await recordPayment({ ...base, amount: 40_000, expectedTotal: 105_000 }); assert.equal(part.amount, 40_000); assert.equal(part.receiptNo, 'RC18-000001');
  const both = await Promise.allSettled([recordPayment({ ...base, expectedTotal: 65_000 }), recordPayment({ ...base, expectedTotal: 65_000 })]);
  assert.deepEqual(both.map(r => r.status).sort(), ['fulfilled', 'rejected']); // two cashiers, one payment
  const pen = async () => (await chargesWithPaid(IDS.hana, y1, db, true)).filter(c => c.kind === 'PENALTY');
  assert.deepEqual((await pen()).map(p => [p.amount, p.paid]), [[5_000, 5_000]]);
  const second = (both.find(r => r.status === 'fulfilled') as PromiseFulfilledResult<{ id: string }>).value;
  await voidPayment(second.id, 'wrong student', admin); await assert.rejects(voidPayment(second.id, 'again', admin), /already void/);
  assert.deepEqual((await pen()).map(p => [p.voided, p.waived]), [[true, false]]);
  // the cancelled penalty is billed again (5 % of the 60,000 still owed), and a waived one never is
  const again = await recordPayment({ ...base, amount: 10_000, expectedTotal: 63_000 }); assert.equal(again.amount, 10_000);
  const m2 = ch.find(c => c.kind === 'TUITION' && c.month === 2)!;
  await recordPayment({ ...base, chargeIds: [m2.id], amount: 30_000, waivePenalty: true });
  const rest = await recordPayment({ ...base, chargeIds: [m2.id] }); assert.equal(rest.amount, 70_000);
  const acc = await studentAccount(IDS.hana, y1); const b = (await balances([IDS.hana])).get(IDS.hana)!; assert.equal(acc.dueNow, b.due); assert.equal(acc.overdueCount, b.overdue);
  assert.equal(b.due, 1_050_000 + 3_000 - 40_000 - 10_000 - 100_000);
});

test('marks follow a student who changes class during the year', async () => {
  await db.transaction(async tx => { const { setEnrollment } = await import('../src/lib/enrollment'); await tx.update(t.students).set({ sectionId: b9 }).where(eq(t.students.id, IDS.hana)); await setEnrollment(tx, IDS.hana, b9); });
  assert.equal((await sectionResults(b9, 1)).rows[0].average, 80); assert.equal((await sectionResults(a9, 1)).rows.length, 1);
});

test('year end: placements change nothing until the switch; arrears carry over; going back restores', async () => {
  [{ id: y2 }] = await db.insert(t.academicYears).values({ ecYear: NEXT, startsOn: toISO(NEXT, 1, 1), term2StartsOn: toISO(NEXT, 6, 1), endsOn: toISO(NEXT, 10, 30) }).returning({ id: t.academicYears.id });
  const grades = await db.select().from(t.gradeLevels); const g10 = grades.find(g => g.code === 'G10')!.id;
  const [n9, n10] = await db.insert(t.sections).values([{ academicYearId: y2, gradeLevelId: g9, name: 'A' }, { academicYearId: y2, gradeLevelId: g10, name: 'A' }]).returning();
  await db.insert(t.feeStructures).values(grades.map(g => ({ academicYearId: y2, gradeLevelId: g.id, monthlyTuition: 120_000, registrationFee: 60_000 })));
  await assert.rejects(savePlacements(b9, y2, [{ studentId: IDS.hana, target: 'GRADUATE' }], admin), /highest grade/);
  await assert.rejects(savePlacements(b9, y2, [{ studentId: IDS.hana, target: a9 }], admin), /next academic year/);
  await assert.rejects(savePlacements(b9, y2, [{ studentId: IDS.abel, target: n9.id }], admin), /no longer in the class/);
  await savePlacements(b9, y2, [{ studentId: IDS.hana, target: n10.id }], admin); await savePlacements(a9, y2, [{ studentId: IDS.abel, target: n9.id }], admin); await savePlacements(a12, y2, [{ studentId: IDS.liya, target: 'GRADUATE' }], admin);
  assert.equal((await student(IDS.hana)).sectionId, b9); assert.equal((await student(IDS.liya)).status, 'ACTIVE');
  assert.deepEqual(await yearSwitchPreview(y2), { placed: 2, unplaced: 0, graduating: 1 });
  const before = (await balances([IDS.hana])).get(IDS.hana)!.due;
  await makeYearCurrent(y2, admin);
  assert.equal((await student(IDS.hana)).sectionId, n10.id); assert.equal((await student(IDS.abel)).sectionId, n9.id); assert.equal((await student(IDS.liya)).status, 'GRADUATED');
  const today = todayISO(); const news = (await chargesWithPaid(IDS.hana, y2)).filter(c => c.dueDate <= today).reduce((a, c) => a + c.amount, 0);
  assert.equal((await balances([IDS.hana])).get(IDS.hana)!.due, before + news); assert.equal((await studentAccount(IDS.hana, y2)).arrears, before);
  assert.deepEqual((await studentHistory(IDS.hana)).map(h => [h.ecYear, h.outcome, h.average]), [[NEXT, '', null], [EC, 'PROMOTED', '80.00']]); assert.equal((await studentHistory(IDS.abel))[1].outcome, 'REPEATED');
  assert.equal((await sectionResults(a12, 1)).rows.length, 1); // last year's class list still includes the graduate
  await makeYearCurrent(y1, admin); assert.equal((await student(IDS.hana)).sectionId, b9); assert.equal((await student(IDS.liya)).status, 'ACTIVE');
  await makeYearCurrent(y2, admin);
});

test('withdrawing stops future fees and returning needs a class only after a year change', async () => {
  await changeStatus(IDS.abel, 'WITHDRAWN', admin); const today = todayISO();
  assert.ok((await chargesWithPaid(IDS.abel, y2)).every(c => c.dueDate <= today));
  await changeStatus(IDS.abel, 'ACTIVE', admin); assert.ok((await student(IDS.abel)).sectionId);
  await changeStatus(IDS.liya, 'ACTIVE', admin); assert.equal((await student(IDS.liya)).sectionId, null);
});

test('import: checks everything, saves all or nothing, never reuses numbers', async () => {
  const head = IMPORT_COLUMNS.map(c => c[1] as string); const row = (o: Record<string, string>) => head.map((h, i) => o[IMPORT_COLUMNS[i][0]] ?? '');
  const good = { first: 'saba', father: 'tesfaye', grand: 'lemma', sex: 'Female', dob: '5/3/2003', class: '9A', gName: 'Tesfaye Lemma', gPhone: '911000001', no: 'EX/0100/17' };
  const bad = await importStudents([head, row(good), row({ ...good, class: '11C', dob: '40/1/2003', gPhone: '12', no: '' })], admin, false);
  assert.equal(bad.created, 0); assert.equal(bad.invalid, 1); assert.equal(bad.rows[1].problems.length, 3);
  assert.equal((await importStudents([head, row(good), row(good)], admin, true)).invalid, 1); // the same child twice
  const ok = await importStudents([head, row(good), row({ ...good, first: 'Kidus', sex: 'M', class: 'Grade 10 A', no: '' })], admin, false); assert.equal(ok.created, 2);
  const made = await db.select().from(t.students).where(eq(t.students.fatherName, 'Tesfaye')).orderBy(t.students.studentNo);
  assert.deepEqual(made.map(s => s.studentNo), ['EX/0100/17', 'EX/0101/19']); assert.equal((await db.select().from(t.guardians)).length, 1);
  assert.equal((await importStudents([head, row(good)], admin, true)).invalid, 1);
  await assert.rejects(importStudents([['Name'], ['x']], admin, true), /Missing columns/);
  const [{ n }] = (await db.execute<{ n: number }>(sql`select count(*)::int as n from students s where s.status = 'ACTIVE' and s.section_id is not null and not exists (select 1 from enrollments e where e.student_id = s.id and e.section_id = s.section_id)`)).rows; assert.equal(n, 0);
});
