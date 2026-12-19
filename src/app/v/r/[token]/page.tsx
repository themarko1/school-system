import { eq } from 'drizzle-orm';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { db } from '@/db';
import { payments, students } from '@/db/schema';
import { getSettings } from '@/lib/school';
import { verify } from '@/lib/sign';
import { formatEth } from '@/lib/ethiopian';
import { formatBirr } from '@/lib/utils';

export const metadata = { title: 'Receipt verification', robots: { index: false } };

export default async function VerifyReceipt({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [receiptNo, sig] = decodeURIComponent(token).split('~');
  const s = await getSettings();
  const [p] = receiptNo ? await db.select({ receiptNo: payments.receiptNo, amount: payments.amount, paidOn: payments.paidOn, voidedAt: payments.voidedAt, first: students.firstName, father: students.fatherName, no: students.studentNo })
    .from(payments).innerJoin(students, eq(students.id, payments.studentId)).where(eq(payments.receiptNo, receiptNo)) : [];
  const ok = !!p && verify(`rcpt|${p.receiptNo}|${p.amount}`, sig ?? '') && !p.voidedAt;
  return (
    <main className="grid min-h-screen place-items-center bg-sidebar px-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-6 text-center shadow-sm">
        <div className="text-sm font-semibold">{s.name}</div><div className="mb-5 text-xs text-muted-foreground">Receipt check</div>
        <div className={`mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{ok ? <CircleCheck className="size-4" /> : <TriangleAlert className="size-4" />}{ok ? 'Genuine receipt' : p?.voidedAt ? 'Receipt cancelled' : 'Not a valid receipt'}</div>
        {p && ok && <div className="text-sm"><div className="font-mono">{p.receiptNo}</div><div className="mt-1 text-2xl font-semibold">{formatBirr(p.amount, { decimals: true })}</div><div className="text-muted-foreground">{p.first} {p.father} · {p.no}</div><div className="text-muted-foreground">{formatEth(p.paidOn)}</div></div>}
      </div>
    </main>
  );
}
