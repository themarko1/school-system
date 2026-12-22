'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { unwrap } from '@/lib/safe';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { searchStudentsAction } from './search-action';

export function StudentSearch() {
  const [q, setQ] = useState(''); const [res, setRes] = useState<{ id: string; name: string; no: string; cls: string }[]>([]); const router = useRouter();
  useEffect(() => { if (q.trim().length < 2) { setRes([]); return; } let live = true; const t = setTimeout(() => unwrap(searchStudentsAction(q)).then(r => { if (live) setRes(r); }).catch(e => toast.error((e as Error).message)), 250); return () => { live = false; clearTimeout(t); }; }, [q]);
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
      <Input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find student by name, number or guardian phone" className="pl-8" />
      {res.length > 0 && (
        <div className="absolute inset-x-0 top-11 z-20 overflow-hidden rounded-lg border bg-background shadow-md">
          {res.map(r => <button key={r.id} onClick={() => { setQ(''); setRes([]); router.push(`/fees/collect?student=${r.id}`); }} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted"><span><span className="font-medium">{r.name}</span><span className="block text-xs text-muted-foreground">{r.no}</span></span><span className="text-xs text-muted-foreground">{r.cls}</span></button>)}
        </div>
      )}
    </div>
  );
}
