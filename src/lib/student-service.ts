import 'server-only';
import { and, eq, ne, sql } from 'drizzle-orm';
import { db, type Tx } from '@/db';
import { guardians, studentGuardians, students } from '@/db/schema';
import { listSections } from './academics';
import { audit } from './audit';
import { setEnrollment } from './enrollment';
import { syncCharges } from './fees';
import { UserError } from './safe';
import { getCurrentYear, getSettings, nextCounter } from './school';
import { ageOn, isValidEth, toISO, todayISO } from './ethiopian';
import { normalizePhone } from './utils';

export const titleCase = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/(^|\s)\p{Ll}/gu, m => m.toUpperCase());
export type StudentInput = Omit<typeof students.$inferInsert, 'studentNo' | 'id' | 'status' | 'sectionId'> & { sectionId: number };
export type GuardianInput = { name: string; phone: string; altPhone: string; occupation: string; relation: string };

/** Creates or updates a student with their guardian, class history and fees. Used by the admission form and the import. */
export async function saveStudent(tx: Tx, id: string | null, data: StudentInput, g: GuardianInput, userId: string, studentNo?: string) {
  let sid = id; let status: 'ACTIVE' | 'TRANSFERRED' | 'WITHDRAWN' | 'GRADUATED' = 'ACTIVE';
  if (sid) {
    const [old] = await tx.select({ status: students.status }).from(students).where(eq(students.id, sid));
    if (!old) throw new UserError('Student not found');
    status = old.status;
    await tx.update(students).set(data).where(eq(students.id, sid));
  } else {
    const [year, settings] = [await getCurrentYear(), await getSettings()];
    const no = studentNo ?? `${settings.idPrefix}/${String(await nextCounter(tx, 'student')).padStart(4, '0')}/${String(year!.ecYear).slice(-2)}`;
    const [ins] = await tx.insert(students).values({ ...data, studentNo: no }).returning({ id: students.id });
    sid = ins.id;
  }
  // guardian: one record per phone number, shared by siblings
  const [gu] = await tx.insert(guardians).values({ name: g.name, phone: g.phone, altPhone: g.altPhone, occupation: g.occupation })
    .onConflictDoUpdate({ target: guardians.phone, set: { name: g.name, altPhone: g.altPhone, occupation: g.occupation } }).returning({ id: guardians.id });
  await tx.delete(studentGuardians).where(and(eq(studentGuardians.studentId, sid), eq(studentGuardians.isPrimary, true), ne(studentGuardians.guardianId, gu.id)));
  await tx.insert(studentGuardians).values({ studentId: sid, guardianId: gu.id, relation: g.relation, isPrimary: true })
    .onConflictDoUpdate({ target: [studentGuardians.studentId, studentGuardians.guardianId], set: { relation: g.relation, isPrimary: true } });
  await setEnrollment(tx, sid, data.sectionId, status);
  await syncCharges(sid, tx);
  await audit(userId, id ? 'student.update' : 'student.create', 'student', sid, { name: `${data.firstName} ${data.fatherName}` }, tx);
  return sid;
}

/* ---------- Import from a spreadsheet ---------- */
export const IMPORT_COLUMNS = [
  ['first', 'First name', true], ['father', "Father's name", true], ['grand', "Grandfather's name", true], ['firstAm', 'First name (Amharic)', false], ['fatherAm', "Father's name (Amharic)", false], ['grandAm', "Grandfather's name (Amharic)", false],
  ['sex', 'Sex', true], ['dob', 'Date of birth (E.C.)', true], ['class', 'Class', true], ['gName', 'Guardian', true], ['gRelation', 'Relation', false], ['gPhone', 'Phone', true], ['gAlt', 'Other phone', false],
  ['subcity', 'Sub-city', false], ['woreda', 'Woreda', false], ['house', 'House no.', false], ['previous', 'Previous school', false], ['bus', 'School bus', false], ['discount', 'Discount %', false], ['no', 'Student no.', false], ['admitted', 'Billed from (E.C.)', false],
] as const;
type Key = (typeof IMPORT_COLUMNS)[number][0];
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const MAX_ROWS = 500;

export type ImportRow = { line: number; name: string; className: string; problems: string[] };
export type ImportReport = { rows: ImportRow[]; valid: number; invalid: number; created: number };

/** Checks every row and, unless it is only a check, registers all students in one transaction. Nothing is saved if any row has a problem. */
export async function importStudents(table: string[][], userId: string, checkOnly: boolean): Promise<ImportReport> {
  if (table.length < 2) throw new UserError('Include the header row and at least one student.');
  if (table.length - 1 > MAX_ROWS) throw new UserError(`Import up to ${MAX_ROWS} students at a time.`);
  const header = table[0].map(norm); const col = new Map<Key, number>();
  for (const [k, label] of IMPORT_COLUMNS) { const i = header.indexOf(norm(label)); if (i >= 0) col.set(k, i); }
  const missing = IMPORT_COLUMNS.filter(([k, , req]) => req && !col.has(k)).map(c => c[1]);
  if (missing.length) throw new UserError(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the template's header row.`);
  const year = await getCurrentYear(); if (!year) throw new UserError('Set up the academic year first.');
  const classes = new Map<string, number>();
  for (const s of await listSections(year.id)) for (const k of [`${s.gradeName}${s.name}`, `${s.gradeCode}${s.name}`, `${s.gradeCode.replace(/^G/, '')}${s.name}`]) classes.set(norm(k), s.id);
  const known = await db.select({ f: students.firstName, fa: students.fatherName, g: students.grandfatherName, dob: students.dateOfBirth, no: students.studentNo }).from(students);
  const id = (f: string, fa: string, g: string, dob: string) => [f, fa, g, dob].map(norm).join('|');
  const people = new Set(known.map(k => id(k.f, k.fa, k.g, k.dob))), numbers = new Set(known.map(k => k.no.toUpperCase()));
  const today = todayISO(); const ready: { data: StudentInput; g: GuardianInput; no?: string }[] = [];

  const rows = table.slice(1).map((cells, i): ImportRow => {
    const v = (k: Key) => (col.has(k) ? cells[col.get(k)!] ?? '' : '').trim().slice(0, 200); const problems: string[] = [];
    const [first, father, grand] = [titleCase(v('first')), titleCase(v('father')), titleCase(v('grand'))];
    if (!first || !father || !grand) problems.push('All three names are required');
    const sexRaw = v('sex').toLowerCase(); const sex = /^(m|male|ወ|ወንድ)$/.test(sexRaw) ? 'M' : /^(f|female|ሴ|ሴት)$/.test(sexRaw) ? 'F' : null; if (!sex) problems.push('Sex must be M or F');
    const ethIso = (t: string) => { const d = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/); return d && isValidEth(+d[3], +d[2], +d[1]) ? toISO(+d[3], +d[2], +d[1]) : null; };
    const dob = ethIso(v('dob'));
    if (!dob) problems.push('Date of birth must be day/month/year in the Ethiopian calendar');
    else { const age = ageOn(dob, today); if (age < 3 || age > 40) problems.push(`Date of birth gives an age of ${age}`); }
    const sectionId = classes.get(norm(v('class'))); if (!sectionId) problems.push(`Class “${v('class')}” does not exist this year`);
    const admitted = v('admitted') ? ethIso(v('admitted')) : today < year.startsOn ? year.startsOn : today; if (!admitted) problems.push('Billed from must be day/month/year in the Ethiopian calendar');
    // spreadsheets often drop the leading zero of a phone number
    const phone = normalizePhone(v('gPhone')); if (!phone) problems.push('Phone must look like 0911223344');
    const alt = v('gAlt') ? normalizePhone(v('gAlt')) : ''; if (alt === null) problems.push('Other phone is not valid');
    if (!v('gName')) problems.push('Guardian name is required');
    const discount = Number(v('discount').replace('%', '') || 0); if (!Number.isFinite(discount) || discount < 0 || discount > 100) problems.push('Discount must be 0 to 100');
    const no = v('no').toUpperCase(); if (no && !/^[A-Z0-9]{1,6}\/\d{1,6}\/\d{2}$/.test(no)) problems.push('Student no. must look like EX/0012/19');
    if (no && numbers.has(no)) problems.push(`Student no. ${no} is already used`); if (no) numbers.add(no);
    if (first && dob) { const key = id(first, father, grand, dob); if (people.has(key)) problems.push('Already registered, or twice in this list'); people.add(key); }
    if (!problems.length) ready.push({
      no: no || undefined, g: { name: titleCase(v('gName')), phone: phone!, altPhone: alt || '', occupation: '', relation: titleCase(v('gRelation')) || 'Guardian' },
      data: { firstName: first, fatherName: father, grandfatherName: grand, firstNameAm: v('firstAm'), fatherNameAm: v('fatherAm'), grandfatherNameAm: v('grandAm'), sex: sex!, dateOfBirth: dob!, subcity: v('subcity'), woreda: v('woreda'), houseNo: v('house'),
        previousSchool: v('previous'), transport: /^(y|yes|true|1|አዎ)$/i.test(v('bus')), discountPct: Math.round(discount), discountReason: discount ? 'Discount' : '', admittedOn: admitted!, sectionId: sectionId! },
    });
    return { line: i + 2, name: [first, father, grand].filter(Boolean).join(' '), className: v('class'), problems };
  });
  const invalid = rows.filter(r => r.problems.length).length;
  if (checkOnly || invalid) return { rows, valid: rows.length - invalid, invalid, created: 0 };
  await db.transaction(async tx => {
    // numbers brought from an old system must never be handed out again
    const top = Math.max(0, ...ready.map(r => (r.no ? Number(r.no.split('/')[1]) : 0)));
    if (top) await tx.execute(sql`insert into counters (key, value) values ('student', ${top}) on conflict (key) do update set value = greatest(counters.value, ${top})`);
    for (const r of ready) await saveStudent(tx, null, r.data, r.g, userId, r.no);
    await audit(userId, 'student.import', 'student', '', { created: ready.length }, tx);
  });
  return { rows, valid: rows.length, invalid: 0, created: ready.length };
}
