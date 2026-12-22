import { dayParam } from '@/lib/params';
import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { listSections } from '@/lib/academics';
import { MONTHS, addDays, formatEth, todayISO } from '@/lib/ethiopian';
import { METHOD_LABEL } from '@/lib/fees';
import { ACCESS, can } from '@/lib/permissions';
import { academicReport, attendanceReport, enrollmentReport, financeReport } from '@/lib/reports';
import { getCurrentYear, getSettings, termOf } from '@/lib/school';
import { formatBirr, pct, plural } from '@/lib/utils';
import { FilterSelect } from '@/components/auto-submit';
import { PrintButton } from '@/components/confirm-button';
import { PageHeader, Empty, TabsNav } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, Stat } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { DatePicker } from '../attendance/date-picker';

export const metadata = { title: 'Reports' };
const num = 'text-right tabular-nums whitespace-nowrap';
const birr = (cents: number) => formatBirr(cents).replace('ETB ', '');
const TABS = { finance: 'Finance', attendance: 'Attendance', academic: 'Academic', enrollment: 'Enrollment' };

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.reports); const sp = await searchParams; const year = await getCurrentYear(); if (!year) return null;
  const allowed = (Object.keys(TABS) as (keyof typeof TABS)[]).filter(t => (t === 'finance' ? can(user.role, 'reportsFinance') : user.role !== 'ACCOUNTANT' || t === 'enrollment'));
  const tab = allowed.find(t => t === sp.tab) ?? allowed[0]; const today = todayISO();
  return (
    <>
      <PageHeader title="Reports" description={`${year.ecYear} E.C. · as of ${formatEth(today)}`} actions={<div className="no-print"><PrintButton /></div>} />
      <div className="no-print"><TabsNav items={allowed.map(t => ({ href: `/reports?tab=${t}`, label: TABS[t], active: t === tab }))} /></div>
      {tab === 'finance' && <Finance yearId={year.id} day={[dayParam(sp.date), today].find(d => d && d <= today)!} today={today} />}
      {tab === 'attendance' && <Attendance year={year} term={sp.term} today={today} />}
      {tab === 'academic' && <Academic yearId={year.id} term={sp.term === '1' || sp.term === '2' ? (Number(sp.term) as 1 | 2) : (termOf(year, today) as 1 | 2)} />}
      {tab === 'enrollment' && <Enrollment yearId={year.id} />}
    </>
  );
}

function MoneyTable({ title, description, first, rows }: { title: string; description: string; first: string; rows: { label: string; billed: number; paid: number }[] }) {
  const t = rows.reduce((a, r) => ({ billed: a.billed + r.billed, paid: a.paid + r.paid }), { billed: 0, paid: 0 });
  return <Card><CardHeader title={title} description={description} />{rows.length === 0 ? <Empty title="Nothing billed yet" /> : <Table><THead><TR><TH>{first}</TH><TH className="text-right">Billed</TH><TH className="text-right">Paid</TH><TH className="text-right">Unpaid</TH><TH className="text-right">Collected</TH></TR></THead>
    <TBody>{[...rows, { label: 'Total', ...t }].map((r, i) => <TR key={r.label} className={i === rows.length ? 'bg-muted/40 font-semibold' : ''}><TD className="whitespace-nowrap">{r.label}</TD><TD className={num}>{birr(r.billed)}</TD><TD className={num}>{birr(r.paid)}</TD><TD className={num}>{birr(r.billed - r.paid)}</TD><TD className={num}>{pct(r.paid, r.billed)}%</TD></TR>)}</TBody></Table>}</Card>;
}

async function Finance({ yearId, day, today }: { yearId: number; day: string; today: string }) {
  const r = await financeReport(yearId, day); const billed = r.months.reduce((a, m) => a + m.billed, 0), paid = r.months.reduce((a, m) => a + m.paid, 0); const total = r.daily.reduce((a, d) => a + d.total, 0);
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Billed to date" value={formatBirr(billed)} sub="Due so far, plus anything paid ahead" /><Stat label="Paid" value={formatBirr(paid)} sub={`${pct(paid, billed)}% collected`} /><Stat label="Unpaid this year" value={formatBirr(billed - paid)} tone="danger" /><Stat label="Unpaid from earlier years" value={formatBirr(r.arrears.total)} sub={r.arrears.students ? `${plural(r.arrears.students, 'student')}, including former ones` : 'Nothing left over'} tone="danger" /></div>
      <Card><CardHeader title={`Money received on ${formatEth(day)}`} description="For counting the cash box and checking bank and wallet statements at the end of the day." action={<div className="no-print"><DatePicker value={day} max={today} /></div>} />
        {r.daily.length === 0 ? <Empty title="No payments on this day" /> : <Table><THead><TR><TH>Received by</TH><TH>Method</TH><TH className="text-right">Payments</TH><TH className="text-right">Amount</TH></TR></THead><TBody>{r.daily.map((d, i) => <TR key={i}><TD>{d.cashier}</TD><TD>{METHOD_LABEL[d.method]}</TD><TD className={num}>{d.n}</TD><TD className={num}>{formatBirr(d.total, { decimals: true })}</TD></TR>)}<TR className="bg-muted/40 font-semibold"><TD colSpan={2}>Total</TD><TD className={num}>{r.daily.reduce((a, d) => a + d.n, 0)}</TD><TD className={num}>{formatBirr(total, { decimals: true })}</TD></TR></TBody></Table>}</Card>
      <div className="grid gap-5 xl:grid-cols-2"><MoneyTable title="By month billed" description="Tuition, bus and penalties for each month, in birr" first="Month" rows={r.months.map(m => ({ ...m, label: m.month ? MONTHS[m.month - 1] : 'Registration' }))} /><MoneyTable title="By grade" description="Everything billed this year so far, in birr" first="Grade" rows={r.grades.map(g => ({ ...g, label: g.grade }))} /></div>
    </div>
  );
}

async function Attendance({ year, term, today }: { year: { id: number; startsOn: string; term2StartsOn: string; endsOn: string }; term?: string; today: string }) {
  const from = term === '2' ? year.term2StartsOn : year.startsOn; const to = term === '1' && year.term2StartsOn <= today ? addDays(year.term2StartsOn, -1) : today;
  const [r, secs] = await Promise.all([attendanceReport(year.id, from, to), listSections(year.id)]); const label = new Map(secs.map(s => [s.id, s.label]));
  const sum = r.classes.reduce((a, c) => ({ in: a.in + c.p + c.l, l: a.l + c.l, a: a.a + c.a, n: a.n + c.n }), { in: 0, l: 0, a: 0, n: 0 });
  return (
    <div className="grid gap-5">
      <div className="no-print"><FilterSelect param="term" value={term ?? ''} options={[{ value: '', label: 'Whole year' }, { value: '1', label: 'Semester 1' }, { value: '2', label: 'Semester 2' }]} /></div>
      <div className="grid gap-4 sm:grid-cols-3"><Stat label="Attendance rate" value={sum.n ? `${pct(sum.in, sum.n)}%` : '—'} /><Stat label="Late arrivals" value={sum.l} /><Stat label="Absences" value={sum.a} tone="danger" /></div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card><CardHeader title="By class" />{r.classes.length === 0 ? <Empty title="No attendance in this period" /> : <Table><THead><TR><TH>Class</TH><TH className="text-right">Days</TH><TH className="text-right">Late</TH><TH className="text-right">Absent</TH><TH className="text-right">Permission</TH><TH className="text-right">Rate</TH></TR></THead><TBody>{secs.map(s => { const c = r.classes.find(x => x.sectionId === s.id); return c && <TR key={s.id}><TD className="font-medium">{s.label}</TD><TD className={num}>{c.days}</TD><TD className={num}>{c.l}</TD><TD className={num}>{c.a}</TD><TD className={num}>{c.e}</TD><TD className={`${num} font-semibold`}>{pct(c.p + c.l, c.n)}%</TD></TR>; })}</TBody></Table>}</Card>
        <Card><CardHeader title="Most absent students" description="Up to 30, to follow up with their families" />{r.absent.length === 0 ? <Empty title="No absences" /> : <Table><THead><TR><TH>Student</TH><TH>Class</TH><TH>Guardian phone</TH><TH className="text-right">Absent</TH><TH className="text-right">Late</TH></TR></THead><TBody>{r.absent.map(s => <TR key={s.id}><TD><Link prefetch={false} className="font-medium hover:underline" href={`/students/${s.id}?tab=attendance`}>{s.name}</Link><div className="text-xs text-muted-foreground">{s.no}</div></TD><TD>{label.get(s.sectionId) ?? '—'}</TD><TD>{s.phone ?? '—'}</TD><TD className={`${num} font-semibold`}>{s.a}</TD><TD className={num}>{s.l}</TD></TR>)}</TBody></Table>}</Card>
      </div>
    </div>
  );
}

async function Academic({ yearId, term }: { yearId: number; term: 1 | 2 }) {
  const s = await getSettings(); const r = await academicReport(yearId, term, s.passMark);
  return (
    <div className="grid gap-5">
      <div className="no-print"><FilterSelect param="term" value={String(term)} options={[{ value: '1', label: 'Semester 1' }, { value: '2', label: 'Semester 2' }]} /></div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="self-start"><CardHeader title="Class results" description={`Pass mark ${s.passMark}`} /><Table><THead><TR><TH>Class</TH><TH className="text-right">Graded</TH><TH className="text-right">Average</TH><TH className="text-right">Passing</TH></TR></THead><TBody>{r.classes.map(c => <TR key={c.id}><TD><Link prefetch={false} className="font-medium hover:underline" href={`/report-cards?section=${c.id}&term=${term}`}>{c.label}</Link></TD><TD className={num}>{c.graded}/{c.students}</TD><TD className={num}>{c.average?.toFixed(1) ?? '—'}</TD><TD className={num}>{c.graded ? `${pct(c.pass, c.graded)}%` : '—'}</TD></TR>)}</TBody></Table></Card>
        <Card className="self-start"><CardHeader title="Subjects, weakest first" description="All classes together" />{r.subjects.length === 0 ? <Empty title="No marks yet" /> : <Table><THead><TR><TH>Subject</TH><TH className="text-right">Students</TH><TH className="text-right">Average</TH><TH className="text-right">Passing</TH></TR></THead><TBody>{r.subjects.map(x => <TR key={x.name}><TD className="font-medium">{x.name}</TD><TD className={num}>{x.n}</TD><TD className={num}>{x.average.toFixed(1)}</TD><TD className={num}>{pct(x.pass, x.n)}%</TD></TR>)}</TBody></Table>}</Card>
      </div>
      <Card><CardHeader title="Marks still missing" description="Subjects where not every assessment is entered for every student" />{r.missing.length === 0 ? <Empty title="All marks are entered" /> : <Table><THead><TR><TH>Class</TH><TH>Subject</TH><TH>Teacher</TH><TH className="text-right">Entered</TH></TR></THead><TBody>{r.missing.map((m, i) => <TR key={i}><TD className="font-medium">{m.label}</TD><TD>{m.subject}</TD><TD>{m.teacher ?? '—'}</TD><TD className="text-right"><Badge tone={m.pct === 0 ? 'danger' : 'warning'}>{m.pct}%</Badge></TD></TR>)}</TBody></Table>}</Card>
    </div>
  );
}

async function Enrollment({ yearId }: { yearId: number }) {
  const r = await enrollmentReport(yearId); const t = r.rows.reduce((a, x) => ({ m: a.m + x.m, f: a.f + x.f, left: a.left + x.left, bus: a.bus + x.bus, cap: a.cap + x.capacity }), { m: 0, f: 0, left: 0, bus: 0, cap: 0 });
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Students in classes" value={t.m + t.f} sub={`${t.m} boys · ${t.f} girls`} /><Stat label="Places filled" value={`${pct(t.m + t.f, t.cap)}%`} sub={`${t.cap} places`} /><Stat label="Admitted this year" value={r.admitted} /><Stat label="Active without a class" value={r.noclass} sub={r.noclass ? <Link className="underline" href="/students?section=none">Show them</Link> : undefined} tone={r.noclass ? 'danger' : undefined} /></div>
      <Card><CardHeader title="By class" /><Table><THead><TR><TH>Class</TH><TH>Homeroom teacher</TH><TH className="text-right">Boys</TH><TH className="text-right">Girls</TH><TH className="text-right">Total</TH><TH className="text-right">Places</TH><TH className="text-right">School bus</TH><TH className="text-right">Left</TH></TR></THead>
        <TBody>{r.rows.map(x => <TR key={x.id}><TD className="font-medium">{x.label}</TD><TD>{x.homeroomName ?? '—'}</TD><TD className={num}>{x.m}</TD><TD className={num}>{x.f}</TD><TD className={`${num} font-semibold`}>{x.m + x.f}</TD><TD className={num}>{x.capacity}</TD><TD className={num}>{x.bus}</TD><TD className={num}>{x.left}</TD></TR>)}
          <TR className="bg-muted/40 font-semibold"><TD colSpan={2}>Total</TD><TD className={num}>{t.m}</TD><TD className={num}>{t.f}</TD><TD className={num}>{t.m + t.f}</TD><TD className={num}>{t.cap}</TD><TD className={num}>{t.bus}</TD><TD className={num}>{t.left}</TD></TR></TBody></Table></Card>
    </div>
  );
}
