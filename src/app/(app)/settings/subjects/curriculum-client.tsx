'use client';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { saveCurriculumAction } from '../actions';

type Item = { gradeLevelId: number; subjectId: number; stream: string };
export function CurriculumClient({ grades, subjects, current }: { grades: { id: number; name: string; code: string }[]; subjects: { id: number; name: string; nameAm: string }[]; current: Item[] }) {
  const [gid, setGid] = useState(grades[0]?.id); const [items, setItems] = useState(current); const [pending, start] = useTransition();
  const senior = ['G11', 'G12'].includes(grades.find(g => g.id === gid)?.code ?? '');
  const mine = items.filter(i => i.gradeLevelId === gid);
  const state = (sid: number) => mine.filter(i => i.subjectId === sid).map(i => i.stream);
  const setSubject = (sid: number, val: string) => {
    const rest = items.filter(i => !(i.gradeLevelId === gid && i.subjectId === sid));
    const add: Item[] = val === 'off' ? [] : val === 'both' ? [{ gradeLevelId: gid, subjectId: sid, stream: '' }] : [{ gradeLevelId: gid, subjectId: sid, stream: val }];
    setItems([...rest, ...add]);
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b p-3">{grades.map(g => <button key={g.id} onClick={() => setGid(g.id)} className={`rounded-md px-2.5 py-1 text-sm ${g.id === gid ? 'bg-foreground text-white' : 'hover:bg-muted'}`}>{g.name}</button>)}</div>
      <div className="grid gap-x-6 sm:grid-cols-2">{subjects.map(s => { const st = state(s.id); const on = st.length > 0; return (
        <div key={s.id} className="flex items-center justify-between gap-3 border-b px-5 py-2.5 text-sm">
          <span>{s.name} <span className="text-muted-foreground">{s.nameAm}</span></span>
          {senior ? <Select className="h-8 w-36 text-xs" value={!on ? 'off' : st.includes('') ? 'both' : st[0]} onChange={e => setSubject(s.id, e.target.value)}><option value="off">Not taught</option><option value="both">Both streams</option><option value="Natural">Natural only</option><option value="Social">Social only</option></Select>
            : <input type="checkbox" checked={on} onChange={e => setSubject(s.id, e.target.checked ? 'both' : 'off')} className="size-4 accent-[var(--color-brand)]" />}
        </div>); })}</div>
      <div className="flex justify-end border-t bg-sidebar px-5 py-3"><Button disabled={pending} onClick={() => start(async () => { try { await unwrap(saveCurriculumAction(gid, mine.map(m => ({ subjectId: m.subjectId, stream: m.stream })))); toast.success('Subjects saved'); } catch (e) { toast.error((e as Error).message); } })}>Save {grades.find(g => g.id === gid)?.name}</Button></div>
    </div>
  );
}
