'use server';
import { attempt, UserError } from '@/lib/safe';
import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { randomInt } from 'node:crypto';
import { db } from '@/db';
import { sessions, users, type Role } from '@/db/schema';
import { actionUser, hashPassword } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { audit } from '@/lib/audit';
import { normalizePhone } from '@/lib/utils';

const STAFF_ROLES: Role[] = ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER', 'GATE'];
const tempPassword = () => `${randomInt(1000, 9999)}-${randomInt(1000, 9999)}`;

export async function createUserAction(input: { name: string; username: string; phone: string; role: string }) {
  return attempt(async () => {
  const me = await actionUser(ACCESS.users);
  const name = input.name.trim(), username = input.username.trim().toLowerCase();
  if (name.length < 2) throw new UserError('Enter the full name.');
  if (!/^[a-z0-9._@-]{3,40}$/.test(username)) throw new UserError('Username: 3–40 letters, numbers, dots or dashes.');
  if (!STAFF_ROLES.includes(input.role as Role)) throw new UserError('Choose a role.');
  const phone = input.phone.trim() ? normalizePhone(input.phone) : '';
  if (phone === null) throw new UserError('Phone number is not valid.');
  const exists = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${username}`);
  if (exists.length) throw new UserError('That username is taken.');
  const password = tempPassword();
  const [u] = await db.insert(users).values({ name, username, phone: phone ?? '', role: input.role as Role, passwordHash: await hashPassword(password), mustChangePassword: true }).returning({ id: users.id });
  await audit(me.id, 'user.create', 'user', u.id, { username, role: input.role });
  revalidatePath('/users');
  return { username, password };
  });
}

export async function resetUserPasswordAction(userId: string) {
  return attempt(async () => {
  const me = await actionUser(ACCESS.users);
  const password = tempPassword();
  const [u] = await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null }).where(eq(users.id, userId)).returning({ username: users.username });
  if (!u) throw new UserError('User not found');
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await audit(me.id, 'user.reset_password', 'user', userId);
  return { username: u.username, password };
  });
}

export async function updateUserAction(userId: string, patch: { role?: string; active?: boolean; name?: string }) {
  return attempt(async () => {
  const me = await actionUser(ACCESS.users);
  const [target] = await db.select().from(users).where(eq(users.id, userId)); if (!target) throw new UserError('User not found');
  if (target.role === 'PARENT' && patch.role) throw new UserError('Parent accounts are managed from the student page.');
  if (patch.role && !STAFF_ROLES.includes(patch.role as Role)) throw new UserError('Invalid role');
  const losingAdmin = target.role === 'ADMIN' && ((patch.role && patch.role !== 'ADMIN') || patch.active === false);
  if (losingAdmin) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(and(eq(users.role, 'ADMIN'), eq(users.active, true), ne(users.id, userId)));
    if (n === 0) throw new UserError('There must be at least one active administrator.');
  }
  if (userId === me.id && patch.active === false) throw new UserError('You cannot disable your own account.');
  await db.update(users).set({ ...(patch.role ? { role: patch.role as Role } : {}), ...(patch.active !== undefined ? { active: patch.active } : {}), ...(patch.name ? { name: patch.name.trim() } : {}) }).where(eq(users.id, userId));
  if (patch.active === false) await db.delete(sessions).where(eq(sessions.userId, userId));
  await audit(me.id, 'user.update', 'user', userId, patch);
  revalidatePath('/users');
  });
}
