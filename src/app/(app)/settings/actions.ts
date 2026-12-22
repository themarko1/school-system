'use server';
import { makeYearCurrent, savePlacements, type Decision } from '@/lib/enrollment';
import { attempt, attemptForm, UserError } from '@/lib/safe';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { academicYears, assessmentComponents, enrollments, feeStructures, gradeLevels, gradeSubjects, marks, periods, schoolSettings, sections, students, teachingAssignments } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { audit } from '@/lib/audit';
import { syncCharges } from '@/lib/fees';
import { getCurrentYear } from '@/lib/school';
import { str, int, ethDate, type ActionState } from '@/lib/form';
import { toISO } from '@/lib/ethiopian';
import { toCents } from '@/lib/utils';

const admin = () => actionUser(ACCESS.settings);
const done = (paths: string[]) => paths.forEach(p => revalidatePath(p, 'layout'));

export async function saveSchoolAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async () => {
  const u = await admin();
  const name = str(f, 'name'); if (name.length < 2) return { error: 'School name is required.' };
  const brand = str(f, 'brandColor'); const late = str(f, 'lateAfter');
  if (!/^#[0-9a-f]{6}$/i.test(brand)) return { error: 'Pick a brand colour.' };
  if (!/^\d{2}:\d{2}$/.test(late)) return { error: 'Late-after time must be HH:MM.' };
  const prefix = str(f, 'idPrefix').toUpperCase(); if (!/^[A-Z0-9]{1,6}$/.test(prefix)) return { error: 'ID prefix: 1–6 letters or numbers.' };
  const logo = f.get('logo'); let logoPatch = {};
  if (logo instanceof File && logo.size > 0) {
    if (logo.size > 400_000 || !['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(logo.type)) return { error: 'Logo must be PNG, JPEG, WebP or SVG under 400 KB.' };
    logoPatch = { logo: Buffer.from(await logo.arrayBuffer()), logoMime: logo.type };
  }
  if (f.get('removeLogo') === 'on') logoPatch = { logo: null, logoMime: null };
  await db.update(schoolSettings).set({
    name, nameAm: str(f, 'nameAm'), motto: str(f, 'motto'), address: str(f, 'address'), phone: str(f, 'phone'), email: str(f, 'email'), idPrefix: prefix, brandColor: brand,
    lateAfter: late, passMark: Math.min(100, Math.max(1, int(f, 'passMark'))), maxFailedSubjects: Math.max(0, int(f, 'maxFailedSubjects')),
    dueDay: Math.min(30, Math.max(1, int(f, 'dueDay'))), penaltyPct: Math.min(50, Math.max(0, int(f, 'penaltyPct'))), directorName: str(f, 'directorName'), updatedAt: new Date(), ...logoPatch,
  }).where(eq(schoolSettings.id, 1));
  await audit(u.id, 'settings.school', 'settings', '1');
  done(['/']); return { ok: true, message: 'Saved' };
  });
}

export async function saveYearAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async () => {
  const u = await admin();
  const id = int(f, 'id'); const startsOn = ethDate(f, 'start'), term2 = ethDate(f, 'term2'), endsOn = ethDate(f, 'end');
  if (!startsOn || !term2 || !endsOn || !(startsOn < term2 && term2 < endsOn)) return { error: 'Dates must be valid and in order: start, semester 2, end.' };
  const transport = toCents(Number(str(f, 'transport') || 0));
  await db.update(academicYears).set({ startsOn, term2StartsOn: term2, endsOn, transportMonthly: transport }).where(eq(academicYears.id, id));
  await audit(u.id, 'settings.year', 'academic_year', String(id));
  done(['/settings']); return { ok: true, message: 'Saved' };
  });
}

export async function createYearAction(ecYear: number) {
  return attempt(async () => {
  const u = await admin();
  if (!Number.isInteger(ecYear) || ecYear < 2000 || ecYear > 2100) throw new UserError('Invalid year');
  const prev = await getCurrentYear();
  const y = await db.transaction(async tx => {
    const [row] = await tx.insert(academicYears).values({ ecYear, startsOn: toISO(ecYear, 1, 1), term2StartsOn: toISO(ecYear, 6, 1), endsOn: toISO(ecYear, 10, 30), transportMonthly: prev?.transportMonthly ?? 0 }).onConflictDoNothing().returning();
    if (!row) throw new UserError('That year already exists.');
    if (prev) {
      const comps = await tx.select().from(assessmentComponents).where(eq(assessmentComponents.academicYearId, prev.id));
      if (comps.length) await tx.insert(assessmentComponents).values(comps.map(c => ({ academicYearId: row.id, label: c.label, maxScore: c.maxScore, sortOrder: c.sortOrder })));
      const fees = await tx.select().from(feeStructures).where(eq(feeStructures.academicYearId, prev.id));
      if (fees.length) await tx.insert(feeStructures).values(fees.map(x => ({ ...x, academicYearId: row.id })));
      const secs = await tx.select().from(sections).where(eq(sections.academicYearId, prev.id));
      if (secs.length) await tx.insert(sections).values(secs.map(x => ({ academicYearId: row.id, gradeLevelId: x.gradeLevelId, name: x.name, stream: x.stream, room: x.room, capacity: x.capacity })));
    }
    return row;
  });
  await audit(u.id, 'settings.year_create', 'academic_year', String(y.id), { ecYear });
  done(['/settings']);
  });
}

export async function setCurrentYearAction(id: number) {
  return attempt(async () => {
  const u = await admin();
  await makeYearCurrent(id, u.id);
  done(['/']);
  });
}

export async function saveComponentsAction(yearId: number, comps: { id?: number; label: string; maxScore: number }[]) {
  return attempt(async () => {
  const u = await admin();
  const clean = comps.map(c => ({ ...c, label: c.label.trim(), maxScore: Math.round(c.maxScore) })).filter(c => c.label);
  if (!clean.length) throw new UserError('Add at least one assessment.');
  if (clean.some(c => c.maxScore < 1 || c.maxScore > 100)) throw new UserError('Each maximum must be between 1 and 100.');
  const total = clean.reduce((a, c) => a + c.maxScore, 0); if (total !== 100) throw new UserError(`The maximums must add up to 100 (now ${total}).`);
  const existing = await db.select().from(assessmentComponents).where(eq(assessmentComponents.academicYearId, yearId));
  const keep = new Set(clean.filter(c => c.id).map(c => c.id));
  const removing = existing.filter(e => !keep.has(e.id)).map(e => e.id);
  if (removing.length) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(marks).where(inArray(marks.componentId, removing));
    if (n > 0) throw new UserError('An assessment you removed already has marks entered. Rename it instead of removing it.');
  }
  const top = await db.select({ id: marks.componentId, max: sql<string>`max(${marks.score})` }).from(marks).innerJoin(assessmentComponents, eq(assessmentComponents.id, marks.componentId)).where(eq(assessmentComponents.academicYearId, yearId)).groupBy(marks.componentId);
  for (const t of top) { const c = clean.find(x => x.id === t.id); if (c && c.maxScore < Number(t.max)) throw new UserError(`${c.label}: a student already has ${Number(t.max)}, so the maximum cannot be ${c.maxScore}.`); }
  await db.transaction(async tx => {
    if (removing.length) await tx.delete(assessmentComponents).where(inArray(assessmentComponents.id, removing));
    for (const [i, c] of clean.entries()) {
      if (c.id) await tx.update(assessmentComponents).set({ label: c.label, maxScore: c.maxScore, sortOrder: i }).where(and(eq(assessmentComponents.id, c.id), eq(assessmentComponents.academicYearId, yearId)));
      else await tx.insert(assessmentComponents).values({ academicYearId: yearId, label: c.label, maxScore: c.maxScore, sortOrder: i });
    }
  });
  await audit(u.id, 'settings.components', 'academic_year', String(yearId), { total });
  done(['/settings/year', '/marks']);
  });
}

export async function saveSectionAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async () => {
  const u = await admin(); const year = await getCurrentYear(); if (!year) return { error: 'No academic year' };
  const id = int(f, 'id'); const gradeLevelId = int(f, 'gradeLevelId'); const name = str(f, 'name').toUpperCase();
  if (!gradeLevelId || !name) return { error: 'Grade and section name are required.' };
  const data = { gradeLevelId, name, stream: str(f, 'stream'), room: str(f, 'room'), capacity: Math.max(1, int(f, 'capacity') || 40), homeroomTeacherId: str(f, 'homeroom') || null };
  if (id) {
    const [old] = await db.select({ g: sections.gradeLevelId, n: sql<number>`(select count(*) from enrollments e where e.section_id = ${sections.id})::int` }).from(sections).where(eq(sections.id, id));
    if (!old) return { error: 'That class no longer exists.' };
    if (old.g !== gradeLevelId && old.n > 0) return { error: 'This class already has students, so its grade cannot change. Create a new class instead.' };
  }
  try {
    if (id) await db.update(sections).set(data).where(eq(sections.id, id));
    else await db.insert(sections).values({ ...data, academicYearId: year.id });
  } catch (e) {
    if ((e as { cause?: { code?: string } }).cause?.code !== '23505' && (e as { code?: string }).code !== '23505') throw e;
    return { error: `There is already a section ${name} in that grade.` }; }
  await audit(u.id, id ? 'section.update' : 'section.create', 'section', String(id || name));
  done(['/settings/classes']); return { ok: true, message: 'Saved' };
  });
}

export async function bulkSectionsAction(perGrade: Record<number, number>) {
  return attempt(async () => {
  const u = await admin(); const year = await getCurrentYear(); if (!year) throw new UserError('No academic year');
  let n = 0;
  for (const [gid, count] of Object.entries(perGrade)) {
    const letters = 'ABCDEFGHIJ'.slice(0, Math.min(10, Math.max(0, count))).split('');
    for (const l of letters) { const r = await db.insert(sections).values({ academicYearId: year.id, gradeLevelId: Number(gid), name: l }).onConflictDoNothing().returning(); n += r.length; }
  }
  await audit(u.id, 'section.bulk_create', 'section', '', { created: n });
  done(['/settings/classes']); return n;
  });
}

export async function deleteSectionAction(id: number) {
  return attempt(async () => {
  const u = await admin();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(students).where(eq(students.sectionId, id));
  if (n > 0) throw new UserError('Move the students to another class before deleting this one.');
  const [{ e }] = await db.select({ e: sql<number>`count(*)::int` }).from(enrollments).where(eq(enrollments.sectionId, id));
  if (e > 0) throw new UserError('This class is part of students’ school history and cannot be deleted.');
  const [{ m }] = await db.select({ m: sql<number>`count(*)::int` }).from(marks).where(eq(marks.sectionId, id));
  if (m > 0) throw new UserError('This class has marks recorded and cannot be deleted.');
  await db.delete(sections).where(eq(sections.id, id));
  await audit(u.id, 'section.delete', 'section', String(id));
  done(['/settings/classes']);
  });
}

export async function saveCurriculumAction(gradeLevelId: number, items: { subjectId: number; stream: string }[]) {
  return attempt(async () => {
  const u = await admin();
  await db.transaction(async tx => {
    await tx.delete(gradeSubjects).where(eq(gradeSubjects.gradeLevelId, gradeLevelId));
    if (items.length) await tx.insert(gradeSubjects).values(items.map((i, k) => ({ gradeLevelId, subjectId: i.subjectId, stream: i.stream, sortOrder: k })));
  });
  await audit(u.id, 'settings.curriculum', 'grade_level', String(gradeLevelId), { subjects: items.length });
  done(['/settings/subjects']);
  });
}

export async function saveAssignmentAction(sectionId: number, subjectId: number, teacherId: string) {
  return attempt(async () => {
  const u = await admin();
  if (!teacherId) await db.delete(teachingAssignments).where(and(eq(teachingAssignments.sectionId, sectionId), eq(teachingAssignments.subjectId, subjectId)));
  else await db.insert(teachingAssignments).values({ sectionId, subjectId, teacherId }).onConflictDoUpdate({ target: [teachingAssignments.sectionId, teachingAssignments.subjectId], set: { teacherId } });
  await audit(u.id, 'settings.assignment', 'section', String(sectionId), { subjectId, teacherId });
  });
}

export async function saveFeesAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async () => {
  const u = await admin(); const year = await getCurrentYear(); if (!year) return { error: 'No academic year' };
  const grades = await db.select().from(gradeLevels);
  await db.transaction(async tx => {
    for (const g of grades) {
      const t = str(f, `t_${g.id}`), r = str(f, `r_${g.id}`);
      if (t === '' && r === '') { await tx.delete(feeStructures).where(and(eq(feeStructures.academicYearId, year.id), eq(feeStructures.gradeLevelId, g.id))); continue; }
      const v = { monthlyTuition: toCents(Number(t) || 0), registrationFee: toCents(Number(r) || 0) };
      await tx.insert(feeStructures).values({ academicYearId: year.id, gradeLevelId: g.id, ...v }).onConflictDoUpdate({ target: [feeStructures.academicYearId, feeStructures.gradeLevelId], set: v });
    }
    await tx.update(academicYears).set({ transportMonthly: toCents(Number(str(f, 'transport')) || 0) }).where(eq(academicYears.id, year.id));
  });
  // re-bill students: unpaid charges are updated, paid ones are never changed
  const ids = await db.select({ id: students.id }).from(students).innerJoin(sections, eq(sections.id, students.sectionId)).where(and(eq(sections.academicYearId, year.id), eq(students.status, 'ACTIVE')));
  for (const s of ids) await syncCharges(s.id);
  await audit(u.id, 'settings.fees', 'academic_year', String(year.id), { students: ids.length });
  done(['/settings/fees', '/fees']); return { ok: true, message: `Saved. Fees updated for ${ids.length} students (paid items are never changed).` };
  });
}

export async function savePlacementsAction(sectionId: number, nextYearId: number, decisions: Decision[]) {
  return attempt(async () => {
    const u = await admin();
    const n = await savePlacements(sectionId, nextYearId, decisions, u.id);
    done(['/settings/promotion', '/settings/year']); return n;
  });
}

export async function savePeriodsAction(input: { id?: number; label: string; startsAt: string; endsAt: string; isBreak: boolean }[]) {
  return attempt(async () => {
    const u = await admin(); const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    const rows = input.map(r => ({ id: r.id, label: r.label.trim().slice(0, 40), startsAt: r.startsAt, endsAt: r.endsAt, isBreak: !!r.isBreak })).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    if (rows.length > 20) throw new UserError('Use at most 20 periods.');
    for (const [i, r] of rows.entries()) {
      if (!r.label || !time.test(r.startsAt) || !time.test(r.endsAt)) throw new UserError('Every period needs a name, a start and an end time.');
      if (r.endsAt <= r.startsAt) throw new UserError(`${r.label} ends before it starts.`);
      if (i && r.startsAt < rows[i - 1].endsAt) throw new UserError(`${r.label} overlaps ${rows[i - 1].label}.`);
    }
    await db.transaction(async tx => {
      const keep = rows.filter(r => r.id).map(r => r.id!);
      await tx.delete(periods).where(keep.length ? notInArray(periods.id, keep) : sql`true`);
      for (const { id, ...v } of rows) { if (id) await tx.update(periods).set(v).where(eq(periods.id, id)); else await tx.insert(periods).values(v); }
      await tx.execute(sql`delete from timetable_slots t using periods p where p.id = t.period_id and p.is_break`);
      await audit(u.id, 'settings.periods', 'settings', '', { count: rows.length }, tx);
    });
    done(['/settings/periods', '/timetable']);
  });
}

/** Gives a later year the same classes as the current one. */
export async function copySectionsAction(toYearId: number) {
  return attempt(async () => {
    const u = await admin(); const cur = await getCurrentYear(); if (!cur || cur.id === toYearId) throw new UserError('Choose another year.');
    const secs = await db.select().from(sections).where(eq(sections.academicYearId, cur.id)); if (!secs.length) throw new UserError('This year has no classes to copy.');
    await db.insert(sections).values(secs.map(x => ({ academicYearId: toYearId, gradeLevelId: x.gradeLevelId, name: x.name, stream: x.stream, room: x.room, capacity: x.capacity }))).onConflictDoNothing();
    await audit(u.id, 'section.copy', 'academic_year', String(toYearId), { classes: secs.length }); done(['/settings']);
  });
}
