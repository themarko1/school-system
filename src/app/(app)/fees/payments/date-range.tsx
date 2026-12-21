'use client';
import { Input } from '@/components/ui/input';
import { useQueryUpdater } from '@/components/auto-submit';

export function DateRange({ from, to, max }: { from: string; to: string; max: string }) {
  const { set } = useQueryUpdater();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
      <Input type="date" value={from} max={to} onChange={e => e.target.value && set({ from: e.target.value })} className="w-[min(10rem,calc(50vw-3.5rem))] min-w-0" aria-label="From" />
      <span className="text-muted-foreground">to</span>
      <Input type="date" value={to} min={from} max={max} onChange={e => e.target.value && set({ to: e.target.value })} className="w-[min(10rem,calc(50vw-3.5rem))] min-w-0" aria-label="To" />
    </div>
  );
}
