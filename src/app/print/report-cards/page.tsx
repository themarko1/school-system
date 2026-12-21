import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getSettings } from '@/lib/school';
import { teacherScope } from '@/lib/academics';
import { reportData } from '@/lib/report-data';
import { ReportCard } from '@/components/report-card';
import { PrintToolbar } from '../toolbar';
import { FitWidth } from '@/components/fit-width';

export const metadata = { title: 'Report cards' };

export default async function PrintReportCards({ searchParams }: { searchParams: Promise<{ section?: string; student?: string; term?: string }> }) {
  const user = await requireUser(ACCESS.reportCards);
  const sp = await searchParams; const sectionId = Number(sp.section); if (!sectionId) notFound();
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); if (![...sc.homeroom, ...sc.teaching.map(t => t.sectionId)].includes(sectionId)) notFound(); }
  const s = await getSettings(); const r = await reportData(sectionId, s.passMark); if (!r) notFound();
  const rows = sp.student ? r.data.rows.filter(x => x.studentId === sp.student) : r.data.rows;
  return (
    <>
      <PrintToolbar title={`Report cards · ${r.section.label} · ${sp.term === 'year' ? 'Full year' : 'Semester ' + (sp.term ?? 1)}`} />
      <div className="px-3 py-4 sm:py-8 print:p-0"><FitWidth>
        {rows.map(x => <div key={x.studentId} className="mb-8 shadow-sm print:mb-0 print:shadow-none"><ReportCard s={s} data={r.data} studentId={x.studentId} ecYear={r.year.ecYear} attendance={r.absMap.get(x.studentId) ?? { t1: 0, t2: 0 }} showYear={sp.term === 'year' || sp.term === '2'} homeroom={r.homeroom} nextGrade={r.nextGrade} /></div>)}
      </FitWidth></div>
    </>
  );
}
