import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { homeFor } from '@/lib/permissions';
import { PasswordForm } from './password-form';

export const metadata = { title: 'Change password' };

export default async function PasswordPage() {
  const u = await requireUser(undefined, { allowPasswordChange: true });
  return (
    <main className="grid min-h-screen place-items-center bg-sidebar px-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm">
        <h1 className="text-base font-semibold">{u.mustChangePassword ? 'Set your own password' : 'Change password'}</h1>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">{u.mustChangePassword ? 'You signed in with a temporary password. Choose a new one to continue.' : 'At least 8 characters, with letters and numbers.'}</p>
        <PasswordForm />
        {!u.mustChangePassword && <Link href={homeFor(u.role)} className="mt-4 block text-center text-sm text-muted-foreground hover:text-foreground">Cancel</Link>}
      </div>
    </main>
  );
}
