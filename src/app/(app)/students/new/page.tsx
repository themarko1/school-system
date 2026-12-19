import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear } from '@/lib/school';
import { sectionsWithCounts } from '@/lib/queries';
import { PageHeader, Empty } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StudentForm } from '../student-form';

export const metadata = { title: 'New admission' };

export default async function NewStudent() {
  await requireUser(ACCESS.studentsEdit);
  const [year, secs] = await Promise.all([getCurrentYear(), sectionsWithCounts()]);
  return (
    <>
      <PageHeader title="New admission" description="The student number is assigned when you save." back={{ href: '/students', label: 'Students' }} />
      {!year || !secs.length
        ? <Card><Empty title="No classes yet" description="Create the classes (sections) for this academic year before registering students." action={<Button asChild><Link href="/settings/classes">Set up classes</Link></Button>} /></Card>
        : <StudentForm sections={secs} ecYear={year.ecYear} cancelHref="/students" />}
    </>
  );
}
