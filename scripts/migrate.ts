import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  for (let i = 0; i < 30; i++) {
    try { await pool.query('select 1'); break; } catch { console.log('Waiting for database…'); await new Promise(r => setTimeout(r, 2000)); }
  }
  await migrate(drizzle(pool), { migrationsFolder: process.env.MIGRATIONS_DIR ?? './drizzle' });
  console.log('Migrations applied.');
  await pool.end();
}
main().catch(e => { console.error(e); process.exit(1); });
