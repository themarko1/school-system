import { idParam } from '@/lib/params';
import { env } from '@/lib/env';
import Link from 'next/link';
import { Download, Printer } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear, getSettings } from '@/lib/school';
import { sectionsWithCounts } from '@/lib/queries';
import { cardStudents } from '@/lib/card-data';
import { PageHeader, Empty } from '@/components/page-header';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FilterSelect } from '@/components/auto-submit';
import { IdCardBack, IdCardFront } from '@/components/id-card';
import { FitWidth } from '@/components/fit-width';

export const metadata = { title: 'ID cards' };

export default async function IdCardsPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireUser(ACCESS.idCards);
  const sp = await searchParams; const [secs, year, s] = await Promise.all([sectionsWithCounts(), getCurrentYear(), getSettings()]);
  const sectionId = idParam(sp.section) || secs.find(x => x.count > 0)?.id;
  const list = sectionId ? await cardStudents({ sectionId }) : [];
  const noPhoto = list.filter(x => !x.photoV).length;
  return (
    <>
      <PageHeader title="ID cards" description="Print signed QR student ID cards for a whole class on your Epson (A4 PVC sheet, 5 per sheet), or download the A4 sheets as PNG."
        actions={sectionId && list.length ? <>
          <Button variant="outline" asChild><Link href={`/print/id-cards?section=${sectionId}&then=png`}><Download />Download PNG</Link></Button>
          <Button asChild><Link href={`/print/id-cards?section=${sectionId}&then=print`}><Printer />Print {list.length} cards</Link></Button>
        </> : undefined} />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b p-3">
          <FilterSelect param="section" value={sectionId ? String(sectionId) : ''} options={secs.map(x => ({ value: String(x.id), label: `${x.label} (${x.count})` }))} placeholder={secs.length ? undefined : 'No classes'} />
          {noPhoto > 0 && <Badge tone="warning">{noPhoto} without photo</Badge>}
          <span className="text-xs text-muted-foreground sm:ml-auto">QR codes point to {env.appUrl} — set APP_URL before printing.</span>
        </div>
        {!year || !list.length ? <Empty title="No students in this class" description="Choose another class, or register students first." /> : (
          <div className="grid gap-5 bg-sidebar p-3 sm:p-6">
            {list.slice(0, 3).map(st => <FitWidth key={st.id}><div className="flex flex-col gap-[3mm] sm:flex-row sm:gap-[6mm]"><IdCardFront s={s} st={st} year={year} /><IdCardBack s={s} st={st} year={year} /></div></FitWidth>)}
          </div>
        )}
        {list.length > 3 && <p className="border-t px-4 py-3 text-xs text-muted-foreground">Showing 3 of {list.length}. All cards are included when you print — 5 students per A4 sheet, front and back side by side.</p>}
      </Card>
      {noPhoto > 0 && (
        <Card className="mt-5"><CardHeader title="Students without a photo" description="Open each student, choose Edit info, and upload or take a photo before the final print." />
          <div className="flex flex-wrap gap-2 p-4">{list.filter(x => !x.photoV).map(x => <Link key={x.id} href={`/students/${x.id}/edit`} className="rounded-md border px-2.5 py-1 text-sm hover:bg-muted">{x.firstName} {x.fatherName}</Link>)}</div></Card>
      )}
    </>
  );
}
