/** First-run setup: grade levels, subjects, curriculum, current academic year and the first administrator. Safe to run more than once. */
import { drizzle } from 'drizzle-orm/node-postgres';
import { and, eq, sql } from 'drizzle-orm';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import * as schema from '../src/db/schema';
import { toEth, toISO, todayISO } from '../src/lib/ethiopian';
import { COMPONENTS, GRADES, SUBJECTS, curriculum } from './base-data';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

async function main() {
  await db.insert(schema.schoolSettings).values({ id: 1, name: process.env.SCHOOL_NAME ?? 'Excel School', idPrefix: process.env.ID_PREFIX ?? 'EX' }).onConflictDoNothing();
  for (const [i, [code, name, nameAm, stage]] of GRADES.entries()) await db.insert(schema.gradeLevels).values({ code, name, nameAm, stage, sortOrder: i }).onConflictDoUpdate({ target: schema.gradeLevels.code, set: { stage, sortOrder: i } });
  // High school only: drop grade levels outside Grades 9–12 that nothing uses yet (KG, primary, middle from older setups).
  const keep = GRADES.map(g => g[0]);
  await db.execute(sql`delete from ${schema.gradeLevels} g where g.code not in ${keep}
    and not exists (select 1 from ${schema.sections} s where s.grade_level_id = g.id)
    and not exists (select 1 from ${schema.feeStructures} f where f.grade_level_id = g.id)`);
  for (const [code, name, nameAm] of SUBJECTS) await db.insert(schema.subjects).values({ code, name, nameAm }).onConflictDoNothing();
  const grades = await db.select().from(schema.gradeLevels); const subs = await db.select().from(schema.subjects);
  const subId = new Map(subs.map(s => [s.code, s.id]));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.gradeSubjects);
  if (n === 0) for (const g of grades) for (const [i, [code, stream]] of curriculum(g.code).entries()) await db.insert(schema.gradeSubjects).values({ gradeLevelId: g.id, subjectId: subId.get(code)!, stream, sortOrder: i }).onConflictDoNothing();

  const e = toEth(todayISO()); const ec = e.month >= 11 ? e.year + 1 : e.year;
  let [year] = await db.select().from(schema.academicYears).where(eq(schema.academicYears.ecYear, ec));
  if (!year) {
    const anyCurrent = await db.select().from(schema.academicYears).where(eq(schema.academicYears.isCurrent, true));
    [year] = await db.insert(schema.academicYears).values({ ecYear: ec, startsOn: toISO(ec, 1, 1), term2StartsOn: toISO(ec, 6, 1), endsOn: toISO(ec, 10, 30), isCurrent: anyCurrent.length === 0 }).returning();
    console.log(`Academic year ${ec} E.C. created.`);
  }
  const comps = await db.select().from(schema.assessmentComponents).where(eq(schema.assessmentComponents.academicYearId, year.id));
  if (!comps.length) await db.insert(schema.assessmentComponents).values(COMPONENTS.map(([label, maxScore], i) => ({ academicYearId: year.id, label, maxScore, sortOrder: i })));

  const username = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
  const [{ admins }] = await db.select({ admins: sql<number>`count(*)::int` }).from(schema.users).where(and(eq(schema.users.role, 'ADMIN'), eq(schema.users.active, true)));
  if (admins === 0) {
    if (!username || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first administrator.');
    await db.insert(schema.users).values({ username, name: process.env.ADMIN_NAME ?? 'Administrator', role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true });
    console.log(`Administrator "${username}" created. You will be asked to change the password at first sign-in.`);
  }
  console.log('Setup complete.');
}
main().then(() => pool.end()).catch(e => { console.error(e); pool.end(); process.exit(1); });
