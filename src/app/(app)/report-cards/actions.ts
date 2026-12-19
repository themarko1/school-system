'use server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { conductGrades, sections, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { teacherScope } from '@/lib/academics';

export async function setConductAction(studentId: string, term: 1 | 2, grade: string) {
  const user = await actionUser(ACCESS.reportCards);
  if (!['', 'A', 'B', 'C', 'D'].includes(grade) || (term !== 1 && term !== 2)) throw new Error('Invalid value');
  const [s] = await db.select({ sectionId: students.sectionId, yearId: sections.academicYearId }).from(students).innerJoin(sections, eq(sections.id, students.sectionId)).where(eq(students.id, studentId));
  if (!s) throw new Error('Student not found');
  if (user.role === 'TEACHER' && !(await teacherScope(user.id)).homeroom.includes(s.sectionId!)) throw new Error('Only the homeroom teacher can set conduct.');
  if (!grade) { await db.delete(conductGrades).where(and(eq(conductGrades.studentId, studentId), eq(conductGrades.academicYearId, s.yearId), eq(conductGrades.term, term))); return; }
  await db.insert(conductGrades).values({ studentId, academicYearId: s.yearId, term, grade }).onConflictDoUpdate({ target: [conductGrades.studentId, conductGrades.academicYearId, conductGrades.term], set: { grade } });
}
