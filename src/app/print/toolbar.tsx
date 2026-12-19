'use client';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintToolbar({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-white px-6 py-3">
      <div className="mr-auto"><div className="text-sm font-semibold">{title}</div><div className="text-xs text-muted-foreground">Use your browser's print dialog. Turn off headers/footers and set margins to default.</div></div>
      {children}
      <Button onClick={() => window.print()}><Printer />Print</Button>
    </div>
  );
}
