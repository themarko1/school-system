import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { guardians, studentGuardians, students } from '@/db/schema';
import { listSections } from './academics';

export async function sectionsWithCounts() {
  const secs = await listSections();
  const counts = await db.select({ sectionId: students.sectionId, n: sql<number>`count(*)::int` }).from(students).where(eq(students.status, 'ACTIVE')).groupBy(students.sectionId);
  const m = new Map(counts.map(c => [c.sectionId, c.n]));
  return secs.map(s => ({ ...s, count: m.get(s.id) ?? 0 }));
}

export async function primaryGuardian(studentId: string) {
  const [g] = await db.select({ id: guardians.id, name: guardians.name, phone: guardians.phone, altPhone: guardians.altPhone, occupation: guardians.occupation, userId: guardians.userId, relation: studentGuardians.relation })
    .from(studentGuardians).innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(eq(studentGuardians.studentId, studentId), eq(studentGuardians.isPrimary, true))).limit(1);
  return g ?? null;
}
