/** Runs the tests. Database tests use TEST_DATABASE_URL (an empty database), or start a throwaway PostgreSQL in the temp folder. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const run = (files, env = {}) => new Promise(res => spawn(process.execPath, ['--conditions=react-server', '--import', 'tsx', '--test', ...files], { stdio: 'inherit', env: { ...process.env, TZ: 'Africa/Addis_Ababa', APP_SECRET: 'test-secret-test-secret-test-secret', ...env } }).on('exit', c => res(c ?? 1)));
const freePort = () => new Promise(res => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

async function database() {
  let url = process.env.TEST_DATABASE_URL, pg, dir;
  try {
    if (!url) {
      const { default: EmbeddedPostgres } = await import('embedded-postgres');
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'school-test-')); const port = await freePort();
      pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'pg'), user: 'postgres', password: 'test', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
      await pg.initialise(); await pg.start(); await pg.createDatabase('test');
      url = `postgres://postgres:test@127.0.0.1:${port}/test`;
    }
    return await run(['tests/db.test.ts'], { DATABASE_URL: url });
  } finally { await pg?.stop().catch(() => {}); if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
const codes = await Promise.all([run(['tests/unit.test.ts']), process.argv.includes('--unit') ? 0 : database()]);
process.exit(codes.some(Boolean) ? 1 : 0);
