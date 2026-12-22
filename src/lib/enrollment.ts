import 'server-only';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, type Tx } from '@/db';
import { academicYears, enrollments, gradeLevels, sections, students } from '@/db/schema';
import { listSections, sectionLabel } from './academics';
import { audit } from './audit';
import { syncCharges } from './fees';
import { yearResults } from './results';
import { UserError } from './safe';
import { getSettings } from './school';

type Status = 'ACTIVE' | 'TRANSFERRED' | 'WITHDRAWN' | 'GRADUATED';
const outcomeOf = (s: Status) => (s === 'ACTIVE' ? '' : s === 'GRADUATED' ? 'GRADUATED' : 'LEFT');

/** Records the class a student is in for that class's academic year. */
export async function setEnrollment(tx: Tx, studentId: string, sectionId: number, status: Status = 'ACTIVE') {
  const [sec] = await tx.select({ yearId: sections.academicYearId }).from(sections).where(eq(sections.id, sectionId));
  if (!sec) throw new UserError('That class no longer exists.');
  const v = { sectionId, outcome: outcomeOf(status), updatedAt: new Date() };
  await tx.insert(enrollments).values({ studentId, academicYearId: sec.yearId, ...v }).onConflictDoUpdate({ target: [enrollments.studentId, enrollments.academicYearId], set: v });
}

export async function changeStatus(studentId: string, status: Status, userId: string) {
  await db.transaction(async tx => {
    const [st] = await tx.select({ sectionId: students.sectionId, status: students.status, yearId: sections.academicYearId }).from(students).leftJoin(sections, eq(sections.id, students.sectionId)).where(eq(students.id, studentId));
    if (!st) throw new UserError('Student not found');
    if (st.status === status) return;
    let sectionId = st.sectionId;
    if (status === 'ACTIVE') {
      // someone coming back after a year change has no class until the office chooses one
      const [cur] = await tx.select({ id: academicYears.id }).from(academicYears).where(eq(academicYears.isCurrent, true));
      if (cur && st.yearId !== cur.id) sectionId = null;
    }
    await tx.update(students).set({ status, sectionId, updatedAt: new Date() }).where(eq(students.id, studentId));
    if (sectionId) await setEnrollment(tx, studentId, sectionId, status);
    await syncCharges(studentId, tx);
    await audit(userId, 'student.status', 'student', studentId, { from: st.status, to: status }, tx);
  });
}

export async function studentHistory(studentId: string) {
  const r = await db.select({ yearId: enrollments.academicYearId, ecYear: academicYears.ecYear, isCurrent: academicYears.isCurrent, sectionId: sections.id, grade: gradeLevels.name, section: sections.name, stream: sections.stream, outcome: enrollments.outcome, average: enrollments.finalAverage })
    .from(enrollments).innerJoin(academicYears, eq(academicYears.id, enrollments.academicYearId)).innerJoin(sections, eq(sections.id, enrollments.sectionId)).innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .where(eq(enrollments.studentId, studentId)).orderBy(desc(academicYears.ecYear));
  return r.map(x => ({ ...x, label: sectionLabel(x.grade, x.section, x.stream) }));
}

/* ---------- Year-end promotion ---------- */
export type Decision = { studentId: string; target: number | 'GRADUATE' | null };

/** Everyone in a class with their yearly result and any placement already chosen for the next year. */
export async function promotionSheet(sectionId: number, nextYearId: number | null) {
  const s = await getSettings(); const res = await yearResults(sectionId, s.passMark);
  const planned = nextYearId ? await db.select({ id: enrollments.studentId, sectionId: enrollments.sectionId }).from(enrollments).where(eq(enrollments.academicYearId, nextYearId)) : [];
  const outcomes = await db.select({ id: enrollments.studentId, outcome: enrollments.outcome }).from(enrollments).where(eq(enrollments.sectionId, sectionId));
  const p = new Map(planned.map(x => [x.id, x.sectionId])), o = new Map(outcomes.map(x => [x.id, x.outcome]));
  return { ...res, rows: res.rows.map(r => ({ ...r, planned: p.get(r.studentId) ?? (o.get(r.studentId) === 'GRADUATED' ? 'GRADUATE' as const : null) })) };
}

/**
 * Saves next year's class (or graduation) for students of one class. Nothing changes for the current year:
 * students move only when the next year is made current.
 */
export async function savePlacements(sectionId: number, nextYearId: number, decisions: Decision[], userId: string) {
  const s = await getSettings();
  const [from] = await db.select({ yearId: sections.academicYearId, sort: gradeLevels.sortOrder, isCurrent: academicYears.isCurrent, ec: academicYears.ecYear }).from(sections)
    .innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).innerJoin(academicYears, eq(academicYears.id, sections.academicYearId)).where(eq(sections.id, sectionId));
  const [next] = await db.select().from(academicYears).where(eq(academicYears.id, nextYearId));
  if (!from || !next || next.ecYear <= from.ec) throw new UserError('Create the next academic year first.');
  if (!from.isCurrent) throw new UserError('Placements can only be changed before the next year is made current. Move students with Edit info instead.');
  const targets = new Map((await listSections(nextYearId)).map(x => [x.id, x.sortOrder]));
  const [{ top }] = await db.select({ top: sql<number>`max(${gradeLevels.sortOrder})::int` }).from(gradeLevels);
  const sheet = await yearResults(sectionId, s.passMark); const avg = new Map(sheet.rows.map(r => [r.studentId, r.average]));
  for (const d of decisions) {
    if (!avg.has(d.studentId)) throw new UserError('A student on this list is no longer in the class. Reload the page.');
    if (d.target === 'GRADUATE' && from.sort !== top) throw new UserError('Only students in the highest grade can graduate.');
    if (typeof d.target === 'number' && !targets.has(d.target)) throw new UserError('Choose a class from the next academic year.');
    if (typeof d.target === 'number' && targets.get(d.target)! < from.sort) throw new UserError('A student cannot be placed in a lower grade.');
  }
  await db.transaction(async tx => {
    for (const d of decisions) {
      const outcome = d.target === 'GRADUATE' ? 'GRADUATED' : d.target === null ? '' : targets.get(d.target)! > from.sort ? 'PROMOTED' : 'REPEATED';
      const a = avg.get(d.studentId);
      await tx.update(enrollments).set({ outcome, finalAverage: a == null ? null : String(a), updatedAt: new Date() }).where(and(eq(enrollments.studentId, d.studentId), eq(enrollments.academicYearId, from.yearId)));
      if (typeof d.target === 'number') await tx.insert(enrollments).values({ studentId: d.studentId, academicYearId: nextYearId, sectionId: d.target }).onConflictDoUpdate({ target: [enrollments.studentId, enrollments.academicYearId], set: { sectionId: d.target, updatedAt: new Date() } });
      else await tx.delete(enrollments).where(and(eq(enrollments.studentId, d.studentId), eq(enrollments.academicYearId, nextYearId)));
    }
    await audit(userId, 'promotion.save', 'section', String(sectionId), { nextYear: next.ecYear, students: decisions.length }, tx);
  });
  return decisions.length;
}

/** What making a year current would do, shown before the administrator confirms. */
export async function yearSwitchPreview(yearId: number) {
  const r = await db.execute<{ placed: number; unplaced: number; graduating: number }>(sql`
    select count(*) filter (where n.student_id is not null)::int as placed,
      count(*) filter (where n.student_id is null and coalesce(c.outcome, '') <> 'GRADUATED')::int as unplaced,
      count(*) filter (where n.student_id is null and c.outcome = 'GRADUATED')::int as graduating
    from students st
      left join enrollments n on n.student_id = st.id and n.academic_year_id = ${yearId} and n.outcome <> 'LEFT'
      left join enrollments c on c.student_id = st.id and c.academic_year_id = (select id from academic_years where is_current limit 1)
    where st.status = 'ACTIVE'`);
  return r.rows[0];
}

/**
 * Makes a year current: each active student moves to the class recorded for that year, planned graduates leave,
 * and fees for the year are billed. Going back to an earlier year restores the classes of that year.
 */
export async function makeYearCurrent(yearId: number, userId: string) {
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('year-switch'))`);
    const [to] = await tx.select().from(academicYears).where(eq(academicYears.id, yearId)); if (!to) throw new UserError('That year does not exist.');
    const [from] = await tx.select().from(academicYears).where(eq(academicYears.isCurrent, true));
    if (from?.id === to.id) return;
    await tx.update(academicYears).set({ isCurrent: false }); await tx.update(academicYears).set({ isCurrent: true }).where(eq(academicYears.id, yearId));
    if (from && to.ecYear > from.ecYear) {
      await tx.execute(sql`update students st set status = 'GRADUATED', updated_at = now() from enrollments e
        where e.student_id = st.id and e.academic_year_id = ${from.id} and e.outcome = 'GRADUATED' and st.status = 'ACTIVE'
          and not exists (select 1 from enrollments n where n.student_id = st.id and n.academic_year_id = ${to.id})`);
    } else {
      await tx.execute(sql`update students st set status = 'ACTIVE', updated_at = now() from enrollments e
        where e.student_id = st.id and e.academic_year_id = ${to.id} and e.outcome = 'GRADUATED' and st.status = 'GRADUATED'`);
    }
    await tx.execute(sql`update students st set section_id = (select e.section_id from enrollments e where e.student_id = st.id and e.academic_year_id = ${to.id} and e.outcome <> 'LEFT'), updated_at = now() where st.status = 'ACTIVE'`);
    const ids = await tx.select({ id: students.id }).from(students).where(and(eq(students.status, 'ACTIVE'), sql`${students.sectionId} is not null`)).orderBy(asc(students.studentNo));
    for (const s of ids) await syncCharges(s.id, tx);
    await audit(userId, 'settings.year_current', 'academic_year', String(yearId), { from: from?.ecYear, to: to.ecYear, students: ids.length }, tx);
  });
}
