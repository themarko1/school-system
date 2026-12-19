import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { homeFor } from '@/lib/permissions';
import { getSettings } from '@/lib/school';
import { initials } from '@/lib/utils';
import { LoginForm } from './login-form';

export const metadata = { title: 'Sign in' };

export default async function LoginPage() {
  const u = await getCurrentUser(); if (u) redirect(homeFor(u.role));
  const s = await getSettings();
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-sidebar px-4">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-brand/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[460px] rounded-full bg-lime-200/30 blur-3xl" />
      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          {s.hasLogo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/api/logo?v=${s.updatedAt.getTime()}`} alt="" className="mb-3 size-12 rounded-lg object-contain" />
            : <div className="mb-3 grid size-12 place-items-center rounded-lg bg-foreground text-sm font-bold text-white">{initials(s.name)}</div>}
          <h1 className="text-xl font-semibold tracking-tight">{s.name}</h1>
          {s.nameAm && <p className="text-sm text-muted-foreground">{s.nameAm}</p>}
        </div>
        <div className="rounded-xl border bg-background p-6 shadow-sm">
          <h2 className="text-base font-semibold">Sign in</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Staff and parents use the account given by the school.</p>
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Forgot your password? Ask the school office to reset it.</p>
      </div>
    </main>
  );
}
