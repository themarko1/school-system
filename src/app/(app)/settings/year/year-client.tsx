'use client';
import { plural } from '@/lib/utils';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createYearAction, saveComponentsAction, setCurrentYearAction } from '../actions';

export function ComponentsEditor({ yearId, initial }: { yearId: number; initial: { id?: number; label: string; maxScore: number }[] }) {
  const [rows, setRows] = useState(initial); const [pending, start] = useTransition();
  const total = rows.reduce((a, r) => a + (Number(r.maxScore) || 0), 0);
  return (
    <div>
      <div className="grid gap-2 p-5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input value={r.label} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} className="max-w-xs" aria-label="Assessment name" />
            <Input type="number" min={1} max={100} value={r.maxScore} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, maxScore: Number(e.target.value) } : x))} className="w-24" aria-label="Out of" />
            <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setRows([...rows, { label: '', maxScore: 5 }])}><Plus />Add assessment</Button>
      </div>
      <div className="flex items-center justify-end gap-3 border-t bg-sidebar px-5 py-3">
        <span className={`mr-auto text-sm ${total === 100 ? 'text-green-700' : 'text-danger'}`}>Total {total} / 100</span>
        <Button disabled={pending || total !== 100} onClick={() => start(async () => { try { await unwrap(saveComponentsAction(yearId, rows)); toast.success('Assessments saved'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}>Save</Button>
      </div>
    </div>
  );
}

export function YearButtons({ next, setCurrent, label, preview }: { next?: number; setCurrent?: number; label?: string; preview?: { placed: number; unplaced: number; graduating: number } }) {
  const [pending, start] = useTransition();
  if (setCurrent) {
    const p = preview ?? { placed: 0, unplaced: 0, graduating: 0 };
    const text = [`Make ${label} the current academic year?`, '', `${plural(p.placed, 'student')} will be moved to a ${label} class and billed for the year.`, p.graduating ? `${plural(p.graduating, 'student')} will graduate.` : '', p.unplaced ? `WARNING: ${plural(p.unplaced, 'active student')} without a class in ${label}. Use Year-end promotion first, or they will be left without one.` : ''].filter((l, i) => l || i === 1).join('\n');
    return <Button size="sm" variant="outline" disabled={pending} onClick={() => confirm(text) && start(async () => { try { await unwrap(setCurrentYearAction(setCurrent)); toast.success('Current year changed'); } catch (e) { toast.error((e as Error).message); } })}>{pending ? 'Switching…' : 'Make current'}</Button>;
  }
  return <Button size="sm" variant="outline" disabled={pending} onClick={() => confirm(`Create academic year ${next} E.C.?`) && start(async () => { try { await unwrap(createYearAction(next!)); toast.success(`${next} E.C. created`); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}><Plus />Start {next} E.C.</Button>;
}
