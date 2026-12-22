'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Card, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { penaltyRow, planPayment, type ChargeLite } from '@/lib/fee-math';
import { unwrap } from '@/lib/safe';
import { formatBirr, cn, toCents } from '@/lib/utils';
import { collectAction } from '../actions';

type Row = { id: string; description: string; dueLabel: string; outstanding: number; status: string };

export function CollectForm({ studentId, rows, charges, today, penaltyPct, isAdmin }: { studentId: string; rows: Row[]; charges: ChargeLite[]; today: string; penaltyPct: number; isAdmin: boolean }) {
  // a billed penalty whose tuition is still owed is collected together with that tuition, so it is not listed on its own
  const byId = useMemo(() => new Map(charges.map(c => [c.id, c])), [charges]);
  const attached = useMemo(() => new Set(charges.filter(c => c.kind === 'TUITION' && !c.voided && c.paid < c.amount).map(c => penaltyRow(charges, c)?.id).filter(Boolean)), [charges]);
  const open = rows.filter(r => !attached.has(r.id));
  const [sel, setSel] = useState<Set<string>>(() => new Set(open.filter(r => r.status === 'overdue' || r.status === 'due').map(r => r.id)));
  const [method, setMethod] = useState('CASH'); const [ref, setRef] = useState(''); const [note, setNote] = useState(''); const [waive, setWaive] = useState(false);
  const [received, setReceived] = useState<string | null>(null); // null = the full total
  const [pending, start] = useTransition(); const router = useRouter();
  const base = { charges, selected: sel, today, penaltyPct, waive };
  const full = planPayment({ ...base, amount: null }).fullTotal;
  const amount = received === null ? full : toCents(received || 0);
  const badAmount = !Number.isFinite(amount) || amount <= 0 || amount > full;
  const plan = planPayment({ ...base, amount: badAmount ? 0 : amount });
  const payFor = (id: string) => plan.lines.find(l => l.chargeId === id)?.pay ?? 0;
  const lateFee = (id: string) => { const c = byId.get(id); if (c?.kind !== 'TUITION') return 0; return planPayment({ ...base, selected: [id], amount: null }).fullTotal - (c.amount - c.paid); };
  const anyPenalty = [...sel].some(id => { const c = byId.get(id); return c && (c.kind === 'PENALTY' || planPayment({ ...base, waive: false, selected: [id], amount: null }).fullTotal > c.amount - c.paid); });
  const toggle = (id: string) => { setReceived(null); setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };

  const submit = (sameReferenceOk: boolean) => start(async () => {
    // opened now, while the click still counts as the user's, so the browser does not block the receipt
    const receipt = window.open('', '_blank');
    try {
      const r = await unwrap(collectAction({ studentId, chargeIds: [...sel], amount, expectedTotal: full, method, reference: ref, note, waivePenalty: waive, sameReferenceOk }));
      if (r.usedOn) {
        receipt?.close();
        if (confirm(`Reference ${ref} was already used on receipt ${r.usedOn}.\n\nContinue only if one transfer really covers both payments.`)) submit(true);
        return;
      }
      toast.success(`Payment recorded · ${r.receiptNo}`);
      if (receipt) receipt.location.href = `/print/receipt/${r.id}`;
      setSel(new Set()); setRef(''); setNote(''); setReceived(null); router.refresh();
    } catch (e) { receipt?.close(); toast.error(e instanceof Error ? e.message : 'Could not record payment'); }
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Card><CardHeader title="Select what is being paid" description="Overdue and due items are pre-selected. You can also take payment in advance." />
        {open.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nothing outstanding.</p> : (
          <div className="divide-y">{open.map(r => { const late = lateFee(r.id), pay = payFor(r.id); return (
            <label key={r.id} className={cn('flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/40 sm:px-5', sel.has(r.id) && 'bg-brand-soft/50')}>
              <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 shrink-0 accent-[var(--color-brand)]" />
              <div className="min-w-0 flex-1"><div className="text-sm font-medium">{r.description}</div><div className="text-xs text-muted-foreground">Due {r.dueLabel}{late > 0 ? ` · + ${formatBirr(late, { decimals: late % 100 !== 0 })} late penalty` : ''}</div>
                {sel.has(r.id) && !badAmount && pay < r.outstanding && <div className="text-xs text-amber-700">{pay ? `Part paid: ${formatBirr(pay)}` : 'Not covered by this amount'}</div>}</div>
              <Badge tone={r.status === 'overdue' ? 'danger' : r.status === 'due' || r.status === 'partial' ? 'warning' : 'neutral'}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</Badge>
              <span className="w-20 text-right text-sm tabular-nums sm:w-24">{formatBirr(r.outstanding)}</span>
            </label>
          ); })}</div>
        )}
      </Card>
      <Card className="self-start"><CardHeader title="Payment" />
        <div className="grid gap-4 p-5">
          <div className="flex items-baseline justify-between"><span className="font-medium">Selected total</span><span className="text-2xl font-semibold tabular-nums">{formatBirr(full, { decimals: full % 100 !== 0 })}</span></div>
          <Field label="Amount received (ETB)" hint="Lower it for a part payment; the oldest items are paid first" error={received !== null && badAmount && full > 0 ? `Enter an amount up to ${formatBirr(full, { decimals: true })}` : undefined}>
            <Input inputMode="decimal" value={received ?? (full ? String(full / 100) : '')} onChange={e => setReceived(e.target.value.replace(/[^\d.]/g, ''))} className="tabular-nums" /></Field>
          <Field label="Method"><Select value={method} onChange={e => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="TELEBIRR">telebirr</option><option value="CBE_BIRR">CBE Birr</option><option value="BANK">Bank deposit / transfer</option></Select></Field>
          {method !== 'CASH' && <Field label="Transaction / slip reference" hint="Required, so the payment can be matched to the bank or telebirr statement"><Input value={ref} onChange={e => setRef(e.target.value)} className="font-mono" /></Field>}
          <Field label="Note (optional)"><Input value={note} onChange={e => setNote(e.target.value)} /></Field>
          {isAdmin && anyPenalty && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={waive} onChange={e => { setWaive(e.target.checked); setReceived(null); }} className="size-4" />Waive late penalty</label>}
          <Button disabled={pending || badAmount || (method !== 'CASH' && ref.trim().length < 4)} onClick={() => submit(false)}>{pending ? 'Recording…' : `Record ${formatBirr(badAmount ? 0 : amount, { decimals: amount % 100 !== 0 })} & print receipt`}</Button>
        </div>
      </Card>
    </div>
  );
}
