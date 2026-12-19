'use client';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Search } from 'lucide-react';
import { Input, Select } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** URL-driven filters: changing a control updates the query string. */
export function useQueryUpdater() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const [pending, start] = useTransition();
  return {
    pending, sp,
    set(patch: Record<string, string | null>) {
      const q = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
      if (!('page' in patch)) q.delete('page');
      start(() => router.replace(`${path}${q.size ? '?' + q.toString() : ''}`, { scroll: false }));
    },
  };
}

export function FilterSelect({ param, options, placeholder, className, value }: { param: string; options: { value: string; label: string }[]; placeholder?: string; className?: string; value?: string }) {
  const { set, sp } = useQueryUpdater();
  return (
    <Select className={cn('w-auto min-w-36', className)} value={value ?? sp.get(param) ?? ''} onChange={e => set({ [param]: e.target.value })}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

export function SearchBox({ param = 'q', placeholder = 'Search…', className }: { param?: string; placeholder?: string; className?: string }) {
  const { set, sp, pending } = useQueryUpdater();
  const [v, setV] = useState(sp.get(param) ?? ''); const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <div className={cn('relative', className)}>
      <Search className={cn('pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground', pending && 'animate-pulse')} />
      <Input value={v} placeholder={placeholder} className="pl-8" onChange={e => { setV(e.target.value); clearTimeout(t.current); const val = e.target.value; t.current = setTimeout(() => set({ [param]: val }), 300); }} />
    </div>
  );
}
