'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/input';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { plural } from '@/lib/utils';
import { unwrap } from '@/lib/safe';
import type { ImportReport } from '@/lib/student-service';
import { importStudentsAction } from '../actions';

export function ImportForm({ required, optional }: { required: string[]; optional: string[] }) {
  const [text, setText] = useState(''); const [report, setReport] = useState<ImportReport | null>(null); const [pending, start] = useTransition();
  const run = (checkOnly: boolean) => start(async () => { try { const r = await unwrap(importStudentsAction(text, checkOnly)); setReport(r); if (r.created) { toast.success(`${plural(r.created, 'student')} registered`); setText(''); } } catch (e) { toast.error((e as Error).message); } });
  if (report?.created) return <Card><CardContent className="grid justify-items-center gap-3 py-12 text-center"><p className="font-semibold">{plural(report.created, 'student')} registered</p><p className="text-sm text-muted-foreground">Their fees are set up. Add photos from each student’s page before printing ID cards.</p><div className="flex gap-2"><Button variant="outline" onClick={() => setReport(null)}>Import more</Button><Button asChild><Link href="/students">See students</Link></Button></div></CardContent></Card>;
  const shown = report ? [...report.rows].sort((a, b) => b.problems.length - a.problems.length).slice(0, 200) : [];
  return (
    <div className="grid gap-5">
      <Card><CardHeader title="1. Prepare the list" description="Fill in the template in Excel, one student per row." action={<Button variant="outline" size="sm" asChild><a href="/students/import/template"><Download />Template</a></Button>} />
        <CardContent className="grid gap-2 text-sm"><p><b>Required:</b> {required.join(', ')}.</p><p className="text-muted-foreground"><b>Optional:</b> {optional.join(', ')}.</p>
          <ul className="ml-4 list-disc text-muted-foreground"><li>Dates are day/month/year in the Ethiopian calendar, for example 15/03/2003. Class is written like 9A.</li><li>Leave Student no. empty to get a new number. Fill it in to keep numbers from your old system.</li><li>Fees are billed from the current month. Use “Billed from (E.C.)” to bill earlier months too.</li></ul></CardContent></Card>
      <Card><CardHeader title="2. Paste or upload" description="Copy the cells in Excel, header row included, and paste them here. This also keeps Amharic text correct." />
        <CardContent className="grid gap-4">
          <Field label="Student list"><Textarea value={text} onChange={e => { setText(e.target.value); setReport(null); }} rows={8} className="font-mono text-xs" placeholder="First name	Father's name	Grandfather's name …" /></Field>
          <Field label="Or choose a CSV file (saved as “CSV UTF-8”)"><Input type="file" accept=".csv,.txt,text/csv" onChange={async e => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setReport(null); } }} /></Field>
        </CardContent>
        <div className="flex justify-end gap-2 border-t bg-sidebar px-5 py-3"><Button variant={report && !report.invalid ? 'outline' : undefined} disabled={pending || !text.trim()} onClick={() => run(true)}>{pending ? 'Working…' : 'Check the list'}</Button>{report && report.invalid === 0 && <Button disabled={pending} onClick={() => run(false)}>Register {plural(report.valid, 'student')}</Button>}</div></Card>
      {report && <Card><CardHeader title={report.invalid ? `${plural(report.invalid, 'row')} to fix` : `${plural(report.valid, 'row')} ready`} description={report.invalid ? 'Nothing has been saved. Fix these rows in Excel, then paste the list again.' : 'Nothing has been saved yet. Press Register to add these students.'} />
        <Table><THead><TR><TH>Row</TH><TH>Student</TH><TH>Class</TH><TH>Check</TH></TR></THead><TBody>{shown.map(r => <TR key={r.line}><TD className="tabular-nums text-muted-foreground">{r.line}</TD><TD className="font-medium">{r.name || '—'}</TD><TD>{r.className}</TD><TD>{r.problems.length ? <span className="text-sm text-danger">{r.problems.join('. ')}</span> : <Badge tone="success">Ready</Badge>}</TD></TR>)}</TBody></Table>
        {report.rows.length > shown.length && <p className="border-t px-5 py-3 text-xs text-muted-foreground">Showing the first {shown.length} of {report.rows.length} rows.</p>}</Card>}
    </div>
  );
}
