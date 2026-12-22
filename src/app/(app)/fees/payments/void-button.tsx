'use client';
import { unwrap } from '@/lib/safe';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { voidPaymentAction } from '../actions';

export function VoidButton({ id, receiptNo }: { id: string; receiptNo: string }) {
  const [open, setOpen] = useState(false); const [reason, setReason] = useState(''); const [pending, start] = useTransition();
  return (
    <>
      <Button variant="ghost" size="sm" className="text-danger" onClick={() => setOpen(true)}>Void</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Void receipt ${receiptNo}?`} description="The payment stays in the records marked as void, and the fees it covered become unpaid again. This cannot be undone.">
          <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason, e.g. entered for the wrong student" />
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={pending || reason.trim().length < 5} onClick={() => start(async () => { try { await unwrap(voidPaymentAction(id, reason)); toast.success('Payment voided'); setOpen(false); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } })}>Void payment</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
