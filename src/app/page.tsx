import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { homeFor } from '@/lib/permissions';

export default async function Home() {
  const u = await getCurrentUser();
  redirect(u ? homeFor(u.role) : '/login');
}
