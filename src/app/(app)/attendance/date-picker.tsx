'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useQueryUpdater } from '@/components/auto-submit';
import { addDays } from '@/lib/ethiopian';

export function DatePicker({ value, max }: { value: string; max: string }) {
  const { set } = useQueryUpdater();
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => set({ date: addDays(value, -1) })}><ChevronLeft /></Button>
      <Input type="date" value={value} max={max} onChange={e => e.target.value && set({ date: e.target.value })} className="w-40" />
      <Button variant="outline" size="icon" aria-label="Next day" disabled={value >= max} onClick={() => set({ date: addDays(value, 1) })}><ChevronRight /></Button>
    </div>
  );
}
