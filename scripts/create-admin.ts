/** Emergency access: npm run create-admin -- <username> <password>   (Docker: docker compose exec app node scripts/create-admin.js <username> <password>) */
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, sql } from 'drizzle-orm';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import * as schema from '../src/db/schema';

const [username, password] = process.argv.slice(2);
if (!username || !password || password.length < 8) { console.error('Usage: create-admin <username> <password (8+ characters)>'); process.exit(1); }
const pool = new Pool({ connectionString: process.env.DATABASE_URL }); const db = drizzle(pool, { schema });
(async () => {
  const hash = await bcrypt.hash(password, 12);
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.username}) = ${username.toLowerCase()}`);
  if (existing) await db.update(schema.users).set({ passwordHash: hash, active: true, role: 'ADMIN', mustChangePassword: true, failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, existing.id));
  else await db.insert(schema.users).values({ username, name: 'Administrator', role: 'ADMIN', passwordHash: hash, mustChangePassword: true });
  await db.insert(schema.auditLogs).values({ action: 'user.create_admin_cli', entity: 'user', entityId: username });
  console.log(`Admin "${username}" is ready. You will be asked to change the password at first sign-in.`);
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
