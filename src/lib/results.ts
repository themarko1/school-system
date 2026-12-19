import 'server-only';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { conductGrades, marks, students } from '@/db/schema';
import { componentsForYear, getSection, subjectsForSection } from './academics';

export type ResultRow = {
  studentId: string; studentNo: string; name: string; sex: 'M' | 'F';
  perSubject: Record<number, number | null>; complete: Record<number, boolean>;
  total: number; average: number | null; graded: number; failed: number; rank: number | null; conduct: string;
};

function round(n: number, d = 2) { const f = 10 ** d; return Math.round(n * f) / f; }

/** Totals, averages and ranks for one section and term (1 or 2). */
export async function sectionResults(sectionId: number, term: 1 | 2, passMark = 50) {
  const section = await getSection(sectionId); if (!section) throw new Error('Section not found');
  const subs = await subjectsForSection(sectionId); const comps = await componentsForYear(section.academicYearId);
  const roster = await db.select({ id: students.id, studentNo: students.studentNo, firstName: students.firstName, fatherName: students.fatherName, grandfatherName: students.grandfatherName, sex: students.sex })
    .from(students).where(and(eq(students.sectionId, sectionId), eq(students.status, 'ACTIVE'))).orderBy(asc(students.firstName), asc(students.fatherName));
  const ids = roster.map(r => r.id);
  const ms = ids.length ? await db.select({ studentId: marks.studentId, subjectId: marks.subjectId, componentId: marks.componentId, score: marks.score })
    .from(marks).where(and(inArray(marks.studentId, ids), eq(marks.term, term), eq(marks.sectionId, sectionId))) : [];
  const cg = ids.length ? await db.select().from(conductGrades).where(and(inArray(conductGrades.studentId, ids), eq(conductGrades.academicYearId, section.academicYearId), eq(conductGrades.term, term))) : [];
  const conduct = new Map(cg.map(c => [c.studentId, c.grade]));
  const by = new Map<string, Map<number, number[]>>();
  for (const m of ms) { const s = by.get(m.studentId) ?? new Map(); const arr = s.get(m.subjectId) ?? []; arr.push(Number(m.score)); s.set(m.subjectId, arr); by.set(m.studentId, s); }
  const rows: ResultRow[] = roster.map(r => {
    const s = by.get(r.id); const perSubject: Record<number, number | null> = {}; const complete: Record<number, boolean> = {};
    for (const sub of subs) { const arr = s?.get(sub.id); perSubject[sub.id] = arr && arr.length ? round(arr.reduce((a, b) => a + b, 0), 1) : null; complete[sub.id] = !!arr && arr.length >= comps.length; }
    const vals = Object.values(perSubject).filter((v): v is number => v !== null);
    const total = round(vals.reduce((a, b) => a + b, 0), 1);
    return { studentId: r.id, studentNo: r.studentNo, name: `${r.firstName} ${r.fatherName} ${r.grandfatherName}`, sex: r.sex, perSubject, complete, total,
      average: vals.length ? round(total / vals.length) : null, graded: vals.length, failed: vals.filter(v => v < passMark).length, rank: null, conduct: conduct.get(r.id) ?? '' };
  });
  rankRows(rows);
  return { section, subjects: subs, components: comps, rows, ranked: rows.filter(r => r.rank !== null).length };
}

export function rankRows<T extends { average: number | null; rank: number | null }>(rows: T[]) {
  const sorted = rows.filter(r => r.average !== null).sort((a, b) => b.average! - a.average!);
  sorted.forEach((r, i) => { r.rank = i > 0 && sorted[i - 1].average === r.average ? sorted[i - 1].rank : i + 1; });
}

/** Full-year averages: mean of the two term averages per subject. */
export async function yearResults(sectionId: number, passMark = 50) {
  const [t1, t2] = await Promise.all([sectionResults(sectionId, 1, passMark), sectionResults(sectionId, 2, passMark)]);
  const rows = t1.rows.map(a => {
    const b = t2.rows.find(x => x.studentId === a.studentId)!;
    const perSubject: Record<number, number | null> = {};
    for (const s of t1.subjects) { const v = [a.perSubject[s.id], b.perSubject[s.id]].filter((x): x is number => x !== null); perSubject[s.id] = v.length ? round(v.reduce((x, y) => x + y, 0) / v.length, 1) : null; }
    const vals = Object.values(perSubject).filter((v): v is number => v !== null);
    return { ...a, term1: a.average, term2: b.average, perSubject, total: round(vals.reduce((x, y) => x + y, 0), 1), average: vals.length ? round(vals.reduce((x, y) => x + y, 0) / vals.length) : null, failed: vals.filter(v => v < passMark).length, rank: null as number | null };
  });
  rankRows(rows);
  return { ...t1, rows, term1: t1, term2: t2 };
}

export function promotion(avg: number | null, failed: number, passMark: number, maxFails: number) {
  if (avg === null) return { label: 'Pending', tone: 'neutral' as const };
  if (avg >= passMark && failed <= maxFails) return { label: 'Promoted', tone: 'success' as const };
  if (avg >= passMark) return { label: 'Supplementary exam', tone: 'warning' as const };
  return { label: 'Not promoted', tone: 'danger' as const };
}

export async function markCountForSectionSubject(sectionId: number, subjectId: number, term: number) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(marks).where(and(eq(marks.sectionId, sectionId), eq(marks.subjectId, subjectId), eq(marks.term, term)));
  return r.n;
}
