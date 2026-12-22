import { idParam } from '@/lib/params';
import Link from 'next/link';
import { and, asc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm';
import { Plus, Download, Upload } from 'lucide-react';
import { db } from '@/db';
import { gradeLevels, guardians, sections, studentGuardians, students } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS, can } from '@/lib/permissions';
import { getCurrentYear } from '@/lib/school';
import { listSections, sectionLabel, teacherScope } from '@/lib/academics';
import { balances } from '@/lib/fees';
import { ageOn } from '@/lib/ethiopian';
import { formatBirr } from '@/lib/utils';
import { PageHeader, Empty, StudentPhoto } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { FilterSelect, SearchBox } from '@/components/auto-submit';

export const metadata = { title: 'Students' };
const PAGE = 50;
const STATUS_TONE = { ACTIVE: 'success', TRANSFERRED: 'neutral', WITHDRAWN: 'danger', GRADUATED: 'info' } as const;

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(ACCESS.students);
  const sp = await searchParams; const page = Math.max(1, Math.trunc(Number(sp.page)) || 1);
  const year = await getCurrentYear(); const secs = await listSections();
  let allowedSections: number[] | null = null;
  if (user.role === 'TEACHER') { const sc = await teacherScope(user.id); allowedSections = [...new Set([...sc.homeroom, ...sc.teaching.map(t => t.sectionId)])]; }

  const where: SQL[] = [eq(students.status, sp.status && Object.hasOwn(STATUS_TONE, sp.status) ? (sp.status as 'ACTIVE') : 'ACTIVE')];
  if (sp.section === 'none') where.push(isNull(students.sectionId)); else if (idParam(sp.section)) where.push(eq(students.sectionId, idParam(sp.section)!));
  if (sp.sex === 'M' || sp.sex === 'F') where.push(eq(students.sex, sp.sex));
  if (allowedSections) where.push(allowedSections.length ? sql`${students.sectionId} in ${allowedSections}` : sql`false`);
  if (sp.q) {
    const q = `%${sp.q.trim()}%`;
    where.push(or(ilike(students.firstName, q), ilike(students.fatherName, q), ilike(students.grandfatherName, q), ilike(students.studentNo, q), ilike(students.firstNameAm, q), ilike(guardians.phone, q), ilike(guardians.name, q),
      sql`(${students.firstName} || ' ' || ${students.fatherName} || ' ' || ${students.grandfatherName}) ilike ${q}`)!);
  }
  const base = db.select({
    id: students.id, studentNo: students.studentNo, firstName: students.firstName, fatherName: students.fatherName, grandfatherName: students.grandfatherName,
    firstNameAm: students.firstNameAm, fatherNameAm: students.fatherNameAm, sex: students.sex, dob: students.dateOfBirth, status: students.status, photoV: students.photoUpdatedAt,
    sectionName: sections.name, stream: sections.stream, gradeName: gradeLevels.name, gPhone: guardians.phone, gName: guardians.name,
  }).from(students).leftJoin(sections, eq(sections.id, students.sectionId)).leftJoin(gradeLevels, eq(gradeLevels.id, sections.gradeLevelId))
    .leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(...where));
  const [rows, [{ total }]] = await Promise.all([
    base.orderBy(asc(gradeLevels.sortOrder), asc(sections.name), asc(students.firstName), asc(students.fatherName)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ total: sql<number>`count(*)::int` }).from(students).leftJoin(studentGuardians, and(eq(studentGuardians.studentId, students.id), eq(studentGuardians.isPrimary, true))).leftJoin(guardians, eq(guardians.id, studentGuardians.guardianId)).where(and(...where)),
  ]);
  const showFees = can(user.role, 'fees') || user.role === 'REGISTRAR';
  const bal = showFees && year ? await balances(rows.map(r => r.id)) : new Map();
  const qs = (p: number) => { const q = new URLSearchParams(sp as Record<string, string>); q.set('page', String(p)); return `?${q}`; };
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title="Students" description={`${total} ${sp.status && sp.status !== 'ACTIVE' ? sp.status.toLowerCase() : 'active'} student${total === 1 ? '' : 's'}${year ? ` · ${year.ecYear} E.C.` : ''}`}
        actions={<>
          {(can(user.role, 'studentsEdit') || user.role === 'ACCOUNTANT') && <Button variant="outline" asChild><a href={`/students/export?${exportQs}`}><Download />Export</a></Button>}
          {can(user.role, 'studentsEdit') && <Button variant="outline" asChild><Link href="/students/import"><Upload />Import</Link></Button>}
          {can(user.role, 'studentsEdit') && <Button asChild><Link href="/students/new"><Plus />New admission</Link></Button>}
        </>} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <SearchBox placeholder="Name, student no., guardian or phone" className="w-full sm:w-72" />
          <FilterSelect param="section" placeholder="All classes" options={secs.filter(s => !allowedSections || allowedSections.includes(s.id)).map(s => ({ value: String(s.id), label: s.label })).concat(allowedSections ? [] : [{ value: 'none', label: 'No class' }])} />
          <FilterSelect param="sex" placeholder="Any sex" options={[{ value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }]} />
          <FilterSelect param="status" options={[{ value: '', label: 'Active' }, { value: 'TRANSFERRED', label: 'Transferred' }, { value: 'WITHDRAWN', label: 'Withdrawn' }, { value: 'GRADUATED', label: 'Graduated' }]} />
        </div>
        {rows.length === 0 ? <Empty title="No students found" description={sp.q || sp.section ? 'Try a different search or filter.' : 'Register the first student to get started.'} /> : (
          <Table>
            <THead><TR><TH>Student</TH><TH>Class</TH><TH>Sex</TH><TH>Age</TH><TH>Guardian</TH>{showFees && <TH className="text-right">Balance</TH>}<TH>Status</TH></TR></THead>
            <TBody>
              {rows.map(r => {
                const b = bal.get(r.id);
                return (
                  <TR key={r.id} className="relative">
                    <TD><Link prefetch={false} href={`/students/${r.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <StudentPhoto id={r.id} version={r.photoV?.getTime()} />
                      <span><span className="block font-medium">{r.firstName} {r.fatherName} {r.grandfatherName}</span><span className="block text-xs text-muted-foreground">{r.studentNo}{r.firstNameAm ? ` · ${r.firstNameAm} ${r.fatherNameAm}` : ''}</span></span>
                    </Link></TD>
                    <TD className="whitespace-nowrap">{r.gradeName ? sectionLabel(r.gradeName, r.sectionName!, r.stream) : '—'}</TD>
                    <TD>{r.sex}</TD>
                    <TD>{ageOn(r.dob)}</TD>
                    <TD><div className="text-sm">{r.gName ?? '—'}</div><div className="text-xs text-muted-foreground">{r.gPhone}</div></TD>
                    {showFees && <TD className="text-right">{!b || b.due === 0 ? <Badge tone="success">Paid up</Badge> : <Badge tone={b.overdue ? 'danger' : 'warning'}>{formatBirr(b.due)}</Badge>}</TD>}
                    <TD><Badge tone={STATUS_TONE[r.status]}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</Badge></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
        {total > PAGE && (
          <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
            <span>{(page - 1) * PAGE + 1}–{Math.min(page * PAGE, total)} of {total}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} asChild={page > 1}>{page > 1 ? <Link href={qs(page - 1)}>Previous</Link> : <span>Previous</span>}</Button>
              <Button variant="outline" size="sm" disabled={page * PAGE >= total} asChild={page * PAGE < total}>{page * PAGE < total ? <Link href={qs(page + 1)}>Next</Link> : <span>Next</span>}</Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
