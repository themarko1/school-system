import { dayParam } from '@/lib/params';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { attendance, guardians, studentGuardians, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { listSections, teacherScope } from '@/lib/academics';
import { WEEKDAYS, formatEth, todayISO, weekday } from '@/lib/ethiopian';
import { PageHeader, Empty } from '@/components/page-header';
import { eventsBetween } from '@/lib/releases';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { FilterSelect } from '@/components/auto-submit';
import { DatePicker } from './date-picker';
import { Register } from './register';

export const metadata = { title: 'Attendance' };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ section?: string; date?: string }> }) {
  const user = await requireUser(ACCESS.attendance);
  const sp = await searchParams; const today = todayISO();
  const date = [dayParam(sp.date), today].find(d => d && d <= today)!;
  let secs = await listSections();
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); secs = secs.filter(s => sc.homeroom.includes(s.id)); }
  const sectionId = secs.some(s => s.id === Number(sp.section)) ? Number(sp.section) : secs[0]?.id;
  const rows = sectionId ? await db.select({ id: students.id, first: students.firstName, father: students.fatherName, grand: students.grandfatherName, no: students.studentNo, photo: students.photoUpdatedAt, status: attendance.status, source: attendance.source, arrivedAt: attendance.arrivedAt, phone: guardians.phone })
    .from(students).leftJoin(attendance, and(eq(attendance.studentId, students.id), eq(attendance.date, date)))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(eq(students.sectionId, sectionId), eq(students.status, 'ACTIVE'))).orderBy(asc(students.firstName), asc(students.fatherName)) : [];
  const wd = weekday(date); const off = (await eventsBetween(date, date)).find(e => e.kind === 'HOLIDAY' || e.kind === 'BREAK');
  return (
    <>
      <PageHeader title="Attendance" description="Daily register. Students scanned at the gate are already marked present or late." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b p-3">
          {secs.length > 0 && <FilterSelect param="section" value={String(sectionId ?? '')} options={secs.map(s => ({ value: String(s.id), label: s.label }))} />}
          <DatePicker value={date} max={today} />
          <span className="text-sm"><b>{formatEth(date)} E.C.</b> <span className="text-muted-foreground">· {WEEKDAYS[wd]}</span></span>
          {off && <Badge tone="danger">No classes: {off.title}</Badge>}
          {(wd === 0 || wd === 6) && <span className="text-xs text-amber-700">Weekend</span>}
        </div>
        {!sectionId ? <Empty title={user.role === 'TEACHER' ? 'You are not a homeroom teacher' : 'No classes yet'} description={user.role === 'TEACHER' ? 'Ask the administrator to assign you a homeroom class.' : 'Create classes in Settings first.'} />
          : rows.length === 0 ? <Empty title="No students in this class" />
            : <Register key={`${sectionId}-${date}`} sectionId={sectionId} date={date} rows={rows.map(r => ({ id: r.id, name: `${r.first} ${r.father} ${r.grand}`, studentNo: r.no, photoV: r.photo?.getTime() ?? 0, status: r.status ?? '', source: r.source, arrivedAt: r.arrivedAt, phone: r.phone ?? '' }))} />}
      </Card>
    </>
  );
}
