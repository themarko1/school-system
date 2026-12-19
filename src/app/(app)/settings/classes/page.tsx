import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels } from '@/db/schema';
import { getCurrentYear } from '@/lib/school';
import { teachersList } from '@/lib/academics';
import { sectionsWithCounts } from '@/lib/queries';
import { Card, CardHeader } from '@/components/ui/card';
import { Empty } from '@/components/page-header';
import { ClassesClient } from './classes-client';

export const metadata = { title: 'Classes' };

export default async function ClassesSettings() {
  const [year, secs, grades, teachers] = await Promise.all([getCurrentYear(), sectionsWithCounts(), db.select().from(gradeLevels).orderBy(asc(gradeLevels.sortOrder)), teachersList()]);
  return (
    <Card>
      <CardHeader title={`Classes for ${year?.ecYear ?? ''} E.C.`} description="Each grade can have several sections (A, B, C…). Grades 11–12 sections can have a Natural or Social stream." />
      <ClassesClient grades={grades.map(g => ({ id: g.id, name: g.name, code: g.code }))} teachers={teachers}
        sections={secs.map(s => ({ id: s.id, gradeLevelId: s.gradeLevelId, gradeName: s.gradeName, name: s.name, stream: s.stream, room: s.room, capacity: s.capacity, homeroomTeacherId: s.homeroomTeacherId, homeroomName: s.homeroomName, count: s.count }))} />
      {secs.length === 0 && <Empty title="No classes yet" description="Use “Create sections quickly” to set up every grade at once." />}
    </Card>
  );
}
