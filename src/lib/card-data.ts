import 'server-only';
import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import type { CardStudent } from '@/components/id-card';

export async function cardStudents(filter: { ids?: string[]; sectionId?: number }): Promise<CardStudent[]> {
  const w: SQL[] = [eq(students.status, 'ACTIVE')];
  if (filter.ids) w.push(filter.ids.length ? inArray(students.id, filter.ids) : eq(students.id, '00000000-0000-0000-0000-000000000000'));
  if (filter.sectionId) w.push(eq(students.sectionId, filter.sectionId));
  const rows = await db.select({
    id: students.id, studentNo: students.studentNo, firstName: students.firstName, fatherName: students.fatherName, grandfatherName: students.grandfatherName,
    firstNameAm: students.firstNameAm, fatherNameAm: students.fatherNameAm, grandfatherNameAm: students.grandfatherNameAm, sex: students.sex, dateOfBirth: students.dateOfBirth,
    bloodGroup: students.bloodGroup, medicalNotes: students.medicalNotes, subcity: students.subcity, woreda: students.woreda, photoUpdatedAt: students.photoUpdatedAt,
    grade: gradeLevels.name, section: sections.name, stream: sections.stream, guardianName: guardians.name, guardianPhone: guardians.phone, guardianRelation: studentGuardians.relation,
  }).from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(...w)).orderBy(asc(gradeLevels.sortOrder), asc(sections.name), asc(students.firstName), asc(students.fatherName));
  return rows.map(({ photoUpdatedAt, ...r }) => ({ ...r, photoV: photoUpdatedAt?.getTime() ?? 0, grade: r.grade ?? '', section: r.section ?? '', stream: r.stream ?? '', guardianName: r.guardianName ?? '', guardianPhone: r.guardianPhone ?? '', guardianRelation: r.guardianRelation ?? '' }));
}
