import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db, type Tx } from '@/db';
import { academicYears, charges, feeStructures, payments, paymentItems, sections, students } from '@/db/schema';
import { MONTHS, schoolMonthOf, toISO, todayISO } from './ethiopian';
import { getSettings, nextCounter } from './school';
import { audit } from './audit';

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
  for (const [k, e] of expected) {
    const c = byKey.get(k);
    if (!c) await tx.insert(charges).values({ studentId, academicYearId: year.id, ...e }).onConflictDoNothing();
    else if (c.paid === 0 && (c.amount !== e.amount || c.voided || c.dueDate !== e.dueDate)) await tx.update(charges).set({ amount: e.amount, voided: false, dueDate: e.dueDate }).where(eq(charges.id, c.id));
  }
  // void unpaid charges that are no longer expected (e.g. bus cancelled, student withdrawn) — only future ones when withdrawn
  for (const [k, c] of byKey) {
    if (!expected.has(k) && !c.voided && c.paid === 0 && (st.status === 'ACTIVE' || c.dueDate > today)) await tx.update(charges).set({ voided: true }).where(eq(charges.id, c.id));
  }
}

export type ChargeRow = { id: string; kind: 'REGISTRATION' | 'TUITION' | 'TRANSPORT' | 'PENALTY' | 'OTHER'; month: number; description: string; amount: number; dueDate: string; voided: boolean; paid: number };

export async function chargesWithPaid(studentId: string, yearId: number, tx: Exec = db, includeVoided = false): Promise<ChargeRow[]> {
  const r = await tx.execute<ChargeRow & { due_date: string }>(sql`
    select c.id, c.kind, c.month, c.description, c.amount, to_char(c.due_date, 'YYYY-MM-DD') as "dueDate", c.voided,
      coalesce((select sum(pi.amount) from ${paymentItems} pi join ${payments} p on p.id = pi.payment_id where pi.charge_id = c.id and p.voided_at is null), 0)::int as paid
    from ${charges} c where c.student_id = ${studentId} and c.academic_year_id = ${yearId} ${includeVoided ? sql`` : sql`and not c.voided`}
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

export async function studentAccount(studentId: string, yearId: number) {
  const settings = await getSettings(); const today = todayISO();
  const list = await chargesWithPaid(studentId, yearId);
  const rows = list.map(c => ({ ...c, status: chargeStatus(c, today), outstanding: Math.max(0, c.amount - c.paid) }));
  const dueNow = rows.filter(r => r.dueDate <= today).reduce((a, r) => a + r.outstanding, 0);
  const penaltyMonths = new Set(rows.filter(r => r.kind === 'PENALTY').map(r => r.month));
  const penaltyEstimate = rows.filter(r => r.kind === 'TUITION' && r.status === 'overdue' && !penaltyMonths.has(r.month)).reduce((a, r) => a + Math.round((r.amount * settings.penaltyPct) / 100), 0);
  return {
    rows, dueNow, penaltyEstimate, overdueCount: rows.filter(r => r.status === 'overdue').length,
    paidTotal: rows.reduce((a, r) => a + r.paid, 0), annualTotal: rows.reduce((a, r) => a + r.amount, 0),
  };
}

/** Balance due now and overdue count for many students at once. */
export async function balances(yearId: number, studentIds?: string[]) {
  const today = todayISO();
  if (studentIds && !studentIds.length) return new Map<string, { due: number; overdue: number }>();
  const r = await db.execute<{ student_id: string; due: string; overdue: string }>(sql`
    with paid as (
      select pi.charge_id, sum(pi.amount) as amt from ${paymentItems} pi join ${payments} p on p.id = pi.payment_id where p.voided_at is null group by pi.charge_id)
    select c.student_id,
      coalesce(sum(greatest(c.amount - coalesce(paid.amt, 0), 0)) filter (where c.due_date <= ${today}), 0) as due,
      count(*) filter (where c.due_date < ${today} and c.amount > coalesce(paid.amt, 0)) as overdue
    from ${charges} c left join paid on paid.charge_id = c.id
    where c.academic_year_id = ${yearId} and not c.voided ${studentIds ? sql`and c.student_id in ${studentIds}` : sql``}
    group by c.student_id`);
  return new Map(r.rows.map(x => [x.student_id, { due: Number(x.due), overdue: Number(x.overdue) }]));
}

export const METHOD_LABEL = { CASH: 'Cash', TELEBIRR: 'telebirr', CBE_BIRR: 'CBE Birr', BANK: 'Bank deposit' } as const;

export async function recordPayment(input: { studentId: string; chargeIds: string[]; method: keyof typeof METHOD_LABEL; reference: string; note: string; waivePenalty: boolean; userId: string }) {
  const settings = await getSettings(); const today = todayISO();
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'pay:' + input.studentId}))`);
    const [st] = await tx.select({ id: students.id, sectionId: students.sectionId }).from(students).where(eq(students.id, input.studentId));
    if (!st) throw new Error('Student not found');
    const sel = await tx.select().from(charges).where(and(eq(charges.studentId, input.studentId), inArray(charges.id, input.chargeIds), eq(charges.voided, false)));
    if (!sel.length) throw new Error('Select at least one item to pay.');
    const yearId = sel[0].academicYearId;
    const all = await chargesWithPaid(input.studentId, yearId, tx);
    const paidMap = new Map(all.map(c => [c.id, c.paid]));
    const ids = new Set(sel.map(c => c.id));
    // add late penalties for overdue tuition months being paid now
    if (!input.waivePenalty && settings.penaltyPct > 0) {
      for (const c of sel.filter(c => c.kind === 'TUITION' && c.dueDate < today)) {
        const exists = all.find(x => x.kind === 'PENALTY' && x.month === c.month);
        if (exists) { ids.add(exists.id); continue; }
        const [p] = await tx.insert(charges).values({ studentId: input.studentId, academicYearId: yearId, kind: 'PENALTY', month: c.month, amount: Math.round((c.amount * settings.penaltyPct) / 100), dueDate: today, description: `Late penalty – ${MONTHS[c.month - 1]}` }).onConflictDoNothing().returning();
        if (p) { ids.add(p.id); paidMap.set(p.id, 0); sel.push(p); }
      }
    }
    const items = sel.filter(c => ids.has(c.id)).map(c => ({ chargeId: c.id, amount: c.amount - (paidMap.get(c.id) ?? 0) })).filter(i => i.amount > 0);
    if (!items.length) throw new Error('These items are already paid.');
    const total = items.reduce((a, i) => a + i.amount, 0);
    const [yr] = await tx.select({ ecYear: academicYears.ecYear }).from(academicYears).where(eq(academicYears.id, yearId));
    const n = await nextCounter(tx, `receipt:${yr.ecYear}`);
    const receiptNo = `RC${String(yr.ecYear).slice(-2)}-${String(n).padStart(6, '0')}`;
    const [pay] = await tx.insert(payments).values({ receiptNo, studentId: input.studentId, paidOn: today, method: input.method, reference: input.reference, note: input.note, amount: total, receivedBy: input.userId }).returning();
    await tx.insert(paymentItems).values(items.map(i => ({ ...i, paymentId: pay.id })));
    await audit(input.userId, 'payment.create', 'payment', pay.id, { receiptNo, total, method: input.method }, tx);
    return pay;
  });
}
