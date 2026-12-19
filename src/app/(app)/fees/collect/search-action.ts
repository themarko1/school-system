'use server';
import { and, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';

export async function searchStudentsAction(q: string) {
  await actionUser(['ADMIN', 'ACCOUNTANT', 'REGISTRAR']);
  const like = `%${q.trim().slice(0, 60)}%`;
  const rows = await db.selectDistinct({ id: students.id, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, no: students.studentNo, grade: gradeLevels.name, sec: sections.name })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, eq(studentGuardians.studentId, students.id)).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(eq(students.status, 'ACTIVE'), or(ilike(students.studentNo, like), ilike(guardians.phone, like), sql`(${students.firstName} || ' ' || ${students.fatherName} || ' ' || ${students.grandfatherName}) ilike ${like}`))).limit(8);
  return rows.map(r => ({ id: r.id, name: `${r.f} ${r.fa} ${r.g}`, no: r.no, cls: r.grade ? `${r.grade} ${r.sec}` : '' }));
}
