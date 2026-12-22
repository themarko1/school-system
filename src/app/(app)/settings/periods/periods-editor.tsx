'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { unwrap } from '@/lib/safe';
import { savePeriodsAction } from '../actions';

type P = { id?: number; label: string; startsAt: string; endsAt: string; isBreak: boolean };
const STANDARD: P[] = [['Period 1', '08:30', '09:15'], ['Period 2', '09:15', '10:00'], ['Break', '10:00', '10:20'], ['Period 3', '10:20', '11:05'], ['Period 4', '11:05', '11:50'], ['Lunch', '11:50', '13:00'], ['Period 5', '13:00', '13:45'], ['Period 6', '13:45', '14:30'], ['Period 7', '14:30', '15:15']].map(([label, startsAt, endsAt]) => ({ label, startsAt, endsAt, isBreak: !label.startsWith('Period') }));

export function PeriodsEditor({ initial }: { initial: P[] }) {
  const [rows, setRows] = useState<P[]>(initial); const [pending, start] = useTransition(); const router = useRouter();
  const set = (i: number, patch: Partial<P>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <>
      <div className="grid gap-3 p-5">
        {rows.length === 0 && <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">No periods yet.<Button variant="outline" size="sm" onClick={() => setRows(STANDARD)}>Start with 7 periods of 45 minutes</Button></div>}
        {rows.map((r, i) => (
          <div key={r.id ?? `n${i}`} className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-0 sm:border-0 sm:pb-0">
            <Input className="w-full sm:w-44" aria-label="Name" value={r.label} onChange={e => set(i, { label: e.target.value })} />
            <Input className="w-28" type="time" aria-label="Starts" value={r.startsAt} onChange={e => set(i, { startsAt: e.target.value })} /><span className="text-muted-foreground">to</span><Input className="w-28" type="time" aria-label="Ends" value={r.endsAt} onChange={e => set(i, { endsAt: e.target.value })} />
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="size-4" checked={r.isBreak} onChange={e => set(i, { isBreak: e.target.checked })} />Break</label>
            <Button variant="ghost" size="icon" aria-label={`Remove ${r.label}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => { const last = rows.at(-1)?.endsAt ?? '08:30'; const [h, m] = last.split(':').map(Number); const e = Math.min(h * 60 + m + 45, 1439); setRows([...rows, { label: `Period ${rows.filter(r => !r.isBreak).length + 1}`, startsAt: last, endsAt: `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`, isBreak: false }]); }}><Plus />Add period</Button>
      </div>
      <div className="flex justify-end border-t bg-sidebar px-5 py-3"><Button disabled={pending} onClick={() => { const lost = initial.filter(p => !rows.some(r => r.id === p.id)); if (lost.length && !confirm(`Remove ${lost.map(p => p.label).join(', ')}? Lessons placed there are removed from every timetable.`)) return; start(async () => { try { await unwrap(savePeriodsAction(rows)); toast.success('Periods saved'); router.refresh(); } catch (e) { toast.error((e as Error).message); } }); }}>{pending ? 'Saving…' : 'Save'}</Button></div>
    </>
  );
}
