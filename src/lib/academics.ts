import 'server-only';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import { db } from '@/db';
import { assessmentComponents, gradeLevels, gradeSubjects, sections, subjects, teachingAssignments, users } from '@/db/schema';
import { getCurrentYear } from './school';

export type SectionRow = { id: number; name: string; stream: string; room: string; capacity: number; gradeLevelId: number; gradeCode: string; gradeName: string; sortOrder: number; homeroomTeacherId: string | null; homeroomName: string | null; label: string };

export async function listSections(yearId?: number): Promise<SectionRow[]> {
  const year = yearId ?? (await getCurrentYear())?.id;
  if (!year) return [];
  const rows = await db.select({
    id: sections.id, name: sections.name, stream: sections.stream, room: sections.room, capacity: sections.capacity, gradeLevelId: sections.gradeLevelId,
    gradeCode: gradeLevels.code, gradeName: gradeLevels.name, sortOrder: gradeLevels.sortOrder, homeroomTeacherId: sections.homeroomTeacherId, homeroomName: users.name,
  }).from(sections).innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).leftJoin(users, eq(users.id, sections.homeroomTeacherId))
    .where(eq(sections.academicYearId, year)).orderBy(asc(gradeLevels.sortOrder), asc(sections.name));
  return rows.map(r => ({ ...r, label: sectionLabel(r.gradeName, r.name, r.stream) }));
}
export const sectionLabel = (grade: string, name: string, stream?: string | null) => `${grade} ${name}${stream ? ` · ${stream}` : ''}`;

export async function getSection(id: number) {
  const [s] = await db.select({ id: sections.id, name: sections.name, stream: sections.stream, room: sections.room, academicYearId: sections.academicYearId, gradeLevelId: sections.gradeLevelId, gradeName: gradeLevels.name, gradeCode: gradeLevels.code, sortOrder: gradeLevels.sortOrder, homeroomTeacherId: sections.homeroomTeacherId })
    .from(sections).innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(eq(sections.id, id));
  return s ? { ...s, label: sectionLabel(s.gradeName, s.name, s.stream) } : null;
}

export async function subjectsForSection(sectionId: number) {
  const s = await getSection(sectionId); if (!s) return [];
  return db.selectDistinctOn([subjects.id], { id: subjects.id, code: subjects.code, name: subjects.name, nameAm: subjects.nameAm, sortOrder: gradeSubjects.sortOrder })
    .from(gradeSubjects).innerJoin(subjects, eq(subjects.id, gradeSubjects.subjectId))
    .where(and(eq(gradeSubjects.gradeLevelId, s.gradeLevelId), or(eq(gradeSubjects.stream, ''), eq(gradeSubjects.stream, s.stream))))
    .orderBy(subjects.id).then(r => r.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)));
}

export async function componentsForYear(yearId: number) {
  return db.select().from(assessmentComponents).where(eq(assessmentComponents.academicYearId, yearId)).orderBy(asc(assessmentComponents.sortOrder), asc(assessmentComponents.id));
}

/** Sections a teacher may take attendance for (homeroom) and (section, subject) pairs they may grade. */
export async function teacherScope(teacherId: string) {
  const year = await getCurrentYear(); if (!year) return { homeroom: [] as number[], teaching: [] as { sectionId: number; subjectId: number }[] };
  const home = await db.select({ id: sections.id }).from(sections).where(and(eq(sections.homeroomTeacherId, teacherId), eq(sections.academicYearId, year.id)));
  const teach = await db.select({ sectionId: teachingAssignments.sectionId, subjectId: teachingAssignments.subjectId }).from(teachingAssignments)
    .innerJoin(sections, eq(sections.id, teachingAssignments.sectionId)).where(and(eq(teachingAssignments.teacherId, teacherId), eq(sections.academicYearId, year.id)));
  return { homeroom: home.map(h => h.id), teaching: teach };
}

export async function teachersList() {
  return db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.role, 'TEACHER'), eq(users.active, true))).orderBy(asc(users.name));
}
export async function subjectNames(ids: number[]) {
  if (!ids.length) return new Map<number, string>();
  const r = await db.select({ id: subjects.id, name: subjects.name }).from(subjects).where(inArray(subjects.id, ids));
  return new Map(r.map(x => [x.id, x.name]));
}
