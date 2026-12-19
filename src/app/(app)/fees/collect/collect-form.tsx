'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Card, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatBirr, cn } from '@/lib/utils';
import { collectAction } from '../actions';

type Row = { id: string; description: string; kind: string; month: number; dueDate: string; dueLabel: string; outstanding: number; status: string; penalty: number };

export function CollectForm({ studentId, rows, isAdmin }: { studentId: string; rows: Row[]; isAdmin: boolean }) {
  const open = rows.filter(r => r.outstanding > 0);
  const [sel, setSel] = useState<Set<string>>(() => new Set(open.filter(r => r.status === 'overdue' || r.status === 'due').map(r => r.id)));
  const [method, setMethod] = useState('CASH'); const [ref, setRef] = useState(''); const [note, setNote] = useState(''); const [waive, setWaive] = useState(false);
  const [pending, start] = useTransition(); const router = useRouter();
  const picked = open.filter(r => sel.has(r.id));
  const penalty = waive ? 0 : picked.reduce((a, r) => a + r.penalty, 0);
  const total = useMemo(() => picked.reduce((a, r) => a + r.outstanding, 0) + penalty, [picked, penalty]);
  const toggle = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Card><CardHeader title="Select what is being paid" description="Overdue and due items are pre-selected. You can also take payment in advance." />
        {open.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nothing outstanding for this year.</p> : (
          <div className="divide-y">{open.map(r => (
            <label key={r.id} className={cn('flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-muted/40', sel.has(r.id) && 'bg-brand-soft/50')}>
              <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-[var(--color-brand)]" />
              <div className="flex-1"><div className="text-sm font-medium">{r.description}</div><div className="text-xs text-muted-foreground">Due {r.dueLabel}{r.penalty > 0 && !waive ? ` · + ${formatBirr(r.penalty)} late penalty` : ''}</div></div>
              <Badge tone={r.status === 'overdue' ? 'danger' : r.status === 'due' || r.status === 'partial' ? 'warning' : 'neutral'}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</Badge>
              <span className="w-24 text-right text-sm tabular-nums">{formatBirr(r.outstanding)}</span>
            </label>
          ))}</div>
        )}
      </Card>
      <Card className="self-start"><CardHeader title="Payment" />
        <div className="grid gap-4 p-5">
          <div className="grid gap-1 text-sm">{picked.length === 0 ? <span className="text-muted-foreground">Nothing selected</span> : <><div className="flex justify-between"><span className="text-muted-foreground">{picked.length} item(s)</span><span className="tabular-nums">{formatBirr(total - penalty)}</span></div>{penalty > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Late penalty</span><span className="tabular-nums">{formatBirr(penalty)}</span></div>}</>}</div>
          <div className="flex items-baseline justify-between border-t pt-3"><span className="font-medium">Total</span><span className="text-2xl font-semibold tabular-nums">{formatBirr(total)}</span></div>
          <Field label="Method"><Select value={method} onChange={e => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="TELEBIRR">telebirr</option><option value="CBE_BIRR">CBE Birr</option><option value="BANK">Bank deposit / transfer</option></Select></Field>
          {method !== 'CASH' && <Field label="Transaction / slip reference" hint="Required, so the payment can be matched to the bank or telebirr statement"><Input value={ref} onChange={e => setRef(e.target.value)} className="font-mono" /></Field>}
          <Field label="Note (optional)"><Input value={note} onChange={e => setNote(e.target.value)} /></Field>
          {isAdmin && picked.some(r => r.penalty > 0) && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={waive} onChange={e => setWaive(e.target.checked)} className="size-4" />Waive late penalty</label>}
          <Button disabled={pending || total === 0 || (method !== 'CASH' && ref.trim().length < 4)} onClick={() => start(async () => {
            try { const r = await collectAction({ studentId, chargeIds: [...sel], method, reference: ref, note, waivePenalty: waive }); toast.success(`Payment recorded · ${r.receiptNo}`); window.open(`/print/receipt/${r.id}`, '_blank'); router.refresh(); setSel(new Set()); setRef(''); setNote(''); }
            catch (e) { toast.error(e instanceof Error ? e.message : 'Could not record payment'); }
          })}>{pending ? 'Recording…' : `Record ${formatBirr(total)} & print receipt`}</Button>
        </div>
      </Card>
    </div>
  );
}
