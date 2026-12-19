'use client';
import { useActionState, startTransition, type FormEvent } from 'react';

/** Like useActionState, but submits via onSubmit so React does not clear the form (keeps input after validation errors). */
export function useFormAction<S>(action: (state: S, payload: FormData) => Promise<S>, initial?: S) {
  const [state, run, pending] = useActionState<S, FormData>(action as (s: Awaited<S>, p: FormData) => Promise<S>, initial as Awaited<S>);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return [state, onSubmit, pending] as const;
}
