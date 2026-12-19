'use client';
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
        <Button disabled={pending || total !== 100} onClick={() => start(async () => { try { await saveComponentsAction(yearId, rows); toast.success('Assessments saved'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}>Save</Button>
      </div>
    </div>
  );
}

export function YearButtons({ next, setCurrent }: { next?: number; setCurrent?: number }) {
  const [pending, start] = useTransition();
  if (setCurrent) return <Button size="sm" variant="outline" disabled={pending} onClick={() => confirm('Make this the current academic year? Students, fees and marks screens will switch to it.') && start(async () => { await setCurrentYearAction(setCurrent); toast.success('Current year changed'); })}>Make current</Button>;
  return <Button size="sm" variant="outline" disabled={pending} onClick={() => confirm(`Create academic year ${next} E.C.?`) && start(async () => { try { await createYearAction(next!); toast.success(`${next} E.C. created`); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}><Plus />Start {next} E.C.</Button>;
}
