import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, desc, eq, gte } from 'drizzle-orm';
import { db } from '@/db';
import { attendance, gateScans, gradeLevels, payments, sections, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { parentCanSee } from '@/lib/access';
import { getCurrentYear, getSettings, termOf } from '@/lib/school';
import { sectionResults } from '@/lib/results';
import { studentAccount, METHOD_LABEL } from '@/lib/fees';
import { cardStudents } from '@/lib/card-data';
import { formatEth, todayISO } from '@/lib/ethiopian';
import { formatBirr, fullName, letterGrade, pct } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { Card, CardHeader, Stat } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { IdCardBack, IdCardFront } from '@/components/id-card';
import { FitWidth } from '@/components/fit-width';

export default async function Child({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(['PARENT']);
  const { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id) || !(await parentCanSee(user, id))) notFound();
  const [[row], year, s] = await Promise.all([db.select({ s: students, grade: gradeLevels.name, sec: sections.name }).from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(eq(students.id, id)), getCurrentYear(), getSettings()]);
  if (!row || !year) notFound();
  const today = todayISO(); const term = termOf(year, today);
  const [att, scans, acc, pays, [card]] = await Promise.all([
    db.select({ status: attendance.status }).from(attendance).where(and(eq(attendance.studentId, id), gte(attendance.date, year.startsOn))),
    db.select().from(gateScans).where(and(eq(gateScans.studentId, id), eq(gateScans.localDate, today))),
    studentAccount(id, year.id), db.select().from(payments).where(eq(payments.studentId, id)).orderBy(desc(payments.createdAt)).limit(10), cardStudents({ ids: [id] }),
  ]);
  const res = row.s.sectionId ? await sectionResults(row.s.sectionId, term as 1 | 2, s.passMark) : null; const me = res?.rows.find(r => r.studentId === id);
  const c = { P: 0, L: 0, A: 0, E: 0 }; att.forEach(a => c[a.status]++);
  const inScan = scans.find(x => x.direction === 'IN'), outScan = scans.find(x => x.direction === 'OUT');
  return (
    <>
      <PageHeader title={fullName(row.s)} description={`${row.grade ? `${row.grade} ${row.sec} · ` : ''}${row.s.studentNo}`} back={{ href: '/portal', label: 'My children' }} />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Today" value={inScan ? `Arrived ${inScan.localTime}` : 'Not scanned in'} sub={outScan ? `Left at ${outScan.localTime}` : formatEth(today)} />
        <Stat label="Attendance this year" value={`${pct(c.P + c.L, att.length)}%`} sub={`${c.A} days absent · ${c.L} late`} />
        <Stat label={`Semester ${term} average`} value={me?.average?.toFixed(1) ?? '—'} sub={me?.rank ? `Rank ${me.rank} of ${res!.ranked}` : 'Not graded yet'} />
        <Stat label="Fees due now" value={formatBirr(acc.dueNow)} sub={acc.overdueCount ? `${acc.overdueCount} overdue` : 'Up to date'} tone={acc.overdueCount ? 'danger' : 'brand'} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {res && <Card><CardHeader title={`Results · semester ${term}`} />
          <Table><THead><TR><TH>Subject</TH><TH className="text-right">Mark</TH><TH className="text-right">Grade</TH></TR></THead>
            <TBody>{res.subjects.map(sub => { const v = me?.perSubject[sub.id] ?? null; return <TR key={sub.id}><TD>{sub.name}</TD><TD className="text-right tabular-nums">{v ?? '—'}</TD><TD className="text-right"><Badge tone={v === null ? 'neutral' : v >= s.passMark ? 'success' : 'danger'}>{letterGrade(v)}</Badge></TD></TR>; })}</TBody></Table></Card>}
        <div className="grid content-start gap-5">
          {card && <Card><CardHeader title="Digital ID card" /><div className="grid gap-4 bg-sidebar p-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-5 sm:p-5"><FitWidth className="sm:w-auto"><IdCardFront s={s} st={card} year={year} /></FitWidth><FitWidth className="sm:w-auto"><IdCardBack s={s} st={card} year={year} /></FitWidth></div></Card>}
          <Card><CardHeader title="Fees" description={`Pay at the school office, by telebirr, CBE Birr or bank deposit. Due on day ${s.dueDay} of each month.`} />
            <Table><TBody>{acc.rows.filter(r => r.status !== 'upcoming').slice(-6).map(r => <TR key={r.id}><TD>{r.description}</TD><TD className="text-right tabular-nums">{formatBirr(r.amount)}</TD><TD className="text-right"><Badge tone={r.status === 'paid' ? 'success' : r.status === 'overdue' ? 'danger' : 'warning'}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</Badge></TD></TR>)}</TBody></Table>
            {pays.length > 0 && <div className="border-t p-4 text-sm"><div className="mb-2 font-medium">Receipts</div>{pays.filter(p => !p.voidedAt).map(p => <Link key={p.id} href={`/print/receipt/${p.id}`} target="_blank" className="flex justify-between py-1 hover:underline"><span>{p.receiptNo} · {formatEth(p.paidOn, 'short')} · {METHOD_LABEL[p.method]}</span><span className="tabular-nums">{formatBirr(p.amount)}</span></Link>)}</div>}
          </Card>
        </div>
      </div>
    </>
  );
}
