'use client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { unwrap, type Result } from '@/lib/safe';

/** Runs a server action after an optional confirmation and reports the result. */
export function ConfirmButton({ action, ask, done, children, ...props }: Omit<React.ComponentProps<typeof Button>, 'onClick'> & { action: () => Promise<Result<unknown>>; ask?: string; done: string }) {
  const [pending, start] = useTransition();
  return <Button {...props} disabled={pending || props.disabled} onClick={() => { if (ask && !confirm(ask)) return; start(async () => { try { await unwrap(action()); toast.success(done); } catch (e) { toast.error((e as Error).message); } }); }}>{children}</Button>;
}

export function PrintButton() { return <Button variant="outline" onClick={() => window.print()}>Print</Button>; }
