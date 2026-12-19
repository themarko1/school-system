'use server';
import { eq, isNull, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { payments } from '@/db/schema';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { recordPayment, METHOD_LABEL } from '@/lib/fees';
import { audit } from '@/lib/audit';

export async function collectAction(input: { studentId: string; chargeIds: string[]; method: string; reference: string; note: string; waivePenalty: boolean }) {
  const user = await actionUser(ACCESS.fees);
  if (!(input.method in METHOD_LABEL)) throw new Error('Choose a payment method');
  const reference = input.reference.trim().slice(0, 80);
  if (input.method !== 'CASH' && reference.length < 4) throw new Error('Enter the transaction or bank slip reference.');
  if (input.waivePenalty && user.role !== 'ADMIN') throw new Error('Only an administrator can waive late penalties.');
  const p = await recordPayment({ ...input, reference, note: input.note.slice(0, 300), method: input.method as keyof typeof METHOD_LABEL, userId: user.id });
  revalidatePath('/fees'); revalidatePath(`/students/${input.studentId}`);
  return { id: p.id, receiptNo: p.receiptNo };
}

export async function voidPaymentAction(paymentId: string, reason: string) {
  const user = await actionUser(ACCESS.feesVoid);
  if (reason.trim().length < 5) throw new Error('Give a reason (at least 5 characters).');
  const r = await db.update(payments).set({ voidedAt: new Date(), voidedBy: user.id, voidReason: reason.trim() }).where(and(eq(payments.id, paymentId), isNull(payments.voidedAt))).returning({ id: payments.id, receiptNo: payments.receiptNo });
  if (!r.length) throw new Error('Payment not found or already void.');
  await audit(user.id, 'payment.void', 'payment', paymentId, { receiptNo: r[0].receiptNo, reason });
  revalidatePath('/fees/payments');
}
