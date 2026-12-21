'use client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { Select } from '@/components/ui/input';
import { saveAssignmentAction } from '../actions';

export function AssignSelect({ sectionId, subjectId, value, teachers }: { sectionId: number; subjectId: number; value: string; teachers: { id: string; name: string; load: number }[] }) {
  const [pending, start] = useTransition();
  return (
    <Select className="h-8 w-full max-w-64 text-sm sm:w-64" defaultValue={value} disabled={pending} onChange={e => { const v = e.target.value; start(async () => { await saveAssignmentAction(sectionId, subjectId, v); toast.success('Saved'); }); }}>
      <option value="">Not assigned</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.load} classes)</option>)}
    </Select>
  );
}
