'use client';
import Link from 'next/link';
import { ChevronsUpDown, KeyRound, LogOut } from 'lucide-react';
import type { Role } from '@/db/schema';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/dropdown';
import { initials } from '@/lib/utils';
import { ROLE_LABEL } from '@/lib/permissions';
import { logoutAction } from '@/app/(auth)/login/actions';

export function UserMenu({ name, username, role }: { name: string; username: string; role: Role }) {
  return (
    <Menu>
      <MenuTrigger className="flex w-full items-center gap-2.5 rounded-md p-2 text-left hover:bg-muted outline-none">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark">{initials(name)}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{ROLE_LABEL[role]}</span></span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </MenuTrigger>
      <MenuContent align="end" side="top">
        <MenuLabel>Signed in as {username}</MenuLabel>
        <MenuSeparator />
        <MenuItem asChild><Link href="/account/password"><KeyRound />Change password</Link></MenuItem>
        <MenuItem onSelect={() => { void logoutAction(); }}><LogOut />Sign out</MenuItem>
      </MenuContent>
    </Menu>
  );
}
