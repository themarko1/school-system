import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { IMPORT_COLUMNS } from '@/lib/student-service';
import { PageHeader } from '@/components/page-header';
import { ImportForm } from './import-form';

export const metadata = { title: 'Import students' };

export default async function ImportPage() {
  await requireUser(ACCESS.studentsEdit);
  return (
    <>
      <PageHeader title="Import students" description="Register many students at once from Excel. Every row is checked before anything is saved." back={{ href: '/students', label: 'Students' }} />
      <ImportForm required={IMPORT_COLUMNS.filter(c => c[2]).map(c => c[1])} optional={IMPORT_COLUMNS.filter(c => !c[2]).map(c => c[1])} />
    </>
  );
}
