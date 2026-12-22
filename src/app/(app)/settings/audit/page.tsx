import Link from 'next/link';
import { and, desc, eq, gte, inArray, like, lt, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { auditLogs, users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { addDays, todayISO } from '@/lib/ethiopian';
import { dayParam, idParam } from '@/lib/params';
import { ACCESS } from '@/lib/permissions';
import { FilterSelect } from '@/components/auto-submit';
import { Empty } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { DatePicker } from '../../attendance/date-picker';

export const metadata = { title: 'Activity log' };
const PAGE = 100;
const AREAS: Record<string, string> = { payment: 'Payments', marks: 'Marks', attendance: 'Attendance', conduct: 'Conduct', results: 'Results', student: 'Students', promotion: 'Promotion', parent: 'Parent logins', user: 'Users', settings: 'Settings', section: 'Classes', timetable: 'Timetable', notice: 'Announcements', calendar: 'Calendar', idcards: 'ID cards', data: 'Data export' };
const show = (d: unknown) => Object.entries(d as Record<string, unknown>).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser(ACCESS.settings);
  const sp = await searchParams; const page = Math.min(idParam(sp.page) ?? 1, 10000); const day = dayParam(sp.date); const who = sp.user && /^[0-9a-f-]{36}$/i.test(sp.user) ? sp.user : null; const where: SQL[] = [];
  if (sp.area && Object.hasOwn(AREAS, sp.area)) where.push(like(auditLogs.action, `${sp.area}.%`));
  if (who) where.push(eq(auditLogs.userId, who));
  if (day) where.push(gte(auditLogs.at, sql`${day}::timestamp at time zone 'Africa/Addis_Ababa'`), lt(auditLogs.at, sql`${addDays(day, 1)}::timestamp at time zone 'Africa/Addis_Ababa'`));
  const [found, staff] = await Promise.all([
    db.select({ a: auditLogs, name: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.userId)).where(and(...where)).orderBy(desc(auditLogs.at), desc(auditLogs.id)).limit(PAGE + 1).offset((page - 1) * PAGE),
    db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.role, ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER', 'GATE'])).orderBy(users.name)]);
  const rows = found.slice(0, PAGE); const link = (over: Record<string, string>) => { const q = new URLSearchParams(Object.entries({ area: sp.area, user: sp.user, date: sp.date, ...over }).filter((e): e is [string, string] => !!e[1])); return `/settings/audit?${q}`; };
  return (
    <Card><CardHeader title="Activity log" description="Who changed what, and when. Entries cannot be edited or removed here." />
      <div className="flex flex-wrap items-center gap-2 border-b p-3"><FilterSelect param="area" placeholder="Everything" options={Object.entries(AREAS).map(([value, label]) => ({ value, label }))} /><FilterSelect param="user" placeholder="Everyone" options={staff.map(u => ({ value: u.id, label: u.name }))} />
        <DatePicker value={day ?? todayISO()} max={todayISO()} />{day && <Button variant="ghost" size="sm" asChild><Link href={link({ date: '' })}>All days</Link></Button>}</div>
      {rows.length === 0 ? <Empty title="Nothing recorded" description="Try a different filter." /> : <Table><THead><TR><TH>When</TH><TH>Who</TH><TH>Action</TH><TH>Details</TH></TR></THead>
        <TBody>{rows.map(r => { const text = r.a.detail ? show(r.a.detail) : r.a.entityId; return <TR key={r.a.id}><TD className="whitespace-nowrap text-xs text-muted-foreground">{r.a.at.toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', dateStyle: 'medium', timeStyle: 'short' })}</TD><TD className="text-sm">{r.name ?? 'System'}</TD><TD className="font-mono text-xs">{r.a.action}</TD><TD className="max-w-md truncate text-xs text-muted-foreground" title={text}>{text}</TD></TR>; })}</TBody></Table>}
      {(page > 1 || found.length > PAGE) && <div className="flex justify-end gap-2 border-t px-4 py-3">{page > 1 && <Button variant="outline" size="sm" asChild><Link href={link({ page: String(page - 1) })}>Newer</Link></Button>}{found.length > PAGE && <Button variant="outline" size="sm" asChild><Link href={link({ page: String(page + 1) })}>Older</Link></Button>}</div>}
    </Card>
  );
}
