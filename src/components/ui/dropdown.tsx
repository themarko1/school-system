'use client';
import * as React from 'react';
import * as M from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;
export function MenuContent({ className, ...p }: React.ComponentProps<typeof M.Content>) {
  return <M.Portal><M.Content sideOffset={6} className={cn('z-50 min-w-52 rounded-md border bg-background p-1 shadow-md', className)} {...p} /></M.Portal>;
}
export function MenuItem({ className, ...p }: React.ComponentProps<typeof M.Item>) {
  return <M.Item className={cn('flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground', className)} {...p} />;
}
export const MenuLabel = ({ className, ...p }: React.ComponentProps<typeof M.Label>) => <M.Label className={cn('px-2 py-1.5 text-xs text-muted-foreground', className)} {...p} />;
export const MenuSeparator = () => <M.Separator className="-mx-1 my-1 h-px bg-border" />;
