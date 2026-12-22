import Link from 'next/link';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, sections, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { childrenOf } from '@/lib/access';
import { getCurrentYear } from '@/lib/school';
import { balances } from '@/lib/fees';
import { formatBirr } from '@/lib/utils';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { EventItem, NoticeItem } from '@/components/notices';
import { eventsBetween, noticesFor } from '@/lib/releases';
import { addDays, todayISO } from '@/lib/ethiopian';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'My children' };

export default async function Portal() {
  const user = await requireUser(['PARENT']);
  const ids = await childrenOf(user.id); const year = await getCurrentYear();
  const kids = ids.length ? await db.select({ id: students.id, f: students.firstName, fa: students.fatherName, g: students.grandfatherName, no: students.studentNo, photo: students.photoUpdatedAt, grade: gradeLevels.name, sec: sections.name, status: students.status })
    .from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId)).where(inArray(students.id, ids)) : [];
  const bal = year && ids.length ? await balances(ids) : new Map();
  const today = todayISO(); const [notices, events] = await Promise.all([noticesFor(user, 3), eventsBetween(today, addDays(today, 45), 5)]);
  return (
    <>
      <PageHeader title={`Selam, ${user.name.split(' ')[0]}`} description="Attendance, results and fees for your children." />
      {notices.length > 0 && <Card className="mb-5"><CardHeader title="Announcements" action={<Link href="/announcements" className="text-sm text-brand hover:underline">All</Link>} /><div className="divide-y">{notices.map(n => <NoticeItem key={n.id} n={n} />)}</div></Card>}
      {kids.length === 0 ? <Card><Empty title="No children linked to this account" description="Please contact the school office." /></Card> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{kids.map(k => { const b = bal.get(k.id); return (
          <Link key={k.id} href={`/portal/${k.id}`}><Card className="flex items-center gap-4 p-5 transition-colors hover:bg-muted/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${k.id}?v=${k.photo?.getTime() ?? 0}`} alt="" className="h-20 w-16 rounded-lg border object-cover" />
            <div className="min-w-0"><div className="font-semibold">{k.f} {k.fa} {k.g}</div><div className="text-sm text-muted-foreground">{k.grade ? `${k.grade} ${k.sec}` : ''} · {k.no}</div>
              <div className="mt-2">{!b || b.due === 0 ? <Badge tone="success">Fees paid up</Badge> : <Badge tone={b.overdue ? 'danger' : 'warning'}>{formatBirr(b.due)} due</Badge>}</div></div>
          </Card></Link>); })}</div>
      )}
      {events.length > 0 && <Card className="mt-5"><CardHeader title="Coming up" action={<Link href="/calendar" className="text-sm text-brand hover:underline">Calendar</Link>} /><div className="divide-y">{events.map(e => <EventItem key={e.id} e={e} />)}</div></Card>}
    </>
  );
}
