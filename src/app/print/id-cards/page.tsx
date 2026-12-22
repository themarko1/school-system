import { idParam } from '@/lib/params';
import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear, getSettings } from '@/lib/school';
import { cardStudents } from '@/lib/card-data';
import { audit } from '@/lib/audit';
import { IdCardBack, IdCardFront } from '@/components/id-card';
import { PrintToolbar } from '../toolbar';
import { A4Sheets } from './a4-sheets';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Print ID cards' };

export default async function PrintCards({ searchParams }: { searchParams: Promise<{ ids?: string; section?: string; mode?: string; backs?: string; then?: string }> }) {
  const user = await requireUser(ACCESS.idCards);
  const sp = await searchParams; const mode = sp.mode === 'cr80' ? 'cr80' : 'a4'; const backs = sp.backs !== '0';
  const ids = sp.ids?.split(',').filter(x => /^[0-9a-f-]{36}$/i.test(x));
  const list = await cardStudents(ids ? { ids } : { sectionId: idParam(sp.section) ?? -1 });
  const [s, year] = await Promise.all([getSettings(), getCurrentYear()]);
  if (!year) return <p className="p-8">Create an academic year first.</p>;
  await audit(user.id, 'idcards.print', 'student', ids?.join(',').slice(0, 200) ?? `section:${sp.section}`, { count: list.length, mode });
  const q = (patch: Record<string, string>) => { const { then: _t, ...rest } = sp as Record<string, string>; return '?' + new URLSearchParams({ ...rest, ...patch }).toString(); };
  const PER_PAGE = 5; const pages: (typeof list)[] = []; for (let i = 0; i < list.length; i += PER_PAGE) pages.push(list.slice(i, i + PER_PAGE));
  const then = sp.then === 'print' || sp.then === 'png' ? sp.then : undefined;
  const modeSwitch = (
    <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
      <Link replace href={q({ mode: 'a4' })} className={cn('whitespace-nowrap rounded-md px-3 py-1', mode === 'a4' && 'bg-white shadow-xs')}>A4 sheet (5 per page)</Link>
      <Link replace href={q({ mode: 'cr80' })} className={cn('whitespace-nowrap rounded-md px-3 py-1', mode === 'cr80' && 'bg-white shadow-xs')}>PVC card printer</Link>
    </div>
  );
  const first = list[0];
  const fileBase = ['id-cards', ids ? (list.length === 1 ? first?.studentNo : 'selected') : [first?.grade, first?.section].filter(Boolean).join('-')]
    .filter(Boolean).join('-').replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-').toLowerCase();
  const title = `${list.length} ID card${list.length === 1 ? '' : 's'}`;
  if (mode === 'a4') {
    return (
      <A4Sheets title={`${title} · ${pages.length} A4 sheet${pages.length === 1 ? '' : 's'}`} fileBase={fileBase} then={then} modeSwitch={modeSwitch}
        pages={pages.map((pg, i) => <div key={i} className="contents">{pg.map(st => <div key={st.id} className="contents"><IdCardFront s={s} st={st} year={year} /><IdCardBack s={s} st={st} year={year} /></div>)}</div>)} />
    );
  }
  return (
    <>
      <PrintToolbar title={title} hint="One card per page, CR80 size (85.6 × 54 mm). Choose the card printer and its card size in the print dialog.">
        {modeSwitch}
        <Link replace href={q({ backs: backs ? '0' : '1' })} className="text-sm text-muted-foreground hover:text-foreground">{backs ? 'Hide backs' : 'Include backs'}</Link>
      </PrintToolbar>
      <style>{`@media print { @page { size: 85.6mm 54mm; margin: 0 } .cr80 { break-after: page } .idcard { border: 0 !important; border-radius: 0 !important } }`}</style>
      <div className="flex flex-wrap justify-center gap-6 p-4 sm:p-8 print:block print:p-0">
        {list.map(st => <div key={st.id} className="contents">
          <div className="cr80"><IdCardFront s={s} st={st} year={year} /></div>
          {backs && <div className="cr80"><IdCardBack s={s} st={st} year={year} /></div>}
        </div>)}
      </div>
    </>
  );
}
