'use server';
import { revalidatePath } from 'next/cache';
import { audit } from '@/lib/audit';
import { release } from '@/lib/releases';
import { attempt, UserError } from '@/lib/safe';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { conductGrades, resultReleases, sections, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { teacherScope } from '@/lib/academics';

export async function setConductAction(studentId: string, term: 1 | 2, grade: string) {
  return attempt(async () => {
  const user = await actionUser(ACCESS.reportCards);
  if (!['', 'A', 'B', 'C', 'D'].includes(grade) || (term !== 1 && term !== 2)) throw new UserError('Invalid value');
  const [s] = await db.select({ sectionId: students.sectionId, yearId: sections.academicYearId }).from(students).innerJoin(sections, eq(sections.id, students.sectionId)).where(eq(students.id, studentId));
  if (!s) throw new UserError('Student not found');
  if (user.role === 'TEACHER' && !(await teacherScope(user.id)).homeroom.includes(s.sectionId!)) throw new UserError('Only the homeroom teacher can set conduct.');
  if ((await release(s.sectionId!, term)).locked) throw new UserError('These results are locked.');
  await audit(user.id, 'conduct.set', 'student', studentId, { term, grade });
  if (!grade) { await db.delete(conductGrades).where(and(eq(conductGrades.studentId, studentId), eq(conductGrades.academicYearId, s.yearId), eq(conductGrades.term, term))); return; }
  await db.insert(conductGrades).values({ studentId, academicYearId: s.yearId, term, grade }).onConflictDoUpdate({ target: [conductGrades.studentId, conductGrades.academicYearId, conductGrades.term], set: { grade } });
  });
}

/** Publishing shows a semester's results to parents and locks the marks; both can be undone. */
export async function setReleaseAction(sectionId: number, term: 1 | 2, action: 'publish' | 'unpublish' | 'lock' | 'unlock') {
  return attempt(async () => {
    const user = await actionUser(ACCESS.publishResults);
    if (term !== 1 && term !== 2) throw new UserError('Invalid semester');
    const now = new Date();
    const patch = { publish: { publishedAt: now, lockedAt: now }, unpublish: { publishedAt: null }, lock: { lockedAt: now }, unlock: { lockedAt: null } }[action];
    if (!patch) throw new UserError('Invalid value');
    await db.insert(resultReleases).values({ sectionId, term, updatedBy: user.id, ...patch }).onConflictDoUpdate({ target: [resultReleases.sectionId, resultReleases.term], set: { updatedBy: user.id, ...patch } });
    await audit(user.id, `results.${action}`, 'section', String(sectionId), { term });
    revalidatePath('/report-cards'); revalidatePath('/portal', 'layout');
  });
}
