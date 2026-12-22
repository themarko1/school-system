import { idParam } from '@/lib/params';
import { and, asc, eq, isNull, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { csvResponse } from '@/lib/csv';
import { formatEth, todayISO } from '@/lib/ethiopian';

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u || !can(u.role, 'studentsEdit') && u.role !== 'ACCOUNTANT') return new Response('Forbidden', { status: 403 });
  const sp = new URL(req.url).searchParams;
  const where: SQL[] = [eq(students.status, ['TRANSFERRED', 'WITHDRAWN', 'GRADUATED'].includes(sp.get('status') ?? '') ? (sp.get('status') as 'WITHDRAWN') : 'ACTIVE')];
  const section = sp.get('section'); if (section === 'none') where.push(isNull(students.sectionId)); else if (idParam(section)) where.push(eq(students.sectionId, idParam(section)!));
  if (sp.get('sex') === 'M' || sp.get('sex') === 'F') where.push(eq(students.sex, sp.get('sex') as 'M'));
  const rows = await db.select({ s: students, grade: gradeLevels.name, section: sections.name, g: guardians, rel: studentGuardians.relation }).from(students)
    .leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(...where)).orderBy(asc(gradeLevels.sortOrder), asc(sections.name), asc(students.firstName));
  const out = [['Student no.', 'First name', "Father's name", "Grandfather's name", 'ስም', 'Sex', 'Date of birth (E.C.)', 'Date of birth (G.C.)', 'Grade', 'Section', 'Guardian', 'Relation', 'Phone', 'Sub-city', 'Woreda', 'Fayda ID', 'Status'],
    ...rows.map(r => [r.s.studentNo, r.s.firstName, r.s.fatherName, r.s.grandfatherName, [r.s.firstNameAm, r.s.fatherNameAm, r.s.grandfatherNameAm].join(' ').trim(), r.s.sex, formatEth(r.s.dateOfBirth, 'short'), r.s.dateOfBirth, r.grade, r.section, r.g?.name ?? '', r.rel ?? '', r.g?.phone ?? '', r.s.subcity, r.s.woreda, r.s.faydaId, r.s.status])];
  return csvResponse(out, `students-${todayISO()}.csv`);
}
