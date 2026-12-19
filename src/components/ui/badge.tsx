import * as React from 'react';
import { cn } from '@/lib/utils';

const tones = {
  neutral: 'bg-muted text-foreground/80 border-transparent',
  success: 'bg-green-50 text-green-700 border-green-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  brand: 'bg-brand-soft text-brand-dark border-transparent',
  outline: 'bg-background text-foreground border-border',
};
export type Tone = keyof typeof tones;
export function Badge({ tone = 'neutral', className, ...props }: React.ComponentProps<'span'> & { tone?: Tone }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', tones[tone], className)} {...props} />;
}
