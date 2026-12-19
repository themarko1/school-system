'use server';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/db';
import { attendance, gradeLevels, guardians, sections, studentGuardians, students, users } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { recordGateScan } from '@/lib/attendance';
import { parseCardToken } from '@/lib/sign';
import { getCurrentYear } from '@/lib/school';
import { balances } from '@/lib/fees';
import { ageOn, formatEth, formatGreg, todayISO } from '@/lib/ethiopian';
import { can } from '@/lib/permissions';

export type StudentProfile = {
  nameAm: string; sex: 'M' | 'F'; dobEth: string; dobGreg: string; age: number; bloodGroup: string; faydaId: string; medicalNotes: string;
  status: string; stream: string; room: string; homeroom: string; admittedOn: string; previousSchool: string; transport: boolean;
  address: string; guardians: { name: string; relation: string; phone: string; altPhone: string; occupation: string; primary: boolean }[];
  fees: { due: number; overdue: number } | null;
  attendance: { present: number; late: number; absent: number; excused: number; today: { status: string; arrivedAt: string | null } | null };
  canOpen: boolean;
};
export type ScanResult =
  | { kind: 'ok' | 'warn' | 'bad'; title: string; detail: string; student?: { id: string; name: string; studentNo: string; className: string; photoV: number }; profile?: StudentProfile; feeWarning?: string };

/** Everything the gate needs to know about a student, shown in full on the scanner screen. */
async function studentProfile(id: string, role: Parameters<typeof can>[0], yearId: number | null, yearStart: string | null): Promise<StudentProfile> {
  const [[r], gs, att] = await Promise.all([
    db.select({ s: students, stream: sections.stream, room: sections.room, homeroom: users.name }).from(students)
      .leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(users, eq(users.id, sections.homeroomTeacherId)).where(eq(students.id, id)),
    db.select({ name: guardians.name, phone: guardians.phone, altPhone: guardians.altPhone, occupation: guardians.occupation, relation: studentGuardians.relation, primary: studentGuardians.isPrimary })
      .from(studentGuardians).innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId)).where(eq(studentGuardians.studentId, id)).orderBy(desc(studentGuardians.isPrimary)),
    db.select({ date: attendance.date, status: attendance.status, arrivedAt: attendance.arrivedAt }).from(attendance)
      .where(and(eq(attendance.studentId, id), yearStart ? gte(attendance.date, yearStart) : sql`true`)),
  ]);
  const s = r.s; const today = todayISO(); const t = att.find(a => a.date === today);
  const count = (k: string) => att.filter(a => a.status === k).length;
  const bal = yearId ? (await balances(yearId, [id])).get(id) ?? { due: 0, overdue: 0 } : null;
  return {
    nameAm: [s.firstNameAm, s.fatherNameAm, s.grandfatherNameAm].filter(Boolean).join(' '), sex: s.sex,
    dobEth: formatEth(s.dateOfBirth), dobGreg: formatGreg(s.dateOfBirth), age: ageOn(s.dateOfBirth), bloodGroup: s.bloodGroup, faydaId: s.faydaId, medicalNotes: s.medicalNotes,
    status: s.status, stream: r.stream ?? '', room: r.room ?? '', homeroom: r.homeroom ?? '', admittedOn: formatEth(s.admittedOn), previousSchool: s.previousSchool, transport: s.transport,
    address: [s.subcity && `${s.subcity} Sub-city`, s.woreda && `Woreda ${s.woreda}`, s.houseNo && `House ${s.houseNo}`].filter(Boolean).join(', '),
    guardians: gs, fees: bal,
    attendance: { present: count('P'), late: count('L'), absent: count('A'), excused: count('E'), today: t ? { status: t.status, arrivedAt: t.arrivedAt } : null },
    canOpen: can(role, 'students'),
  };
}

/** Accepts a scanned QR (verification URL or token) or a typed/barcode student number. */
export async function scanAction(raw: string, mode: 'IN' | 'OUT' | 'VERIFY'): Promise<ScanResult> {
  const user = await actionUser(ACCESS.scanner);
  const text = raw.trim(); const year = await getCurrentYear();
  let studentNo: string | null = null; let signed = false;
  const m = text.match(/\/v\/([^/?#\s]+)/);
  if (m) {
    const p = parseCardToken(m[1]);
    if (!p || !p.valid) return { kind: 'bad', title: 'Card failed verification', detail: 'The security code does not match. The card may be altered or copied — check the student and call the office.' };
    if (year && p.ecYear !== year.ecYear) return { kind: 'warn', title: `Card from ${p.ecYear} E.C. has expired`, detail: 'Issue a new card for this academic year.' };
    studentNo = p.studentNo; signed = true;
  } else if (/^[A-Z0-9]{1,6}\/\d{1,6}\/\d{2}$/i.test(text)) studentNo = text.toUpperCase();
  else return { kind: 'bad', title: 'Not a student card', detail: 'This code was not issued by the school.' };

  const [st] = await db.select({ id: students.id, status: students.status, first: students.firstName, father: students.fatherName, grand: students.grandfatherName, no: students.studentNo, photo: students.photoUpdatedAt, grade: gradeLevels.name, section: sections.name })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .where(sql`upper(${students.studentNo}) = ${studentNo}`);
  if (!st) return { kind: 'bad', title: 'Unknown student', detail: `No student with number ${studentNo}.` };
  const student = { id: st.id, name: `${st.first} ${st.father} ${st.grand}`, studentNo: st.no, className: st.grade ? `${st.grade} ${st.section}` : '—', photoV: st.photo?.getTime() ?? 0 };
  const withProfile = async (r: ScanResult): Promise<ScanResult> => ({ ...r, profile: await studentProfile(st.id, user.role, year?.id ?? null, year?.startsOn ?? null) });
  if (st.status !== 'ACTIVE') return withProfile({ kind: 'bad', title: `Student is ${st.status.toLowerCase()}`, detail: 'This card is no longer valid for entry.', student });
  const bal = year ? (await balances(year.id, [st.id])).get(st.id) : undefined;
  const feeWarning = bal && bal.overdue > 0 ? `${bal.overdue} fee item(s) overdue — refer to the finance office` : undefined;
  const note = signed ? '' : ' (number typed or barcode — compare the photo)';
  if (mode === 'VERIFY') return withProfile({ kind: 'ok', title: 'Valid student card', detail: `${student.className} · ${student.studentNo}${note}`, student, feeWarning });
  const r = await recordGateScan(st.id, mode, user.id);
  if (r.duplicate) return withProfile({ kind: 'warn', title: 'Already checked in', detail: `First scan today at ${r.firstTime}`, student, feeWarning });
  if (mode === 'OUT') return withProfile({ kind: 'ok', title: `Checked out · ${r.time}`, detail: student.className + note, student });
  return withProfile({ kind: r.late ? 'warn' : 'ok', title: r.late ? `Late · ${r.time}` : `Checked in · ${r.time}`, detail: student.className + note, student, feeWarning });
}

export async function gateSummaryAction() {
  await actionUser(ACCESS.scanner);
  const { todayISO } = await import('@/lib/ethiopian');
  const today = todayISO();
  const r = await db.execute<{ inn: number; late: number; out: number; active: number }>(sql`select
    (select count(distinct student_id) from gate_scans where local_date = ${today} and direction = 'IN')::int as inn,
    (select count(*) from attendance where date = ${today} and status = 'L')::int as late,
    (select count(distinct student_id) from gate_scans where local_date = ${today} and direction = 'OUT')::int as out,
    (select count(*) from students where status = 'ACTIVE')::int as active`);
  return r.rows[0];
}
