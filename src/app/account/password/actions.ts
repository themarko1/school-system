'use server';
import bcrypt from 'bcryptjs';
import { and, eq, ne } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { db } from '@/db';
import { sessions, users } from '@/db/schema';
import { getCurrentUser, hashPassword, passwordProblem } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { homeFor } from '@/lib/permissions';

export async function changePasswordAction(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const u = await getCurrentUser(); if (!u) redirect('/login');
  const current = String(form.get('current') ?? ''), next = String(form.get('next') ?? ''), confirm = String(form.get('confirm') ?? '');
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, u.id));
  if (!(await bcrypt.compare(current, row.hash))) return { error: 'Current password is wrong.' };
  const p = passwordProblem(next); if (p) return { error: p };
  if (next !== confirm) return { error: 'The new passwords do not match.' };
  if (next === current) return { error: 'Choose a password different from the current one.' };
  await db.update(users).set({ passwordHash: await hashPassword(next), mustChangePassword: false }).where(eq(users.id, u.id));
  const token = (await cookies()).get('sms_session')?.value ?? '';
  await db.delete(sessions).where(and(eq(sessions.userId, u.id), ne(sessions.id, createHash('sha256').update(token).digest('hex'))));
  await audit(u.id, 'user.password_changed', 'user', u.id);
  redirect(homeFor(u.role));
}
