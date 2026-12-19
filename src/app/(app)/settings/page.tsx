import { getSettings } from '@/lib/school';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { ActionForm } from '@/components/forms/action-form';
import { saveSchoolAction } from './actions';

export const metadata = { title: 'Settings' };

export default async function SchoolSettings() {
  const s = await getSettings();
  return (
    <Card>
      <CardHeader title="School profile" description="Shown on ID cards, receipts and report cards." />
      <ActionForm action={saveSchoolAction}>
        <div className="grid gap-5 p-5 sm:grid-cols-3">
          <Field label="School name" required className="sm:col-span-2"><Input name="name" defaultValue={s.name} required /></Field>
          <Field label="Student ID prefix" hint={`New students: ${s.idPrefix}/0001/${String(new Date().getFullYear() - 7).slice(-2)}`}><Input name="idPrefix" defaultValue={s.idPrefix} maxLength={6} className="font-mono uppercase" /></Field>
          <Field label="School name in Amharic" className="sm:col-span-2"><Input name="nameAm" defaultValue={s.nameAm} lang="am" /></Field>
          <Field label="Motto"><Input name="motto" defaultValue={s.motto} /></Field>
          <Field label="Address" className="sm:col-span-2"><Input name="address" defaultValue={s.address} placeholder="Sub-city, woreda, city" /></Field>
          <Field label="Phone"><Input name="phone" defaultValue={s.phone} /></Field>
          <Field label="Email"><Input name="email" type="email" defaultValue={s.email} /></Field>
          <Field label="Director's name" hint="Printed under the signature line"><Input name="directorName" defaultValue={s.directorName} /></Field>
          <Field label="Brand colour"><Input name="brandColor" type="color" defaultValue={s.brandColor} className="h-9 w-20 p-1" /></Field>
          <Field label="Logo" hint="PNG, JPEG or SVG, up to 400 KB" className="sm:col-span-2"><Input name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" /></Field>
          {s.hasLogo && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="removeLogo" className="size-4" />Remove current logo</label>}
        </div>
        <div className="border-t px-5 pt-5"><h3 className="text-sm font-semibold">Rules</h3></div>
        <div className="grid gap-5 p-5 sm:grid-cols-3">
          <Field label="Late after (gate)" hint="Scans after this time count as late"><Input name="lateAfter" type="time" defaultValue={s.lateAfter} /></Field>
          <Field label="Pass mark (average)"><Input name="passMark" type="number" min={1} max={100} defaultValue={s.passMark} /></Field>
          <Field label="Failed subjects allowed for promotion"><Input name="maxFailedSubjects" type="number" min={0} defaultValue={s.maxFailedSubjects} /></Field>
          <Field label="Monthly fee due day" hint="Day of each Ethiopian month"><Input name="dueDay" type="number" min={1} max={30} defaultValue={s.dueDay} /></Field>
          <Field label="Late penalty (% of tuition)" hint="Added when an overdue month is paid"><Input name="penaltyPct" type="number" min={0} max={50} defaultValue={s.penaltyPct} /></Field>
        </div>
      </ActionForm>
    </Card>
  );
}
