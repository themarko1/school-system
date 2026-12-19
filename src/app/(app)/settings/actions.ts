'use server';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { academicYears, assessmentComponents, feeStructures, gradeLevels, gradeSubjects, marks, schoolSettings, sections, students, teachingAssignments } from '@/db/schema';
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
}

export async function saveYearAction(_: ActionState, f: FormData): Promise<ActionState> {
  const u = await admin();
  const id = int(f, 'id'); const startsOn = ethDate(f, 'start'), term2 = ethDate(f, 'term2'), endsOn = ethDate(f, 'end');
  if (!startsOn || !term2 || !endsOn || !(startsOn < term2 && term2 < endsOn)) return { error: 'Dates must be valid and in order: start, semester 2, end.' };
  const transport = toCents(Number(str(f, 'transport') || 0));
  await db.update(academicYears).set({ startsOn, term2StartsOn: term2, endsOn, transportMonthly: transport }).where(eq(academicYears.id, id));
  await audit(u.id, 'settings.year', 'academic_year', String(id));
  done(['/settings']); return { ok: true, message: 'Saved' };
}

export async function createYearAction(ecYear: number) {
  const u = await admin();
  if (!Number.isInteger(ecYear) || ecYear < 2000 || ecYear > 2100) throw new Error('Invalid year');
  const prev = await getCurrentYear();
  const [y] = await db.insert(academicYears).values({ ecYear, startsOn: toISO(ecYear, 1, 1), term2StartsOn: toISO(ecYear, 6, 1), endsOn: toISO(ecYear, 10, 30), transportMonthly: prev?.transportMonthly ?? 0 }).onConflictDoNothing().returning();
  if (!y) throw new Error('That year already exists.');
  if (prev) {
    const comps = await db.select().from(assessmentComponents).where(eq(assessmentComponents.academicYearId, prev.id));
    if (comps.length) await db.insert(assessmentComponents).values(comps.map(c => ({ academicYearId: y.id, label: c.label, maxScore: c.maxScore, sortOrder: c.sortOrder })));
    const fees = await db.select().from(feeStructures).where(eq(feeStructures.academicYearId, prev.id));
    if (fees.length) await db.insert(feeStructures).values(fees.map(x => ({ ...x, academicYearId: y.id })));
  }
  await audit(u.id, 'settings.year_create', 'academic_year', String(y.id), { ecYear });
  done(['/settings']);
}

export async function setCurrentYearAction(id: number) {
  const u = await admin();
  await db.transaction(async tx => { await tx.update(academicYears).set({ isCurrent: false }).where(ne(academicYears.id, id)); await tx.update(academicYears).set({ isCurrent: true }).where(eq(academicYears.id, id)); });
  await audit(u.id, 'settings.year_current', 'academic_year', String(id));
  done(['/']);
}

export async function saveComponentsAction(yearId: number, comps: { id?: number; label: string; maxScore: number }[]) {
  const u = await admin();
  const clean = comps.map(c => ({ ...c, label: c.label.trim(), maxScore: Math.round(c.maxScore) })).filter(c => c.label);
  if (!clean.length) throw new Error('Add at least one assessment.');
  if (clean.some(c => c.maxScore < 1 || c.maxScore > 100)) throw new Error('Each maximum must be between 1 and 100.');
  const total = clean.reduce((a, c) => a + c.maxScore, 0); if (total !== 100) throw new Error(`The maximums must add up to 100 (now ${total}).`);
  const existing = await db.select().from(assessmentComponents).where(eq(assessmentComponents.academicYearId, yearId));
  const keep = new Set(clean.filter(c => c.id).map(c => c.id));
  const removing = existing.filter(e => !keep.has(e.id)).map(e => e.id);
  if (removing.length) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(marks).where(inArray(marks.componentId, removing));
    if (n > 0) throw new Error('An assessment you removed already has marks entered. Rename it instead of removing it.');
  }
  await db.transaction(async tx => {
    if (removing.length) await tx.delete(assessmentComponents).where(inArray(assessmentComponents.id, removing));
    for (const [i, c] of clean.entries()) {
      if (c.id) await tx.update(assessmentComponents).set({ label: c.label, maxScore: c.maxScore, sortOrder: i }).where(and(eq(assessmentComponents.id, c.id), eq(assessmentComponents.academicYearId, yearId)));
      else await tx.insert(assessmentComponents).values({ academicYearId: yearId, label: c.label, maxScore: c.maxScore, sortOrder: i });
    }
  });
  await audit(u.id, 'settings.components', 'academic_year', String(yearId), { total });
  done(['/settings/year', '/marks']);
}

export async function saveSectionAction(_: ActionState, f: FormData): Promise<ActionState> {
  const u = await admin(); const year = await getCurrentYear(); if (!year) return { error: 'No academic year' };
  const id = int(f, 'id'); const gradeLevelId = int(f, 'gradeLevelId'); const name = str(f, 'name').toUpperCase();
  if (!gradeLevelId || !name) return { error: 'Grade and section name are required.' };
  const data = { gradeLevelId, name, stream: str(f, 'stream'), room: str(f, 'room'), capacity: Math.max(1, int(f, 'capacity') || 40), homeroomTeacherId: str(f, 'homeroom') || null };
  try {
    if (id) await db.update(sections).set(data).where(eq(sections.id, id));
    else await db.insert(sections).values({ ...data, academicYearId: year.id });
  } catch { return { error: `There is already a section ${name} in that grade.` }; }
  await audit(u.id, id ? 'section.update' : 'section.create', 'section', String(id || name));
  done(['/settings/classes']); return { ok: true, message: 'Saved' };
}

export async function bulkSectionsAction(perGrade: Record<number, number>) {
  const u = await admin(); const year = await getCurrentYear(); if (!year) throw new Error('No academic year');
  let n = 0;
  for (const [gid, count] of Object.entries(perGrade)) {
    const letters = 'ABCDEFGHIJ'.slice(0, Math.min(10, Math.max(0, count))).split('');
    for (const l of letters) { const r = await db.insert(sections).values({ academicYearId: year.id, gradeLevelId: Number(gid), name: l }).onConflictDoNothing().returning(); n += r.length; }
  }
  await audit(u.id, 'section.bulk_create', 'section', '', { created: n });
  done(['/settings/classes']); return n;
}

export async function deleteSectionAction(id: number) {
  const u = await admin();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(students).where(eq(students.sectionId, id));
  if (n > 0) throw new Error('Move the students to another class before deleting this one.');
  const [{ m }] = await db.select({ m: sql<number>`count(*)::int` }).from(marks).where(eq(marks.sectionId, id));
  if (m > 0) throw new Error('This class has marks recorded and cannot be deleted.');
  await db.delete(sections).where(eq(sections.id, id));
  await audit(u.id, 'section.delete', 'section', String(id));
  done(['/settings/classes']);
}

export async function saveCurriculumAction(gradeLevelId: number, items: { subjectId: number; stream: string }[]) {
  const u = await admin();
  await db.transaction(async tx => {
    await tx.delete(gradeSubjects).where(eq(gradeSubjects.gradeLevelId, gradeLevelId));
    if (items.length) await tx.insert(gradeSubjects).values(items.map((i, k) => ({ gradeLevelId, subjectId: i.subjectId, stream: i.stream, sortOrder: k })));
  });
  await audit(u.id, 'settings.curriculum', 'grade_level', String(gradeLevelId), { subjects: items.length });
  done(['/settings/subjects']);
}

export async function saveAssignmentAction(sectionId: number, subjectId: number, teacherId: string) {
  const u = await admin();
  if (!teacherId) await db.delete(teachingAssignments).where(and(eq(teachingAssignments.sectionId, sectionId), eq(teachingAssignments.subjectId, subjectId)));
  else await db.insert(teachingAssignments).values({ sectionId, subjectId, teacherId }).onConflictDoUpdate({ target: [teachingAssignments.sectionId, teachingAssignments.subjectId], set: { teacherId } });
  await audit(u.id, 'settings.assignment', 'section', String(sectionId), { subjectId, teacherId });
}

export async function saveFeesAction(_: ActionState, f: FormData): Promise<ActionState> {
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
}
