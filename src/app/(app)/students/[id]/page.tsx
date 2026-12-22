import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { Download, Pencil, Printer, Wallet } from 'lucide-react';
import { db } from '@/db';
import { attendance, gradeLevels, payments, sections, students, users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS, can } from '@/lib/permissions';
import { getCurrentYear, getSettings } from '@/lib/school';
import { primaryGuardian } from '@/lib/queries';
import { sectionLabel, teacherScope } from '@/lib/academics';
import { studentAccount, METHOD_LABEL } from '@/lib/fees';
import { studentHistory } from '@/lib/enrollment';
import { sectionResults } from '@/lib/results';
import { cardStudents } from '@/lib/card-data';
import { MONTHS, ageOn, formatEth, formatGreg, toISO, todayISO, weekday } from '@/lib/ethiopian';
import { formatBirr, fullName, letterGrade, pct } from '@/lib/utils';
import { PageHeader, TabsNav, Empty } from '@/components/page-header';
import { Card, CardContent, CardHeader, KV, Stat } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { IdCardBack, IdCardFront } from '@/components/id-card';
import { FitWidth } from '@/components/fit-width';
import { ParentAccessButton, StatusSelect } from './client-bits';

const STATUS_TONE = { ACTIVE: 'success', TRANSFERRED: 'neutral', WITHDRAWN: 'danger', GRADUATED: 'info' } as const;
const CHARGE_TONE = { paid: 'success', partial: 'warning', overdue: 'danger', due: 'warning', upcoming: 'neutral' } as const;

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; created?: string }> }) {
  const user = await requireUser(ACCESS.students);
  const { id } = await params; const { tab = 'info', created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ s: students, grade: gradeLevels.name, sectionName: sections.name, stream: sections.stream, room: sections.room, homeroom: users.name, sectionId: sections.id })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).leftJoin(users, eq(users.id, sections.homeroomTeacherId))
    .where(eq(students.id, id));
  if (!row) notFound();
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); if (!row.sectionId || ![...sc.homeroom, ...sc.teaching.map(t => t.sectionId)].includes(row.sectionId)) notFound(); }
  const s = row.s; const [year, settings, g] = await Promise.all([getCurrentYear(), getSettings(), primaryGuardian(id)]);
  const seeFees = can(user.role, 'fees') || user.role === 'REGISTRAR'; const edit = can(user.role, 'studentsEdit');
  const classLabel = row.grade ? sectionLabel(row.grade, row.sectionName!, row.stream) : 'No class';
  const tabs = [['info', 'Information'], ['attendance', 'Attendance'], ['results', 'Results'], ['history', 'History'], ...(seeFees ? [['fees', 'Fees']] : []), ...(can(user.role, 'idCards') ? [['card', 'ID card']] : [])] as [string, string][];

  return (
    <>
      <PageHeader title="" back={{ href: '/students', label: 'Students' }} />
      {created && <div className="-mt-4 mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">Student registered as <b>{s.studentNo}</b>. {seeFees && 'Fees for the year have been set up. '}Print the ID card from the ID card tab.</div>}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center gap-4 p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photos/${id}?v=${s.photoUpdatedAt?.getTime() ?? 0}`} alt="" className="h-16 w-14 rounded-lg border object-cover" />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold tracking-tight">{fullName(s)}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span className="font-mono">{s.studentNo}</span><Badge tone={STATUS_TONE[s.status]}>{s.status.charAt(0) + s.status.slice(1).toLowerCase()}</Badge>{s.discountPct > 0 && <Badge tone="info">{s.discountPct}% {s.discountReason}</Badge>}{s.transport && <Badge>School bus</Badge>}{s.medicalNotes && <Badge tone="danger">Medical note</Badge>}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {edit && <StatusSelect id={id} status={s.status} />}
            {edit && <Button variant="outline" size="sm" asChild><Link href={`/students/${id}/edit`}><Pencil />Edit info</Link></Button>}
            {can(user.role, 'idCards') && <Button variant="outline" size="sm" asChild><Link href={`/print/id-cards?ids=${id}&then=print`}><Printer />Print ID card</Link></Button>}
            {can(user.role, 'fees') && <Button size="sm" asChild><Link href={`/fees/collect?student=${id}`}><Wallet />Collect fee</Link></Button>}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3 border-t px-5 py-3">
          <Chip label="Class" value={classLabel} /><Chip label="Gender" value={s.sex === 'M' ? 'Male' : 'Female'} /><Chip label="Date of birth" value={`${formatEth(s.dateOfBirth, 'short')} (${ageOn(s.dateOfBirth)} yrs)`} />
          <Chip label="Guardian phone" value={g?.phone ?? '—'} /><Chip label="Homeroom" value={row.homeroom ?? '—'} />
        </div>
      </Card>
      <TabsNav items={tabs.map(([k, l]) => ({ href: `/students/${id}?tab=${k}`, label: l, active: tab === k }))} />
      {!row.sectionId && s.status === 'ACTIVE' && <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This student has no class this year. Use Edit info to choose one.</div>}
      {tab === 'info' && <InfoTab s={s} g={g} classLabel={classLabel} room={row.room} canParent={can(user.role, 'parentAccess')} />}
      {tab === 'attendance' && year && <AttendanceTab id={id} ecYear={year.ecYear} startsOn={year.startsOn} />}
      {tab === 'results' && (row.sectionId ? <ResultsTab id={id} sectionId={row.sectionId} passMark={settings.passMark} /> : <Card><Empty title="Not in a class" /></Card>)}
      {tab === 'history' && <HistoryTab id={id} canPrint={user.role !== 'ACCOUNTANT' && user.role !== 'TEACHER'} />}
      {tab === 'fees' && seeFees && year && <FeesTab id={id} yearId={year.id} canCollect={can(user.role, 'fees')} />}
      {tab === 'card' && can(user.role, 'idCards') && year && <CardTab id={id} year={year} />}
    </>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return <div><div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div><div className="mt-0.5 text-sm font-medium">{value}</div></div>;
}

function InfoTab({ s, g, classLabel, room, canParent }: { s: typeof students.$inferSelect; g: Awaited<ReturnType<typeof primaryGuardian>>; classLabel: string; room: string | null; canParent: boolean }) {
  const am = [s.firstNameAm, s.fatherNameAm, s.grandfatherNameAm].filter(Boolean).join(' ');
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><CardHeader title="Personal information" /><CardContent className="grid grid-cols-2 gap-4">
        <KV label="First name">{s.firstName}</KV><KV label="Father's name">{s.fatherName}</KV><KV label="Grandfather's name">{s.grandfatherName}</KV><KV label="ሙሉ ስም">{am}</KV>
        <KV label="Date of birth">{formatEth(s.dateOfBirth)} E.C. <span className="text-muted-foreground">({formatGreg(s.dateOfBirth)})</span></KV><KV label="Blood group">{s.bloodGroup}</KV>
        <KV label="Fayda ID">{s.faydaId}</KV><KV label="Medical notes">{s.medicalNotes}</KV>
      </CardContent></Card>
      <Card><CardHeader title="Parent / guardian" action={g && canParent ? <ParentAccessButton guardianId={g.id} hasLogin={!!g.userId} /> : undefined} /><CardContent className="grid grid-cols-2 gap-4">
        <KV label="Name">{g?.name}</KV><KV label="Relation">{g?.relation}</KV><KV label="Phone">{g?.phone}</KV><KV label="Alternative phone">{g?.altPhone}</KV><KV label="Occupation">{g?.occupation}</KV>
        <KV label="Parent portal">{g?.userId ? <Badge tone="success">Has login</Badge> : <span className="text-muted-foreground">No login yet</span>}</KV>
      </CardContent></Card>
      <Card><CardHeader title="Address" /><CardContent className="grid grid-cols-3 gap-4"><KV label="Sub-city">{s.subcity}</KV><KV label="Woreda">{s.woreda}</KV><KV label="House no.">{s.houseNo}</KV></CardContent></Card>
      <Card><CardHeader title="Enrollment" /><CardContent className="grid grid-cols-2 gap-4"><KV label="Class">{classLabel}{room ? ` · Room ${room}` : ''}</KV><KV label="Admitted">{formatEth(s.admittedOn)} E.C.</KV><KV label="Previous school">{s.previousSchool}</KV><KV label="Transport">{s.transport ? 'School bus' : 'Own arrangement'}</KV></CardContent></Card>
    </div>
  );
}

async function AttendanceTab({ id, ecYear, startsOn }: { id: string; ecYear: number; startsOn: string }) {
  const today = todayISO();
  const rows = await db.select({ date: attendance.date, status: attendance.status, at: attendance.arrivedAt }).from(attendance).where(and(eq(attendance.studentId, id), gte(attendance.date, startsOn), lte(attendance.date, today))).orderBy(desc(attendance.date));
  const map = new Map(rows.map(r => [r.date, r.status]));
  const c = { P: 0, L: 0, A: 0, E: 0 }; rows.forEach(r => c[r.status]++);
  const tone = { P: 'text-green-600', L: 'bg-amber-50 text-amber-700', A: 'bg-red-50 text-red-700', E: 'bg-sky-50 text-sky-700' };
  const curMonth = Math.min(10, Math.max(1, (today >= toISO(ecYear, 1, 1) ? Number(formatEth(today, 'short').split('/')[1]) : 1)));
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Attendance rate" value={`${pct(c.P + c.L, rows.length)}%`} sub={`${rows.length} days recorded`} /><Stat label="Absent" value={c.A} /><Stat label="Late" value={c.L} /><Stat label="Permission" value={c.E} />
      </div>
      <Card><CardHeader title={`Daily record · ${ecYear} E.C.`} description="• present  L late  A absent  E permission" />
        <div className="overflow-x-auto p-4"><table className="text-xs"><thead><tr><th className="w-24" />{Array.from({ length: 30 }, (_, i) => <th key={i} className="w-6 pb-1 text-center font-normal text-muted-foreground">{i + 1}</th>)}</tr></thead>
          <tbody>{Array.from({ length: curMonth }, (_, mi) => (
            <tr key={mi}><td className="pr-2 font-medium">{MONTHS[mi]}</td>{Array.from({ length: 30 }, (_, d) => { const iso = toISO(ecYear, mi + 1, d + 1); const v = map.get(iso); const wk = [0, 6].includes(weekday(iso)); return <td key={d} className={`h-6 w-6 rounded text-center ${v ? tone[v] : wk ? 'bg-muted/60' : ''}`}>{v === 'P' ? '•' : v ?? ''}</td>; })}</tr>
          ))}</tbody></table></div>
      </Card>
    </div>
  );
}

async function ResultsTab({ id, sectionId, passMark }: { id: string; sectionId: number; passMark: number }) {
  const [t1, t2] = await Promise.all([sectionResults(sectionId, 1, passMark), sectionResults(sectionId, 2, passMark)]);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {[t1, t2].map((t, i) => { const me = t.rows.find(r => r.studentId === id);
        return (
          <Card key={i}><CardHeader title={`Semester ${i + 1}`} action={me?.average != null ? <div className="flex gap-2"><Badge tone="brand">Average {me.average.toFixed(2)}</Badge><Badge>Rank {me.rank} / {t.ranked}</Badge></div> : <Badge>No marks yet</Badge>} />
            <Table><THead><TR><TH>Subject</TH><TH className="text-right">Mark</TH><TH className="text-right">Grade</TH></TR></THead>
              <TBody>{t.subjects.map(sub => { const v = me?.perSubject[sub.id] ?? null; return <TR key={sub.id}><TD>{sub.name}</TD><TD className="text-right tabular-nums">{v ?? '—'}{v !== null && !me?.complete[sub.id] && <span className="ml-1 text-xs text-muted-foreground">(partial)</span>}</TD><TD className="text-right"><Badge tone={v === null ? 'neutral' : v >= passMark ? 'success' : 'danger'}>{letterGrade(v)}</Badge></TD></TR>; })}</TBody></Table>
          </Card>
        ); })}
    </div>
  );
}

const OUTCOME: Record<string, [string, 'success' | 'warning' | 'info' | 'neutral']> = { PROMOTED: ['Promoted', 'success'], REPEATED: ['Repeats the grade', 'warning'], GRADUATED: ['Graduated', 'info'], LEFT: ['Left the school', 'neutral'] };
async function HistoryTab({ id, canPrint }: { id: string; canPrint: boolean }) {
  const rows = await studentHistory(id);
  return (
    <Card><CardHeader title="School history" description="The class for each academic year, with the final result." />
      {rows.length === 0 ? <Empty title="No classes recorded yet" /> : <Table><THead><TR><TH>Year</TH><TH>Class</TH><TH className="text-right">Final average</TH><TH>Outcome</TH><TH /></TR></THead>
        <TBody>{rows.map(r => <TR key={r.yearId}><TD className="font-medium">{r.ecYear} E.C.</TD><TD>{r.label}</TD><TD className="text-right tabular-nums">{r.average ?? '—'}</TD><TD>{r.outcome ? <Badge tone={OUTCOME[r.outcome]?.[1]}>{OUTCOME[r.outcome]?.[0]}</Badge> : r.isCurrent ? <Badge tone="success">Current</Badge> : '—'}</TD>
          <TD className="text-right">{canPrint && r.outcome !== 'LEFT' && <Button variant="ghost" size="sm" asChild><Link prefetch={false} href={`/print/report-cards?section=${r.sectionId}&term=year&student=${id}`} target="_blank">Report card</Link></Button>}</TD></TR>)}</TBody></Table>}
    </Card>
  );
}

async function FeesTab({ id, yearId, canCollect }: { id: string; yearId: number; canCollect: boolean }) {
  const acc = await studentAccount(id, yearId);
  const pays = await db.select().from(payments).where(eq(payments.studentId, id)).orderBy(desc(payments.createdAt));
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Due now" value={formatBirr(acc.dueNow)} sub={acc.overdueCount ? `${acc.overdueCount} overdue item(s)${acc.arrears ? ` · ${formatBirr(acc.arrears)} from earlier years` : ''}${acc.penaltyEstimate ? ` · + ${formatBirr(acc.penaltyEstimate)} late penalty if paid now` : ''}` : 'Nothing overdue'} tone={acc.overdueCount ? 'danger' : 'brand'} />
        <Stat label="Paid this year" value={formatBirr(acc.paidTotal)} /><Stat label="Billed for the year" value={formatBirr(acc.annualTotal)} />
      </div>
      <Card><CardHeader title="Fees this year" action={canCollect && acc.dueNow > 0 ? <Button size="sm" asChild><Link href={`/fees/collect?student=${id}`}>Collect payment</Link></Button> : undefined} />
        {acc.rows.length === 0 ? <Empty title="No fees set up" description="Set the fee structure for this grade in Settings → Fees, then edit and save the student." /> :
          <Table><THead><TR><TH>Item</TH><TH>Due</TH><TH className="text-right">Amount</TH><TH className="text-right">Paid</TH><TH>Status</TH></TR></THead>
            <TBody>{acc.rows.map(r => <TR key={r.id}><TD>{r.description}</TD><TD className="whitespace-nowrap text-muted-foreground">{formatEth(r.dueDate, 'short')}</TD><TD className="text-right tabular-nums">{formatBirr(r.amount)}</TD><TD className="text-right tabular-nums">{formatBirr(r.paid)}</TD><TD><Badge tone={CHARGE_TONE[r.status]}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</Badge></TD></TR>)}</TBody></Table>}
      </Card>
      <Card><CardHeader title="Payments" />
        {pays.length === 0 ? <Empty title="No payments yet" /> :
          <Table><THead><TR><TH>Receipt</TH><TH>Date</TH><TH>Method</TH><TH>Reference</TH><TH className="text-right">Amount</TH><TH /></TR></THead>
            <TBody>{pays.map(p => <TR key={p.id} className={p.voidedAt ? 'opacity-50' : ''}><TD className="font-mono text-xs">{p.receiptNo}</TD><TD>{formatEth(p.paidOn, 'short')}</TD><TD>{METHOD_LABEL[p.method]}</TD><TD className="font-mono text-xs">{p.reference || '—'}</TD><TD className="text-right tabular-nums font-medium">{formatBirr(p.amount)}{p.voidedAt && <Badge tone="danger" className="ml-2">Void</Badge>}</TD><TD className="text-right"><Button variant="ghost" size="sm" asChild><Link prefetch={false} href={`/print/receipt/${p.id}`} target="_blank">Receipt</Link></Button></TD></TR>)}</TBody></Table>}
      </Card>
    </div>
  );
}

async function CardTab({ id, year }: { id: string; year: { ecYear: number; endsOn: string } }) {
  const [st] = await cardStudents({ ids: [id] }); const s = await getSettings();
  if (!st) return <Card><Empty title="Only active students get ID cards" /></Card>;
  return (
    <Card><CardHeader title="Student ID card" description="Standard CR80 size. The QR code opens a verification page; the barcode works with USB scanners." action={<div className="flex gap-2"><Button size="sm" variant="outline" asChild><Link href={`/print/id-cards?ids=${id}&then=png`}><Download />PNG</Link></Button><Button size="sm" asChild><Link href={`/print/id-cards?ids=${id}&then=print`}><Printer />Print</Link></Button></div>} />
      <CardContent className="grid gap-4 bg-sidebar p-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-6 sm:p-5"><FitWidth className="sm:w-auto"><IdCardFront s={s} st={st} year={year} /></FitWidth><FitWidth className="sm:w-auto"><IdCardBack s={s} st={st} year={year} /></FitWidth></CardContent></Card>
  );
}
