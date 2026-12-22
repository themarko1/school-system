/**
 * Next.js hides the message of any error thrown by a server action in production.
 * Actions therefore return a Result: expected problems (UserError) carry their message, anything else is logged and stays generic.
 */
export class UserError extends Error {}
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const isNextControl = (e: unknown) => typeof (e as { digest?: unknown })?.digest === 'string' && String((e as { digest: string }).digest).startsWith('NEXT_');

export async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn() }; }
  catch (e) {
    if (isNextControl(e)) throw e;
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error('[action]', e);
    return { ok: false, error: 'Something went wrong and nothing was saved. Please try again.' };
  }
}

/** Client side: the data, or an Error whose message is safe to show. */
export async function unwrap<T>(p: Promise<Result<T>>): Promise<T> {
  let r: Result<T>;
  try { r = await p; } catch { throw new Error('Could not reach the server. Check the connection and try again.'); }
  if (!r) throw new Error('Your session has expired. Please sign in again.');
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

/** The same protection for form actions, which report problems through their state. */
export async function attemptForm<S extends { error?: string } | undefined>(fn: () => Promise<S>): Promise<S | { error: string }> {
  const r = await attempt(fn);
  return r.ok ? r.data : { error: r.error };
}
