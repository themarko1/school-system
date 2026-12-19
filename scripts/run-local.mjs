/**
 * Runs the whole system on this computer with no separate database install:
 * a private PostgreSQL is kept in the .local folder. Used by "Start School System.bat".
 *   node scripts/run-local.mjs            first run also loads the sample school
 *   node scripts/run-local.mjs --empty    first run without sample data
 *   node scripts/run-local.mjs --rebuild  rebuild the app after code changes
 */
import EmbeddedPostgres from 'embedded-postgres';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const local = path.join(root, '.local');
fs.mkdirSync(local, { recursive: true });
const PORT = Number(process.env.PORT || 3000), PGPORT = Number(process.env.PGPORT || 5544);
const win = process.platform === 'win32';

const secretFile = path.join(local, 'secret');
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(36).toString('base64url'));
// Prefer the real Wi-Fi/Ethernet adapter over virtual ones (WSL, Hyper-V, Docker, VirtualBox, VPNs)
const lan = Object.entries(os.networkInterfaces())
  .flatMap(([name, list]) => (list ?? []).map(i => ({ name, ...i })))
  .filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254') && !/vEthernet|WSL|Hyper-V|Docker|VirtualBox|VMware|vbox|tun|tap/i.test(i.name))
  .sort((a, b) => Number(/^(192\.168|10\.)/.test(b.address)) - Number(/^(192\.168|10\.)/.test(a.address)))[0]?.address;
const appUrl = process.env.APP_URL || `http://${lan ?? 'localhost'}:${PORT}`;

const pgDir = path.join(local, 'pg');
const fresh = !fs.existsSync(path.join(pgDir, 'PG_VERSION'));
const pg = new EmbeddedPostgres({ databaseDir: pgDir, user: 'postgres', password: 'local', port: PGPORT, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: e => { const s = String(e); if (/FATAL|ERROR/.test(s)) console.error(s); } });

const env = {
  ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', PORT: String(PORT), TZ: 'Africa/Addis_Ababa',
  DATABASE_URL: `postgres://postgres:local@127.0.0.1:${PGPORT}/school`, APP_SECRET: fs.readFileSync(secretFile, 'utf8').trim(), APP_URL: appUrl,
  ADMIN_EMAIL: 'admin', ADMIN_PASSWORD: 'Admin12345', ADMIN_NAME: 'School Administrator', SCHOOL_NAME: 'Excel School', ID_PREFIX: 'EX', ALLOW_SAMPLE: 'yes',
};
const run = (cmd, args, extraEnv = {}) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { cwd: root, env: { ...env, ...extraEnv }, stdio: 'inherit', shell: win });
  p.on('exit', c => (c === 0 ? res() : rej(new Error(`"${cmd} ${args.join(' ')}" failed`))));
});
const step = m => console.log(`\n\x1b[32m›\x1b[0m ${m}`);

/** True when there is no build yet, or any source file changed after the last build. */
function buildIsStale() {
  const id = path.join(root, '.next', 'BUILD_ID');
  if (!fs.existsSync(id)) return true;
  const built = fs.statSync(id).mtimeMs;
  const newer = p => {
    const st = fs.statSync(p);
    if (!st.isDirectory()) return st.mtimeMs > built;
    return fs.readdirSync(p).some(n => newer(path.join(p, n)));
  };
  return ['src', 'public', 'next.config.ts', 'package.json', 'postcss.config.mjs', 'tsconfig.json'].map(f => path.join(root, f)).filter(f => fs.existsSync(f)).some(newer);
}

let server = null, stopping = false;
async function shutdown(code = 0) {
  if (stopping) return; stopping = true;
  console.log('\nStopping…'); server?.kill();
  try { await pg.stop(); } catch { /* already stopped */ }
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0)); process.on('SIGTERM', () => shutdown(0));

try {
  step(fresh ? 'Creating the local database (first run only)…' : 'Starting the local database…');
  if (fresh) await pg.initialise();
  await pg.start();
  // The database must be UTF-8 (Amharic names). On Windows the default can be WIN1252, so check and repair.
  const admin = pg.getPgClient(); await admin.connect();
  const db = (await admin.query("select pg_encoding_to_char(encoding) as enc from pg_database where datname = 'school'")).rows[0];
  if (db && db.enc !== 'UTF8') {
    let hasStudents = false;
    const c = pg.getPgClient('school'); await c.connect();
    try { hasStudents = (await c.query('select count(*)::int as n from students')).rows[0].n > 0; } catch { /* tables not created yet */ }
    await c.end();
    if (hasStudents) throw new Error(`The local database uses ${db.enc} instead of UTF-8 and already has students. Back it up, then delete the .local\\pg folder and start again.`);
    step(`Recreating the local database as UTF-8 (was ${db.enc})…`);
    await admin.query('drop database school');
  }
  if (!db || db.enc !== 'UTF8') {
    await admin.query("create database school encoding 'UTF8' lc_collate 'C' lc_ctype 'C' template template0");
    try { fs.rmSync(path.join(local, 'sample-loaded')); } catch { /* none */ }
  }
  await admin.end();
  step('Updating the database…');
  await run('npm', ['run', 'db:migrate', '--silent']);
  await run('npm', ['run', 'db:seed', '--silent']);
  const marker = path.join(local, 'sample-loaded');
  if (!fs.existsSync(marker) && !process.argv.includes('--empty')) {
    step('Loading the sample school…');
    try { await run('npm', ['run', 'db:seed-sample', '--silent']); } catch { console.log('  (skipped: the school already has data)'); }
    fs.writeFileSync(marker, new Date().toISOString());
  }
  if (process.argv.includes('--rebuild') || buildIsStale()) {
    step('Building the app (2–4 minutes the first time)…');
    await run('npx', ['next', 'build'], { NODE_ENV: 'production' });
  }
  step('Starting the server…');
  server = spawn('npx', ['next', 'start', '-p', String(PORT), '-H', '0.0.0.0'], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'], shell: win });
  let opened = false;
  server.stdout.on('data', d => {
    const s = String(d);
    if (!opened && /Ready|started server/i.test(s)) {
      opened = true;
      const url = `http://localhost:${PORT}`;
      console.log(`\n  School Management System is running.\n\n  Open:      ${url}`);
      if (lan) console.log(`  On Wi-Fi:  ${appUrl}  (phones on the same network; QR codes point here)`);
      console.log(`\n  Sign in:   admin / Admin12345  (you will set a new password)`);
      console.log('  Sample staff: registrar, finance, gate, teacher1 … teacher16 / Teacher123');
      console.log('\n  Keep this window open. Press Ctrl+C to stop.\n');
      const opener = win ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
      try { spawn(opener[0], opener[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* no browser */ }
    }
  });
  server.on('exit', c => { if (!stopping) { console.error(`Server stopped (code ${c}).`); shutdown(1); } });
} catch (e) {
  console.error(`\n\x1b[31mCould not start:\x1b[0m ${e instanceof Error ? e.message : e}`);
  if (String(e).includes('administrative')) console.error('PostgreSQL refuses to run as an elevated administrator. Start the launcher normally (not "Run as administrator").');
  await shutdown(1);
}
