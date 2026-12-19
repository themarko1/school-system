import { requireUser } from '@/lib/auth';
import { getSettings } from '@/lib/school';
import { initials } from '@/lib/utils';
import { Sidebar } from '@/components/shell/sidebar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const s = await getSettings();
  return (
    <div className="lg:flex">
      <Sidebar role={u.role} user={{ name: u.name, username: u.username }} school={{ name: s.name, hasLogo: s.hasLogo, logoVersion: s.updatedAt.getTime(), initials: initials(s.name) }} />
      <main className="min-w-0 flex-1"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</div></main>
    </div>
  );
}
