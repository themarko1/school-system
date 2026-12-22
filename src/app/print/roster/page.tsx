import { idParam } from '@/lib/params';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getSettings } from '@/lib/school';
import { teacherScope } from '@/lib/academics';
import { sectionResults } from '@/lib/results';
import { PrintToolbar } from '../toolbar';
import { FitWidth } from '@/components/fit-width';

export const metadata = { title: 'Class roster' };

export default async function PrintRoster({ searchParams }: { searchParams: Promise<{ section?: string; term?: string }> }) {
  const user = await requireUser(ACCESS.reportCards);
  const sp = await searchParams; const sectionId = idParam(sp.section); const term = sp.term === '2' ? 2 : 1; if (!sectionId) notFound();
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); if (![...sc.homeroom, ...sc.teaching.map(t => t.sectionId)].includes(sectionId)) notFound(); }
  const s = await getSettings(); const r = await sectionResults(sectionId, term, s.passMark);
  const rows = [...r.rows].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  const c = 'border border-zinc-300 px-1.5 py-1';
  return (
    <>
      <style>{'@media print { @page { size: A4 landscape; margin: 8mm } }'}</style>
      <PrintToolbar title={`Mark list · ${r.section.label} · Semester ${term}`} />
      <div className="px-3 py-4 sm:py-8 print:p-0"><FitWidth><div className="w-fit bg-white p-8 text-[11px] shadow-sm print:m-0 print:p-0 print:shadow-none">
        <div className="mb-3 flex items-end justify-between"><div><div className="text-base font-semibold">{s.name}</div><div>Mark list — {r.section.label} — Semester {term}</div></div><div className="text-zinc-500">Pass mark {s.passMark}</div></div>
        <table className="border-collapse text-center">
          <thead className="bg-zinc-50"><tr><th className={c}>Rank</th><th className={`${c} text-left`}>Name</th><th className={c}>Sex</th>{r.subjects.map(x => <th key={x.id} className={c} title={x.name}>{x.code}</th>)}<th className={c}>Total</th><th className={c}>Average</th><th className={c}>Conduct</th></tr></thead>
          <tbody>{rows.map(x => <tr key={x.studentId}><td className={`${c} font-semibold`}>{x.rank ?? ''}</td><td className={`${c} whitespace-nowrap text-left`}>{x.name}</td><td className={c}>{x.sex}</td>
            {r.subjects.map(sub => { const v = x.perSubject[sub.id]; return <td key={sub.id} className={`${c} ${v !== null && v < s.passMark ? 'font-semibold text-red-700' : ''}`}>{v ?? ''}</td>; })}
            <td className={`${c} font-semibold`}>{x.total || ''}</td><td className={`${c} font-semibold`}>{x.average?.toFixed(2) ?? ''}</td><td className={c}>{x.conduct}</td></tr>)}</tbody>
        </table>
        <div className="mt-10 grid grid-cols-3 gap-10 text-center">{['Homeroom teacher', 'Unit leader', 'Director'].map(l => <div key={l}><div className="mb-1 border-t border-zinc-500" />{l}</div>)}</div>
      </div></FitWidth></div>
    </>
  );
}
