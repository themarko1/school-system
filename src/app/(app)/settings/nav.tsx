'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const ITEMS = [['/settings', 'School'], ['/settings/year', 'Academic year'], ['/settings/classes', 'Classes'], ['/settings/subjects', 'Subjects'], ['/settings/teaching', 'Teaching'], ['/settings/fees', 'Fees'], ['/settings/periods', 'Periods'], ['/settings/promotion', 'Year-end promotion'], ['/settings/data', 'Data'], ['/settings/audit', 'Activity log']];
export function SettingsNav() {
  const p = usePathname();
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b">
      {ITEMS.map(([h, l]) => <Link key={h} href={h} className={cn('-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground', p === h && 'border-brand text-foreground')}>{l}</Link>)}
    </div>
  );
}
