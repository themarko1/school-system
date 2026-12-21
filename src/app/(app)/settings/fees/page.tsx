import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { feeStructures, gradeLevels } from '@/db/schema';
import { getCurrentYear } from '@/lib/school';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { ActionForm } from '@/components/forms/action-form';
import { saveFeesAction } from '../actions';

export const metadata = { title: 'Fee structure' };

export default async function FeeSettings() {
  const year = await getCurrentYear(); if (!year) return null;
  const [grades, fees] = await Promise.all([db.select().from(gradeLevels).orderBy(asc(gradeLevels.sortOrder)), db.select().from(feeStructures).where(eq(feeStructures.academicYearId, year.id))]);
  const fm = new Map(fees.map(f => [f.gradeLevelId, f]));
  return (
    <Card>
      <CardHeader title={`Fee structure · ${year.ecYear} E.C.`} description="Amounts in birr. Monthly tuition is billed for 10 months (Meskerem–Sene). Leave a grade empty if the school does not offer it." />
      <div className="mx-5 mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">In Addis Ababa, fees must be announced at the start of the year and increases agreed with parents. Saving updates every student's unpaid fees; anything already paid is never changed.</div>
      <ActionForm action={saveFeesAction} submit="Save fees">
        <div className="p-5">
          <div className="grid grid-cols-[minmax(4.5rem,1fr)_minmax(0,160px)_minmax(0,160px)] gap-x-2 sm:gap-x-4 gap-y-2 text-sm">
            <div className="text-xs font-medium text-muted-foreground">Grade</div><div className="text-xs font-medium text-muted-foreground">Monthly tuition</div><div className="text-xs font-medium text-muted-foreground">Registration (yearly)</div>
            {grades.map(g => { const f = fm.get(g.id); return (
              <div key={g.id} className="contents"><div className="self-center font-medium">{g.name}</div>
                <Input name={`t_${g.id}`} type="number" min={0} step="0.01" defaultValue={f ? f.monthlyTuition / 100 : ''} placeholder="—" />
                <Input name={`r_${g.id}`} type="number" min={0} step="0.01" defaultValue={f ? f.registrationFee / 100 : ''} placeholder="—" /></div>); })}
          </div>
          <Field label="School bus, per month" className="mt-6 max-w-xs" hint="Billed only to students marked as using the bus"><Input name="transport" type="number" min={0} step="0.01" defaultValue={year.transportMonthly / 100} /></Field>
        </div>
      </ActionForm>
    </Card>
  );
}
