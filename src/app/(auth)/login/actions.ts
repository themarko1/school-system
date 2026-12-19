'use server';
import { redirect } from 'next/navigation';
import { destroySession, login } from '@/lib/auth';
import { homeFor } from '@/lib/permissions';

export async function loginAction(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const username = String(form.get('username') ?? '').trim(), password = String(form.get('password') ?? '');
  if (!username || !password) return { error: 'Enter your username and password.' };
  const r = await login(username, password);
  if (!r.ok) return { error: r.error };
  redirect(homeFor(r.role));
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}
