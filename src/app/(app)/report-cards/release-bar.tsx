'use client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { unwrap } from '@/lib/safe';
import { setReleaseAction } from './actions';

export function ReleaseBar({ sectionId, term, published, locked, canEdit }: { sectionId: number; term: 1 | 2; published: boolean; locked: boolean; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const run = (a: 'publish' | 'unpublish' | 'lock' | 'unlock', ok: string) => start(async () => { try { await unwrap(setReleaseAction(sectionId, term, a)); toast.success(ok); } catch (e) { toast.error((e as Error).message); } });
  return (
    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
      <Badge tone={published ? 'success' : 'neutral'}>{published ? 'Visible to parents' : 'Hidden from parents'}</Badge>{locked && <Badge tone="info">Marks locked</Badge>}
      {canEdit && <>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(locked ? 'unlock' : 'lock', locked ? 'Marks unlocked' : 'Marks locked')}>{locked ? <LockOpen /> : <Lock />}{locked ? 'Unlock marks' : 'Lock marks'}</Button>
        <Button size="sm" variant={published ? 'outline' : undefined} disabled={pending} onClick={() => { if (published || confirm(`Show semester ${term} results to the parents of this class? Marks will be locked.`)) run(published ? 'unpublish' : 'publish', published ? 'Hidden from parents' : 'Published to parents'); }}>{published ? <EyeOff /> : <Eye />}{published ? 'Hide' : 'Publish'}</Button>
      </>}
    </div>
  );
}
