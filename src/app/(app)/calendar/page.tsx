import { requireUser } from '@/lib/auth';
import { MONTHS, toEth, toISO, todayISO } from '@/lib/ethiopian';
import { ACCESS, can } from '@/lib/permissions';
import { eventsBetween } from '@/lib/releases';
import { getCurrentYear } from '@/lib/school';
import { ActionForm } from '@/components/forms/action-form';
import { EthDateInput } from '@/components/forms/eth-date';
import { ConfirmButton } from '@/components/confirm-button';
import { EventItem } from '@/components/notices';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { addEventAction, addHolidaysAction, deleteEventAction } from './actions';

export const metadata = { title: 'School calendar' };

export default async function CalendarPage() {
  const user = await requireUser(ACCESS.notices); const edit = can(user.role, 'noticesEdit'); const year = await getCurrentYear(); if (!year) return null;
  const events = await eventsBetween(toISO(year.ecYear, 1, 1), toISO(year.ecYear, 12, 30)); const today = todayISO();
  const months = new Map<string, typeof events>(); for (const e of events) { const d = toEth(e.startsOn); const k = `${MONTHS[d.month - 1]} ${d.year}`; months.set(k, [...(months.get(k) ?? []), e]); }
  return (
    <>
      <PageHeader title="School calendar" description={`Holidays, exams and events for ${year.ecYear} E.C.`} actions={edit && <ConfirmButton variant="outline" done="Public holidays added" action={addHolidaysAction}>Add public holidays</ConfirmButton>} />
      <div className={edit ? 'grid gap-5 lg:grid-cols-[1fr_360px]' : ''}>
        <div className="grid content-start gap-5">{months.size === 0 ? <Card><Empty title="Nothing on the calendar yet" description={edit ? '“Add public holidays” fills in the national holidays. Eid and Mawlid follow the moon, so add them when they are announced.' : undefined} /></Card>
          : [...months].map(([m, list]) => <Card key={m}><CardHeader title={m} /><div className="divide-y">{list.map(e => <div key={e.id} className={e.endsOn < today ? 'opacity-55' : ''}><EventItem e={e} action={edit && <ConfirmButton variant="ghost" size="sm" className="text-danger" ask={`Remove “${e.title}” from the calendar?`} done="Removed" action={deleteEventAction.bind(null, e.id)}>Remove</ConfirmButton>} /></div>)}</div></Card>)}</div>
        {edit && <Card className="order-first self-start lg:order-none"><CardHeader title="Add to the calendar" />
          <ActionForm clearAfter action={addEventAction} submit="Add"><div className="grid gap-4 p-5">
            <Field label="Title"><Input name="title" maxLength={150} required placeholder="e.g. Mid-term exams" /></Field>
            <Field label="Type"><Select name="kind" defaultValue="EVENT"><option value="EVENT">Event</option><option value="EXAM">Exams</option><option value="HOLIDAY">Holiday (no classes)</option><option value="BREAK">School break (no classes)</option></Select></Field>
            <Field label="First day"><EthDateInput name="start" fromYear={year.ecYear} toYear={year.ecYear} required /></Field>
            <Field label="Last day (if longer than a day)"><EthDateInput name="end" fromYear={year.ecYear} toYear={year.ecYear} /></Field>
          </div></ActionForm></Card>}
      </div>
    </>
  );
}
