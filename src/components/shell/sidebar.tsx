'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  CalendarDays, ChartColumn, Megaphone, Table2, LayoutDashboard, Users, UserPlus, IdCard, ScanQrCode, ClipboardCheck, BookOpen, FileText, Wallet, Receipt, Settings, UserRound, Menu as MenuIcon, X, House,
} from 'lucide-react';
import type { Role } from '@/db/schema';
import { cn } from '@/lib/utils';
import { UserMenu } from './user-menu';

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; roles: Role[] };
const ALL: Role[] = ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER', 'GATE', 'PARENT'];
const GROUPS: { label: string; items: Item[] }[] = [
  { label: 'Overview', items: [
    { href: '/dashboard', label: 'Home', icon: LayoutDashboard, roles: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER'] },
    { href: '/portal', label: 'My children', icon: House, roles: ['PARENT'] },
    { href: '/announcements', label: 'Announcements', icon: Megaphone, roles: ALL },
    { href: '/calendar', label: 'School calendar', icon: CalendarDays, roles: ALL },
  ] },
  { label: 'Students', items: [
    { href: '/students', label: 'Students', icon: Users, roles: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER'] },
    { href: '/students/new', label: 'Admission', icon: UserPlus, roles: ['ADMIN', 'REGISTRAR'] },
    { href: '/id-cards', label: 'ID cards', icon: IdCard, roles: ['ADMIN', 'REGISTRAR'] },
    { href: '/scanner', label: 'Gate scanner', icon: ScanQrCode, roles: ['ADMIN', 'REGISTRAR', 'GATE'] },
  ] },
  { label: 'Academics', items: [
    { href: '/attendance', label: 'Attendance', icon: ClipboardCheck, roles: ['ADMIN', 'REGISTRAR', 'TEACHER'] },
    { href: '/marks', label: 'Mark entry', icon: BookOpen, roles: ['ADMIN', 'TEACHER'] },
    { href: '/timetable', label: 'Timetable', icon: Table2, roles: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER'] },
    { href: '/report-cards', label: 'Report cards', icon: FileText, roles: ['ADMIN', 'REGISTRAR', 'TEACHER'] },
  ] },
  { label: 'Finance', items: [
    { href: '/fees', label: 'Fees', icon: Wallet, roles: ['ADMIN', 'ACCOUNTANT'] },
    { href: '/fees/payments', label: 'Payments', icon: Receipt, roles: ['ADMIN', 'ACCOUNTANT'] },
  ] },
  { label: 'General', items: [
    { href: '/reports', label: 'Reports', icon: ChartColumn, roles: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT'] },
    { href: '/users', label: 'Users', icon: UserRound, roles: ['ADMIN'] },
    { href: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN'] },
  ] },
];

export function Sidebar({ role, user, school }: { role: Role; user: { name: string; username: string }; school: { name: string; hasLogo: boolean; logoVersion: number; initials: string } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => href === '/students' ? path === '/students' || (path.startsWith('/students/') && path !== '/students/new') : href === '/fees' ? path === '/fees' || path.startsWith('/fees/collect') : path === href || path.startsWith(href + '/');
  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-2">
      {GROUPS.map(g => {
        const items = g.items.filter(i => i.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={g.label} className="mb-3">
            <div className="px-2 pb-1 pt-2 text-xs text-muted-foreground">{g.label}</div>
            {items.map(i => (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
                className={cn('flex h-8 items-center gap-2.5 rounded-md px-2 text-sm text-foreground/80 transition-colors hover:bg-muted hover:text-foreground', isActive(i.href) && 'bg-muted font-medium text-foreground')}>
                <i.icon className={cn('size-4 text-muted-foreground', isActive(i.href) && 'text-brand')} />{i.label}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
  const brand = (
    <div className="flex items-center gap-2.5 px-4 py-4">
      {school.hasLogo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={`/api/logo?v=${school.logoVersion}`} alt="" className="size-8 rounded-md object-contain" />
        : <div className="grid size-8 place-items-center rounded-md bg-foreground text-xs font-bold text-white">{school.initials}</div>}
      <div className="min-w-0"><div className="truncate text-sm font-semibold leading-tight">{school.name}</div><div className="text-xs text-muted-foreground">School management</div></div>
    </div>
  );
  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4 lg:hidden no-print">
        <button onClick={() => setOpen(true)} className="rounded-md p-1.5 hover:bg-muted" aria-label="Open menu"><MenuIcon className="size-5" /></button>
        <span className="truncate text-sm font-semibold">{school.name}</span>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-sidebar transition-transform lg:sticky lg:top-0 lg:z-0 lg:h-screen lg:translate-x-0 no-print', open ? 'translate-x-0' : '-translate-x-full')}>
        <button onClick={() => setOpen(false)} className="absolute right-3 top-4 rounded-md p-1 hover:bg-muted lg:hidden" aria-label="Close menu"><X className="size-4" /></button>
        {brand}{nav}
        <div className="border-t p-2"><UserMenu name={user.name} username={user.username} role={role} /></div>
      </aside>
    </>
  );
}
