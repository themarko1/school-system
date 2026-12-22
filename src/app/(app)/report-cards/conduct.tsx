'use client';
import { unwrap } from '@/lib/safe';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { setConductAction } from './actions';

export function ConductSelect({ studentId, term, value, disabled }: { studentId: string; term: 1 | 2; value: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <select defaultValue={value} disabled={disabled || pending} aria-label="Conduct" className="h-7 rounded-md border bg-background px-1.5 text-xs"
      onChange={e => { const v = e.target.value; start(async () => { try { await unwrap(setConductAction(studentId, term, v)); toast.success('Conduct saved'); } catch (er) { toast.error(er instanceof Error ? er.message : 'Could not save'); } }); }}>
      {['', 'A', 'B', 'C', 'D'].map(g => <option key={g} value={g}>{g || '—'}</option>)}
    </select>
  );
}
