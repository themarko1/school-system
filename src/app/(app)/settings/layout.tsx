import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { PageHeader } from '@/components/page-header';
import { SettingsNav } from './nav';

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireUser(ACCESS.settings);
  return <><PageHeader title="Settings" description="School profile, academic year, classes, subjects and fees." /><SettingsNav />{children}</>;
}
