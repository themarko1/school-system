import 'server-only';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { announcements, calendarEvents, resultReleases, sections, students, users, type Role } from '@/db/schema';
import { childrenOf } from './access';
import { todayISO } from './ethiopian';

export async function release(sectionId: number, term: number) {
  const [r] = await db.select().from(resultReleases).where(and(eq(resultReleases.sectionId, sectionId), eq(resultReleases.term, term)));
  return { published: !!r?.publishedAt, locked: !!r?.lockedAt };
}
export async function publishedTerms(sectionId: number) {
  const r = await db.select({ term: resultReleases.term }).from(resultReleases).where(and(eq(resultReleases.sectionId, sectionId), isNotNull(resultReleases.publishedAt)));
  return new Set(r.map(x => x.term));
}

/** Notices a person may read, pinned first. Staff also see notices meant for parents. */
export async function noticesFor(user: { id: string; role: Role }, limit = 50) {
  const live = or(isNull(announcements.expiresOn), gte(announcements.expiresOn, todayISO()));
  let who;
  if (user.role === 'PARENT') {
    const kids = await childrenOf(user.id);
    const secs = kids.length ? (await db.select({ id: students.sectionId }).from(students).where(and(inArray(students.id, kids), isNotNull(students.sectionId)))).map(x => x.id!) : [];
    who = and(inArray(announcements.audience, ['ALL', 'PARENTS']), secs.length ? or(isNull(announcements.sectionId), inArray(announcements.sectionId, secs)) : isNull(announcements.sectionId));
  }
  return db.select({ id: announcements.id, title: announcements.title, body: announcements.body, audience: announcements.audience, sectionId: announcements.sectionId, pinned: announcements.pinned, expiresOn: announcements.expiresOn, createdAt: announcements.createdAt, author: users.name })
    .from(announcements).leftJoin(users, eq(users.id, announcements.createdBy)).leftJoin(sections, eq(sections.id, announcements.sectionId))
    .where(and(live, who)).orderBy(desc(announcements.pinned), desc(announcements.createdAt)).limit(limit);
}

export async function eventsBetween(from: string, to: string, limit = 200) {
  return db.select().from(calendarEvents).where(and(lte(calendarEvents.startsOn, to), gte(calendarEvents.endsOn, from))).orderBy(asc(calendarEvents.startsOn), sql`${calendarEvents.id}`).limit(limit);
}
export const KIND = { HOLIDAY: { label: 'Holiday', tone: 'danger' }, BREAK: { label: 'School break', tone: 'warning' }, EXAM: { label: 'Exams', tone: 'info' }, EVENT: { label: 'Event', tone: 'brand' } } as const;
