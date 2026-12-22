import { idParam } from '@/lib/params';
import Link from 'next/link';
import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { Download, Plus, Wallet, Receipt, TriangleAlert, CalendarDays } from 'lucide-react';
import { db } from '@/db';
import { feeStructures, gradeLevels, guardians, payments, sections, studentGuardians, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear } from '@/lib/school';
import { balances, METHOD_LABEL } from '@/lib/fees';
import { listSections } from '@/lib/academics';
import { MONTHS, toEth, toISO, todayISO } from '@/lib/ethiopian';
import { formatBirr } from '@/lib/utils';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, CardHeader, Stat } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { FilterSelect } from '@/components/auto-submit';

export const metadata = { title: 'Fees' };

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireUser(ACCESS.fees);
  const sp = await searchParams; const year = await getCurrentYear(); const today = todayISO();
  if (!year) return <><PageHeader title="Fees" /><Card><Empty title="No academic year" /></Card></>;
  const e = toEth(today); const monthStart = toISO(e.year, e.month, 1);
  const sumPaid = async (from: string, to: string) => (await db.select({ t: sql<number>`coalesce(sum(${payments.amount}),0)::bigint` }).from(payments).where(and(gte(payments.paidOn, from), lte(payments.paidOn, to), isNull(payments.voidedAt))))[0].t;
  const [todayTotal, monthTotal, byMethod, feeCount, secs] = await Promise.all([
    sumPaid(today, today), sumPaid(monthStart, today),
    db.select({ m: payments.method, t: sql<number>`sum(${payments.amount})::bigint` }).from(payments).where(and(gte(payments.paidOn, monthStart), isNull(payments.voidedAt))).groupBy(payments.method),
    db.select({ n: sql<number>`count(*)::int` }).from(feeStructures).where(eq(feeStructures.academicYearId, year.id)),
    listSections(),
  ]);
  const bal = await balances();
  const owing = [...bal.entries()].filter(([, b]) => b.due > 0);
  const outstanding = owing.reduce((a, [, b]) => a + b.due, 0);
  const overdueIds = owing.filter(([, b]) => b.overdue > 0).sort((a, b) => b[1].due - a[1].due).map(([id]) => id);
  const sectionFilter = idParam(sp.section);
  const people = overdueIds.length ? await db.select({ id: students.id, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, no: students.studentNo, sectionId: students.sectionId, grade: gradeLevels.name, sec: sections.name, phone: guardians.phone })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(sql`${students.id} in ${overdueIds}`, eq(students.status, 'ACTIVE'), sectionFilter ? eq(students.sectionId, sectionFilter) : undefined)) : [];
  const ordered = people.sort((a, b) => bal.get(b.id)!.due - bal.get(a.id)!.due).slice(0, 200);
  return (
    <>
      <PageHeader title="Fees" description={`Academic year ${year.ecYear} E.C. · monthly tuition, Meskerem to Sene`}
        actions={<><Button variant="outline" asChild><a href="/fees/export"><Download />Overdue list</a></Button><Button variant="outline" asChild><Link href="/fees/payments"><Receipt />Payments</Link></Button><Button asChild><Link href="/fees/collect"><Plus />Collect payment</Link></Button></>} />
      {feeCount[0].n === 0 && <div className="mb-5 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><TriangleAlert className="size-4" />No fee structure for {year.ecYear} yet, so no fees are billed. <Link href="/settings/fees" className="font-medium underline">Set fees per grade</Link></div>}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Collected today" value={formatBirr(Number(todayTotal))} icon={<Wallet />} />
        <Stat label={`Collected in ${MONTHS[e.month - 1]}`} value={formatBirr(Number(monthTotal))} icon={<CalendarDays />} sub={byMethod.map(m => `${METHOD_LABEL[m.m]} ${formatBirr(Number(m.t))}`).join(' · ') || 'No payments yet'} />
        <Stat label="Outstanding now" value={formatBirr(outstanding)} sub={`${owing.length} students with a balance`} icon={<Receipt />} />
        <Stat label="Overdue accounts" value={overdueIds.length} sub="Past the due date" icon={<TriangleAlert />} tone="danger" />
      </div>
      <Card>
        <CardHeader title="Overdue accounts" description="Largest balances first" action={<FilterSelect param="section" placeholder="All classes" options={secs.map(s => ({ value: String(s.id), label: s.label }))} />} />
        {ordered.length === 0 ? <Empty title="No overdue accounts" description="Every family is up to date." /> : (
          <Table><THead><TR><TH>Student</TH><TH>Class</TH><TH>Guardian phone</TH><TH className="text-center">Overdue items</TH><TH className="text-right">Due now</TH><TH /></TR></THead>
            <TBody>{ordered.map(p => { const b = bal.get(p.id)!; return (
              <TR key={p.id}><TD><Link prefetch={false} href={`/students/${p.id}?tab=fees`} className="font-medium hover:underline">{p.f} {p.fa} {p.g}</Link><div className="text-xs text-muted-foreground">{p.no}</div></TD>
                <TD>{p.grade ? `${p.grade} ${p.sec}` : '—'}</TD><TD className="text-sm">{p.phone ?? '—'}</TD><TD className="text-center"><Badge tone="danger">{b.overdue}</Badge></TD>
                <TD className="text-right font-semibold tabular-nums">{formatBirr(b.due)}</TD><TD className="text-right"><Button size="sm" variant="outline" asChild><Link prefetch={false} href={`/fees/collect?student=${p.id}`}>Collect</Link></Button></TD></TR>); })}</TBody></Table>
        )}
      </Card>
    </>
  );
}
