import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, gradeSubjects, subjects } from '@/db/schema';
import { Card, CardHeader } from '@/components/ui/card';
import { CurriculumClient } from './curriculum-client';

export const metadata = { title: 'Subjects' };

export default async function SubjectsSettings() {
  const [grades, subs, gs] = await Promise.all([db.select().from(gradeLevels).orderBy(asc(gradeLevels.sortOrder)), db.select().from(subjects).orderBy(asc(subjects.name)), db.select().from(gradeSubjects)]);
  return (
    <Card>
      <CardHeader title="Subjects per grade" description="Pre-filled for the 6-2-4 curriculum. Adjust to the school's approved programme. For grades 11–12, mark which stream takes each subject." />
      <CurriculumClient grades={grades.map(g => ({ id: g.id, name: g.name, code: g.code }))} subjects={subs.map(s => ({ id: s.id, name: s.name, nameAm: s.nameAm }))}
        current={gs.map(x => ({ gradeLevelId: x.gradeLevelId, subjectId: x.subjectId, stream: x.stream }))} />
    </Card>
  );
}
