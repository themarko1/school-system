'use client';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { useUnsavedWarning } from '@/components/forms/use-unsaved';
import { cn } from '@/lib/utils';
import { saveAttendanceAction } from './actions';

type S = 'P' | 'L' | 'A' | 'E' | '';
type Row = { id: string; name: string; studentNo: string; photoV: number; status: S; source: string | null; arrivedAt: string | null; phone: string };
const LABEL = { P: 'Present', L: 'Late', A: 'Absent', E: 'Permission' } as const;
const ON = { P: 'bg-green-600 border-green-600 text-white', L: 'bg-amber-500 border-amber-500 text-white', A: 'bg-red-600 border-red-600 text-white', E: 'bg-sky-600 border-sky-600 text-white' };

export function Register({ sectionId, date, rows, readOnly }: { sectionId: number; date: string; rows: Row[]; readOnly?: boolean }) {
  const [state, setState] = useState<Record<string, S>>(() => Object.fromEntries(rows.map(r => [r.id, r.status])));
  const [dirty, setDirty] = useState(false); const [pending, start] = useTransition();
  useUnsavedWarning(dirty);
  const set = (id: string, v: S) => { setState(s => ({ ...s, [id]: s[id] === v ? '' : v })); setDirty(true); };
  const c = { P: 0, L: 0, A: 0, E: 0, '': 0 } as Record<S, number>; Object.values(state).forEach(v => c[v]++);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <Badge tone="success">{c.P} present</Badge><Badge tone="warning">{c.L} late</Badge><Badge tone="danger">{c.A} absent</Badge><Badge tone="info">{c.E} permission</Badge>{c[''] > 0 && <Badge>{c['']} not marked</Badge>}
        {!readOnly && <Button variant="outline" size="sm" className="ml-auto" onClick={() => { setState(s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v || 'P'])) as Record<string, S>); setDirty(true); }}><Check />Mark the rest present</Button>}
      </div>
      <Table>
        <THead><TR><TH className="w-10">#</TH><TH>Student</TH><TH>Gate</TH><TH>Status</TH><TH className="hidden md:table-cell">Guardian phone</TH></TR></THead>
        <TBody>{rows.map((r, i) => (
          <TR key={r.id}>
            <TD className="text-muted-foreground">{i + 1}</TD>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <TD><div className="flex items-center gap-3"><img src={`/api/photos/${r.id}?v=${r.photoV}`} alt="" className="size-8 rounded-full object-cover" /><div><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.studentNo}</div></div></div></TD>
            <TD className="text-xs text-muted-foreground">{r.arrivedAt ? `In ${r.arrivedAt}` : '—'}</TD>
            <TD><div className="flex gap-1">{(['P', 'L', 'A', 'E'] as const).map(v => (
              <button key={v} type="button" disabled={readOnly} title={LABEL[v]} onClick={() => set(r.id, v)}
                className={cn('h-8 w-9 rounded-md border text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:cursor-default', state[r.id] === v && ON[v])}>{v}</button>
            ))}</div></TD>
            <TD className="hidden text-xs text-muted-foreground md:table-cell">{r.phone}</TD>
          </TR>
        ))}</TBody>
      </Table>
      {!readOnly && (
        <div className="flex items-center justify-end gap-3 border-t bg-sidebar px-4 py-3">
          {dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
          <Button disabled={pending || !dirty} onClick={() => start(async () => {
            try { const r = await unwrap(saveAttendanceAction(sectionId, date, Object.entries(state).map(([studentId, status]) => ({ studentId, status })))); toast.success(`Register saved (${r.saved} students)`); setDirty(false); }
            catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save'); }
          })}>{pending ? 'Saving…' : 'Save register'}</Button>
        </div>
      )}
    </>
  );
}
