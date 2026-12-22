'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomInt } from 'node:crypto';
import { db } from '@/db';
import { guardians, sections, sessions, users } from '@/db/schema';
import { actionUser, hashPassword } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { audit } from '@/lib/audit';
import { getCurrentYear } from '@/lib/school';
import { parseCsv } from '@/lib/csv';
import { changeStatus } from '@/lib/enrollment';
import { attempt, attemptForm, UserError } from '@/lib/safe';
import { importStudents, saveStudent, titleCase } from '@/lib/student-service';
import { todayISO } from '@/lib/ethiopian';
import { ethDate, str, int, type ActionState } from '@/lib/form';
import { normalizePhone } from '@/lib/utils';

const STATUSES = ['ACTIVE', 'TRANSFERRED', 'WITHDRAWN', 'GRADUATED'] as const;

async function readPhoto(f: FormData): Promise<{ data: Buffer; mime: string } | null | 'bad'> {
  const file = f.get('photo');
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 1_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'bad';
  return { data: Buffer.from(await file.arrayBuffer()), mime: file.type };
}

export async function saveStudentAction(_: ActionState, f: FormData): Promise<ActionState> {
  return attemptForm(async () => {
  const user = await actionUser(ACCESS.studentsEdit);
  const id = str(f, 'id') || null;
  const errs: Record<string, string> = {};
  const firstName = titleCase(str(f, 'firstName')), fatherName = titleCase(str(f, 'fatherName')), grandfatherName = titleCase(str(f, 'grandfatherName'));
  if (!firstName) errs.firstName = 'Required'; if (!fatherName) errs.fatherName = 'Required'; if (!grandfatherName) errs.grandfatherName = 'Required';
  const sex = str(f, 'sex'); if (sex !== 'M' && sex !== 'F') errs.sex = 'Choose sex';
  const dob = ethDate(f, 'dob'); if (!dob) errs.dob = 'Enter a valid Ethiopian date';
  else if (dob > todayISO()) errs.dob = 'Date of birth is in the future';
  const admittedOn = ethDate(f, 'admitted') ?? todayISO();
  const sectionId = int(f, 'sectionId'); if (!sectionId) errs.sectionId = 'Choose a class';
  const gName = str(f, 'guardianName'); if (!gName) errs.guardianName = 'Required';
  const gPhone = normalizePhone(str(f, 'guardianPhone')); if (!gPhone) errs.guardianPhone = 'Use 09XXXXXXXX, 07XXXXXXXX or +2519XXXXXXXX';
  const altRaw = str(f, 'guardianAltPhone'); const gAlt = altRaw ? normalizePhone(altRaw) : '';
  if (gAlt === null) errs.guardianAltPhone = 'Not a valid phone number';
  const discountPct = Math.min(100, Math.max(0, int(f, 'discountPct')));
  const photo = await readPhoto(f); if (photo === 'bad') errs.photo = 'Photo must be a JPEG/PNG under 1 MB';
  if (Object.keys(errs).length) return { error: 'Please fix the highlighted fields.', fieldErrors: errs };

  const year = await getCurrentYear();
  const [sec] = await db.select({ yearId: sections.academicYearId }).from(sections).where(eq(sections.id, sectionId));
  if (!sec || sec.yearId !== year?.id) return { error: 'That class is not part of the current academic year.' };

  const data = {
    firstName, fatherName, grandfatherName,
    firstNameAm: str(f, 'firstNameAm'), fatherNameAm: str(f, 'fatherNameAm'), grandfatherNameAm: str(f, 'grandfatherNameAm'),
    sex: sex as 'M' | 'F', dateOfBirth: dob!, bloodGroup: str(f, 'bloodGroup'), faydaId: str(f, 'faydaId').replace(/\s+/g, ' '),
    medicalNotes: str(f, 'medicalNotes'), previousSchool: str(f, 'previousSchool'),
    subcity: str(f, 'subcity'), woreda: str(f, 'woreda'), houseNo: str(f, 'houseNo'),
    sectionId, transport: f.get('transport') === 'on', discountPct, discountReason: discountPct ? str(f, 'discountReason') || 'Discount' : '',
    admittedOn, updatedAt: new Date(),
    ...(photo && photo !== 'bad' ? { photo: photo.data, photoMime: photo.mime, photoUpdatedAt: new Date() } : {}),
  };
  const studentId = await db.transaction(tx => saveStudent(tx, id, data, { name: gName, phone: gPhone!, altPhone: gAlt || '', occupation: str(f, 'guardianOccupation'), relation: str(f, 'guardianRelation') || 'Guardian' }, user.id));
  revalidatePath('/students');
  redirect(`/students/${studentId}${id ? '' : '?created=1'}`);
  });
}

export async function setStatusAction(studentId: string, status: string) {
  return attempt(async () => {
    const user = await actionUser(ACCESS.studentsEdit);
    if (!STATUSES.includes(status as never)) throw new UserError('Invalid status');
    await changeStatus(studentId, status as (typeof STATUSES)[number], user.id);
    revalidatePath(`/students/${studentId}`);
  });
}

/** Checks a pasted or uploaded list, then registers everyone on it. */
export async function importStudentsAction(text: string, checkOnly: boolean) {
  return attempt(async () => {
    const user = await actionUser(ACCESS.studentsEdit);
    if (text.length > 1_500_000) throw new UserError('That list is too large. Split it into smaller parts.');
    const r = await importStudents(parseCsv(text), user.id, checkOnly);
    if (r.created) revalidatePath('/students');
    return r;
  });
}

/** Creates (or resets) the parent portal login for a guardian. Returns the one-time password to hand over. */
export async function parentAccessAction(guardianId: string) {
  return attempt(async (): Promise<{ username: string; password: string }> => {
  const user = await actionUser(ACCESS.parentAccess);
  const [g] = await db.select().from(guardians).where(eq(guardians.id, guardianId));
  if (!g) throw new UserError('Guardian not found');
  const password = `${randomInt(1000, 9999)}-${randomInt(1000, 9999)}`;
  const hash = await hashPassword(password);
  if (g.userId) {
    await db.update(users).set({ passwordHash: hash, mustChangePassword: true, active: true, failedLogins: 0, lockedUntil: null }).where(eq(users.id, g.userId));
    await db.delete(sessions).where(eq(sessions.userId, g.userId));
    await audit(user.id, 'parent.reset_password', 'guardian', g.id);
    const [u] = await db.select({ username: users.username }).from(users).where(eq(users.id, g.userId));
    return { username: u.username, password };
  }
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, g.phone));
  if (existing.length) throw new UserError(`The username ${g.phone} is already used by another account.`);
  const [u] = await db.insert(users).values({ username: g.phone, name: g.name, phone: g.phone, role: 'PARENT', passwordHash: hash, mustChangePassword: true }).returning();
  await db.update(guardians).set({ userId: u.id }).where(eq(guardians.id, g.id));
  await audit(user.id, 'parent.create_login', 'guardian', g.id);
  return { username: g.phone, password };
  });
}
