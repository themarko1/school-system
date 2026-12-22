'use client';
import { unwrap } from '@/lib/safe';
import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useUnsavedWarning } from '@/components/forms/use-unsaved';
import { cn, letterGrade } from '@/lib/utils';
import { saveMarksAction } from './actions';

type Comp = { id: number; label: string; maxScore: number };
type Row = { id: string; name: string; studentNo: string; scores: (number | null)[] };

export function MarksGrid({ sectionId, subjectId, term, comps, rows, passMark, readOnly }: { readOnly?: boolean; sectionId: number; subjectId: number; term: 1 | 2; comps: Comp[]; rows: Row[]; passMark: number }) {
  const [vals, setVals] = useState<string[][]>(() => rows.map(r => r.scores.map(v => (v === null ? '' : String(v)))));
  const [dirty, setDirty] = useState(false); const [pending, start] = useTransition();
  useUnsavedWarning(dirty);
  const bad = (v: string, i: number) => v !== '' && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > comps[i].maxScore);
  const totals = useMemo(() => vals.map(r => r.some(v => v !== '') ? Math.round(r.reduce((a, v) => a + (Number(v) || 0), 0) * 10) / 10 : null), [vals]);
  const done = totals.filter((t): t is number => t !== null);
  const anyBad = vals.some(r => r.some((v, i) => bad(v, i)));
  return (
    <>
      <div className="flex flex-wrap gap-2 border-b p-3 text-sm">
        {done.length > 0 ? <><Badge>Class average {(done.reduce((a, b) => a + b, 0) / done.length).toFixed(1)}</Badge><Badge>Highest {Math.max(...done)}</Badge><Badge>Lowest {Math.min(...done)}</Badge><Badge tone="success">{done.filter(t => t >= passMark).length} of {done.length} passing</Badge></> : <span className="text-muted-foreground">No marks entered yet</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b"><th className="h-10 px-3 text-left text-xs font-medium text-muted-foreground">Student</th>{comps.map(c => <th key={c.id} className="px-1 text-center text-xs font-medium text-muted-foreground">{c.label}<div className="font-normal">/{c.maxScore}</div></th>)}<th className="px-3 text-center text-xs font-medium text-muted-foreground">Total</th><th className="px-3 text-center text-xs font-medium text-muted-foreground">Grade</th></tr></thead>
          <tbody>{rows.map((r, ri) => (
            <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-3 py-1.5"><div className="font-medium whitespace-nowrap">{r.name}</div><div className="text-xs text-muted-foreground">{r.studentNo}</div></td>
              {comps.map((c, ci) => (
                <td key={c.id} className="px-1 py-1.5 text-center">
                  <input disabled={readOnly} inputMode="decimal" value={vals[ri][ci]} aria-label={`${r.name} ${c.label}`} data-r={ri} data-c={ci}
                    className={cn('disabled:opacity-60 h-8 w-14 rounded-md border bg-background text-center tabular-nums outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/20', bad(vals[ri][ci], ci) && 'border-danger bg-red-50')}
                    onFocus={e => e.target.select()}
                    onChange={e => { const v = e.target.value.replace(',', '.'); setVals(p => p.map((row, i) => i === ri ? row.map((x, j) => j === ci ? v : x) : row)); setDirty(true); }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = document.querySelector<HTMLInputElement>(`input[data-r="${ri + (e.key === 'ArrowUp' ? -1 : 1)}"][data-c="${ci}"]`); n?.focus(); } }} />
                </td>
              ))}
              <td className="px-3 text-center font-semibold tabular-nums">{totals[ri] ?? '—'}</td>
              <td className="px-3 text-center"><Badge tone={totals[ri] === null ? 'neutral' : totals[ri]! >= passMark ? 'success' : 'danger'}>{letterGrade(totals[ri])}</Badge></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-3 border-t bg-sidebar px-4 py-3">
        <span className="mr-auto text-xs text-muted-foreground">Enter / ↓ moves down the column. Leave a box empty if the assessment has not happened yet.</span>
        {anyBad && <span className="text-sm text-danger">Fix the red boxes</span>}{dirty && !anyBad && <span className="text-sm text-amber-700">Unsaved changes</span>}
        <Button disabled={pending || !dirty || anyBad || readOnly} onClick={() => start(async () => {
          try { await unwrap(saveMarksAction({ sectionId, subjectId, term, rows: rows.map((r, i) => ({ studentId: r.id, scores: vals[i].map(v => (v === '' ? null : Number(v))) })) })); toast.success('Marks saved'); setDirty(false); }
          catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save'); }
        })}>{pending ? 'Saving…' : 'Save marks'}</Button>
      </div>
    </>
  );
}
