import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { attendance, gateScans } from '@/db/schema';
import { nowHM, todayISO } from './ethiopian';
import { getSettings } from './school';

/** Records a gate scan. On IN, marks the student present (or late) unless a teacher already set the day manually. */
export async function recordGateScan(studentId: string, direction: 'IN' | 'OUT', userId: string) {
  const settings = await getSettings();
  const date = todayISO(), time = nowHM();
  const [prevIn] = await db.select({ t: gateScans.localTime }).from(gateScans)
    .where(and(eq(gateScans.studentId, studentId), eq(gateScans.localDate, date), eq(gateScans.direction, 'IN'))).limit(1);
  if (direction === 'IN' && prevIn) return { duplicate: true as const, firstTime: prevIn.t, time, late: prevIn.t > settings.lateAfter };
  await db.insert(gateScans).values({ studentId, direction, localDate: date, localTime: time, scannedBy: userId });
  let late = false;
  if (direction === 'IN') {
    late = time > settings.lateAfter;
    await db.insert(attendance).values({ studentId, date, status: late ? 'L' : 'P', source: 'GATE', arrivedAt: time, recordedBy: userId })
      .onConflictDoUpdate({ target: [attendance.studentId, attendance.date], set: { status: late ? 'L' : 'P', arrivedAt: time, updatedAt: new Date() }, setWhere: sql`${attendance.source} = 'GATE'` });
  }
  return { duplicate: false as const, time, late };
}
