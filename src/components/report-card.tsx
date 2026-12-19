import { formatEth, todayISO } from '@/lib/ethiopian';
import { letterGrade } from '@/lib/utils';
import { promotion, type yearResults } from '@/lib/results';
import type { Settings } from '@/lib/school';

type YR = Awaited<ReturnType<typeof yearResults>>;

export function ReportCard({ s, data, studentId, ecYear, attendance, showYear, homeroom, nextGrade }: {
  s: Settings; data: YR; studentId: string; ecYear: number; attendance: { t1: number; t2: number }; showYear: boolean; homeroom: string; nextGrade?: string;
}) {
  const r1 = data.term1.rows.find(r => r.studentId === studentId)!, r2 = data.term2.rows.find(r => r.studentId === studentId)!, ry = data.rows.find(r => r.studentId === studentId)!;
  const decision = showYear ? promotion(ry.average, ry.failed, s.passMark, s.maxFailedSubjects) : null;
  const cell = 'border border-zinc-300 px-2 py-1';
  return (
    <div className="mx-auto w-[190mm] bg-white p-[10mm] text-[11.5px] text-zinc-900 [break-after:page] print:p-0">
      <div className="flex items-center gap-3 border-b-2 pb-3" style={{ borderColor: 'var(--color-brand)' }}>
        <div className="flex-1"><div className="text-lg font-semibold">{s.name}</div>{s.nameAm && <div>{s.nameAm}</div>}<div className="text-zinc-500">{s.address}{s.phone ? ` · ${s.phone}` : ''}</div></div>
        <div className="text-right"><div className="text-sm font-semibold">STUDENT REPORT CARD</div><div>የተማሪ ውጤት መግለጫ</div><div className="text-zinc-500">Academic year {ecYear} E.C.</div></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-x-6 gap-y-1">
        <div><b>Name:</b> {r1.name}</div><div><b>Student no.:</b> {r1.studentNo}</div><div><b>Class:</b> {data.section.label}</div>
        <div><b>Sex:</b> {r1.sex}</div><div><b>Homeroom teacher:</b> {homeroom || '—'}</div><div><b>Students in class:</b> {data.rows.length}</div>
      </div>
      <table className="mt-4 w-full border-collapse text-center">
        <thead className="bg-zinc-50"><tr><th className={`${cell} text-left`} rowSpan={2}>Subject / የትምህርት ዓይነት</th><th className={cell} colSpan={2}>Semester 1</th><th className={cell} colSpan={2}>Semester 2</th><th className={cell} rowSpan={2}>Average</th></tr>
          <tr><th className={cell}>Mark</th><th className={cell}>Grade</th><th className={cell}>Mark</th><th className={cell}>Grade</th></tr></thead>
        <tbody>
          {data.subjects.map(sub => { const a = r1.perSubject[sub.id], b = showYear ? r2.perSubject[sub.id] : null, y = showYear ? ry.perSubject[sub.id] : null; return (
            <tr key={sub.id}><td className={`${cell} text-left`}>{sub.name}{sub.nameAm && <span className="text-zinc-500"> / {sub.nameAm}</span>}</td>
              <td className={cell}>{a ?? ''}</td><td className={cell}>{a !== null ? letterGrade(a) : ''}</td><td className={cell}>{b ?? ''}</td><td className={cell}>{b !== null ? letterGrade(b) : ''}</td><td className={`${cell} font-semibold`}>{y ?? ''}</td></tr>); })}
          <Row label="Total / ድምር" a={r1.total || ''} b={showYear ? r2.total || '' : ''} y={showYear ? ry.total || '' : ''} cell={cell} />
          <Row label="Average / አማካይ" a={r1.average?.toFixed(2) ?? ''} b={showYear ? r2.average?.toFixed(2) ?? '' : ''} y={showYear ? ry.average?.toFixed(2) ?? '' : ''} cell={cell} />
          <Row label="Rank / ደረጃ" a={r1.rank ? `${r1.rank} / ${data.term1.ranked}` : ''} b={showYear && r2.rank ? `${r2.rank} / ${data.term2.ranked}` : ''} y={showYear && ry.rank ? String(ry.rank) : ''} cell={cell} />
          <Row label="Conduct / ሥነ ምግባር" a={r1.conduct} b={showYear ? r2.conduct : ''} y="" cell={cell} />
          <Row label="Days absent / የቀሩበት ቀን" a={String(attendance.t1)} b={showYear ? String(attendance.t2) : ''} y="" cell={cell} />
        </tbody>
      </table>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded border border-zinc-300 p-3"><b>Promotion decision / የማለፍ ውሳኔ</b><div className="mt-1">{decision ? <>{decision.label}{decision.label === 'Promoted' && nextGrade ? ` to ${nextGrade}` : ''}</> : 'Decided at the end of the year.'}</div></div>
        <div className="rounded border border-zinc-300 p-3"><b>Teacher's comment</b><div className="mt-6 border-b border-dotted border-zinc-400" /></div>
      </div>
      <p className="mt-3 text-[10px] text-zinc-500">Grades: A 90–100 · B 80–89 · C 60–79 · D 50–59 · F below 50. Pass mark {s.passMark}. Conduct: A excellent, B very good, C good, D needs improvement.</p>
      <div className="mt-10 grid grid-cols-3 gap-8 text-center text-[10.5px]">{['Homeroom teacher', `Director${s.directorName ? ` — ${s.directorName}` : ''}`, 'Parent / guardian'].map(l => <div key={l}><div className="mb-1 border-t border-zinc-500" />{l}</div>)}</div>
      <p className="mt-6 text-right text-[10px] text-zinc-500">Issued {formatEth(todayISO())} E.C.</p>
    </div>
  );
}
function Row({ label, a, b, y, cell }: { label: string; a: string | number; b: string | number; y: string | number; cell: string }) {
  return <tr className="font-semibold"><td className={`${cell} bg-zinc-50 text-left`}>{label}</td><td className={cell} colSpan={2}>{a}</td><td className={cell} colSpan={2}>{b}</td><td className={cell}>{y}</td></tr>;
}
