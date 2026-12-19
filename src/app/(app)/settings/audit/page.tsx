import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { auditLogs, users } from '@/db/schema';
import { Card, CardHeader } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';

export const metadata = { title: 'Activity log' };

export default async function AuditPage() {
  const rows = await db.select({ a: auditLogs, name: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.userId)).orderBy(desc(auditLogs.at)).limit(300);
  return (
    <Card><CardHeader title="Activity log" description="The latest 300 changes: who did what and when." />
      <Table><THead><TR><TH>When</TH><TH>Who</TH><TH>Action</TH><TH>Details</TH></TR></THead>
        <TBody>{rows.map(r => <TR key={r.a.id}><TD className="whitespace-nowrap text-xs text-muted-foreground">{r.a.at.toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', dateStyle: 'medium', timeStyle: 'short' })}</TD><TD className="text-sm">{r.name ?? 'System'}</TD><TD className="font-mono text-xs">{r.a.action}</TD><TD className="max-w-md truncate text-xs text-muted-foreground">{r.a.detail ? JSON.stringify(r.a.detail) : r.a.entityId}</TD></TR>)}</TBody></Table>
    </Card>
  );
}
