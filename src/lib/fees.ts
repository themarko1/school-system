import 'server-only';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db, type Tx } from '@/db';
import { academicYears, charges, feeStructures, payments, paymentItems, sections, students } from '@/db/schema';
import { MONTHS, schoolMonthOf, toISO, todayISO } from './ethiopian';
import { getCurrentYear, getSettings, nextCounter } from './school';
import { audit } from './audit';
import { UserError } from './safe';
import { penaltyToAdd, planPayment } from './fee-math';

type Exec = typeof db | Tx;

/** Make sure a student has the right registration / tuition / transport charges for their section's academic year. */
export async function syncCharges(studentId: string, tx: Exec = db) {
  const [st] = await tx.select().from(students).where(eq(students.id, studentId));
  if (!st || !st.sectionId) return;
  const [sec] = await tx.select().from(sections).where(eq(sections.id, st.sectionId));
  const [year] = await tx.select().from(academicYears).where(eq(academicYears.id, sec.academicYearId));
  const [fee] = await tx.select().from(feeStructures).where(and(eq(feeStructures.academicYearId, year.id), eq(feeStructures.gradeLevelId, sec.gradeLevelId)));
  const settings = await getSettings();
  const today = todayISO();
  const existing = await chargesWithPaid(studentId, year.id, tx, true);
  const key = (k: string, m: number) => `${k}|${m}`;
  const byKey = new Map(existing.filter(c => c.kind !== 'OTHER' && c.kind !== 'PENALTY').map(c => [key(c.kind, c.month), c]));
  const expected = new Map<string, { kind: 'REGISTRATION' | 'TUITION' | 'TRANSPORT'; month: number; amount: number; dueDate: string; description: string }>();
  if (st.status === 'ACTIVE' && fee) {
    const firstMonth = st.admittedOn > year.startsOn ? Math.max(1, schoolMonthOf(st.admittedOn, year.ecYear)) : 1;
    expected.set(key('REGISTRATION', 0), { kind: 'REGISTRATION', month: 0, amount: fee.registrationFee, dueDate: st.admittedOn > year.startsOn ? st.admittedOn : year.startsOn, description: `Registration ${year.ecYear}` });
    const tuition = Math.round((fee.monthlyTuition * (100 - st.discountPct)) / 100);
    for (let m = firstMonth; m <= 10; m++) {
      const due = toISO(year.ecYear, m, Math.min(30, settings.dueDay));
      expected.set(key('TUITION', m), { kind: 'TUITION', month: m, amount: tuition, dueDate: due, description: `Tuition – ${MONTHS[m - 1]}` });
      if (st.transport && year.transportMonthly > 0) expected.set(key('TRANSPORT', m), { kind: 'TRANSPORT', month: m, amount: year.transportMonthly, dueDate: due, description: `School bus – ${MONTHS[m - 1]}` });
    }
  }
  const missing = [...expected].filter(([k]) => !byKey.has(k)).map(([, e]) => ({ studentId, academicYearId: year.id, ...e }));
  if (missing.length) await tx.insert(charges).values(missing).onConflictDoNothing();
  for (const [k, e] of expected) {
    const c = byKey.get(k);
    if (c && c.paid === 0 && (c.amount !== e.amount || c.voided || c.dueDate !== e.dueDate)) await tx.update(charges).set({ amount: e.amount, voided: false, dueDate: e.dueDate }).where(eq(charges.id, c.id));
  }
  // void unpaid charges that are no longer expected (e.g. bus cancelled, student withdrawn) — only future ones when withdrawn
  for (const [k, c] of byKey) {
    if (!expected.has(k) && !c.voided && c.paid === 0 && (st.status === 'ACTIVE' || c.dueDate > today)) await tx.update(charges).set({ voided: true }).where(eq(charges.id, c.id));
  }
}

export type ChargeRow = { id: string; academicYearId: number; ecYear: number; kind: 'REGISTRATION' | 'TUITION' | 'TRANSPORT' | 'PENALTY' | 'OTHER'; month: number; description: string; amount: number; dueDate: string; voided: boolean; waived: boolean; paid: number };

/** A student's charges with what has been paid on each. yearId null = every academic year. */
export async function chargesWithPaid(studentId: string, yearId: number | null, tx: Exec = db, includeVoided = false): Promise<ChargeRow[]> {
  const r = await tx.execute<ChargeRow>(sql`
    select c.id, c.academic_year_id as "academicYearId", y.ec_year as "ecYear", c.kind, c.month, c.description, c.amount, to_char(c.due_date, 'YYYY-MM-DD') as "dueDate", c.voided, c.waived,
      coalesce((select sum(pi.amount) from ${paymentItems} pi join ${payments} p on p.id = pi.payment_id where pi.charge_id = c.id and p.voided_at is null), 0)::int as paid
    from ${charges} c join ${academicYears} y on y.id = c.academic_year_id
    where c.student_id = ${studentId} ${yearId === null ? sql`` : sql`and c.academic_year_id = ${yearId}`} ${includeVoided ? sql`` : sql`and not c.voided`}
    order by c.due_date, c.kind`);
  return r.rows.map(x => ({ ...x, amount: Number(x.amount), paid: Number(x.paid), month: Number(x.month) }));
}

export type ChargeStatus = 'paid' | 'partial' | 'overdue' | 'due' | 'upcoming';
export function chargeStatus(c: ChargeRow, today = todayISO()): ChargeStatus {
  if (c.paid >= c.amount) return 'paid';
  if (c.dueDate > today) return c.paid > 0 ? 'partial' : 'upcoming';
  const graceEnd = c.dueDate; // due date is the last day to pay
  return today > graceEnd ? 'overdue' : 'due';
}

/** The account for one academic year, plus anything still unpaid from other years (arrears never drop out of sight). */
export async function studentAccount(studentId: string, yearId: number) {
  const settings = await getSettings(); const today = todayISO();
  const all = await chargesWithPaid(studentId, null, db, true);
  const live = all.filter(c => !c.voided && (c.academicYearId === yearId || c.paid < c.amount));
  const rows = live.map(c => ({ ...c, description: c.academicYearId === yearId || c.description.includes(String(c.ecYear)) ? c.description : `${c.description} ${c.ecYear}`, status: chargeStatus(c, today), outstanding: Math.max(0, c.amount - c.paid) }));
  const thisYear = rows.filter(r => r.academicYearId === yearId);
  return {
    rows, charges: all, dueNow: rows.filter(r => r.dueDate <= today).reduce((a, r) => a + r.outstanding, 0),
    arrears: rows.filter(r => r.academicYearId !== yearId && r.dueDate <= today).reduce((a, r) => a + r.outstanding, 0),
    penaltyEstimate: rows.reduce((a, r) => a + penaltyToAdd(all, r, settings.penaltyPct, today), 0), overdueCount: rows.filter(r => r.status === 'overdue').length,
    paidTotal: thisYear.reduce((a, r) => a + r.paid, 0), annualTotal: thisYear.reduce((a, r) => a + r.amount, 0),
  };
}

/** Balance due now and overdue count for many students at once, across all academic years. */
export async function balances(studentIds?: string[]) {
  const today = todayISO();
  if (studentIds && !studentIds.length) return new Map<string, { due: number; overdue: number }>();
  const r = await db.execute<{ student_id: string; due: string; overdue: string }>(sql`
    with paid as (
      select pi.charge_id, sum(pi.amount) as amt from ${paymentItems} pi join ${payments} p on p.id = pi.payment_id where p.voided_at is null group by pi.charge_id)
    select c.student_id,
      coalesce(sum(greatest(c.amount - coalesce(paid.amt, 0), 0)) filter (where c.due_date <= ${today}), 0) as due,
      count(*) filter (where c.due_date < ${today} and c.amount > coalesce(paid.amt, 0)) as overdue
    from ${charges} c left join paid on paid.charge_id = c.id
    where not c.voided ${studentIds ? sql`and c.student_id in ${studentIds}` : sql``}
    group by c.student_id`);
  return new Map(r.rows.map(x => [x.student_id, { due: Number(x.due), overdue: Number(x.overdue) }]));
}

export const METHOD_LABEL = { CASH: 'Cash', TELEBIRR: 'telebirr', CBE_BIRR: 'CBE Birr', BANK: 'Bank deposit' } as const;

export type PaymentInput = { studentId: string; chargeIds: string[]; amount?: number | null; expectedTotal?: number; method: keyof typeof METHOD_LABEL; reference: string; note: string; waivePenalty: boolean; userId: string };

export async function recordPayment(input: PaymentInput) {
  const settings = await getSettings(); const today = todayISO(); const year = await getCurrentYear();
  if (!year) throw new UserError('Set up the academic year first.');
  if (input.amount != null && (!Number.isInteger(input.amount) || input.amount <= 0)) throw new UserError('Enter the amount received.');
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'pay:' + input.studentId}))`);
    const [st] = await tx.select({ id: students.id }).from(students).where(eq(students.id, input.studentId));
    if (!st) throw new UserError('Student not found');
    const all = await chargesWithPaid(input.studentId, null, tx, true);
    const plan = planPayment({ charges: all, selected: input.chargeIds, amount: input.amount ?? null, today, penaltyPct: settings.penaltyPct, waive: input.waivePenalty });
    if (!plan.total) throw new UserError('Select at least one unpaid item.');
    if (input.expectedTotal !== undefined && input.expectedTotal !== plan.fullTotal) throw new UserError('This account changed since the page was opened. Reload the page and check the amount again.');
    if (input.amount != null && input.amount > plan.fullTotal) throw new UserError('The amount is more than the selected items. Select more items to pay in advance.');
    const penalty = async (p: { academicYearId: number; month: number; amount: number; reuseId: string | null }, waived: boolean) => {
      const v = { amount: p.amount, dueDate: today, voided: waived, waived };
      if (p.reuseId) { await tx.update(charges).set(v).where(eq(charges.id, p.reuseId)); return p.reuseId; }
      const [c] = await tx.insert(charges).values({ studentId: input.studentId, academicYearId: p.academicYearId, kind: 'PENALTY', month: p.month, description: `Late penalty – ${MONTHS[p.month - 1]}`, ...v }).returning({ id: charges.id });
      return c.id;
    };
    for (const w of plan.waived) await penalty({ ...w, reuseId: w.chargeId, amount: all.find(c => c.id === w.chargeId)?.amount ?? 0 }, true);
    const items: { chargeId: string; amount: number }[] = [];
    for (const l of plan.lines) { const chargeId = l.chargeId ?? (await penalty(l.newPenalty!, false)); if (l.pay > 0) items.push({ chargeId, amount: l.pay }); }
    const n = await nextCounter(tx, `receipt:${year.ecYear}`);
    const receiptNo = `RC${String(year.ecYear).slice(-2)}-${String(n).padStart(6, '0')}`;
    const [pay] = await tx.insert(payments).values({ receiptNo, studentId: input.studentId, paidOn: today, method: input.method, reference: input.reference, note: input.note, amount: plan.total, receivedBy: input.userId }).returning();
    await tx.insert(paymentItems).values(items.map(i => ({ ...i, paymentId: pay.id })));
    await audit(input.userId, 'payment.create', 'payment', pay.id, { receiptNo, total: plan.total, method: input.method, ...(plan.waived.length ? { penaltiesWaived: plan.waived.length } : {}) }, tx);
    return pay;
  });
}

/** Cancels a receipt. Late penalties that only this payment had billed are cancelled with it. */
export async function voidPayment(paymentId: string, reason: string, userId: string) {
  return db.transaction(async tx => {
    const [p] = await tx.select({ studentId: payments.studentId }).from(payments).where(eq(payments.id, paymentId));
    if (p) await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'pay:' + p.studentId}))`);
    const [r] = await tx.update(payments).set({ voidedAt: new Date(), voidedBy: userId, voidReason: reason }).where(and(eq(payments.id, paymentId), isNull(payments.voidedAt))).returning({ receiptNo: payments.receiptNo });
    if (!r) throw new UserError('Payment not found or already void.');
    const ids = (await tx.select({ id: paymentItems.chargeId }).from(paymentItems).where(eq(paymentItems.paymentId, paymentId))).map(i => i.id);
    if (ids.length) await tx.update(charges).set({ voided: true }).where(and(inArray(charges.id, ids), eq(charges.kind, 'PENALTY'),
      sql`not exists (select 1 from payment_items pi join payments p on p.id = pi.payment_id where pi.charge_id = ${charges.id} and p.voided_at is null)`));
    await audit(userId, 'payment.void', 'payment', paymentId, { receiptNo: r.receiptNo, reason }, tx);
    return r;
  });
}

/** An earlier, still valid payment that used the same bank or wallet reference. */
export async function referenceInUse(method: keyof typeof METHOD_LABEL, reference: string) {
  const [r] = await db.select({ receiptNo: payments.receiptNo, first: students.firstName, father: students.fatherName }).from(payments).innerJoin(students, eq(students.id, payments.studentId))
    .where(and(eq(payments.method, method), sql`upper(${payments.reference}) = ${reference.toUpperCase()}`, isNull(payments.voidedAt))).limit(1);
  return r ?? null;
}
