'use server';
import { revalidatePath } from 'next/cache';
import { actionUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { recordPayment, referenceInUse, voidPayment, METHOD_LABEL } from '@/lib/fees';
import { attempt, UserError } from '@/lib/safe';

export async function collectAction(input: { studentId: string; chargeIds: string[]; amount: number; expectedTotal: number; method: string; reference: string; note: string; waivePenalty: boolean; sameReferenceOk: boolean }) {
  return attempt(async () => {
    const user = await actionUser(ACCESS.fees);
    if (!Object.hasOwn(METHOD_LABEL, input.method)) throw new UserError('Choose a payment method');
    const method = input.method as keyof typeof METHOD_LABEL;
    const reference = input.reference.trim().slice(0, 80);
    if (method !== 'CASH' && reference.length < 4) throw new UserError('Enter the transaction or bank slip reference.');
    if (input.waivePenalty && user.role !== 'ADMIN') throw new UserError('Only an administrator can waive late penalties.');
    if (method !== 'CASH' && !input.sameReferenceOk) {
      const used = await referenceInUse(method, reference);
      if (used) return { usedOn: `${used.receiptNo} (${used.first} ${used.father})` };
    }
    const p = await recordPayment({ studentId: input.studentId, chargeIds: input.chargeIds, amount: input.amount, expectedTotal: input.expectedTotal, waivePenalty: input.waivePenalty, reference, note: input.note.slice(0, 300), method, userId: user.id });
    revalidatePath('/fees'); revalidatePath(`/students/${input.studentId}`);
    return { id: p.id, receiptNo: p.receiptNo };
  });
}

export async function voidPaymentAction(paymentId: string, reason: string) {
  return attempt(async () => {
    const user = await actionUser(ACCESS.feesVoid);
    if (reason.trim().length < 5) throw new UserError('Give a reason (at least 5 characters).');
    await voidPayment(paymentId, reason.trim().slice(0, 300), user.id);
    revalidatePath('/fees/payments');
  });
}
