import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear } from '@/lib/school';
import { primaryGuardian, sectionsWithCounts } from '@/lib/queries';
import { fullName } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StudentForm } from '../../student-form';

export default async function EditStudent({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(ACCESS.studentsEdit);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [s] = await db.select().from(students).where(eq(students.id, id)); if (!s) notFound();
  const [year, secs, g] = await Promise.all([getCurrentYear(), sectionsWithCounts(), primaryGuardian(id)]);
  const { photo: _p, ...rest } = s;
  return (
    <>
      <PageHeader title={`Edit ${fullName(s)}`} description={s.studentNo} back={{ href: `/students/${id}`, label: 'Back to profile' }} />
      <StudentForm sections={secs} ecYear={year?.ecYear ?? 2019} cancelHref={`/students/${id}`} photoUrl={`/api/photos/${id}?v=${s.photoUpdatedAt?.getTime() ?? 0}`}
        student={{ ...rest, photoUpdatedAt: null, createdAt: null, updatedAt: null } as never} guardian={g ?? undefined} />
    </>
  );
}
