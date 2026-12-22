import Link from 'next/link';
import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import { CircleCheck, Circle, Users, ClipboardCheck, Wallet, TriangleAlert, UserPlus, ScanQrCode } from 'lucide-react';
import { db } from '@/db';
import { attendance, feeStructures, gateScans, gradeLevels, payments, sections, students, teachingAssignments, users } from '@/db/schema';
import { requireUser, type SessionUser } from '@/lib/auth';
import { eventsBetween, noticesFor } from '@/lib/releases';
import { listPeriods, teacherTimetable } from '@/lib/timetable';
import { EventItem, NoticeItem } from '@/components/notices';
import { ACCESS, can } from '@/lib/permissions';
import { getCurrentYear, getSettings, termOf } from '@/lib/school';
import { balances, METHOD_LABEL } from '@/lib/fees';
import { teacherScope, listSections } from '@/lib/academics';
import { markCountForSectionSubject } from '@/lib/results';
import { MONTHS, addDays, formatEth, toEth, toISO, todayISO, WEEKDAYS, weekday } from '@/lib/ethiopian';
import { formatBirr, pct } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { Card, CardHeader, CardContent, Stat } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export const metadata = { title: 'Home' };

export default async function Dashboard() {
  const user = await requireUser(ACCESS.dashboard);
  const [year, s] = await Promise.all([getCurrentYear(), getSettings()]);
  const today = todayISO(); const greeting = `Selam, ${user.name.split(' ')[0]}`;
  const sub = `${WEEKDAYS[weekday(today)]}, ${formatEth(today)} E.C.${year ? ` · ${year.ecYear} E.C., semester ${termOf(year, today)}` : ''}`;
  if (user.role === 'TEACHER') return <TeacherHome user={user} title={greeting} sub={sub} />;

  const [byGrade, [{ inToday }], att, [{ teachers }], [{ feeRows }], [{ secCount }]] = await Promise.all([
    db.select({ grade: gradeLevels.name, sort: gradeLevels.sortOrder, m: sql<number>`count(*) filter (where ${students.sex} = 'M')::int`, f: sql<number>`count(*) filter (where ${students.sex} = 'F')::int` })
      .from(students).innerJoin(sections, eq(sections.id, students.sectionId)).innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(eq(students.status, 'ACTIVE')).groupBy(gradeLevels.name, gradeLevels.sortOrder).orderBy(gradeLevels.sortOrder),
    db.select({ inToday: sql<number>`count(distinct ${gateScans.studentId})::int` }).from(gateScans).where(and(eq(gateScans.localDate, today), eq(gateScans.direction, 'IN'))),
    db.select({ date: attendance.date, p: sql<number>`count(*) filter (where ${attendance.status} in ('P','L'))::int`, l: sql<number>`count(*) filter (where ${attendance.status} = 'L')::int`, a: sql<number>`count(*) filter (where ${attendance.status} = 'A')::int`, n: sql<number>`count(*)::int` })
      .from(attendance).where(gte(attendance.date, toISO(toEth(today).year, 1, 1))).groupBy(attendance.date).orderBy(desc(attendance.date)).limit(10),
    db.select({ teachers: sql<number>`count(*)::int` }).from(users).where(and(eq(users.role, 'TEACHER'), eq(users.active, true))),
    year ? db.select({ feeRows: sql<number>`count(*)::int` }).from(feeStructures).where(eq(feeStructures.academicYearId, year.id)) : Promise.resolve([{ feeRows: 0 }]),
    year ? db.select({ secCount: sql<number>`count(*)::int` }).from(sections).where(eq(sections.academicYearId, year.id)) : Promise.resolve([{ secCount: 0 }]),
  ]);
  const M = byGrade.reduce((a, g) => a + g.m, 0), F = byGrade.reduce((a, g) => a + g.f, 0), total = M + F;
  const todayAtt = att.find(a => a.date === today);
  const fees = can(user.role, 'fees');
  let collected = 0, overdue = 0, recent: { id: string; receiptNo: string; amount: number; method: keyof typeof METHOD_LABEL; first: string; father: string }[] = [];
  if (fees && year) {
    const e = toEth(today);
    [{ collected }] = await db.select({ collected: sql<number>`coalesce(sum(${payments.amount}),0)::bigint` }).from(payments).where(and(gte(payments.paidOn, toISO(e.year, e.month, 1)), isNull(payments.voidedAt)));
    overdue = [...(await balances()).values()].filter(b => b.overdue > 0).length;
    recent = await db.select({ id: payments.id, receiptNo: payments.receiptNo, amount: payments.amount, method: payments.method, first: students.firstName, father: students.fatherName }).from(payments).innerJoin(students, eq(students.id, payments.studentId)).where(isNull(payments.voidedAt)).orderBy(desc(payments.createdAt)).limit(6);
  }
  const setup = [
    { done: s.name !== 'My School' && !!s.phone, label: 'Fill in the school profile and logo', href: '/settings' },
    { done: secCount > 0, label: 'Create the classes for this year', href: '/settings/classes' },
    { done: teachers > 0, label: 'Add teachers and staff accounts', href: '/users' },
    { done: feeRows > 0, label: 'Set the fee structure', href: '/settings/fees' },
    { done: total > 0, label: 'Register students', href: '/students/new' },
  ];
  const [notices, events, [{ noClass }]] = await Promise.all([noticesFor(user, 3), eventsBetween(today, addDays(today, 45), 6), db.select({ noClass: sql<number>`count(*)::int` }).from(students).where(and(eq(students.status, 'ACTIVE'), isNull(students.sectionId)))]);
  const maxGrade = Math.max(1, ...byGrade.map(g => g.m + g.f));
  return (
    <>
      <PageHeader title={greeting} description={sub} actions={<>{can(user.role, 'scanner') && <Button variant="outline" asChild><Link href="/scanner"><ScanQrCode />Gate scanner</Link></Button>}{can(user.role, 'studentsEdit') && <Button asChild><Link href="/students/new"><UserPlus />New admission</Link></Button>}</>} />
      {user.role === 'ADMIN' && setup.some(x => !x.done) && (
        <Card className="mb-5"><CardHeader title="Getting started" description={`${setup.filter(x => x.done).length} of ${setup.length} done`} />
          <div className="grid gap-1 p-3 sm:grid-cols-2 lg:grid-cols-3">{setup.map(x => <Link key={x.label} href={x.href} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted">{x.done ? <CircleCheck className="size-4 text-brand" /> : <Circle className="size-4 text-muted-foreground" />}<span className={x.done ? 'text-muted-foreground line-through' : ''}>{x.label}</span></Link>)}</div></Card>
      )}
      {noClass > 0 && can(user.role, 'studentsEdit') && <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{noClass} active student{noClass === 1 ? ' has' : 's have'} no class this year. <Link href="/students?section=none" className="font-medium underline">Place them</Link></div>}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active students" value={total} sub={`${M} boys · ${F} girls`} icon={<Users />} />
        <Stat label="Arrived today" value={total ? `${pct(inToday, total)}%` : '—'} sub={`${inToday} scanned in${todayAtt ? ` · ${todayAtt.l} late · ${todayAtt.a} absent` : ''}`} icon={<ClipboardCheck />} />
        {fees ? <><Stat label={`Collected in ${MONTHS[toEth(today).month - 1]}`} value={formatBirr(Number(collected))} icon={<Wallet />} />
          <Stat label="Overdue accounts" value={overdue} sub={<Link href="/fees" className="underline">See who owes</Link>} icon={<TriangleAlert />} tone="danger" /></>
          : <><Stat label="Classes" value={secCount} icon={<Users />} /><Stat label="Teachers" value={teachers} icon={<Users />} /></>}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader title="Enrollment by grade" description="Active students, boys and girls" />
          <CardContent className="grid gap-2">{byGrade.length === 0 ? <p className="text-sm text-muted-foreground">No students yet.</p> : byGrade.map(g => (
            <div key={g.grade} className="grid grid-cols-[72px_1fr_40px] items-center gap-3 text-sm"><span className="text-muted-foreground">{g.grade}</span>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted"><div className="bg-brand" style={{ width: `${(g.m / maxGrade) * 100}%` }} /><div className="bg-brand/45" style={{ width: `${(g.f / maxGrade) * 100}%` }} /></div><span className="text-right tabular-nums">{g.m + g.f}</span></div>
          ))}<div className="mt-1 flex gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-brand" />Boys</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-brand/45" />Girls</span></div></CardContent></Card>
        <Card><CardHeader title="Attendance" description="Last 10 days with a register" />
          <CardContent className="grid gap-2">{att.length === 0 ? <p className="text-sm text-muted-foreground">No attendance recorded yet.</p> : att.map(a => { const r = pct(a.p, a.n); return (
            <div key={a.date} className="grid grid-cols-[96px_1fr_48px] items-center gap-3 text-sm"><span className="text-muted-foreground">{formatEth(a.date, 'short')}</span><div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className={r < 85 ? 'h-full bg-amber-500' : 'h-full bg-brand'} style={{ width: `${r}%` }} /></div><span className="text-right tabular-nums">{r}%</span></div>); })}</CardContent></Card>
        <HomeNews notices={notices} events={events} />
        {fees && recent.length > 0 && (
          <Card className="lg:col-span-2"><CardHeader title="Latest payments" action={<Link href="/fees/payments" className="text-sm text-brand hover:underline">All payments</Link>} />
            <Table><THead><TR><TH>Receipt</TH><TH>Student</TH><TH>Method</TH><TH className="text-right">Amount</TH></TR></THead>
              <TBody>{recent.map(p => <TR key={p.id}><TD className="font-mono text-xs">{p.receiptNo}</TD><TD>{p.first} {p.father}</TD><TD><Badge>{METHOD_LABEL[p.method]}</Badge></TD><TD className="text-right font-medium tabular-nums">{formatBirr(p.amount)}</TD></TR>)}</TBody></Table></Card>
        )}
      </div>
    </>
  );
}

async function TeacherHome({ user, title, sub }: { user: SessionUser; title: string; sub: string }) {
  const userId = user.id; const today = todayISO();
  const [scope, secs, year, notices, events, periods] = await Promise.all([teacherScope(userId), listSections(), getCurrentYear(), noticesFor(user, 3), eventsBetween(today, addDays(today, 45), 6), listPeriods()]);
  const lessons = year ? (await teacherTimetable(userId, year.id)).filter(s => s.day === weekday(today)) : [];
  const term = year ? termOf(year, todayISO()) : 1;
  const name = new Map(secs.map(s => [s.id, s.label]));
  const subjNames = scope.teaching.length ? await db.select({ sectionId: teachingAssignments.sectionId, subjectId: teachingAssignments.subjectId }).from(teachingAssignments).where(eq(teachingAssignments.teacherId, userId)) : [];
  const { subjectNames } = await import('@/lib/academics'); const sn = await subjectNames(subjNames.map(x => x.subjectId));
  const counts = await Promise.all(scope.teaching.map(t => markCountForSectionSubject(t.sectionId, t.subjectId, term)));
  return (
    <>
      <PageHeader title={title} description={sub} actions={scope.homeroom.length > 0 ? <Button asChild><Link href="/attendance"><ClipboardCheck />Take attendance</Link></Button> : undefined} />
      <div className="grid gap-5 lg:grid-cols-2">
        {periods.length > 0 && <Card><CardHeader title="My lessons today" action={<Link href="/timetable?view=teacher" className="text-sm text-brand hover:underline">Full timetable</Link>} />{lessons.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">No lessons today.</p></CardContent> : <Table><TBody>{periods.flatMap(p => lessons.filter(l => l.periodId === p.id).map(l => <TR key={p.id}><TD className="tabular-nums text-muted-foreground">{p.startsAt}–{p.endsAt}</TD><TD className="font-medium">{l.grade} {l.section}</TD><TD>{l.subject}</TD><TD className="text-muted-foreground">{l.room}</TD></TR>))}</TBody></Table>}</Card>}
        <Card><CardHeader title="My homeroom" />
          <CardContent>{scope.homeroom.length === 0 ? <p className="text-sm text-muted-foreground">You are not a homeroom teacher this year.</p> : scope.homeroom.map(id => <div key={id} className="flex items-center justify-between py-1 text-sm"><span className="font-medium">{name.get(id)}</span><span className="flex gap-2"><Button variant="outline" size="sm" asChild><Link href={`/attendance?section=${id}`}>Attendance</Link></Button><Button variant="outline" size="sm" asChild><Link href={`/report-cards?section=${id}`}>Report cards</Link></Button></span></div>)}</CardContent></Card>
        <Card><CardHeader title={`My classes · semester ${term}`} description="Marks entered so far" />
          {scope.teaching.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">No subjects assigned yet.</p></CardContent> :
            <Table><TBody>{scope.teaching.map((t, i) => <TR key={i}><TD className="font-medium">{name.get(t.sectionId)}</TD><TD>{sn.get(t.subjectId)}</TD><TD className="text-right text-xs text-muted-foreground">{counts[i]} marks</TD><TD className="text-right"><Button variant="outline" size="sm" asChild><Link href={`/marks?section=${t.sectionId}&subject=${t.subjectId}&term=${term}`}>Enter marks</Link></Button></TD></TR>)}</TBody></Table>}
        </Card>
        <HomeNews notices={notices} events={events} />
      </div>
    </>
  );
}

function HomeNews({ notices, events }: { notices: Awaited<ReturnType<typeof noticesFor>>; events: Awaited<ReturnType<typeof eventsBetween>> }) {
  return (
    <>
      {notices.length > 0 && <Card className="self-start"><CardHeader title="Announcements" action={<Link href="/announcements" className="text-sm text-brand hover:underline">All</Link>} /><div className="divide-y">{notices.map(n => <NoticeItem key={n.id} n={n} showAudience />)}</div></Card>}
      {events.length > 0 && <Card className="self-start"><CardHeader title="Coming up" description="Next 45 days" action={<Link href="/calendar" className="text-sm text-brand hover:underline">Calendar</Link>} /><div className="divide-y">{events.map(e => <EventItem key={e.id} e={e} />)}</div></Card>}
    </>
  );
}
