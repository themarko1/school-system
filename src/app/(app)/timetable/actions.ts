'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { periods, timetableSlots } from '@/db/schema';
import { getSection, subjectsForSection } from '@/lib/academics';
import { audit } from '@/lib/audit';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { attempt, UserError } from '@/lib/safe';
import { teacherBusy } from '@/lib/timetable';

export async function setSlotAction(sectionId: number, day: number, periodId: number, subjectId: number) {
  return attempt(async () => {
    const u = await actionUser(ACCESS.settings);
    if (!Number.isInteger(day) || day < 1 || day > 5) throw new UserError('Invalid day');
    const sec = await getSection(sectionId); if (!sec) throw new UserError('That class no longer exists.');
    const at = and(eq(timetableSlots.sectionId, sectionId), eq(timetableSlots.day, day), eq(timetableSlots.periodId, periodId));
    if (!subjectId) await db.delete(timetableSlots).where(at);
    else {
      const [p] = await db.select().from(periods).where(eq(periods.id, periodId)); if (!p || p.isBreak) throw new UserError('That period no longer exists. Reload the page.');
      if (!(await subjectsForSection(sectionId)).some(s => s.id === subjectId)) throw new UserError('That subject is not taught in this class.');
      const c = await teacherBusy(sec.academicYearId, { sectionId, subjectId, day, periodId });
      if (c) throw new UserError(`${c.teacher} already teaches ${c.klass} at this time.`);
      await db.insert(timetableSlots).values({ sectionId, day, periodId, subjectId }).onConflictDoUpdate({ target: [timetableSlots.sectionId, timetableSlots.day, timetableSlots.periodId], set: { subjectId } });
    }
    await audit(u.id, 'timetable.set', 'section', String(sectionId), { day, periodId, subjectId });
    revalidatePath('/timetable');
  });
}
