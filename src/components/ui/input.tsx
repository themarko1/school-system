import * as React from 'react';
import { cn } from '@/lib/utils';

export const inputBase = 'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/20 focus-visible:border-brand disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn(inputBase, 'file:border-0 file:bg-transparent file:text-sm file:font-medium', className)} {...props} />;
}
export function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select className={cn(inputBase, 'pr-8 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%2371717a%27%20stroke-width%3D%272%27%3E%3Cpath%20d%3D%27m6%209%206%206%206-6%27/%3E%3C/svg%3E")] bg-[length:16px] bg-[right_8px_center] bg-no-repeat', className)} {...props} />;
}
export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn(inputBase, 'min-h-20 h-auto py-2', className)} {...props} />;
}
export function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return <label className={cn('text-sm font-medium leading-none', className)} {...props} />;
}
export function Field({ label, hint, error, className, children, required }: { label: string; hint?: string; error?: string; className?: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label>{label}{required && <span className="text-danger"> *</span>}</Label>
      {children}
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
