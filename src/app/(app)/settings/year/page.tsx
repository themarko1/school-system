import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { academicYears } from '@/db/schema';
import { getCurrentYear } from '@/lib/school';
import { componentsForYear } from '@/lib/academics';
import { yearSwitchPreview } from '@/lib/enrollment';
import { formatEth } from '@/lib/ethiopian';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EthDateInput } from '@/components/forms/eth-date';
import { ActionForm } from '@/components/forms/action-form';
import { saveYearAction } from '../actions';
import { ComponentsEditor, YearButtons } from './year-client';

export const metadata = { title: 'Academic year' };

export default async function YearSettings() {
  const year = await getCurrentYear(); const years = await db.select().from(academicYears).orderBy(asc(academicYears.ecYear));
  if (!year) return null;
  const previews = new Map(await Promise.all(years.filter(y => !y.isCurrent).map(async y => [y.id, await yearSwitchPreview(y.id)] as const)));
  const comps = await componentsForYear(year.id);
  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader title={`Academic year ${year.ecYear} E.C.`} description="Fees are billed monthly from Meskerem to Sene. Semester 2 marks and attendance start on the semester 2 date." />
        <ActionForm action={saveYearAction}>
          <input type="hidden" name="id" value={year.id} />
          <div className="grid gap-5 p-5 sm:grid-cols-3">
            <Field label="First day"><EthDateInput name="start" value={year.startsOn} fromYear={year.ecYear - 1} toYear={year.ecYear} /></Field>
            <Field label="Semester 2 starts"><EthDateInput name="term2" value={year.term2StartsOn} fromYear={year.ecYear} toYear={year.ecYear} /></Field>
            <Field label="Last day"><EthDateInput name="end" value={year.endsOn} fromYear={year.ecYear} toYear={year.ecYear} /></Field>
          </div>
          <input type="hidden" name="transport" value={year.transportMonthly / 100} />
        </ActionForm>
      </Card>
      <Card>
        <CardHeader title="Continuous assessment" description="The parts that make up each subject's mark for a semester. They must add up to 100." />
        <ComponentsEditor yearId={year.id} initial={comps.map(c => ({ id: c.id, label: c.label, maxScore: c.maxScore }))} />
      </Card>
      <Card>
        <CardHeader title="All academic years" action={<YearButtons next={Math.max(...years.map(y => y.ecYear)) + 1} />} />
        <div className="divide-y">{years.map(y => (
          <div key={y.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className="font-medium">{y.ecYear} E.C.</span><span className="text-muted-foreground">{formatEth(y.startsOn)} – {formatEth(y.endsOn)}</span>
            <span className="ml-auto">{y.isCurrent ? <Badge tone="success">Current</Badge> : <YearButtons setCurrent={y.id} label={`${y.ecYear} E.C.`} preview={previews.get(y.id)} />}</span></div>
        ))}</div>
        <p className="border-t px-5 py-3 text-xs text-muted-foreground">At the end of the year: start the new year (classes, assessments and fees are copied), place students in Year-end promotion, then make the new year current. Unpaid fees stay on each student’s account.</p>
      </Card>
    </div>
  );
}
