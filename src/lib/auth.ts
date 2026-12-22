import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { sessions, users, type Role } from '@/db/schema';
import { env } from './env';
import { homeFor } from './permissions';
import { UserError } from './safe';

const COOKIE = 'sms_session';
const IDLE_DAYS = 7;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const hashPassword = (p: string) => bcrypt.hash(p, 12);

export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use both letters and numbers.';
  return null;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const h = await headers();
  await db.insert(sessions).values({
    id: sha256(token), userId, expiresAt: new Date(Date.now() + IDLE_DAYS * 864e5),
    ip: clientIp(h), userAgent: h.get('user-agent')?.slice(0, 300) ?? null,
  });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: env.secureCookies, path: '/', maxAge: 30 * 86400 });
}

export async function destroySession() {
  const c = await cookies(); const token = c.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  c.delete(COOKIE);
}

export type SessionUser = Omit<typeof users.$inferSelect, 'passwordHash'>;

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const [row] = await db.select({ s: sessions, u: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date()))).limit(1);
  if (!row || !row.u.active) return null;
  // sliding expiry: extend when less than half the idle window is left
  if (row.s.expiresAt.getTime() - Date.now() < (IDLE_DAYS / 2) * 864e5) {
    await db.update(sessions).set({ expiresAt: new Date(Date.now() + IDLE_DAYS * 864e5) }).where(eq(sessions.id, id));
  }
  const { passwordHash: _omit, ...u } = row.u;
  return u;
});

/** Use at the top of every protected page and server action. */
export async function requireUser(roles?: readonly Role[], opts: { allowPasswordChange?: boolean } = {}) {
  const u = await getCurrentUser();
  if (!u) redirect('/login');
  if (u.mustChangePassword && !opts.allowPasswordChange) redirect('/account/password');
  if (roles && !roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}

/** For server actions: returns the user or throws (no redirect). */
export async function actionUser(roles?: readonly Role[]) {
  const u = await getCurrentUser();
  if (!u || u.mustChangePassword) throw new UserError('Your session has expired. Please sign in again.');
  if (roles && !roles.includes(u.role)) throw new UserError('You do not have permission to do this.');
  return u;
}

/** The caller's address: the platform's own header first, then the entry added by the nearest proxy (the first entry can be forged). */
const clientIp = (h: Headers) => h.get('x-real-ip')?.trim() || h.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local';

// Only failed sign-ins count, so a whole school behind one internet connection is never blocked by normal use.
const IP_WINDOW = 10 * 60e3, IP_MAX_FAILS = 50;
const ipFails = new Map<string, { n: number; at: number }>();
function ipLimited(ip: string) { const e = ipFails.get(ip); return !!e && Date.now() - e.at < IP_WINDOW && e.n >= IP_MAX_FAILS; }
function ipFailed(ip: string) {
  const now = Date.now(); const e = ipFails.get(ip);
  if (e && now - e.at < IP_WINDOW) { e.n++; return; }
  if (ipFails.size > 5000) for (const [k, v] of ipFails) if (now - v.at > IP_WINDOW) ipFails.delete(k);
  ipFails.set(ip, { n: 1, at: now });
}

export async function login(username: string, password: string): Promise<{ ok: true; role: Role } | { ok: false; error: string }> {
  const ip = clientIp(await headers());
  if (ipLimited(ip)) return { ok: false, error: 'Too many attempts from this network. Wait 10 minutes and try again.' };
  const [u] = await db.select().from(users).where(sql`lower(${users.username}) = ${username.trim().toLowerCase()}`).limit(1);
  const generic = { ok: false as const, error: 'Wrong username or password.' };
  if (!u) { ipFailed(ip); await bcrypt.compare(password, '$2a$12$C6UzMDM.H6dfI/f/IKxGhuK1Pd2Qd4rEIG6vYbqbmtRylHPt/LPBe'); return generic; }
  if (u.lockedUntil && u.lockedUntil > new Date()) return { ok: false, error: 'Account locked after too many wrong passwords. Try again in 15 minutes.' };
  if (!(await bcrypt.compare(password, u.passwordHash))) {
    ipFailed(ip);
    // counted in the database so simultaneous guesses cannot slip past the limit
    await db.update(users).set({ failedLogins: sql`case when ${users.failedLogins} + 1 >= ${MAX_FAILS} then 0 else ${users.failedLogins} + 1 end`, lockedUntil: sql`case when ${users.failedLogins} + 1 >= ${MAX_FAILS} then now() + make_interval(mins => ${LOCK_MINUTES}) else ${users.lockedUntil} end` }).where(eq(users.id, u.id));
    return generic;
  }
  if (!u.active) return { ok: false, error: 'This account is disabled. Contact the school administrator.' };
  await db.update(users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await createSession(u.id);
  return { ok: true, role: u.role };
}
