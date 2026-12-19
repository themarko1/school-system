'use client';

import { useFormAction } from '@/components/forms/use-form-action';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardFooter } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { EthDateInput } from '@/components/forms/eth-date';
import { PhotoInput } from '@/components/forms/photo-input';
import { saveStudentAction } from './actions';

const SUBCITIES = ['Addis Ketema', 'Akaki Kality', 'Arada', 'Bole', 'Gulele', 'Kirkos', 'Kolfe Keranio', 'Lemi Kura', 'Lideta', 'Nifas Silk-Lafto', 'Yeka'];
type S = Record<string, string | number | boolean | null>;

export function StudentForm({ sections, student, guardian, ecYear, photoUrl, cancelHref }: {
  sections: { id: number; label: string; count: number; capacity: number }[]; student?: S; guardian?: S; ecYear: number; photoUrl?: string; cancelHref: string;
}) {
  const [state, action, pending] = useFormAction(saveStudentAction);
  const fe = state?.fieldErrors ?? {};
  const v = (k: string) => (student?.[k] ?? '') as string;
  const g = (k: string) => (guardian?.[k] ?? '') as string;
  return (
    <form onSubmit={action}>
      {student && <input type="hidden" name="id" value={String(student.id)} />}
      <Card>
        <div className="grid gap-8 p-6 md:grid-cols-[180px_1fr]">
          <div><PhotoInput initialUrl={photoUrl} />{fe.photo && <p className="mt-1 text-xs text-danger">{fe.photo}</p>}</div>
          <div className="grid gap-8">
            <Section title="Student">
              <Field label="First name" required error={fe.firstName}><Input name="firstName" defaultValue={v('firstName')} aria-invalid={!!fe.firstName} /></Field>
              <Field label="Father's name" required error={fe.fatherName}><Input name="fatherName" defaultValue={v('fatherName')} aria-invalid={!!fe.fatherName} /></Field>
              <Field label="Grandfather's name" required error={fe.grandfatherName}><Input name="grandfatherName" defaultValue={v('grandfatherName')} aria-invalid={!!fe.grandfatherName} /></Field>
              <Field label="ስም"><Input name="firstNameAm" defaultValue={v('firstNameAm')} lang="am" /></Field>
              <Field label="የአባት ስም"><Input name="fatherNameAm" defaultValue={v('fatherNameAm')} lang="am" /></Field>
              <Field label="የአያት ስም"><Input name="grandfatherNameAm" defaultValue={v('grandfatherNameAm')} lang="am" /></Field>
              <Field label="Sex" required error={fe.sex}><Select name="sex" defaultValue={v('sex')}><option value="">Select</option><option value="M">Male</option><option value="F">Female</option></Select></Field>
              <Field label="Date of birth (E.C.)" required error={fe.dob} className="sm:col-span-2"><EthDateInput name="dob" value={v('dateOfBirth') || null} fromYear={ecYear - 25} toYear={ecYear - 2} /></Field>
              <Field label="Class" required error={fe.sectionId} className="sm:col-span-2">
                <Select name="sectionId" defaultValue={String(v('sectionId') || '')} aria-invalid={!!fe.sectionId}>
                  <option value="">Select class</option>
                  {sections.map(s => <option key={s.id} value={s.id}>{s.label} — {s.count}/{s.capacity}{s.count >= s.capacity ? ' (full)' : ''}</option>)}
                </Select>
              </Field>
              <Field label="Blood group"><Select name="bloodGroup" defaultValue={v('bloodGroup')}><option value="">Unknown</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <option key={b}>{b}</option>)}</Select></Field>
              <Field label="Fayda ID (FAN)" hint="Optional"><Input name="faydaId" defaultValue={v('faydaId')} inputMode="numeric" /></Field>
              <Field label="Previous school"><Input name="previousSchool" defaultValue={v('previousSchool')} /></Field>
              <Field label="Medical notes" hint="Allergies or conditions staff should know" className="sm:col-span-3"><Textarea name="medicalNotes" defaultValue={v('medicalNotes')} rows={2} /></Field>
            </Section>
            <Section title="Parent / guardian" hint="Siblings share one guardian record, matched by phone number.">
              <Field label="Full name" required error={fe.guardianName}><Input name="guardianName" defaultValue={g('name')} aria-invalid={!!fe.guardianName} /></Field>
              <Field label="Relation"><Select name="guardianRelation" defaultValue={g('relation') || 'Father'}>{['Father', 'Mother', 'Guardian', 'Sibling', 'Relative'].map(r => <option key={r}>{r}</option>)}</Select></Field>
              <Field label="Phone" required error={fe.guardianPhone} hint="Also the parent's portal username"><Input name="guardianPhone" defaultValue={g('phone')} inputMode="tel" placeholder="09XXXXXXXX" aria-invalid={!!fe.guardianPhone} /></Field>
              <Field label="Alternative phone" error={fe.guardianAltPhone}><Input name="guardianAltPhone" defaultValue={g('altPhone')} inputMode="tel" /></Field>
              <Field label="Occupation"><Input name="guardianOccupation" defaultValue={g('occupation')} /></Field>
            </Section>
            <Section title="Address">
              <Field label="Sub-city"><Select name="subcity" defaultValue={v('subcity')}><option value="">Select</option>{SUBCITIES.map(s => <option key={s}>{s}</option>)}</Select></Field>
              <Field label="Woreda"><Input name="woreda" defaultValue={v('woreda')} /></Field>
              <Field label="House no."><Input name="houseNo" defaultValue={v('houseNo')} /></Field>
            </Section>
            <Section title="Enrollment & fees">
              <Field label="Admission date (E.C.)" className="sm:col-span-2"><EthDateInput name="admitted" value={v('admittedOn') || null} fromYear={ecYear - 14} toYear={ecYear} /></Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="transport" defaultChecked={!!student?.transport} className="size-4 accent-[var(--color-brand)]" />Uses school bus</label>
              <Field label="Discount %" hint="Sibling, staff child or scholarship"><Input name="discountPct" type="number" min={0} max={100} defaultValue={String(student?.discountPct ?? 0)} /></Field>
              <Field label="Discount reason" className="sm:col-span-2"><Input name="discountReason" defaultValue={v('discountReason')} placeholder="e.g. Sibling discount" /></Field>
            </Section>
          </div>
        </div>
        <CardFooter>
          {state?.error && <p className="mr-auto text-sm text-danger" role="alert">{state.error}</p>}
          <Button variant="outline" asChild><Link href={cancelHref}>Cancel</Link></Button>
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : student ? 'Save changes' : 'Register student'}</Button>
        </CardFooter>
      </Card>
    </form>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-semibold">{title}</h3>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-3">{children}</div>
    </section>
  );
}
