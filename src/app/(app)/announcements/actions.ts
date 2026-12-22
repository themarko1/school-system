'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { announcements, sections } from '@/db/schema';
import { audit } from '@/lib/audit';
import { actionUser } from '@/lib/auth';
import { todayISO } from '@/lib/ethiopian';
import { ethDate, int, str, type ActionState } from '@/lib/form';
import { ACCESS } from '@/lib/permissions';
import { attempt, attemptForm } from '@/lib/safe';

export async function postNoticeAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async (): Promise<ActionState> => {
    const u = await actionUser(ACCESS.noticesEdit);
    const title = str(f, 'title').slice(0, 150), body = str(f, 'body').slice(0, 5000), to = str(f, 'audience');
    if (!title || !body) return { error: 'Write a title and a message.' };
    const sectionId = to.startsWith('class:') ? Number(to.slice(6)) : null;
    if (sectionId) { const [s] = await db.select({ id: sections.id }).from(sections).where(eq(sections.id, sectionId)); if (!s) return { error: 'That class no longer exists.' }; }
    else if (!['ALL', 'STAFF', 'PARENTS'].includes(to)) return { error: 'Choose who should see this.' };
    const expiresOn = ethDate(f, 'expires');
    if (!expiresOn && int(f, 'expires_d')) return { error: 'The end date is not valid.' };
    if (expiresOn && expiresOn < todayISO()) return { error: 'The end date has already passed.' };
    const [n] = await db.insert(announcements).values({ title, body, audience: sectionId ? 'PARENTS' : to, sectionId, pinned: f.get('pinned') === 'on', expiresOn, createdBy: u.id }).returning({ id: announcements.id });
    await audit(u.id, 'notice.post', 'announcement', String(n.id), { title });
    revalidatePath('/', 'layout'); return { ok: true, message: 'Announcement posted' };
  });
}

export async function deleteNoticeAction(id: number) {
  return attempt(async () => {
    const u = await actionUser(ACCESS.noticesEdit);
    const [n] = await db.delete(announcements).where(eq(announcements.id, id)).returning({ title: announcements.title });
    if (n) await audit(u.id, 'notice.delete', 'announcement', String(id), { title: n.title });
    revalidatePath('/', 'layout');
  });
}
