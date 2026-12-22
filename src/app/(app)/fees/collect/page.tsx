import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, sections, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear, getSettings } from '@/lib/school';
import { studentAccount } from '@/lib/fees';
import { formatEth, todayISO } from '@/lib/ethiopian';
import { formatBirr, fullName } from '@/lib/utils';
import { PageHeader, Empty } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CollectForm } from './collect-form';
import { StudentSearch } from './student-search';

export const metadata = { title: 'Collect payment' };

export default async function CollectPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const user = await requireUser(ACCESS.fees);
  const sp = await searchParams; const [year, settings] = await Promise.all([getCurrentYear(), getSettings()]);
  const id = sp.student && /^[0-9a-f-]{36}$/i.test(sp.student) ? sp.student : null;
  const [st] = id ? await db.select({ s: students, grade: gradeLevels.name, sec: sections.name }).from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(eq(students.id, id)) : [];
  const acc = st && year ? await studentAccount(st.s.id, year.id) : null;
  return (
    <>
      <PageHeader title="Collect payment" description="Record tuition, registration and bus payments, then print the receipt." back={{ href: '/fees', label: 'Fees' }} />
      <div className="mb-5"><StudentSearch /></div>
      {!st || !acc ? <Card><Empty title="Choose a student" description="Search above, or open a student and press Collect fee." /></Card> : (
        <>
          <Card className="mb-5 flex flex-wrap items-center gap-4 p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${st.s.id}?v=${st.s.photoUpdatedAt?.getTime() ?? 0}`} alt="" className="h-14 w-11 rounded-md border object-cover" />
            <div className="flex-1"><Link href={`/students/${st.s.id}?tab=fees`} className="font-semibold hover:underline">{fullName(st.s)}</Link><div className="text-sm text-muted-foreground">{st.s.studentNo} · {st.grade ? `${st.grade} ${st.sec}` : 'No class'}{st.s.discountPct ? ` · ${st.s.discountPct}% ${st.s.discountReason}` : ''}</div></div>
            <div className="text-right"><div className="text-xs text-muted-foreground">Due now</div><div className="text-xl font-semibold tabular-nums">{formatBirr(acc.dueNow)}</div>{acc.overdueCount > 0 && <Badge tone="danger">{acc.overdueCount} overdue</Badge>}</div>
          </Card>
          <CollectForm key={st.s.id + acc.charges.map(c => c.paid).join()} studentId={st.s.id} isAdmin={user.role === 'ADMIN'} today={todayISO()} penaltyPct={settings.penaltyPct}
            charges={acc.charges.map(({ id, academicYearId, kind, month, amount, paid, dueDate, voided, waived }) => ({ id, academicYearId, kind, month, amount, paid, dueDate, voided, waived }))}
            rows={acc.rows.filter(r => r.outstanding > 0).map(r => ({ id: r.id, description: r.description, dueLabel: formatEth(r.dueDate), outstanding: r.outstanding, status: r.status }))} />
        </>
      )}
    </>
  );
}
