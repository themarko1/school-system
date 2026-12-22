'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { calendarEvents } from '@/db/schema';
import { audit } from '@/lib/audit';
import { actionUser } from '@/lib/auth';
import { ethDate, int, str, type ActionState } from '@/lib/form';
import { publicHolidays } from '@/lib/holidays';
import { ACCESS } from '@/lib/permissions';
import { attempt, attemptForm, UserError } from '@/lib/safe';
import { getCurrentYear } from '@/lib/school';

export async function addEventAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async (): Promise<ActionState> => {
    const u = await actionUser(ACCESS.noticesEdit);
    const title = str(f, 'title').slice(0, 150), kind = str(f, 'kind'), startsOn = ethDate(f, 'start'), end = ethDate(f, 'end');
    if (!title) return { error: 'Write a title.' };
    if (!['HOLIDAY', 'BREAK', 'EXAM', 'EVENT'].includes(kind)) return { error: 'Choose a type.' };
    if (!startsOn) return { error: 'Choose a valid first day.' };
    if (!end && int(f, 'end_d')) return { error: 'The last day is not a valid date.' };
    if (end && end < startsOn) return { error: 'The last day is before the first day.' };
    const r = await db.insert(calendarEvents).values({ title, kind, startsOn, endsOn: end ?? startsOn }).onConflictDoNothing().returning({ id: calendarEvents.id });
    if (!r.length) return { error: 'This is already on the calendar.' };
    await audit(u.id, 'calendar.add', 'calendar', String(r[0].id), { title, startsOn });
    revalidatePath('/', 'layout'); return { ok: true, message: 'Added to the calendar' };
  });
}

export async function addHolidaysAction() {
  return attempt(async () => {
    const u = await actionUser(ACCESS.noticesEdit); const y = await getCurrentYear(); if (!y) throw new UserError('Set up the academic year first.');
    await db.insert(calendarEvents).values(publicHolidays(y.ecYear).map(h => ({ ...h, kind: 'HOLIDAY' }))).onConflictDoNothing();
    await audit(u.id, 'calendar.holidays', 'calendar', '', { ecYear: y.ecYear }); revalidatePath('/', 'layout');
  });
}

export async function deleteEventAction(id: number) {
  return attempt(async () => {
    const u = await actionUser(ACCESS.noticesEdit);
    const [e] = await db.delete(calendarEvents).where(eq(calendarEvents.id, id)).returning({ title: calendarEvents.title });
    if (e) await audit(u.id, 'calendar.delete', 'calendar', String(id), { title: e.title });
    revalidatePath('/', 'layout');
  });
}
