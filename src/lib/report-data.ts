import 'server-only';
import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { academicYears, attendance, gradeLevels, users } from '@/db/schema';
import { getSection } from './academics';
import { yearResults } from './results';

export async function reportData(sectionId: number, passMark: number) {
  const section = await getSection(sectionId); if (!section) return null;
  const [year] = await db.select().from(academicYears).where(eq(academicYears.id, section.academicYearId));
  const data = await yearResults(sectionId, passMark);
  const ids = data.rows.map(r => r.studentId);
  const abs = ids.length ? await db.select({ id: attendance.studentId, t1: sql<number>`count(*) filter (where ${attendance.date} < ${year.term2StartsOn})::int`, t2: sql<number>`count(*) filter (where ${attendance.date} >= ${year.term2StartsOn})::int` })
    .from(attendance).where(and(inArray(attendance.studentId, ids), eq(attendance.status, 'A'), gte(attendance.date, year.startsOn), lt(attendance.date, sql`${year.endsOn}::date + 1`))).groupBy(attendance.studentId) : [];
  const absMap = new Map(abs.map(a => [a.id, { t1: a.t1, t2: a.t2 }]));
  const [hr] = section.homeroomTeacherId ? await db.select({ name: users.name }).from(users).where(eq(users.id, section.homeroomTeacherId)) : [];
  const [next] = await db.select({ name: gradeLevels.name }).from(gradeLevels).where(sql`${gradeLevels.sortOrder} > ${section.sortOrder}`).orderBy(asc(gradeLevels.sortOrder)).limit(1);
  return { section, year, data, absMap, homeroom: hr?.name ?? '', nextGrade: next?.name };
}
