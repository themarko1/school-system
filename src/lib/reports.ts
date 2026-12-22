import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { listSections } from './academics';
import { todayISO } from './ethiopian';
import { sectionResults } from './results';

const PAID = sql`(select pi.charge_id, sum(pi.amount)::bigint as amt from payment_items pi join payments p on p.id = pi.payment_id where p.voided_at is null group by pi.charge_id)`;
type Money = { billed: number; paid: number };
const money = <T extends Money>(rows: T[]) => rows.map(r => ({ ...r, billed: Number(r.billed), paid: Number(r.paid) }));

export async function financeReport(yearId: number, day: string) {
  const today = todayISO();
  const [months, grades, daily, arrears] = await Promise.all([
    db.execute<Money & { month: number }>(sql`select c.month, sum(c.amount)::bigint as billed, coalesce(sum(p.amt), 0)::bigint as paid from charges c left join ${PAID} p on p.charge_id = c.id
      where c.academic_year_id = ${yearId} and not c.voided and (c.due_date <= ${today} or p.amt > 0) group by c.month order by c.month`),
    db.execute<Money & { grade: string }>(sql`select coalesce(g.name, 'No class') as grade, sum(c.amount)::bigint as billed, coalesce(sum(p.amt), 0)::bigint as paid from charges c left join ${PAID} p on p.charge_id = c.id
      left join enrollments e on e.student_id = c.student_id and e.academic_year_id = c.academic_year_id left join sections s on s.id = e.section_id left join grade_levels g on g.id = s.grade_level_id
      where c.academic_year_id = ${yearId} and not c.voided and (c.due_date <= ${today} or p.amt > 0) group by g.name, g.sort_order order by g.sort_order nulls last`),
    db.execute<{ cashier: string; method: 'CASH' | 'TELEBIRR' | 'CBE_BIRR' | 'BANK'; n: number; total: number }>(sql`select coalesce(u.name, 'Unknown') as cashier, p.method, count(*)::int as n, sum(p.amount)::bigint as total from payments p left join users u on u.id = p.received_by
      where p.paid_on = ${day} and p.voided_at is null group by u.name, p.method order by u.name, p.method`),
    db.execute<{ total: number; students: number }>(sql`select coalesce(sum(c.amount - coalesce(p.amt, 0)), 0)::bigint as total, count(distinct c.student_id)::int as students from charges c left join ${PAID} p on p.charge_id = c.id
      join academic_years y on y.id = c.academic_year_id where not c.voided and c.due_date <= ${today} and c.amount > coalesce(p.amt, 0) and y.ec_year < (select ec_year from academic_years where id = ${yearId})`),
  ]);
  return { months: money(months.rows), grades: money(grades.rows), daily: daily.rows.map(d => ({ ...d, total: Number(d.total) })), arrears: { total: Number(arrears.rows[0].total), students: arrears.rows[0].students } };
}

export async function attendanceReport(yearId: number, from: string, to: string) {
  const [classes, absent] = await Promise.all([
    db.execute<{ sectionId: number; p: number; l: number; a: number; e: number; n: number; days: number }>(sql`select e.section_id as "sectionId", count(*) filter (where a.status = 'P')::int as p, count(*) filter (where a.status = 'L')::int as l, count(*) filter (where a.status = 'A')::int as a, count(*) filter (where a.status = 'E')::int as e, count(*)::int as n, count(distinct a.date)::int as days
      from attendance a join enrollments e on e.student_id = a.student_id and e.academic_year_id = ${yearId} where a.date between ${from} and ${to} group by e.section_id`),
    db.execute<{ id: string; name: string; no: string; sectionId: number; a: number; l: number; phone: string | null }>(sql`select st.id, st.first_name || ' ' || st.father_name || ' ' || st.grandfather_name as name, st.student_no as no, st.section_id as "sectionId", count(*) filter (where a.status = 'A')::int as a, count(*) filter (where a.status = 'L')::int as l,
        (select g.phone from student_guardians sg join guardians g on g.id = sg.guardian_id where sg.student_id = st.id and sg.is_primary limit 1) as phone
      from attendance a join students st on st.id = a.student_id where a.date between ${from} and ${to} and st.status = 'ACTIVE' group by st.id having count(*) filter (where a.status = 'A') > 0 order by a desc, l desc, name limit 30`),
  ]);
  return { classes: classes.rows, absent: absent.rows };
}

export async function academicReport(yearId: number, term: 1 | 2, passMark: number) {
  const secs = await listSections(yearId); const subjects = new Map<number, { name: string; sum: number; n: number; pass: number }>(); const classes = [];
  const progress = (await db.execute<{ sectionId: number; subjectId: number; subject: string; teacher: string | null; entered: number }>(sql`select ta.section_id as "sectionId", ta.subject_id as "subjectId", sb.name as subject, u.name as teacher,
      (select count(*) from marks m join enrollments e on e.student_id = m.student_id and e.section_id = ta.section_id and e.outcome <> 'LEFT' join assessment_components ac on ac.id = m.component_id and ac.academic_year_id = ${yearId} where m.subject_id = ta.subject_id and m.term = ${term})::int as entered
    from teaching_assignments ta join sections s on s.id = ta.section_id join subjects sb on sb.id = ta.subject_id left join users u on u.id = ta.teacher_id where s.academic_year_id = ${yearId}`)).rows;
  const missing: { label: string; subject: string; teacher: string | null; pct: number }[] = [];
  const results = await Promise.all(secs.map(s => sectionResults(s.id, term, passMark)));
  for (const [i, s] of secs.entries()) {
    const r = results[i]; if (!r.rows.length) continue;
    const graded = r.rows.filter(x => x.average !== null);
    classes.push({ id: s.id, label: s.label, students: r.rows.length, graded: graded.length, average: graded.length ? graded.reduce((a, x) => a + x.average!, 0) / graded.length : null, pass: graded.filter(x => x.average! >= passMark).length });
    for (const sub of r.subjects) { const e = subjects.get(sub.id) ?? { name: sub.name, sum: 0, n: 0, pass: 0 }; for (const row of r.rows) { const v = row.perSubject[sub.id]; if (v !== null) { e.sum += v; e.n++; if (v >= passMark) e.pass++; } } subjects.set(sub.id, e); }
    const taught = new Set(r.subjects.map(x => x.id)); const full = r.rows.length * r.components.length;
    for (const p of progress) if (p.sectionId === s.id && taught.has(p.subjectId) && p.entered < full) missing.push({ label: s.label, subject: p.subject, teacher: p.teacher, pct: Math.floor((p.entered / full) * 100) });
  }
  return { classes, subjects: [...subjects.values()].filter(s => s.n).map(s => ({ ...s, average: s.sum / s.n })).sort((a, b) => a.average - b.average), missing: missing.sort((a, b) => a.pct - b.pct) };
}

export async function enrollmentReport(yearId: number) {
  const [secs, counts, status] = await Promise.all([listSections(yearId),
    db.execute<{ sectionId: number; m: number; f: number; left: number; bus: number }>(sql`select e.section_id as "sectionId", count(*) filter (where s.sex = 'M' and e.outcome <> 'LEFT')::int as m, count(*) filter (where s.sex = 'F' and e.outcome <> 'LEFT')::int as f, count(*) filter (where e.outcome = 'LEFT')::int as left, count(*) filter (where s.transport and e.outcome <> 'LEFT')::int as bus from enrollments e join students s on s.id = e.student_id where e.academic_year_id = ${yearId} group by e.section_id`),
    db.execute<{ admitted: number; noclass: number }>(sql`select count(*) filter (where s.admitted_on >= (select starts_on from academic_years where id = ${yearId}))::int as admitted, count(*) filter (where s.status = 'ACTIVE' and s.section_id is null)::int as noclass from students s`)]);
  const m = new Map(counts.rows.map(c => [c.sectionId, c]));
  return { rows: secs.map(s => ({ ...s, ...(m.get(s.id) ?? { m: 0, f: 0, left: 0, bus: 0 }) })), ...status.rows[0] };
}
