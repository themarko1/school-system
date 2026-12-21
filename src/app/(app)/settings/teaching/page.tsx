import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { teachingAssignments } from '@/db/schema';
import { listSections, subjectsForSection, teachersList } from '@/lib/academics';
import { Card, CardHeader } from '@/components/ui/card';
import { Empty } from '@/components/page-header';
import { FilterSelect } from '@/components/auto-submit';
import { AssignSelect } from './assign-select';

export const metadata = { title: 'Teaching assignments' };

export default async function TeachingSettings({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const sp = await searchParams; const [secs, teachers] = await Promise.all([listSections(), teachersList()]);
  const sectionId = secs.some(s => s.id === Number(sp.section)) ? Number(sp.section) : secs[0]?.id;
  if (!sectionId) return <Card><Empty title="Create classes first" /></Card>;
  const [subs, assigned] = await Promise.all([subjectsForSection(sectionId), db.select().from(teachingAssignments).where(eq(teachingAssignments.sectionId, sectionId))]);
  const all = await db.select().from(teachingAssignments).where(inArray(teachingAssignments.sectionId, secs.map(s => s.id)));
  const load = new Map<string, number>(); all.forEach(a => load.set(a.teacherId, (load.get(a.teacherId) ?? 0) + 1));
  const map = new Map(assigned.map(a => [a.subjectId, a.teacherId]));
  return (
    <Card>
      <CardHeader title="Who teaches what" description="Teachers can only enter marks for the subjects assigned to them here." action={<FilterSelect param="section" value={String(sectionId)} options={secs.map(s => ({ value: String(s.id), label: s.label }))} />} />
      {teachers.length === 0 ? <Empty title="No teachers yet" description="Add teachers in Users first." /> : (
        <div className="divide-y">{subs.map(s => (
          <div key={s.id} className="flex flex-col gap-1.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"><span className="text-sm">{s.name}</span>
            <AssignSelect sectionId={sectionId} subjectId={s.id} value={map.get(s.id) ?? ''} teachers={teachers.map(t => ({ ...t, load: load.get(t.id) ?? 0 }))} /></div>
        ))}</div>
      )}
    </Card>
  );
}
