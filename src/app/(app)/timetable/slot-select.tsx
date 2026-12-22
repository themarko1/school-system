'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Select } from '@/components/ui/input';
import { unwrap } from '@/lib/safe';
import { setSlotAction } from './actions';

export function SlotSelect({ sectionId, day, periodId, value, subjects, label }: { sectionId: number; day: number; periodId: number; value: number; label: string; subjects: { id: number; name: string }[] }) {
  const [v, setV] = useState(value); const [pending, start] = useTransition();
  return <Select aria-label={label} className="h-8 px-2 text-xs" value={v} disabled={pending} onChange={e => { const next = Number(e.target.value), old = v; setV(next); start(async () => { try { await unwrap(setSlotAction(sectionId, day, periodId, next)); } catch (err) { setV(old); toast.error((err as Error).message); } }); }}>
    <option value={0}>—</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>;
}
