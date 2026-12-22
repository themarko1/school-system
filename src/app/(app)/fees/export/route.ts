import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { todayISO } from '@/lib/ethiopian';
import { balances } from '@/lib/fees';
import { can } from '@/lib/permissions';

/** Everyone with an overdue balance, with the phone number to call or text. */
export async function GET() {
  const u = await getCurrentUser(); if (!u || !can(u.role, 'fees')) return new Response('Forbidden', { status: 403 });
  const bal = await balances(); const ids = [...bal].filter(([, b]) => b.overdue > 0).map(([id]) => id);
  const rows = ids.length ? await db.select({ id: students.id, no: students.studentNo, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, status: students.status, grade: gradeLevels.name, sec: sections.name, gName: guardians.name, phone: guardians.phone }).from(students)
    .leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId)).where(inArray(students.id, ids)) : [];
  rows.sort((a, b) => bal.get(b.id)!.due - bal.get(a.id)!.due);
  return csvResponse([['Student no.', 'Student', 'Class', 'Status', 'Guardian', 'Phone', 'Overdue items', 'Due now (ETB)'], ...rows.map(r => [r.no, `${r.f} ${r.fa} ${r.g}`, r.grade ? `${r.grade} ${r.sec}` : '', r.status, r.gName, r.phone, bal.get(r.id)!.overdue, (bal.get(r.id)!.due / 100).toFixed(2)])], `overdue-fees-${todayISO()}.csv`);
}
