import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('rounded-lg border bg-background shadow-xs', className)} {...props} />;
}
export function CardHeader({ className, title, description, icon, action }: { className?: string; title: React.ReactNode; description?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={cn('flex flex-wrap items-start gap-3 border-b px-4 py-4 sm:px-5', className)}>
      {icon && <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>}
      <div className="min-w-[min(100%,12rem)] flex-1"><h3 className="text-sm font-semibold">{title}</h3>{description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}</div>
      {action}
    </div>
  );
}
export function CardContent({ className, ...props }: React.ComponentProps<'div'>) { return <div className={cn('p-5', className)} {...props} />; }
export function CardFooter({ className, ...props }: React.ComponentProps<'div'>) { return <div className={cn('flex items-center justify-end gap-2 border-t bg-sidebar px-5 py-3 rounded-b-lg', className)} {...props} />; }

export function Stat({ label, value, sub, icon, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: React.ReactNode; tone?: 'brand' | 'danger' }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{label}</span><span className={cn('[&_svg]:size-4', tone === 'danger' ? 'text-danger' : 'text-brand')}>{icon}</span></div>
      <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}

export function KV({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={className}><div className="text-xs text-muted-foreground">{label}</div><div className="mt-0.5 text-sm">{children || '—'}</div></div>;
}
