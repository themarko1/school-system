import { and, asc, eq, gte, lte, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { payments, students, users } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { METHOD_LABEL } from '@/lib/fees';
import { csvResponse } from '@/lib/csv';
import { dayParam } from '@/lib/params';
import { formatEth } from '@/lib/ethiopian';

export async function GET(req: Request) {
  const u = await getCurrentUser(); if (!u || !can(u.role, 'fees')) return new Response('Forbidden', { status: 403 });
  const sp = new URL(req.url).searchParams; const w: SQL[] = [];
  const d = (k: string) => dayParam(sp.get(k));
  if (d('from')) w.push(gte(payments.paidOn, d('from')!)); if (d('to')) w.push(lte(payments.paidOn, d('to')!));
  if (sp.get('method') && Object.hasOwn(METHOD_LABEL, sp.get('method')!)) w.push(eq(payments.method, sp.get('method') as 'CASH'));
  const rows = await db.select({ p: payments, no: students.studentNo, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, cashier: users.name }).from(payments)
    .innerJoin(students, eq(students.id, payments.studentId)).leftJoin(users, eq(users.id, payments.receivedBy)).where(and(...w)).orderBy(asc(payments.createdAt));
  const out = [['Receipt', 'Date (E.C.)', 'Date (G.C.)', 'Student no.', 'Student', 'Method', 'Reference', 'Amount (ETB)', 'Received by', 'Status', 'Void reason'],
    ...rows.map(r => [r.p.receiptNo, formatEth(r.p.paidOn, 'short'), r.p.paidOn, r.no, `${r.f} ${r.fa} ${r.g}`, METHOD_LABEL[r.p.method], r.p.reference, (r.p.amount / 100).toFixed(2), r.cashier ?? '', r.p.voidedAt ? 'VOID' : 'OK', r.p.voidReason ?? ''])];
  return csvResponse(out, 'payments.csv');
}
