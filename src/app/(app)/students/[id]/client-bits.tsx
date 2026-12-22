'use client';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { parentAccessAction, setStatusAction } from '../actions';

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <Select className="h-8 w-auto text-xs" defaultValue={status} disabled={pending}
      onChange={e => { const v = e.target.value; if (!confirm(`Change status to ${v.toLowerCase()}? Unpaid future fees will be cancelled for non-active students.`)) { e.target.value = status; return; } start(async () => { try { await unwrap(setStatusAction(id, v)); toast.success('Status updated'); } catch (err) { e.target.value = status; toast.error((err as Error).message); } }); }}>
      <option value="ACTIVE">Active</option><option value="TRANSFERRED">Transferred</option><option value="WITHDRAWN">Withdrawn</option><option value="GRADUATED">Graduated</option>
    </Select>
  );
}

export function ParentAccessButton({ guardianId, hasLogin }: { guardianId: string; hasLogin: boolean }) {
  const [pending, start] = useTransition(); const [creds, setCreds] = useState<{ username: string; password: string } | null>(null);
  return (
    <>
      <Button variant="outline" size="sm" disabled={pending} onClick={() => {
        if (hasLogin && !confirm('Reset the parent’s password? Their current password will stop working.')) return;
        start(async () => { try { setCreds(await unwrap(parentAccessAction(guardianId))); } catch (err) { toast.error((err as Error).message); } });
      }}><KeyRound />{hasLogin ? 'Reset parent password' : 'Create parent login'}</Button>
      <Dialog open={!!creds} onOpenChange={o => !o && setCreds(null)}>
        <DialogContent title="Parent portal login" description="Give these details to the parent. The password is shown only once; they will choose their own at first sign-in.">
          <div className="grid gap-2 rounded-lg border bg-sidebar p-4 font-mono text-sm"><div>Username: <b>{creds?.username}</b></div><div>Password: <b>{creds?.password}</b></div></div>
          <div className="flex justify-end"><Button onClick={() => setCreds(null)}>Done</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
