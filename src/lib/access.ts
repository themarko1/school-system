import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { guardians, studentGuardians } from '@/db/schema';
import type { SessionUser } from './auth';

/** Whether a parent account is linked to this student. */
export async function parentCanSee(user: SessionUser, studentId: string) {
  const r = await db.select({ id: studentGuardians.studentId }).from(studentGuardians).innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(eq(guardians.userId, user.id), eq(studentGuardians.studentId, studentId))).limit(1);
  return r.length > 0;
}
export async function childrenOf(userId: string) {
  const r = await db.select({ id: studentGuardians.studentId }).from(studentGuardians).innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId)).where(eq(guardians.userId, userId));
  return r.map(x => x.id);
}
