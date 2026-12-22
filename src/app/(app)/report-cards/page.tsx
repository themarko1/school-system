import Link from 'next/link';
import { Printer } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { ACCESS, can } from '@/lib/permissions';
import { release } from '@/lib/releases';
import { listSections, teacherScope } from '@/lib/academics';
import { getCurrentYear, getSettings, termOf } from '@/lib/school';
import { promotion, sectionResults, yearResults } from '@/lib/results';
import { todayISO } from '@/lib/ethiopian';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, Stat } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { FilterSelect } from '@/components/auto-submit';
import { ReleaseBar } from './release-bar';
import { ConductSelect } from './conduct';

export const metadata = { title: 'Report cards' };

export default async function ReportCardsPage({ searchParams }: { searchParams: Promise<{ section?: string; term?: string }> }) {
  const user = await requireUser(ACCESS.reportCards);
  const sp = await searchParams; const [year, s] = await Promise.all([getCurrentYear(), getSettings()]);
  let secs = await listSections(); let homeroom: number[] = [];
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); homeroom = sc.homeroom; const allowed = new Set([...sc.homeroom, ...sc.teaching.map(t => t.sectionId)]); secs = secs.filter(x => allowed.has(x.id)); }
  const sectionId = secs.some(x => x.id === Number(sp.section)) ? Number(sp.section) : secs[0]?.id;
  const termKey = sp.term === 'year' || sp.term === '1' || sp.term === '2' ? sp.term : String(year ? termOf(year, todayISO()) : 1);
  if (!sectionId) return <><PageHeader title="Report cards" /><Card><Empty title="No classes available" /></Card></>;
  const canConduct = user.role !== 'TEACHER' || homeroom.includes(sectionId);
  const isYear = termKey === 'year'; const term = (termKey === '2' ? 2 : 1) as 1 | 2;
  const res = isYear ? await yearResults(sectionId, s.passMark) : await sectionResults(sectionId, term, s.passMark);
  const rel = await release(sectionId, term);
  const rows = [...res.rows].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || a.name.localeCompare(b.name));
  const graded = rows.filter(r => r.average !== null);
  const avg = graded.length ? graded.reduce((a, r) => a + r.average!, 0) / graded.length : null;
  return (
    <>
      <PageHeader title="Report cards" description="Class mark list with totals, averages and ranks. Print report cards for one student or the whole class."
        actions={<>
          {!isYear && <Button variant="outline" asChild><Link prefetch={false} href={`/print/roster?section=${sectionId}&term=${term}`} target="_blank"><Printer />Print mark list</Link></Button>}
          <Button asChild><Link prefetch={false} href={`/print/report-cards?section=${sectionId}&term=${termKey}`} target="_blank"><Printer />Print all report cards</Link></Button>
        </>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <Stat label="Class average" value={avg !== null ? avg.toFixed(1) : '—'} /><Stat label="Students graded" value={`${graded.length} / ${rows.length}`} />
        <Stat label="Passing average" value={graded.filter(r => r.average! >= s.passMark).length} /><Stat label="Top of class" value={graded[0] ? graded[0].name.split(' ').slice(0, 2).join(' ') : '—'} sub={graded[0]?.average?.toFixed(2)} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <FilterSelect param="section" value={String(sectionId)} options={secs.map(x => ({ value: String(x.id), label: x.label }))} />
          <FilterSelect param="term" value={termKey} options={[{ value: '1', label: 'Semester 1' }, { value: '2', label: 'Semester 2' }, { value: 'year', label: 'Full year' }]} />
          {!isYear && <ReleaseBar sectionId={sectionId} term={term} published={rel.published} locked={rel.locked} canEdit={can(user.role, 'publishResults')} />}
        </div>
        {rows.length === 0 ? <Empty title="No students in this class" /> : (
          <Table>
            <THead><TR><TH className="w-14">Rank</TH><TH>Student</TH>{!isYear && res.subjects.map(x => <TH key={x.id} className="text-center" title={x.name}>{x.code}</TH>)}{isYear && <><TH className="text-center">Sem 1</TH><TH className="text-center">Sem 2</TH></>}<TH className="text-center">Total</TH><TH className="text-center">Average</TH><TH>{isYear ? 'Decision' : 'Conduct'}</TH><TH /></TR></THead>
            <TBody>{rows.map(r => (
              <TR key={r.studentId}>
                <TD className="font-semibold tabular-nums">{r.rank ?? '—'}</TD>
                <TD className="whitespace-nowrap"><Link prefetch={false} href={`/students/${r.studentId}?tab=results`} className="font-medium hover:underline">{r.name}</Link></TD>
                {!isYear && res.subjects.map(x => { const v = r.perSubject[x.id]; return <TD key={x.id} className={`text-center tabular-nums ${v !== null && v < s.passMark ? 'font-semibold text-danger' : ''}`}>{v ?? '—'}</TD>; })}
                {isYear && 'term1' in r && <><TD className="text-center tabular-nums">{(r as unknown as { term1: number | null }).term1?.toFixed(2) ?? '—'}</TD><TD className="text-center tabular-nums">{(r as unknown as { term2: number | null }).term2?.toFixed(2) ?? '—'}</TD></>}
                <TD className="text-center tabular-nums">{r.total || '—'}</TD>
                <TD className="text-center font-semibold tabular-nums">{r.average?.toFixed(2) ?? '—'}</TD>
                <TD>{isYear ? (() => { const d = promotion(r.average, r.failed, s.passMark, s.maxFailedSubjects); return <Badge tone={d.tone}>{d.label}</Badge>; })() : <ConductSelect studentId={r.studentId} term={term} value={r.conduct} disabled={!canConduct || rel.locked} />}</TD>
                <TD className="text-right"><Button variant="ghost" size="sm" asChild><Link prefetch={false} href={`/print/report-cards?section=${sectionId}&term=${termKey}&student=${r.studentId}`} target="_blank">Report card</Link></Button></TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
