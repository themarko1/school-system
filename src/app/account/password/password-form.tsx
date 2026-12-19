'use client';

import { useFormAction } from '@/components/forms/use-form-action';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { changePasswordAction } from './actions';

export function PasswordForm() {
  const [state, action, pending] = useFormAction(changePasswordAction);
  return (
    <form onSubmit={action} className="grid gap-4">
      <Field label="Current password"><PasswordInput name="current" autoComplete="current-password" required /></Field>
      <Field label="New password"><PasswordInput name="next" autoComplete="new-password" required minLength={8} /></Field>
      <Field label="Repeat new password"><PasswordInput name="confirm" autoComplete="new-password" required minLength={8} /></Field>
      {state?.error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save password'}</Button>
    </form>
  );
}
