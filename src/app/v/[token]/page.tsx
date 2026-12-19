import { eq } from 'drizzle-orm';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { db } from '@/db';
import { gradeLevels, sections, students } from '@/db/schema';
import { getSettings } from '@/lib/school';
import { parseCardToken, photoSig } from '@/lib/sign';
import { getCurrentYear } from '@/lib/school';
import { fullName } from '@/lib/utils';

export const metadata = { title: 'ID card verification', robots: { index: false } };

export default async function VerifyCard({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await getSettings(); const year = await getCurrentYear();
  const parsed = parseCardToken(token);
  let student: { id: string; firstName: string; fatherName: string; grandfatherName: string; status: string; studentNo: string; grade: string | null; section: string | null; updated: Date | null } | undefined;
  if (parsed?.valid) {
    [student] = await db.select({ id: students.id, firstName: students.firstName, fatherName: students.fatherName, grandfatherName: students.grandfatherName, status: students.status, studentNo: students.studentNo, grade: gradeLevels.name, section: sections.name, updated: students.photoUpdatedAt })
      .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(eq(students.studentNo, parsed.studentNo));
  }
  const expired = !!parsed && !!year && parsed.ecYear !== year.ecYear;
  const ok = !!student && student.status === 'ACTIVE' && !expired;
  const reason = !parsed || !parsed.valid ? 'This QR code was not issued by the school, or it has been altered.' : !student ? 'No student with this number.' : expired ? `This card was issued for ${parsed.ecYear} E.C. and is no longer valid.` : student.status !== 'ACTIVE' ? 'This student is no longer enrolled.' : '';
  return (
    <main className="grid min-h-screen place-items-center bg-sidebar px-4">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border bg-background shadow-sm">
        <div className="border-b px-5 py-4 text-center"><div className="text-sm font-semibold">{s.name}</div><div className="text-xs text-muted-foreground">Student ID card check</div></div>
        <div className="p-6 text-center">
          {student && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/photos/${student.id}?s=${photoSig(student.id, String(student.updated?.getTime() ?? 0))}&v=${student.updated?.getTime() ?? 0}`} alt="" className="mx-auto mb-4 h-32 w-24 rounded-lg border object-cover" />
          )}
          <div className={`mx-auto mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {ok ? <CircleCheck className="size-4" /> : <TriangleAlert className="size-4" />}{ok ? 'Valid student ID' : 'Not valid'}
          </div>
          {student && <><div className="text-lg font-semibold">{fullName(student)}</div><div className="text-sm text-muted-foreground">{student.studentNo}{student.grade ? ` · ${student.grade} ${student.section}` : ''}</div></>}
          {!ok && <p className="mt-3 text-sm text-muted-foreground">{reason}</p>}
        </div>
        <div className="border-t bg-sidebar px-5 py-3 text-center text-xs text-muted-foreground">{s.phone}</div>
      </div>
    </main>
  );
}
