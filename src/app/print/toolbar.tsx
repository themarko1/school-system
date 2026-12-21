'use client';
import { ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { printWhenReady } from '@/lib/print-ready';

export function PrintToolbar({ title, hint, children, actions }: { title: string; hint?: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-white px-3 py-2.5 sm:px-6 sm:py-3">
      <Button variant="ghost" size="icon" className="-ml-1 shrink-0" aria-label="Back" onClick={() => { if (history.length > 1) return history.back(); window.close(); setTimeout(() => { location.href = '/'; }, 150); }}><ArrowLeft /></Button>
      <div className="mr-auto min-w-0 flex-1 basis-48">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{hint ?? "Use your browser's print dialog. Turn off headers/footers and set margins to default."}</div>
      </div>
      {children}
      {actions ?? <Button onClick={() => void printWhenReady()}><Printer />Print</Button>}
    </div>
  );
}
