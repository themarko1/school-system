import { sql } from 'drizzle-orm';
import { Download } from 'lucide-react';
import { db } from '@/db';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, Stat } from '@/components/ui/card';

export const metadata = { title: 'Data' };

export default async function DataPage() {
  await requireUser(ACCESS.settings);
  const [r] = (await db.execute<{ size: string; students: number; payments: number; marks: number }>(sql`select pg_size_pretty(pg_database_size(current_database())) as size, (select count(*) from students)::int as students, (select count(*) from payments)::int as payments, (select count(*) from marks)::int as marks`)).rows;
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Students on record" value={r.students.toLocaleString()} /><Stat label="Payments" value={r.payments.toLocaleString()} /><Stat label="Marks" value={r.marks.toLocaleString()} /><Stat label="Database size" value={r.size} /></div>
      <Card><CardHeader title="Download a copy of the school’s data" description="One ZIP file with a spreadsheet (CSV) for each list." />
        <CardContent className="grid gap-4 text-sm">
          <p>Includes students, guardians, classes, attendance, marks, fees, payments and the activity log. Photos, passwords and sign-in sessions are left out. The file holds personal information, so keep it somewhere private.</p>
          <p className="text-muted-foreground">This copy is for your own records and for opening in Excel. It cannot restore the system. For recovery, keep the database backups switched on (see “Backups” in the README).</p>
          <div><Button asChild><a href="/settings/data/export"><Download />Download data (ZIP)</a></Button></div>
        </CardContent></Card>
    </div>
  );
}
