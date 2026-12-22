/**
 * SAMPLE DATA FOR DEMONSTRATIONS ONLY — never run this on the live school database.
 * Creates Grade 9–12 classes, teachers, a few students per class (with illustrated sample photos), fees, payments, marks and attendance.
 * Run: npm run db:seed-sample   (after db:migrate and db:seed)
 */
import { and, eq, sql } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { db, pool } from '../src/db';
import * as t from '../src/db/schema';
import { syncCharges, chargesWithPaid } from '../src/lib/fees';
import { addDays, schoolMonthOf, toISO, todayISO, weekday } from '../src/lib/ethiopian';
import { publicHolidays } from '../src/lib/holidays';
import { portrait } from './sample-portraits';

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SAMPLE !== 'yes') { console.error('Refusing to add sample data in production. Set ALLOW_SAMPLE=yes if this is a demo server.'); process.exit(1); }
let seed = 20261219; const R = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)]; const rint = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
const M: [string, string][] = [['Abel', 'አቤል'], ['Dawit', 'ዳዊት'], ['Yonas', 'ዮናስ'], ['Natnael', 'ናትናኤል'], ['Bereket', 'በረከት'], ['Kidus', 'ቅዱስ'], ['Henok', 'ሄኖክ'], ['Samuel', 'ሳሙኤል'], ['Yared', 'ያሬድ'], ['Biruk', 'ብሩክ'], ['Nahom', 'ናሆም'], ['Abdi', 'አብዲ'], ['Ahmed', 'አህመድ'], ['Lelisa', 'ለሊሳ'], ['Robel', 'ሮቤል'], ['Amanuel', 'አማኑኤል'], ['Firaol', 'ፊራኦል'], ['Yusuf', 'ዩሱፍ'], ['Kaleb', 'ካሌብ'], ['Leul', 'ልዑል']];
const F: [string, string][] = [['Hana', 'ሐና'], ['Selam', 'ሰላም'], ['Meron', 'ሜሮን'], ['Bethlehem', 'ቤተልሔም'], ['Ruth', 'ሩት'], ['Mahlet', 'ማህሌት'], ['Saba', 'ሳባ'], ['Liya', 'ሊያ'], ['Eden', 'ኤደን'], ['Tsion', 'ፅዮን'], ['Hiwot', 'ሕይወት'], ['Kalkidan', 'ቃልኪዳን'], ['Rahel', 'ራሄል'], ['Yordanos', 'ዮርዳኖስ'], ['Bezawit', 'ቤዛዊት'], ['Amina', 'አሚና'], ['Lensa', 'ሌንሳ'], ['Hawi', 'ሐዊ'], ['Naomi', 'ናኦሚ'], ['Blen', 'ብሌን']];
const E: [string, string][] = [['Tesfaye', 'ተስፋዬ'], ['Girma', 'ግርማ'], ['Bekele', 'በቀለ'], ['Kebede', 'ከበደ'], ['Alemu', 'ዓለሙ'], ['Tadesse', 'ታደሰ'], ['Negash', 'ነጋሽ'], ['Fikadu', 'ፍቃዱ'], ['Jemal', 'ጀማል'], ['Kedir', 'ከድር'], ['Lemma', 'ለማ'], ['Desta', 'ደስታ'], ['Asfaw', 'አስፋው'], ['Berhanu', 'ብርሃኑ'], ['Mesfin', 'መስፍን'], ['Worku', 'ወርቁ'], ['Haile', 'ኃይሌ'], ['Gemechu', 'ገመቹ'], ['Mohammed', 'መሐመድ'], ['Getachew', 'ጌታቸው'], ['Solomon', 'ሰሎሞን'], ['Hussen', 'ሁሴን']];
const SUB = ['Bole', 'Yeka', 'Kirkos', 'Arada', 'Lideta', 'Kolfe Keranio', 'Nifas Silk-Lafto', 'Gulele'];
const TEACHERS = ['Meseret Lemma', 'Biniyam Worku', 'Aster Mekonnen', 'Samrawit Haile', 'Getnet Ayalew', 'Chaltu Gemechu', 'Yared Asfaw', 'Tesfahun Abebe', 'Fasil Negash', 'Rahel Sisay', 'Henok Mulugeta', 'Ermias Getachew', 'Selamawit Kedir', 'Nebiyu Taye', 'Gudina Chala', 'Kalkidan Assefa'];

async function main() {
  const [year] = await db.select().from(t.academicYears).where(eq(t.academicYears.isCurrent, true));
  if (!year) throw new Error('Run db:seed first.');
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.students); if (n > 0) throw new Error('Students already exist; sample data not added.');
  await db.update(t.schoolSettings).set({ name: 'Excel School', nameAm: 'ኤክሴል ትምህርት ቤት', motto: 'High School · Grades 9–12', address: 'Bole Sub-city, Woreda 03, Addis Ababa', phone: '+251 11 000 0000', idPrefix: 'EX', directorName: 'Mulugeta Haile', updatedAt: new Date() }).where(eq(t.schoolSettings.id, 1));
  const hash = await bcrypt.hash('Teacher123', 10);
  await db.insert(t.users).values(TEACHERS.map((name, i) => ({ username: `teacher${i + 1}`, name, role: 'TEACHER' as const, passwordHash: hash, mustChangePassword: false }))).onConflictDoNothing();
  const teachers = await db.select().from(t.users).where(and(eq(t.users.role, 'TEACHER'), sql`${t.users.username} like 'teacher%'`)).orderBy(t.users.createdAt, t.users.username);
  await db.insert(t.users).values([{ username: 'registrar', name: 'Selam Getahun', role: 'REGISTRAR', passwordHash: hash, mustChangePassword: false }, { username: 'finance', name: 'Yeshiwork Admasu', role: 'ACCOUNTANT', passwordHash: hash, mustChangePassword: false }, { username: 'gate', name: 'Tadesse Gebre', role: 'GATE', passwordHash: hash, mustChangePassword: false }]).onConflictDoNothing();
  const grades = await db.select().from(t.gradeLevels).orderBy(t.gradeLevels.sortOrder);
  const TUITION: Record<string, [number, number]> = { G9: [6200, 3500], G10: [6200, 3500], G11: [6800, 3800], G12: [6800, 3800] };
  for (const g of grades) { const [monthly, reg] = TUITION[g.code] ?? [6200, 3500]; await db.insert(t.feeStructures).values({ academicYearId: year.id, gradeLevelId: g.id, monthlyTuition: monthly * 100, registrationFee: reg * 100 }).onConflictDoNothing(); }
  await db.update(t.academicYears).set({ transportMonthly: 180000 }).where(eq(t.academicYears.id, year.id));
  const secs: (typeof t.sections.$inferSelect)[] = [];
  for (const [i, g] of grades.entries()) {
    const names = ['G11', 'G12'].includes(g.code) ? [['A', 'Natural'], ['B', 'Social']] : [['A', ''], ['B', '']];
    for (const [nm, stream] of names) { const [s] = await db.insert(t.sections).values({ academicYearId: year.id, gradeLevelId: g.id, name: nm, stream, room: `R-${101 + secs.length}`, capacity: 40, homeroomTeacherId: teachers[(i * 2 + secs.length) % teachers.length]?.id }).onConflictDoNothing().returning(); if (s) secs.push(s); }
  }
  // teaching assignments: round robin
  let k = 0; const gs = await db.select().from(t.gradeSubjects);
  for (const s of secs) for (const x of gs.filter(y => y.gradeLevelId === s.gradeLevelId && (!y.stream || y.stream === s.stream))) await db.insert(t.teachingAssignments).values({ sectionId: s.id, subjectId: x.subjectId, teacherId: teachers[k++ % teachers.length].id }).onConflictDoNothing();
  const comps = await db.select().from(t.assessmentComponents).where(eq(t.assessmentComponents.academicYearId, year.id)).orderBy(t.assessmentComponents.sortOrder);
  const today = todayISO(); const curMonth = schoolMonthOf(today, year.ecYear); let seq = 0; const all: { id: string; sectionId: number; ability: number }[] = [];
  for (const s of secs) {
    const g = grades.find(x => x.id === s.gradeLevelId)!; const age = 6 + Number(g.code.slice(1));
    for (let i = 0, n = rint(3, 4); i < n; i++) {
      const sex = R() < 0.5 ? 'M' : 'F'; const [fn, fnA] = pick(sex === 'M' ? M : F); const [fa, faA] = pick(E); const [gr, grA] = pick(E);
      const [st] = await db.insert(t.students).values({ studentNo: `EX/${String(++seq).padStart(4, '0')}/${String(year.ecYear - rint(0, 4)).slice(-2)}`, firstName: fn, fatherName: fa, grandfatherName: gr, firstNameAm: fnA, fatherNameAm: faA, grandfatherNameAm: grA, sex,
        dateOfBirth: toISO(year.ecYear - age, rint(1, 12), rint(1, 30)), bloodGroup: pick(['A+', 'B+', 'O+', 'O+', 'AB+']), subcity: pick(SUB), woreda: String(rint(1, 14)).padStart(2, '0'), houseNo: String(rint(100, 2000)),
        admittedOn: year.startsOn, sectionId: s.id, photo: portrait(sex, R), photoMime: 'image/svg+xml', photoUpdatedAt: new Date(), transport: R() < 0.3, discountPct: R() < 0.06 ? 10 : 0, discountReason: '' }).returning();
      if (st.discountPct) await db.update(t.students).set({ discountReason: 'Sibling discount' }).where(eq(t.students.id, st.id));
      await db.insert(t.enrollments).values({ studentId: st.id, academicYearId: year.id, sectionId: s.id });
      const phone = `09${rint(10000000, 99999999)}`;
      const [gu] = await db.insert(t.guardians).values({ name: `${fa} ${gr}`, phone, occupation: pick(['Merchant', 'Teacher', 'Engineer', 'Civil servant', 'Nurse', 'Business owner']) }).onConflictDoNothing().returning();
      if (gu) await db.insert(t.studentGuardians).values({ studentId: st.id, guardianId: gu.id, relation: 'Father', isPrimary: true });
      await syncCharges(st.id);
      all.push({ id: st.id, sectionId: s.id, ability: Math.max(40, Math.min(97, 70 + (R() + R() + R() - 1.5) * 26)) });
    }
  }
  await db.insert(t.counters).values({ key: 'student', value: seq }).onConflictDoUpdate({ target: t.counters.key, set: { value: seq } });
  // payments: most families pay up to the current month
  let rc = 0; const methods = ['TELEBIRR', 'TELEBIRR', 'CBE_BIRR', 'BANK', 'CASH'] as const;
  for (const st of all) {
    const r = R(); const upto = r < 0.72 ? curMonth : r < 0.9 ? curMonth - 1 : curMonth - 2;
    const ch = (await chargesWithPaid(st.id, year.id)).filter(c => c.kind === 'REGISTRATION' || (c.month >= 1 && c.month <= upto));
    const byMonth = new Map<number, typeof ch>(); ch.forEach(c => byMonth.set(c.month, [...(byMonth.get(c.month) ?? []), c]));
    for (const [m, items] of byMonth) {
      const total = items.reduce((a, c) => a + c.amount, 0); const method = pick([...methods]);
      const date = m === 0 ? year.startsOn : toISO(year.ecYear, m, rint(1, 10)); if (date > today) continue;
      const [p] = await db.insert(t.payments).values({ receiptNo: `RC${String(year.ecYear).slice(-2)}-${String(++rc).padStart(6, '0')}`, studentId: st.id, paidOn: date, method, reference: method === 'CASH' ? '' : `${method === 'TELEBIRR' ? 'TB' : 'FT'}${rint(100000, 999999)}${rint(1000, 9999)}`, amount: total }).returning();
      await db.insert(t.paymentItems).values(items.map(c => ({ paymentId: p.id, chargeId: c.id, amount: c.amount })));
    }
  }
  await db.insert(t.counters).values({ key: `receipt:${year.ecYear}`, value: rc }).onConflictDoUpdate({ target: t.counters.key, set: { value: rc } });
  // semester 1 marks
  for (const st of all) {
    const subs = gs.filter(y => y.gradeLevelId === secs.find(s => s.id === st.sectionId)!.gradeLevelId && (!y.stream || y.stream === secs.find(s => s.id === st.sectionId)!.stream));
    const rows = subs.flatMap(x => { const bias = (R() - 0.5) * 18; return comps.map(c => ({ studentId: st.id, subjectId: x.subjectId, componentId: c.id, term: 1, sectionId: st.sectionId, score: String(Math.round(c.maxScore * Math.max(0.2, Math.min(1, (st.ability + bias + (R() - 0.5) * 16) / 100)) * 2) / 2) })); });
    if (rows.length) await db.insert(t.marks).values(rows);
    await db.insert(t.conductGrades).values({ studentId: st.id, academicYearId: year.id, term: 1, grade: st.ability > 80 ? 'A' : st.ability > 62 ? 'B' : 'C' });
  }
  await db.insert(t.resultReleases).values(secs.map(s => ({ sectionId: s.id, term: 1, publishedAt: new Date(), lockedAt: null }))).onConflictDoNothing();
  // timetable: fill each class's week without putting a teacher in two places
  const [{ np }] = await db.select({ np: sql<number>`count(*)::int` }).from(t.periods);
  if (np === 0) {
    const ps = await db.insert(t.periods).values([['Period 1', '08:30', '09:15'], ['Period 2', '09:15', '10:00'], ['Break', '10:00', '10:20'], ['Period 3', '10:20', '11:05'], ['Period 4', '11:05', '11:50'], ['Lunch', '11:50', '13:00'], ['Period 5', '13:00', '13:45'], ['Period 6', '13:45', '14:30']].map(([label, startsAt, endsAt]) => ({ label, startsAt, endsAt, isBreak: !label.startsWith('Period') }))).returning();
    const ta = await db.select().from(t.teachingAssignments); const busy = new Set<string>(); const slots: (typeof t.timetableSlots.$inferInsert)[] = [];
    for (const [si, s] of secs.entries()) { const mine = ta.filter(x => x.sectionId === s.id); let turn = si;
      for (let day = 1; day <= 5; day++) for (const p of ps.filter(x => !x.isBreak)) for (let n = 0; n < mine.length; n++) { const x = mine[(turn + n) % mine.length]; const k = `${x.teacherId}|${day}|${p.id}`; if (busy.has(k)) continue; busy.add(k); slots.push({ sectionId: s.id, day, periodId: p.id, subjectId: x.subjectId }); turn += n + 1; break; } }
    if (slots.length) await db.insert(t.timetableSlots).values(slots);
  }
  await db.insert(t.calendarEvents).values(publicHolidays(year.ecYear).map(h => ({ ...h, kind: 'HOLIDAY' }))).onConflictDoNothing();
  await db.insert(t.announcements).values([{ title: 'Welcome to the parent portal', body: 'You can follow attendance, results and fees here. Please contact the office if any information about your child is wrong.', audience: 'ALL', pinned: true }, { title: 'Semester 1 marks', body: 'Please enter all remaining semester 1 marks before the end of the week.', audience: 'STAFF' }]);
  // attendance for the last 30 school days
  let d = addDays(today, -1); let days = 0;
  while (days < 30 && d >= year.startsOn) {
    if (![0, 6].includes(weekday(d))) {
      days++;
      const vals = all.map(st => { const r = R(); const status = r < 0.04 ? 'A' : r < 0.08 ? 'L' : r < 0.09 ? 'E' : 'P'; return { studentId: st.id, date: d, status: status as 'P', source: status === 'P' || status === 'L' ? 'GATE' as const : 'MANUAL' as const, arrivedAt: status === 'L' ? `08:${rint(16, 45)}` : status === 'P' ? `07:${rint(20, 59)}` : null }; });
      await db.insert(t.attendance).values(vals).onConflictDoNothing();
    }
    d = addDays(d, -1);
  }
  console.log(`Sample school ready: ${secs.length} classes, ${all.length} students, ${rc} payments. Staff logins: registrar / finance / gate / teacher1..${TEACHERS.length}, password Teacher123`);
}
main().then(() => pool.end()).catch(e => { console.error(e); pool.end(); process.exit(1); });
