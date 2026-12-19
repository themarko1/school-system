import { asc, eq, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ACCESS, ROLE_LABEL } from '@/lib/permissions';
import { PageHeader, TabsNav, Empty } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { NewUserButton, UserRowActions } from './users-client';

export const metadata = { title: 'Users' };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireUser(ACCESS.users);
  const { show } = await searchParams; const parents = show === 'parents';
  const list = await db.select().from(users).where(parents ? eq(users.role, 'PARENT') : ne(users.role, 'PARENT')).orderBy(asc(users.role), asc(users.name)).limit(1000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, 'PARENT'));
  return (
    <>
      <PageHeader title="Users" description="Who can sign in, and what they can do." actions={<NewUserButton />} />
      <TabsNav items={[{ href: '/users', label: 'Staff', active: !parents }, { href: '/users?show=parents', label: `Parents (${n})`, active: parents }]} />
      <Card>
        {list.length === 0 ? <Empty title={parents ? 'No parent logins yet' : 'No users'} description={parents ? 'Create them from each student’s page (Parent / guardian → Create parent login).' : undefined} /> : (
          <Table><THead><TR><TH>Name</TH><TH>Username</TH><TH>Role</TH><TH>Last sign-in</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>{list.map(u => (
              <TR key={u.id}><TD className="font-medium">{u.name}{u.id === me.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}<div className="text-xs font-normal text-muted-foreground">{u.phone}</div></TD>
                <TD className="font-mono text-xs">{u.username}</TD><TD>{ROLE_LABEL[u.role]}</TD>
                <TD className="text-sm text-muted-foreground">{u.lastLoginAt ? u.lastLoginAt.toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', dateStyle: 'medium', timeStyle: 'short' }) : 'Never'}</TD>
                <TD>{!u.active ? <Badge tone="danger">Disabled</Badge> : u.lockedUntil && u.lockedUntil > new Date() ? <Badge tone="warning">Locked</Badge> : u.mustChangePassword ? <Badge tone="warning">Temporary password</Badge> : <Badge tone="success">Active</Badge>}</TD>
                <TD><UserRowActions id={u.id} role={u.role} active={u.active} isParent={u.role === 'PARENT'} /></TD></TR>
            ))}</TBody></Table>
        )}
      </Card>
    </>
  );
}
