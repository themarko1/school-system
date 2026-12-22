import { Card, CardHeader } from '@/components/ui/card';
import { listPeriods } from '@/lib/timetable';
import { PeriodsEditor } from './periods-editor';

export const metadata = { title: 'Periods' };

export default async function PeriodsPage() {
  const list = await listPeriods();
  return <Card><CardHeader title="School day" description="The periods and breaks of a normal day, used by the timetable. Times are on the 24-hour clock." /><PeriodsEditor initial={list} /></Card>;
}
