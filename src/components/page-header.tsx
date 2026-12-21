import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, back }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      <div className="min-w-[min(100%,18rem)] flex-1">
        {back && <Link href={back.href} className="mb-2 inline-block text-xs text-muted-foreground hover:text-foreground">← {back.label}</Link>}
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function TabsNav({ items, className }: { items: { href: string; label: string; active: boolean }[]; className?: string }) {
  return (
    <div className={cn('mb-5 inline-flex h-9 max-w-full items-center overflow-x-auto rounded-lg bg-muted p-1 text-sm [scrollbar-width:none]', className)}>
      {items.map(i => (
        <Link key={i.href} href={i.href} className={cn('shrink-0 whitespace-nowrap rounded-md px-3 py-1 font-medium text-muted-foreground transition-colors', i.active && 'bg-background text-foreground shadow-xs')}>{i.label}</Link>
      ))}
    </div>
  );
}

export function Empty({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function StudentPhoto({ id, version, className, alt = '' }: { id: string; version?: number | string | null; className?: string; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/photos/${id}${version ? `?v=${version}` : ''}`} alt={alt} className={cn('size-9 rounded-full object-cover bg-muted', className)} />;
}
