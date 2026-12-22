import {
  pgTable, pgEnum, text, integer, smallint, boolean, timestamp, date, uuid, serial, bigserial,
  jsonb, numeric, primaryKey, uniqueIndex, index, customType,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

export const roleEnum = pgEnum('role', ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER', 'GATE', 'PARENT']);
export const sexEnum = pgEnum('sex', ['M', 'F']);
export const studentStatusEnum = pgEnum('student_status', ['ACTIVE', 'TRANSFERRED', 'WITHDRAWN', 'GRADUATED']);
export const attendanceStatusEnum = pgEnum('attendance_status', ['P', 'L', 'A', 'E']);
export const attendanceSourceEnum = pgEnum('attendance_source', ['GATE', 'MANUAL']);
export const directionEnum = pgEnum('scan_direction', ['IN', 'OUT']);
export const chargeKindEnum = pgEnum('charge_kind', ['REGISTRATION', 'TUITION', 'TRANSPORT', 'PENALTY', 'OTHER']);
export const payMethodEnum = pgEnum('pay_method', ['CASH', 'TELEBIRR', 'CBE_BIRR', 'BANK']);

/* ---------- School & users ---------- */
export const schoolSettings = pgTable('school_settings', {
  id: integer('id').primaryKey().default(1),
  name: text('name').notNull().default('My School'),
  nameAm: text('name_am').notNull().default(''),
  motto: text('motto').notNull().default(''),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  idPrefix: text('id_prefix').notNull().default('STU'),
  brandColor: text('brand_color').notNull().default('#16a34a'),
  logo: bytea('logo'),
  logoMime: text('logo_mime'),
  lateAfter: text('late_after').notNull().default('08:15'),
  passMark: integer('pass_mark').notNull().default(50),
  maxFailedSubjects: integer('max_failed_subjects').notNull().default(2),
  dueDay: integer('due_day').notNull().default(10),
  penaltyPct: integer('penalty_pct').notNull().default(5),
  directorName: text('director_name').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: text('username').notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  role: roleEnum('role').notNull(),
  passwordHash: text('password_hash').notNull(),
  active: boolean('active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(true),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex('users_username_key').on(sql`lower(${t.username})`)]);

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), // sha256 of the cookie token
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  ip: text('ip'),
  userAgent: text('user_agent'),
}, t => [index('sessions_user_idx').on(t.userId)]);

/* ---------- Academic structure ---------- */
export const academicYears = pgTable('academic_years', {
  id: serial('id').primaryKey(),
  ecYear: integer('ec_year').notNull().unique(),
  startsOn: date('starts_on').notNull(),
  term2StartsOn: date('term2_starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  transportMonthly: integer('transport_monthly').notNull().default(0), // cents
  isCurrent: boolean('is_current').notNull().default(false),
});

export const gradeLevels = pgTable('grade_levels', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  nameAm: text('name_am').notNull().default(''),
  stage: text('stage').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  nameAm: text('name_am').notNull().default(''),
});

export const gradeSubjects = pgTable('grade_subjects', {
  gradeLevelId: integer('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  stream: text('stream').notNull().default(''), // '' = all streams; 'Natural' / 'Social' for grades 11–12
  sortOrder: integer('sort_order').notNull().default(0),
}, t => [primaryKey({ columns: [t.gradeLevelId, t.subjectId, t.stream] })]);

export const sections = pgTable('sections', {
  id: serial('id').primaryKey(),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id),
  gradeLevelId: integer('grade_level_id').notNull().references(() => gradeLevels.id),
  name: text('name').notNull(),
  stream: text('stream').notNull().default(''),
  room: text('room').notNull().default(''),
  capacity: integer('capacity').notNull().default(40),
  homeroomTeacherId: uuid('homeroom_teacher_id').references(() => users.id, { onDelete: 'set null' }),
}, t => [uniqueIndex('sections_year_grade_name_key').on(t.academicYearId, t.gradeLevelId, t.name)]);

export const teachingAssignments = pgTable('teaching_assignments', {
  sectionId: integer('section_id').notNull().references(() => sections.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  teacherId: uuid('teacher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
}, t => [primaryKey({ columns: [t.sectionId, t.subjectId] })]);

/** Whether a class's semester results are visible to parents, and whether teachers can still edit the marks. */
export const resultReleases = pgTable('result_releases', {
  sectionId: integer('section_id').notNull().references(() => sections.id, { onDelete: 'cascade' }),
  term: smallint('term').notNull(),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  lockedAt: timestamp('locked_at', { withTimezone: true }),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
}, t => [primaryKey({ columns: [t.sectionId, t.term] })]);

/* ---------- Timetable ---------- */
export const periods = pgTable('periods', {
  id: serial('id').primaryKey(),
  label: text('label').notNull(),
  startsAt: text('starts_at').notNull(), // HH:MM
  endsAt: text('ends_at').notNull(),
  isBreak: boolean('is_break').notNull().default(false),
});

export const timetableSlots = pgTable('timetable_slots', {
  sectionId: integer('section_id').notNull().references(() => sections.id, { onDelete: 'cascade' }),
  day: smallint('day').notNull(), // 1 = Monday … 6 = Saturday
  periodId: integer('period_id').notNull().references(() => periods.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
}, t => [primaryKey({ columns: [t.sectionId, t.day, t.periodId] })]);

/* ---------- Students & guardians ---------- */
export const students = pgTable('students', {
  id: uuid('id').primaryKey().defaultRandom(),
  studentNo: text('student_no').notNull().unique(),
  firstName: text('first_name').notNull(),
  fatherName: text('father_name').notNull(),
  grandfatherName: text('grandfather_name').notNull(),
  firstNameAm: text('first_name_am').notNull().default(''),
  fatherNameAm: text('father_name_am').notNull().default(''),
  grandfatherNameAm: text('grandfather_name_am').notNull().default(''),
  sex: sexEnum('sex').notNull(),
  dateOfBirth: date('date_of_birth').notNull(),
  bloodGroup: text('blood_group').notNull().default(''),
  faydaId: text('fayda_id').notNull().default(''),
  medicalNotes: text('medical_notes').notNull().default(''),
  previousSchool: text('previous_school').notNull().default(''),
  subcity: text('subcity').notNull().default(''),
  woreda: text('woreda').notNull().default(''),
  houseNo: text('house_no').notNull().default(''),
  status: studentStatusEnum('status').notNull().default('ACTIVE'),
  admittedOn: date('admitted_on').notNull(),
  sectionId: integer('section_id').references(() => sections.id, { onDelete: 'set null' }),
  transport: boolean('transport').notNull().default(false),
  discountPct: integer('discount_pct').notNull().default(0),
  discountReason: text('discount_reason').notNull().default(''),
  photo: bytea('photo'),
  photoMime: text('photo_mime'),
  photoUpdatedAt: timestamp('photo_updated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [index('students_section_idx').on(t.sectionId), index('students_status_idx').on(t.status)]);

/** One row per student per academic year. students.section_id is only the class in the current year; this keeps the history. */
export const enrollments = pgTable('enrollments', {
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id),
  sectionId: integer('section_id').notNull().references(() => sections.id),
  outcome: text('outcome').notNull().default(''), // '' | PROMOTED | REPEATED | GRADUATED | LEFT
  finalAverage: numeric('final_average', { precision: 5, scale: 2 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.studentId, t.academicYearId] }), index('enrollments_section_idx').on(t.sectionId)]);

export const guardians = pgTable('guardians', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  altPhone: text('alt_phone').notNull().default(''),
  occupation: text('occupation').notNull().default(''),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex('guardians_phone_key').on(t.phone)]);

export const studentGuardians = pgTable('student_guardians', {
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  guardianId: uuid('guardian_id').notNull().references(() => guardians.id, { onDelete: 'cascade' }),
  relation: text('relation').notNull().default('Guardian'),
  isPrimary: boolean('is_primary').notNull().default(true),
}, t => [primaryKey({ columns: [t.studentId, t.guardianId] }), index('student_guardians_guardian_idx').on(t.guardianId)]);

/* ---------- Attendance ---------- */
export const attendance = pgTable('attendance', {
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  date: date('date').notNull(),
  status: attendanceStatusEnum('status').notNull(),
  source: attendanceSourceEnum('source').notNull(),
  arrivedAt: text('arrived_at'), // HH:MM local time from the gate scan
  recordedBy: uuid('recorded_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.studentId, t.date] }), index('attendance_date_idx').on(t.date)]);

export const gateScans = pgTable('gate_scans', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  scannedAt: timestamp('scanned_at', { withTimezone: true }).notNull().defaultNow(),
  localDate: date('local_date').notNull(),
  localTime: text('local_time').notNull(),
  direction: directionEnum('direction').notNull(),
  scannedBy: uuid('scanned_by').references(() => users.id, { onDelete: 'set null' }),
}, t => [index('gate_scans_date_idx').on(t.localDate), index('gate_scans_student_idx').on(t.studentId, t.localDate)]);

/* ---------- Assessment ---------- */
export const assessmentComponents = pgTable('assessment_components', {
  id: serial('id').primaryKey(),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  maxScore: integer('max_score').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const marks = pgTable('marks', {
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id),
  componentId: integer('component_id').notNull().references(() => assessmentComponents.id, { onDelete: 'cascade' }),
  term: smallint('term').notNull(),
  sectionId: integer('section_id').notNull().references(() => sections.id),
  score: numeric('score', { precision: 5, scale: 2 }).notNull(),
  enteredBy: uuid('entered_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.studentId, t.subjectId, t.componentId, t.term] }), index('marks_section_idx').on(t.sectionId, t.term)]);

export const conductGrades = pgTable('conduct_grades', {
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id),
  term: smallint('term').notNull(),
  grade: text('grade').notNull(),
  comment: text('comment').notNull().default(''),
}, t => [primaryKey({ columns: [t.studentId, t.academicYearId, t.term] })]);

/* ---------- Fees ---------- */
export const feeStructures = pgTable('fee_structures', {
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id, { onDelete: 'cascade' }),
  gradeLevelId: integer('grade_level_id').notNull().references(() => gradeLevels.id),
  monthlyTuition: integer('monthly_tuition').notNull(), // cents
  registrationFee: integer('registration_fee').notNull(), // cents
}, t => [primaryKey({ columns: [t.academicYearId, t.gradeLevelId] })]);

export const charges = pgTable('charges', {
  id: uuid('id').primaryKey().defaultRandom(),
  studentId: uuid('student_id').notNull().references(() => students.id, { onDelete: 'cascade' }),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id),
  kind: chargeKindEnum('kind').notNull(),
  month: smallint('month').notNull().default(0), // 1–10 = Meskerem..Sene, 0 = not monthly
  description: text('description').notNull().default(''),
  amount: integer('amount').notNull(), // cents
  dueDate: date('due_date').notNull(),
  voided: boolean('voided').notNull().default(false),
  waived: boolean('waived').notNull().default(false), // penalty forgiven by an administrator; never billed again
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [
  index('charges_student_idx').on(t.studentId, t.academicYearId),
  uniqueIndex('charges_unique_monthly').on(t.studentId, t.academicYearId, t.kind, t.month).where(sql`kind <> 'OTHER'`),
]);

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  receiptNo: text('receipt_no').notNull().unique(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  paidOn: date('paid_on').notNull(),
  method: payMethodEnum('method').notNull(),
  reference: text('reference').notNull().default(''),
  amount: integer('amount').notNull(), // cents
  receivedBy: uuid('received_by').references(() => users.id, { onDelete: 'set null' }),
  note: text('note').notNull().default(''),
  voidedAt: timestamp('voided_at', { withTimezone: true }),
  voidedBy: uuid('voided_by').references(() => users.id, { onDelete: 'set null' }),
  voidReason: text('void_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [index('payments_student_idx').on(t.studentId), index('payments_date_idx').on(t.paidOn)]);

export const paymentItems = pgTable('payment_items', {
  paymentId: uuid('payment_id').notNull().references(() => payments.id, { onDelete: 'cascade' }),
  chargeId: uuid('charge_id').notNull().references(() => charges.id),
  amount: integer('amount').notNull(),
}, t => [primaryKey({ columns: [t.paymentId, t.chargeId] }), index('payment_items_charge_idx').on(t.chargeId)]);

/* ---------- Communication ---------- */
export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  audience: text('audience').notNull().default('ALL'), // ALL | STAFF | PARENTS
  sectionId: integer('section_id').references(() => sections.id, { onDelete: 'cascade' }), // parents of one class only
  pinned: boolean('pinned').notNull().default(false),
  expiresOn: date('expires_on'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [index('announcements_created_idx').on(t.createdAt)]);

export const calendarEvents = pgTable('calendar_events', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  kind: text('kind').notNull().default('EVENT'), // HOLIDAY | BREAK | EXAM | EVENT
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
}, t => [uniqueIndex('calendar_events_title_start_key').on(t.title, t.startsOn)]);

/* ---------- System ---------- */
export const counters = pgTable('counters', {
  key: text('key').primaryKey(),
  value: integer('value').notNull().default(0),
});

export const auditLogs = pgTable('audit_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entity: text('entity').notNull().default(''),
  entityId: text('entity_id').notNull().default(''),
  detail: jsonb('detail'),
}, t => [index('audit_at_idx').on(t.at), index('audit_entity_idx').on(t.entity, t.entityId)]);

export type User = typeof users.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
