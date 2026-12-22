import 'server-only';
import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gradeLevels, periods, sections, subjects, teachingAssignments, timetableSlots, users } from '@/db/schema';

export const SCHOOL_DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday']] as const;
export const listPeriods = () => db.select().from(periods).orderBy(asc(periods.startsAt), asc(periods.id));

const slots = (where: SQL) => db.select({ sectionId: timetableSlots.sectionId, day: timetableSlots.day, periodId: timetableSlots.periodId, subjectId: timetableSlots.subjectId, subject: subjects.name, code: subjects.code, grade: gradeLevels.name, section: sections.name, room: sections.room, teacher: users.name })
  .from(timetableSlots).innerJoin(subjects, eq(subjects.id, timetableSlots.subjectId)).innerJoin(sections, eq(sections.id, timetableSlots.sectionId)).innerJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
  .leftJoin(teachingAssignments, and(eq(teachingAssignments.sectionId, timetableSlots.sectionId), eq(teachingAssignments.subjectId, timetableSlots.subjectId))).leftJoin(users, eq(users.id, teachingAssignments.teacherId)).where(where);
export const classTimetable = (sectionId: number) => slots(eq(timetableSlots.sectionId, sectionId));
export const teacherTimetable = (teacherId: string, yearId: number) => slots(and(eq(teachingAssignments.teacherId, teacherId), eq(sections.academicYearId, yearId))!);
export type Slot = Awaited<ReturnType<typeof classTimetable>>[number];

/** The class a lesson's teacher is already teaching at that time, if any. */
export async function teacherBusy(yearId: number, only: { sectionId: number; subjectId: number; day: number; periodId: number }) {
    const r = await db.execute<{ teacher: string; klass: string }>(sql`select u.name as teacher, g.name || ' ' || s.name as klass from teaching_assignments mine join teaching_assignments ta on ta.teacher_id = mine.teacher_id
      join timetable_slots t on t.section_id = ta.section_id and t.subject_id = ta.subject_id join sections s on s.id = t.section_id join grade_levels g on g.id = s.grade_level_id join users u on u.id = ta.teacher_id
      where mine.section_id = ${only.sectionId} and mine.subject_id = ${only.subjectId} and t.section_id <> ${only.sectionId} and t.day = ${only.day} and t.period_id = ${only.periodId} and s.academic_year_id = ${yearId} limit 1`);
    return r.rows[0];
}

/** Lessons where one teacher is expected in two classes at once. */
export async function clashes(yearId: number) {
  const r = await db.execute<{ teacher: string; klass: string; day: number; period: string }>(sql`select u.name as teacher, string_agg(g.name || ' ' || s.name, ', ' order by g.sort_order, s.name) as klass, t.day, p.label as period
    from timetable_slots t join teaching_assignments ta on ta.section_id = t.section_id and ta.subject_id = t.subject_id join sections s on s.id = t.section_id join grade_levels g on g.id = s.grade_level_id join users u on u.id = ta.teacher_id join periods p on p.id = t.period_id
    where s.academic_year_id = ${yearId} group by u.id, u.name, t.day, p.id, p.label having count(*) > 1 order by t.day, p.label limit 20`);
  return r.rows;
}
