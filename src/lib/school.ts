import 'server-only';
import { cache } from 'react';
import { desc, eq, sql } from 'drizzle-orm';
import { db, type Tx } from '@/db';
import { academicYears, counters, schoolSettings } from '@/db/schema';

export const getSettings = cache(async () => {
  let [s] = await db.select({
    id: schoolSettings.id, name: schoolSettings.name, nameAm: schoolSettings.nameAm, motto: schoolSettings.motto, address: schoolSettings.address,
    phone: schoolSettings.phone, email: schoolSettings.email, idPrefix: schoolSettings.idPrefix, brandColor: schoolSettings.brandColor,
    lateAfter: schoolSettings.lateAfter, passMark: schoolSettings.passMark, maxFailedSubjects: schoolSettings.maxFailedSubjects,
    dueDay: schoolSettings.dueDay, penaltyPct: schoolSettings.penaltyPct, directorName: schoolSettings.directorName,
    hasLogo: sql<boolean>`${schoolSettings.logo} is not null`, updatedAt: schoolSettings.updatedAt,
  }).from(schoolSettings).where(eq(schoolSettings.id, 1));
  if (!s) { await db.insert(schoolSettings).values({ id: 1 }).onConflictDoNothing(); return (await getSettingsUncached())!; }
  return s;
});
async function getSettingsUncached() { const [s] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)); return s ? { ...s, hasLogo: !!s.logo } : null; }
export type Settings = Awaited<ReturnType<typeof getSettings>>;

export const getCurrentYear = cache(async () => {
  const [y] = await db.select().from(academicYears).orderBy(desc(academicYears.isCurrent), desc(academicYears.ecYear)).limit(1);
  return y ?? null;
});

/** Atomic counter for student numbers, receipts, etc. */
export async function nextCounter(tx: Tx, key: string): Promise<number> {
  const r = await tx.execute<{ value: number }>(sql`insert into ${counters} (key, value) values (${key}, 1)
    on conflict (key) do update set value = ${counters.value} + 1 returning value`);
  return Number(r.rows[0].value);
}

export function termOf(year: { term2StartsOn: string }, iso: string) { return iso >= year.term2StartsOn ? 2 : 1; }
