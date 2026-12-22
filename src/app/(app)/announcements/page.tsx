import { requireUser } from '@/lib/auth';
import { listSections } from '@/lib/academics';
import { ACCESS, can } from '@/lib/permissions';
import { noticesFor } from '@/lib/releases';
import { getCurrentYear } from '@/lib/school';
import { ActionForm } from '@/components/forms/action-form';
import { EthDateInput } from '@/components/forms/eth-date';
import { ConfirmButton } from '@/components/confirm-button';
import { NoticeItem } from '@/components/notices';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { deleteNoticeAction, postNoticeAction } from './actions';

export const metadata = { title: 'Announcements' };

export default async function Announcements() {
  const user = await requireUser(ACCESS.notices); const edit = can(user.role, 'noticesEdit'); const staff = user.role !== 'PARENT';
  const [list, secs, year] = await Promise.all([noticesFor(user), staff ? listSections() : [], getCurrentYear()]); const label = new Map(secs.map(s => [s.id, s.label]));
  return (
    <>
      <PageHeader title="Announcements" description={edit ? 'Messages for staff and parents. Parents see them when they sign in to the portal.' : 'Messages from the school.'} />
      <div className={edit ? 'grid gap-5 lg:grid-cols-[1fr_360px]' : ''}>
        <Card className="self-start">{list.length === 0 ? <Empty title="No announcements" /> : <div className="divide-y">{list.map(n => <NoticeItem key={n.id} n={n} showAudience={staff} className={n.sectionId ? label.get(n.sectionId) : undefined} action={edit && <ConfirmButton variant="ghost" size="sm" className="text-danger" ask={`Delete “${n.title}”? This cannot be undone.`} done="Announcement deleted" action={deleteNoticeAction.bind(null, n.id)}>Delete</ConfirmButton>} />)}</div>}</Card>
        {edit && <Card className="order-first self-start lg:order-none"><CardHeader title="New announcement" />
          <ActionForm clearAfter action={postNoticeAction} submit="Post">
            <div className="grid gap-4 p-5">
              <Field label="Title"><Input name="title" maxLength={150} required /></Field>
              <Field label="Message"><Textarea name="body" rows={5} maxLength={5000} required /></Field>
              <Field label="Who sees it"><Select name="audience" defaultValue="ALL"><option value="ALL">Everyone</option><option value="PARENTS">All parents</option><option value="STAFF">Staff only</option><optgroup label="Parents of one class">{secs.map(s => <option key={s.id} value={`class:${s.id}`}>{s.label}</option>)}</optgroup></Select></Field>
              <Field label="Show until (optional)"><EthDateInput name="expires" fromYear={year?.ecYear ?? 2019} toYear={(year?.ecYear ?? 2019) + 1} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pinned" className="size-4 accent-[var(--color-brand)]" />Keep at the top</label>
            </div></ActionForm></Card>}
      </div>
    </>
  );
}
