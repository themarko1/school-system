'use server';
import { attempt, UserError } from '@/lib/safe';
import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { attendance, students } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { teacherScope } from '@/lib/academics';
import { dayParam } from '@/lib/params';
import { todayISO } from '@/lib/ethiopian';
import { audit } from '@/lib/audit';

export async function saveAttendanceAction(sectionId: number, date: string, entries: { studentId: string; status: 'P' | 'L' | 'A' | 'E' | '' }[]) {
  return attempt(async () => {
  const user = await actionUser(ACCESS.attendance);
  if (!dayParam(date) || date > todayISO()) throw new UserError('Invalid date');
  if (user.role === 'TEACHER' && !(await teacherScope(user.id)).homeroom.includes(sectionId)) throw new UserError('You can only take attendance for your homeroom class.');
  const roster = await db.select({ id: students.id }).from(students).where(and(eq(students.sectionId, sectionId), eq(students.status, 'ACTIVE')));
  const ok = new Set(roster.map(r => r.id));
  const valid = entries.filter(e => ok.has(e.studentId) && ['', 'P', 'L', 'A', 'E'].includes(e.status));
  await db.transaction(async tx => {
    const clear = valid.filter(e => !e.status).map(e => e.studentId);
    if (clear.length) await tx.delete(attendance).where(and(eq(attendance.date, date), inArray(attendance.studentId, clear)));
    for (const e of valid.filter(e => e.status)) {
      await tx.insert(attendance).values({ studentId: e.studentId, date, status: e.status as 'P', source: 'MANUAL', recordedBy: user.id })
        .onConflictDoUpdate({ target: [attendance.studentId, attendance.date], set: { status: e.status as 'P', source: 'MANUAL', recordedBy: user.id, updatedAt: new Date() } });
    }
    await audit(user.id, 'attendance.save', 'section', String(sectionId), { date, absent: valid.filter(e => e.status === 'A').length }, tx);
  });
  revalidatePath('/attendance');
  return { saved: valid.length };
  });
}
