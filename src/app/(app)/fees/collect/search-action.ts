'use server';
import { eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { attempt } from '@/lib/safe';

// Students who left can still owe money, so they can be found too.
const STATUS_LABEL: Record<string, string> = { TRANSFERRED: 'Transferred', WITHDRAWN: 'Withdrawn', GRADUATED: 'Graduated' };

export async function searchStudentsAction(q: string) {
  return attempt(async () => {
  await actionUser(['ADMIN', 'ACCOUNTANT', 'REGISTRAR']);
  const like = `%${q.trim().slice(0, 60)}%`;
  const rows = await db.selectDistinct({ id: students.id, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, no: students.studentNo, status: students.status, grade: gradeLevels.name, sec: sections.name })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, eq(studentGuardians.studentId, students.id)).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(or(ilike(students.studentNo, like), ilike(guardians.phone, like), sql`(${students.firstName} || ' ' || ${students.fatherName} || ' ' || ${students.grandfatherName}) ilike ${like}`)).limit(8);
  return rows.map(r => ({ id: r.id, name: `${r.f} ${r.fa} ${r.g}`, no: r.no, cls: r.status !== 'ACTIVE' ? STATUS_LABEL[r.status] : r.grade ? `${r.grade} ${r.sec}` : 'No class' }));
  });
}
