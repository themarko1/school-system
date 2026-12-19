import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { formatEth } from '@/lib/ethiopian';

const csv = (rows: (string | number | null)[][]) => '\ufeff' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u || !can(u.role, 'studentsEdit') && u.role !== 'ACCOUNTANT') return new Response('Forbidden', { status: 403 });
  const sp = new URL(req.url).searchParams;
  const where: SQL[] = [eq(students.status, (sp.get('status') as 'ACTIVE') || 'ACTIVE')];
  if (sp.get('section')) where.push(eq(students.sectionId, Number(sp.get('section'))));
  const rows = await db.select({ s: students, grade: gradeLevels.name, section: sections.name, g: guardians, rel: studentGuardians.relation }).from(students)
    .leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(...where)).orderBy(asc(gradeLevels.sortOrder), asc(sections.name), asc(students.firstName));
  const out = [['Student no.', 'First name', "Father's name", "Grandfather's name", 'ስም', 'Sex', 'Date of birth (E.C.)', 'Date of birth (G.C.)', 'Grade', 'Section', 'Guardian', 'Relation', 'Phone', 'Sub-city', 'Woreda', 'Fayda ID', 'Status'],
    ...rows.map(r => [r.s.studentNo, r.s.firstName, r.s.fatherName, r.s.grandfatherName, [r.s.firstNameAm, r.s.fatherNameAm, r.s.grandfatherNameAm].join(' ').trim(), r.s.sex, formatEth(r.s.dateOfBirth, 'short'), r.s.dateOfBirth, r.grade, r.section, r.g?.name ?? '', r.rel ?? '', r.g?.phone ?? '', r.s.subcity, r.s.woreda, r.s.faydaId, r.s.status])];
  return new Response(csv(out), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="students-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
