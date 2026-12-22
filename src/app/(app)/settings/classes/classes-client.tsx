'use client';
import { unwrap } from '@/lib/safe';
import { useEffect, useState, useTransition } from 'react';
import { useFormAction } from '@/components/forms/use-form-action';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { bulkSectionsAction, deleteSectionAction, saveSectionAction } from '../actions';

type Sec = { id: number; gradeLevelId: number; gradeName: string; name: string; stream: string; room: string; capacity: number; homeroomTeacherId: string | null; homeroomName: string | null; count: number };
type G = { id: number; name: string; code: string };

function SectionDialog({ open, onClose, sec, grades, teachers }: { open: boolean; onClose: () => void; sec?: Sec; grades: G[]; teachers: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction(saveSectionAction);
  useEffect(() => { if (state?.ok) { toast.success('Class saved'); onClose(); } }, [state, onClose]);
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent title={sec ? `Edit ${sec.gradeName} ${sec.name}` : 'Add class'}>
        <form onSubmit={action} className="grid gap-4">
          {sec && <input type="hidden" name="id" value={sec.id} />}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Grade"><Select name="gradeLevelId" defaultValue={sec?.gradeLevelId ?? ''} required><option value="">Select</option>{grades.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
            <Field label="Section"><Input name="name" defaultValue={sec?.name ?? ''} placeholder="A" maxLength={4} required /></Field>
            <Field label="Stream" hint="Grades 11–12 only"><Select name="stream" defaultValue={sec?.stream ?? ''}><option value="">None</option><option>Natural</option><option>Social</option></Select></Field>
            <Field label="Room"><Input name="room" defaultValue={sec?.room ?? ''} /></Field>
            <Field label="Capacity"><Input name="capacity" type="number" min={1} defaultValue={sec?.capacity ?? 40} /></Field>
            <Field label="Homeroom teacher"><Select name="homeroom" defaultValue={sec?.homeroomTeacherId ?? ''}><option value="">None</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
          </div>
          {state?.error && <p className="text-sm text-danger">{state.error}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ClassesClient({ sections, grades, teachers }: { sections: Sec[]; grades: G[]; teachers: { id: string; name: string }[] }) {
  const [edit, setEdit] = useState<Sec | 'new' | null>(null); const [bulk, setBulk] = useState(false);
  const [counts, setCounts] = useState<Record<number, number>>(() => Object.fromEntries(grades.map(g => [g.id, sections.filter(s => s.gradeLevelId === g.id).length || 1])));
  const [pending, start] = useTransition();
  return (
    <>
      <div className="flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={() => setEdit('new')}><Plus />Add class</Button>
        <Button size="sm" variant="outline" onClick={() => setBulk(true)}><Wand2 />Create sections quickly</Button>
        {teachers.length === 0 && <span className="self-center text-xs text-muted-foreground">Add teachers in Users to assign homeroom teachers.</span>}
      </div>
      {sections.length > 0 && (
        <Table><THead><TR><TH>Class</TH><TH>Stream</TH><TH>Room</TH><TH>Homeroom teacher</TH><TH className="text-right">Students</TH><TH /></TR></THead>
          <TBody>{sections.map(s => (
            <TR key={s.id}><TD className="font-medium">{s.gradeName} {s.name}</TD><TD>{s.stream || '—'}</TD><TD>{s.room || '—'}</TD><TD>{s.homeroomName ?? <span className="text-muted-foreground">Not set</span>}</TD>
              <TD className="text-right tabular-nums">{s.count} / {s.capacity}</TD>
              <TD className="text-right"><Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEdit(s)}><Pencil /></Button>
                <Button variant="ghost" size="icon" aria-label="Delete" disabled={pending} onClick={() => confirm(`Delete ${s.gradeName} ${s.name}?`) && start(async () => { try { await unwrap(deleteSectionAction(s.id)); toast.success('Deleted'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}><Trash2 /></Button></TD></TR>
          ))}</TBody></Table>
      )}
      {edit && <SectionDialog open onClose={() => setEdit(null)} sec={edit === 'new' ? undefined : edit} grades={grades} teachers={teachers} />}
      <Dialog open={bulk} onOpenChange={setBulk}>
        <DialogContent wide title="Create sections quickly" description="How many sections does each grade have? Sections are named A, B, C… Existing ones are kept; set 0 to skip a grade.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{grades.map(g => (
            <label key={g.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">{g.name}<Input type="number" min={0} max={10} value={counts[g.id] ?? 0} onChange={e => setCounts({ ...counts, [g.id]: Number(e.target.value) })} className="h-8 w-16" /></label>
          ))}</div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setBulk(false)}>Cancel</Button>
            <Button disabled={pending} onClick={() => start(async () => { try { const n = await unwrap(bulkSectionsAction(counts)); toast.success(`${n} sections created`); setBulk(false); } catch (e) { toast.error((e as Error).message); } })}>Create sections</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
