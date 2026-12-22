'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { plural } from '@/lib/utils';
import { unwrap } from '@/lib/safe';
import { savePlacementsAction } from '../actions';

type Target = number | 'GRADUATE' | null;
type Row = { id: string; name: string; no: string; average: number | null; failed: number; label: string; tone: Tone; saved: Target; suggested: Target };
const parse = (v: string): Target => (v === '' ? null : v === 'GRADUATE' ? v : Number(v));

export function PromotionTable({ sectionId, nextYearId, label, nextYear, rows, targets, canGraduate }: { sectionId: number; nextYearId: number; label: string; nextYear: number; rows: Row[]; targets: { id: number; label: string }[]; canGraduate: boolean }) {
  const [pick, setPick] = useState<Record<string, Target>>(() => Object.fromEntries(rows.map(r => [r.id, r.saved])));
  const [pending, start] = useTransition(); const router = useRouter();
  const dirty = rows.some(r => pick[r.id] !== r.saved); const undecided = rows.filter(r => pick[r.id] === null).length;
  const options = <><option value="">Not decided</option>{targets.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}{canGraduate && <option value="GRADUATE">Graduates</option>}</>;
  return (
    <Card><CardHeader title={label} description={`Choose each student’s class for ${nextYear} E.C. Students stay in this year’s classes until you make ${nextYear} the current year.`}
      action={<Button variant="outline" size="sm" onClick={() => setPick(p => Object.fromEntries(rows.map(r => [r.id, p[r.id] ?? r.suggested])))}>Fill from results</Button>} />
      <Table><THead><TR><TH>Student</TH><TH className="text-right">Year average</TH><TH className="text-right">Failed</TH><TH>Result</TH><TH>Class in {nextYear}</TH></TR></THead>
        <TBody>{rows.map(r => (
          <TR key={r.id}><TD><div className="whitespace-nowrap font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.no}</div></TD><TD className="text-right tabular-nums">{r.average?.toFixed(2) ?? '—'}</TD><TD className="text-right tabular-nums">{r.average === null ? '—' : r.failed}</TD><TD><Badge tone={r.tone}>{r.label}</Badge></TD>
            <TD><Select className="h-8 w-auto min-w-40 text-sm" aria-label={`Next class for ${r.name}`} value={String(pick[r.id] ?? '')} onChange={e => { const v = parse(e.target.value); setPick(p => ({ ...p, [r.id]: v })); }}>{options}</Select></TD></TR>
        ))}</TBody></Table>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t bg-sidebar px-4 py-3">
        <span className="mr-auto text-sm text-muted-foreground">{undecided ? `${undecided} not decided` : 'Everyone is placed'}</span>{dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
        <Button disabled={pending || !dirty} onClick={() => start(async () => { try { const n = await unwrap(savePlacementsAction(sectionId, nextYearId, rows.map(r => ({ studentId: r.id, target: pick[r.id] })))); toast.success(`Saved for ${plural(n, 'student')}`); router.refresh(); } catch (e) { toast.error((e as Error).message); } })}>{pending ? 'Saving…' : 'Save placements'}</Button>
      </div>
    </Card>
  );
}
