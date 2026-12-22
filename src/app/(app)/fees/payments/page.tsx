import { dayParam } from '@/lib/params';
import Link from 'next/link';
import { and, desc, eq, gte, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { Download } from 'lucide-react';
import { db } from '@/db';
import { payments, students, users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS, can } from '@/lib/permissions';
import { METHOD_LABEL } from '@/lib/fees';
import { formatEth, toEth, toISO, todayISO } from '@/lib/ethiopian';
import { formatBirr } from '@/lib/utils';
import { PageHeader, Empty } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { FilterSelect } from '@/components/auto-submit';
import { DateRange } from './date-range';
import { VoidButton } from './void-button';

export const metadata = { title: 'Payments' };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; method?: string }> }) {
  const user = await requireUser(ACCESS.fees);
  const sp = await searchParams; const today = todayISO(); const e = toEth(today);
  const from = dayParam(sp.from) ?? toISO(e.year, e.month, 1), to = dayParam(sp.to) ?? today;
  const w: SQL[] = [gte(payments.paidOn, from), lte(payments.paidOn, to)];
  if (sp.method && Object.hasOwn(METHOD_LABEL, sp.method)) w.push(eq(payments.method, sp.method as 'CASH'));
  const rows = await db.select({ p: payments, f: students.firstName, fa: students.fatherName, no: students.studentNo, sid: students.id, cashier: users.name }).from(payments)
    .innerJoin(students, eq(students.id, payments.studentId)).leftJoin(users, eq(users.id, payments.receivedBy)).where(and(...w)).orderBy(desc(payments.createdAt)).limit(500);
  const [tot] = await db.select({ n: sql<number>`count(*)::int`, t: sql<number>`coalesce(sum(${payments.amount}),0)::bigint` }).from(payments).where(and(...w, isNull(payments.voidedAt)));
  const qs = new URLSearchParams({ from, to, ...(sp.method ? { method: sp.method } : {}) }).toString();
  return (
    <>
      <PageHeader title="Payments" description={`${tot.n} payments · ${formatBirr(Number(tot.t))} between ${formatEth(from)} and ${formatEth(to)}`} back={{ href: '/fees', label: 'Fees' }}
        actions={<Button variant="outline" asChild><a href={`/fees/payments/export?${qs}`}><Download />Export CSV</a></Button>} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b p-3"><DateRange from={from} to={to} max={today} /><FilterSelect param="method" placeholder="All methods" options={Object.entries(METHOD_LABEL).map(([v, l]) => ({ value: v, label: l }))} /></div>
        {rows.length === 0 ? <Empty title="No payments in this period" /> : (
          <Table><THead><TR><TH>Receipt</TH><TH>Date (E.C.)</TH><TH>Student</TH><TH>Method</TH><TH>Reference</TH><TH>Received by</TH><TH className="text-right">Amount</TH><TH /></TR></THead>
            <TBody>{rows.map(r => (
              <TR key={r.p.id} className={r.p.voidedAt ? 'opacity-55' : ''}>
                <TD className="font-mono text-xs">{r.p.receiptNo}</TD><TD className="whitespace-nowrap">{formatEth(r.p.paidOn, 'short')}</TD>
                <TD><Link href={`/students/${r.sid}?tab=fees`} className="hover:underline">{r.f} {r.fa}</Link><div className="text-xs text-muted-foreground">{r.no}</div></TD>
                <TD>{METHOD_LABEL[r.p.method]}</TD><TD className="font-mono text-xs">{r.p.reference || '—'}</TD><TD className="text-sm">{r.cashier ?? '—'}</TD>
                <TD className="text-right font-medium tabular-nums">{formatBirr(r.p.amount)}{r.p.voidedAt && <Badge tone="danger" className="ml-2" title={r.p.voidReason ?? ''}>Void</Badge>}</TD>
                <TD className="whitespace-nowrap text-right"><Button variant="ghost" size="sm" asChild><Link prefetch={false} href={`/print/receipt/${r.p.id}`} target="_blank">Receipt</Link></Button>{can(user.role, 'feesVoid') && !r.p.voidedAt && <VoidButton id={r.p.id} receiptNo={r.p.receiptNo} />}</TD>
              </TR>
            ))}</TBody></Table>
        )}
      </Card>
    </>
  );
}
