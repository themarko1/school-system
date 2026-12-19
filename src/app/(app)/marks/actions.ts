'use server';
import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { marks, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { componentsForYear, getSection, subjectsForSection, teacherScope } from '@/lib/academics';
import { audit } from '@/lib/audit';

export async function saveMarksAction(input: { sectionId: number; subjectId: number; term: 1 | 2; rows: { studentId: string; scores: (number | null)[] }[] }) {
  const user = await actionUser(ACCESS.marks);
  const { sectionId, subjectId, term } = input;
  if (term !== 1 && term !== 2) throw new Error('Invalid semester');
  if (user.role === 'TEACHER' && !(await teacherScope(user.id)).teaching.some(t => t.sectionId === sectionId && t.subjectId === subjectId)) throw new Error('You are not assigned to teach this subject in this class.');
  const section = await getSection(sectionId); if (!section) throw new Error('Class not found');
  if (!(await subjectsForSection(sectionId)).some(s => s.id === subjectId)) throw new Error('Subject not taught in this class');
  const comps = await componentsForYear(section.academicYearId);
  const roster = new Set((await db.select({ id: students.id }).from(students).where(and(eq(students.sectionId, sectionId), eq(students.status, 'ACTIVE')))).map(r => r.id));
  const problems: string[] = [];
  for (const r of input.rows) r.scores.forEach((v, i) => { if (v !== null && (!Number.isFinite(v) || v < 0 || v > comps[i]?.maxScore)) problems.push(`${comps[i]?.label ?? 'Score'} must be between 0 and ${comps[i]?.maxScore}`); });
  if (problems.length) throw new Error(problems[0]);
  const rows = input.rows.filter(r => roster.has(r.studentId));
  await db.transaction(async tx => {
    if (rows.length) await tx.delete(marks).where(and(eq(marks.subjectId, subjectId), eq(marks.term, term), inArray(marks.studentId, rows.map(r => r.studentId)), inArray(marks.componentId, comps.map(c => c.id))));
    const values = rows.flatMap(r => r.scores.map((v, i) => v === null ? null : { studentId: r.studentId, subjectId, componentId: comps[i].id, term, sectionId, score: String(Math.round(v * 100) / 100), enteredBy: user.id })).filter(Boolean) as (typeof marks.$inferInsert)[];
    if (values.length) await tx.insert(marks).values(values);
    await audit(user.id, 'marks.save', 'section', String(sectionId), { subjectId, term, students: rows.length }, tx);
  });
  revalidatePath('/marks');
  return { saved: rows.length };
}
