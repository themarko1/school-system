import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '@/db';
import { charges, gradeLevels, paymentItems, payments, sections, students, users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { getSettings } from '@/lib/school';
import { parentCanSee } from '@/lib/access';
import { METHOD_LABEL } from '@/lib/fees';
import { receiptUrl } from '@/lib/sign';
import { formatEth } from '@/lib/ethiopian';
import { formatBirr, fullName } from '@/lib/utils';
import { PrintToolbar } from '../../toolbar';

export const metadata = { title: 'Receipt' };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(['ADMIN', 'ACCOUNTANT', 'REGISTRAR', 'PARENT']);
  const { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await db.select({ p: payments, s: students, grade: gradeLevels.name, section: sections.name, cashier: users.name }).from(payments).innerJoin(students, eq(students.id, payments.studentId))
    .leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).leftJoin(users, eq(users.id, payments.receivedBy)).where(eq(payments.id, id));
  if (!p) notFound();
  if (user.role === 'PARENT' && !(await parentCanSee(user, p.s.id))) notFound();
  const items = await db.select({ amount: paymentItems.amount, description: charges.description }).from(paymentItems).innerJoin(charges, eq(charges.id, paymentItems.chargeId)).where(eq(paymentItems.paymentId, id));
  const s = await getSettings();
  const qr = await QRCode.toString(receiptUrl(p.p.receiptNo, p.p.amount), { type: 'svg', margin: 0 });
  return (
    <>
      <PrintToolbar title={`Receipt ${p.p.receiptNo}`} />
      <div className="mx-auto my-4 w-[80mm] max-w-[calc(100vw-1.5rem)] bg-white p-5 sm:my-8 sm:p-6 print:max-w-none text-[12px] shadow-sm print:my-0 print:shadow-none">
        <div className="text-center"><div className="text-sm font-semibold">{s.name}</div>{s.nameAm && <div>{s.nameAm}</div>}<div className="text-zinc-500">{s.address}{s.phone ? ` · ${s.phone}` : ''}</div>
          <div className="mt-3 font-semibold tracking-wide">OFFICIAL RECEIPT</div><div className="font-mono">{p.p.receiptNo}</div>
          {p.p.voidedAt && <div className="mt-2 rounded bg-red-50 py-1 font-semibold text-red-700">VOID — {p.p.voidReason}</div>}</div>
        <hr className="my-3 border-dashed" />
        <Row l="Student" r={fullName(p.s)} b /><Row l="Student no." r={p.s.studentNo} /><Row l="Class" r={p.grade ? `${p.grade} ${p.section}` : '—'} /><Row l="Date" r={`${formatEth(p.p.paidOn)} E.C.`} />
        <hr className="my-3 border-dashed" />
        {items.map((i, k) => <Row key={k} l={i.description} r={formatBirr(i.amount, { decimals: true })} />)}
        <hr className="my-3 border-dashed" />
        <Row l="Total paid" r={formatBirr(p.p.amount, { decimals: true })} b big />
        <Row l="Method" r={`${METHOD_LABEL[p.p.method]}${p.p.reference ? ` · ${p.p.reference}` : ''}`} /><Row l="Received by" r={p.cashier ?? '—'} />
        <div className="mt-4 flex items-center gap-3"><div className="size-20 shrink-0 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} /><p className="text-[10px] text-zinc-500">Scan to check this receipt is genuine. Keep it for your records.</p></div>
      </div>
    </>
  );
}
function Row({ l, r, b, big }: { l: string; r: string; b?: boolean; big?: boolean }) {
  return <div className={`flex justify-between gap-3 py-0.5 ${big ? 'text-sm' : ''}`}><span className="text-zinc-500">{l}</span><span className={`text-right ${b ? 'font-semibold' : ''}`}>{r}</span></div>;
}
