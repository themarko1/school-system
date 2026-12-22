import { and, asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { marks, students, teachingAssignments, users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { componentsForYear, listSections, subjectsForSection, teacherScope } from '@/lib/academics';
import { getCurrentYear, getSettings, termOf } from '@/lib/school';
import { release } from '@/lib/releases';
import { todayISO } from '@/lib/ethiopian';
import { PageHeader, Empty } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { FilterSelect } from '@/components/auto-submit';
import { MarksGrid } from './grid';

export const metadata = { title: 'Mark entry' };

export default async function MarksPage({ searchParams }: { searchParams: Promise<{ section?: string; subject?: string; term?: string }> }) {
  const user = await requireUser(ACCESS.marks);
  const sp = await searchParams; const [year, settings] = await Promise.all([getCurrentYear(), getSettings()]);
  let secs = await listSections(); let scope: { sectionId: number; subjectId: number }[] | null = null;
  if (user.role === 'TEACHER') { scope = (await teacherScope(user.id)).teaching; const allowed = new Set(scope.map(s => s.sectionId)); secs = secs.filter(s => allowed.has(s.id)); }
  const sectionId = secs.some(s => s.id === Number(sp.section)) ? Number(sp.section) : secs[0]?.id;
  let subs = sectionId ? await subjectsForSection(sectionId) : [];
  if (scope) subs = subs.filter(s => scope!.some(x => x.sectionId === sectionId && x.subjectId === s.id));
  const subjectId = subs.some(s => s.id === Number(sp.subject)) ? Number(sp.subject) : subs[0]?.id;
  const term = (sp.term === '1' || sp.term === '2' ? Number(sp.term) : year ? termOf(year, todayISO()) : 1) as 1 | 2;
  if (!year || !sectionId || !subjectId) return <><PageHeader title="Mark entry" /><Card><Empty title={user.role === 'TEACHER' ? 'No classes assigned to you' : 'No classes yet'} description={user.role === 'TEACHER' ? 'Ask the administrator to assign your subjects in Settings → Teaching.' : 'Create classes and subjects in Settings first.'} /></Card></>;
  const rel = await release(sectionId, term);
  const comps = await componentsForYear(year.id);
  const roster = await db.select({ id: students.id, first: students.firstName, father: students.fatherName, grand: students.grandfatherName, no: students.studentNo }).from(students).where(and(eq(students.sectionId, sectionId), eq(students.status, 'ACTIVE'))).orderBy(asc(students.firstName), asc(students.fatherName));
  const existing = roster.length ? await db.select().from(marks).where(and(eq(marks.subjectId, subjectId), eq(marks.term, term), inArray(marks.componentId, comps.map(c => c.id).concat(0)), inArray(marks.studentId, roster.map(r => r.id)))) : [];
  const [teacher] = await db.select({ name: users.name }).from(teachingAssignments).innerJoin(users, eq(users.id, teachingAssignments.teacherId)).where(and(eq(teachingAssignments.sectionId, sectionId), eq(teachingAssignments.subjectId, subjectId)));
  const key = (s: string, c: number) => `${s}|${c}`; const m = new Map(existing.map(e => [key(e.studentId, e.componentId), Number(e.score)]));
  return (
    <>
      <PageHeader title="Mark entry" description={`Continuous assessment out of ${comps.reduce((a, c) => a + c.maxScore, 0)}${teacher ? ` · Teacher: ${teacher.name}` : ''}`} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <FilterSelect param="section" value={String(sectionId)} options={secs.map(s => ({ value: String(s.id), label: s.label }))} />
          <FilterSelect param="subject" value={String(subjectId)} options={subs.map(s => ({ value: String(s.id), label: s.name }))} />
          <FilterSelect param="term" value={String(term)} options={[{ value: '1', label: 'Semester 1' }, { value: '2', label: 'Semester 2' }]} />
        </div>
        {rel.locked && <p className="border-b bg-sky-50 px-4 py-2 text-sm text-sky-800">These marks are locked because the results are final. An administrator or the registrar can unlock them on the Report cards page.</p>}
        {roster.length === 0 ? <Empty title="No students in this class" /> :
          <MarksGrid readOnly={rel.locked} key={`${sectionId}-${subjectId}-${term}`} sectionId={sectionId} subjectId={subjectId} term={term} passMark={settings.passMark} comps={comps.map(c => ({ id: c.id, label: c.label, maxScore: c.maxScore }))}
            rows={roster.map(r => ({ id: r.id, name: `${r.first} ${r.father} ${r.grand}`, studentNo: r.no, scores: comps.map(c => m.get(key(r.id, c.id)) ?? null) }))} />}
      </Card>
    </>
  );
}
