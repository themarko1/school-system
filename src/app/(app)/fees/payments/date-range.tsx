'use client';
import { Input } from '@/components/ui/input';
import { useQueryUpdater } from '@/components/auto-submit';

export function DateRange({ from, to, max }: { from: string; to: string; max: string }) {
  const { set } = useQueryUpdater();
  return (
    <div className="flex items-center gap-2 text-sm">
      <Input type="date" value={from} max={to} onChange={e => e.target.value && set({ from: e.target.value })} className="w-40" aria-label="From" />
      <span className="text-muted-foreground">to</span>
      <Input type="date" value={to} min={from} max={max} onChange={e => e.target.value && set({ to: e.target.value })} className="w-40" aria-label="To" />
    </div>
  );
}
