'use client';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { createUserAction, resetUserPasswordAction, updateUserAction } from './actions';

function Creds({ creds, onClose }: { creds: { username: string; password: string } | null; onClose: () => void }) {
  return (
    <Dialog open={!!creds} onOpenChange={o => !o && onClose()}>
      <DialogContent title="Sign-in details" description="Give these to the person. The temporary password is shown only once; they must choose their own at first sign-in.">
        <div className="grid gap-2 rounded-lg border bg-sidebar p-4 font-mono text-sm"><div>Username: <b>{creds?.username}</b></div><div>Password: <b>{creds?.password}</b></div></div>
        <div className="flex justify-end"><Button onClick={onClose}>Done</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export function NewUserButton() {
  const [open, setOpen] = useState(false); const [creds, setCreds] = useState<{ username: string; password: string } | null>(null); const [pending, start] = useTransition();
  const [f, setF] = useState({ name: '', username: '', phone: '', role: 'TEACHER' });
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus />Add staff user</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add staff user" description="Parents get their login from the student's page.">
          <div className="grid gap-4">
            <Field label="Full name"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4"><Field label="Username" hint="For signing in"><Input value={f.username} onChange={e => setF({ ...f, username: e.target.value })} autoCapitalize="none" /></Field>
              <Field label="Phone"><Input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} inputMode="tel" /></Field></div>
            <Field label="Role"><Select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="TEACHER">Teacher</option><option value="REGISTRAR">Registrar</option><option value="ACCOUNTANT">Finance</option><option value="GATE">Gate (scanner only)</option><option value="ADMIN">Administrator</option></Select></Field>
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={pending} onClick={() => start(async () => { try { const c = await unwrap(createUserAction(f)); setOpen(false); setCreds(c); setF({ name: '', username: '', phone: '', role: 'TEACHER' }); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}>{pending ? 'Creating…' : 'Create user'}</Button></div>
        </DialogContent>
      </Dialog>
      <Creds creds={creds} onClose={() => setCreds(null)} />
    </>
  );
}

export function UserRowActions({ id, role, active, isParent }: { id: string; role: string; active: boolean; isParent: boolean }) {
  const [pending, start] = useTransition(); const [creds, setCreds] = useState<{ username: string; password: string } | null>(null);
  const run = (fn: () => Promise<unknown>, ok: string) => start(async () => { try { await fn(); toast.success(ok); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } });
  return (
    <div className="flex items-center justify-end gap-1">
      {!isParent && <select defaultValue={role} disabled={pending} aria-label="Role" className="h-8 rounded-md border bg-background px-2 text-xs" onChange={e => run(() => unwrap(updateUserAction(id, { role: e.target.value })), 'Role updated')}>
        <option value="ADMIN">Administrator</option><option value="REGISTRAR">Registrar</option><option value="ACCOUNTANT">Finance</option><option value="TEACHER">Teacher</option><option value="GATE">Gate</option></select>}
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => { if (confirm('Reset this password? The person will be signed out everywhere.')) start(async () => { try { setCreds(await unwrap(resetUserPasswordAction(id))); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } }); }}>Reset password</Button>
      <Button variant="ghost" size="sm" disabled={pending} className={active ? 'text-danger' : ''} onClick={() => run(() => unwrap(updateUserAction(id, { active: !active })), active ? 'Account disabled' : 'Account enabled')}>{active ? 'Disable' : 'Enable'}</Button>
      <Creds creds={creds} onClose={() => setCreds(null)} />
    </div>
  );
}
