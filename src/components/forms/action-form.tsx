'use client';
import { useEffect, useRef } from 'react';
import { useFormAction } from '@/components/forms/use-form-action';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { ActionState } from '@/lib/form';

/** Wraps a server action form with toast feedback and a submit button. */
export function ActionForm({ action, children, submit = 'Save', className, footerClassName, clearAfter }: { /** Empties the form after a successful save, ready for the next entry. */ clearAfter?: boolean; action: (s: ActionState, f: FormData) => Promise<ActionState>; children: React.ReactNode; submit?: string; className?: string; footerClassName?: string }) {
  const [state, run, pending] = useFormAction(action);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (!state?.ok) return; toast.success(state.message ?? 'Saved'); if (clearAfter) form.current?.reset(); }, [state, clearAfter]);
  return (
    <form ref={form} onSubmit={run} className={className}>
      {children}
      <div className={footerClassName ?? 'flex items-center justify-end gap-3 border-t bg-sidebar px-5 py-3 rounded-b-lg'}>
        {state?.error && <p className="mr-auto text-sm text-danger" role="alert">{state.error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : submit}</Button>
      </div>
    </form>
  );
}
