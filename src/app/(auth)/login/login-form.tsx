'use client';

import { useFormAction } from '@/components/forms/use-form-action';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { loginAction } from './actions';

export function LoginForm() {
  const [state, action, pending] = useFormAction(loginAction);
  return (
    <form onSubmit={action} className="grid gap-4">
      <Field label="Username or phone"><Input name="username" autoComplete="username" required autoFocus /></Field>
      <Field label="Password"><PasswordInput name="password" autoComplete="current-password" required /></Field>
      {state?.error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  );
}
