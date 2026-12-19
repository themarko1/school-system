import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getSettings } from '@/lib/school';
import { PageHeader } from '@/components/page-header';
import { Scanner } from './scanner';

export const metadata = { title: 'Gate scanner' };

export default async function ScannerPage() {
  await requireUser(ACCESS.scanner); const s = await getSettings();
  return (
    <>
      <PageHeader title="Gate scanner" description={`Scan student ID cards at the gate. Arrivals after ${s.lateAfter} are marked late and attendance is filled in automatically.`} />
      <Scanner canGate />
    </>
  );
}
