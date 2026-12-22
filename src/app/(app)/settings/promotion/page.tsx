import Link from 'next/link';
import { and, eq, gt, asc } from 'drizzle-orm';
import { db } from '@/db';
import { academicYears, enrollments, gradeLevels } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { listSections } from '@/lib/academics';
import { promotionSheet } from '@/lib/enrollment';
import { promotion } from '@/lib/grading';
import { getCurrentYear, getSettings } from '@/lib/school';
import { sectionsWithCounts } from '@/lib/queries';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Empty } from '@/components/page-header';
import { ConfirmButton } from '@/components/confirm-button';
import { copySectionsAction } from '../actions';
import { PromotionTable } from './promotion-table';

export const metadata = { title: 'Year-end promotion' };

export default async function PromotionPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireUser(ACCESS.settings);
  const sp = await searchParams; const [year, s] = await Promise.all([getCurrentYear(), getSettings()]); if (!year) return null;
  const [next] = await db.select().from(academicYears).where(gt(academicYears.ecYear, year.ecYear)).orderBy(asc(academicYears.ecYear)).limit(1);
  if (!next) return <Card><Empty title={`Create the ${year.ecYear + 1} E.C. academic year first`} description="It copies this year’s classes, assessments and fees. Then come back here to place every student." action={<Button asChild><Link href="/settings/year">Academic year</Link></Button>} /></Card>;
  const [secs, targets, grades, placed] = await Promise.all([sectionsWithCounts(), listSections(next.id), db.select().from(gradeLevels).orderBy(asc(gradeLevels.sortOrder)),
    db.select({ sectionId: enrollments.sectionId, outcome: enrollments.outcome }).from(enrollments).where(and(eq(enrollments.academicYearId, year.id)))]);
  if (!targets.length) return <Card><Empty title={`${next.ecYear} E.C. has no classes yet`} description="Copy this year’s classes to start; you can change them after the switch." action={<ConfirmButton done="Classes copied" action={copySectionsAction.bind(null, next.id)}>Copy classes</ConfirmButton>} /></Card>;
  const done = new Map<number, number>(); placed.forEach(p => { if (['PROMOTED', 'REPEATED', 'GRADUATED'].includes(p.outcome)) done.set(p.sectionId, (done.get(p.sectionId) ?? 0) + 1); });
  const active = secs.filter(x => x.count > 0); const id = active.some(x => x.id === Number(sp.section)) ? Number(sp.section) : active[0]?.id;
  if (!id) return <Card><Empty title="No students in this year’s classes" /></Card>;
  const sheet = await promotionSheet(id, next.id); const sec = sheet.section; const idx = grades.findIndex(g => g.id === sec.gradeLevelId); const nextGrade = grades[idx + 1];
  const match = (gradeId?: number) => { const c = targets.filter(x => x.gradeLevelId === gradeId); return (c.find(x => x.name === sec.name && x.stream === sec.stream) ?? c.find(x => sec.stream && x.stream === sec.stream) ?? (c.every(x => !x.stream) ? c[0] : undefined))?.id ?? null; };
  const up = nextGrade ? match(nextGrade.id) : ('GRADUATE' as const), stay = match(sec.gradeLevelId);
  const rows = sheet.rows.map(r => { const d = promotion(r.average, r.failed, s.passMark, s.maxFailedSubjects); return { id: r.studentId, name: r.name, no: r.studentNo, average: r.average, failed: r.failed, label: d.label, tone: d.tone, saved: r.planned, suggested: d.label === 'Promoted' ? up : d.label === 'Not promoted' ? stay : null }; });
  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
      <Card className="self-start"><CardHeader title="Classes" description={`${year.ecYear} → ${next.ecYear} E.C.`} />
        <div className="flex gap-1 overflow-x-auto p-2 lg:grid">{active.map(x => { const n = done.get(x.id) ?? 0; return (
          <Link key={x.id} href={`/settings/promotion?section=${x.id}`} className={`flex shrink-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted ${x.id === id ? 'bg-muted font-medium' : ''}`}><span>{x.label}</span><span className={`text-xs tabular-nums ${n >= x.count ? 'text-green-700' : 'text-muted-foreground'}`}>{n}/{x.count}</span></Link>); })}</div>
      </Card>
      <PromotionTable key={id} sectionId={id} nextYearId={next.id} label={sec.label} nextYear={next.ecYear} rows={rows} canGraduate={!nextGrade}
        targets={targets.filter(t => t.sortOrder >= sec.sortOrder && t.sortOrder <= (nextGrade?.sortOrder ?? sec.sortOrder)).map(t => ({ id: t.id, label: t.label }))} />
    </div>
  );
}
