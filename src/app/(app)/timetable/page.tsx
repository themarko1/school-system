import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { listSections, subjectsForSection, teachersList } from '@/lib/academics';
import { requireUser } from '@/lib/auth';
import { ACCESS, can } from '@/lib/permissions';
import { getCurrentYear } from '@/lib/school';
import { SCHOOL_DAYS, clashes, classTimetable, listPeriods, teacherTimetable } from '@/lib/timetable';
import { FilterSelect } from '@/components/auto-submit';
import { PrintButton } from '@/components/confirm-button';
import { PageHeader, Empty, TabsNav } from '@/components/page-header';
import { TimetableGrid } from '@/components/timetable-grid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SlotSelect } from './slot-select';

export const metadata = { title: 'Timetable' };

export default async function TimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.timetable); const sp = await searchParams; const admin = can(user.role, 'settings');
  const [year, secs, periods, teachers] = await Promise.all([getCurrentYear(), listSections(), listPeriods(), teachersList()]);
  const view = sp.view === 'teacher' || sp.view === 'class' ? sp.view : user.role === 'TEACHER' ? 'teacher' : 'class';
  if (!year || !secs.length || !periods.length) return <><PageHeader title="Timetable" /><Card><Empty title={secs.length ? 'No periods yet' : 'No classes yet'} description={admin ? 'Set the times of the school day first.' : 'The school has not set up the timetable yet.'} action={admin && <Button asChild><Link href={secs.length ? '/settings/periods' : '/settings/classes'}>{secs.length ? 'Set periods' : 'Create classes'}</Link></Button>} /></Card></>;
  const section = secs.find(s => s.id === Number(sp.section)) ?? secs[0];
  const teacher = teachers.find(t => t.id === sp.teacher) ?? teachers.find(t => t.id === user.id) ?? teachers[0];
  const isTeacher = view === 'teacher';
  const [slots, subs, conflicts] = await Promise.all([isTeacher ? (teacher ? teacherTimetable(teacher.id, year.id) : []) : classTimetable(section.id), admin && !isTeacher ? subjectsForSection(section.id) : [], admin ? clashes(year.id) : []]);
  const dayName = new Map<number, string>(SCHOOL_DAYS);
  return (
    <>
      <PageHeader title="Timetable" description={isTeacher ? `${teacher?.name ?? 'Teachers'} · ${slots.length} lessons a week` : `${section.label}${section.room ? ` · Room ${section.room}` : ''}`} actions={<div className="no-print"><PrintButton /></div>} />
      <div className="no-print"><TabsNav items={[{ href: `/timetable?view=class&section=${section.id}`, label: 'Class', active: !isTeacher }, { href: '/timetable?view=teacher', label: 'Teacher', active: isTeacher }]} /></div>
      {conflicts.length > 0 && <div className="no-print mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><div className="flex items-center gap-2 font-medium"><TriangleAlert className="size-4" />Teachers expected in two classes at once</div><ul className="mt-1">{conflicts.map((c, i) => <li key={i}>{c.teacher}: {dayName.get(Number(c.day))}, {c.period} ({c.klass})</li>)}</ul></div>}
      <Card>
        <div className="no-print border-b p-3">{isTeacher ? <FilterSelect param="teacher" value={teacher?.id ?? ''} options={teachers.map(t => ({ value: t.id, label: t.name }))} /> : <FilterSelect param="section" value={String(section.id)} options={secs.map(s => ({ value: String(s.id), label: s.label }))} />}</div>
        <TimetableGrid periods={periods} slots={slots} mode={isTeacher ? 'teacher' : 'class'} cell={admin && !isTeacher ? (d, p, s) => <div><div className="no-print"><SlotSelect key={`${section.id}-${s?.subjectId ?? 0}`} sectionId={section.id} day={d} periodId={p} value={s?.subjectId ?? 0} subjects={subs.map(x => ({ id: x.id, name: x.name }))} label={`${dayName.get(d)} ${periods.find(x => x.id === p)?.label}`} /></div><div className="hidden font-medium print:block">{s?.subject}</div>{s && <div className="mt-1 truncate text-xs text-muted-foreground">{s.teacher ?? 'No teacher yet'}</div>}</div> : undefined} />
      </Card>
    </>
  );
}
