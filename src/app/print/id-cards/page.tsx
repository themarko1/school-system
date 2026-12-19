import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ACCESS } from '@/lib/permissions';
import { getCurrentYear, getSettings } from '@/lib/school';
import { cardStudents } from '@/lib/card-data';
import { audit } from '@/lib/audit';
import { IdCardBack, IdCardFront } from '@/components/id-card';
import { PrintToolbar } from '../toolbar';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Print ID cards' };

export default async function PrintCards({ searchParams }: { searchParams: Promise<{ ids?: string; section?: string; mode?: string; backs?: string }> }) {
  const user = await requireUser(ACCESS.idCards);
  const sp = await searchParams; const mode = sp.mode === 'cr80' ? 'cr80' : 'a4'; const backs = sp.backs !== '0';
  const ids = sp.ids?.split(',').filter(x => /^[0-9a-f-]{36}$/i.test(x));
  const list = await cardStudents(ids ? { ids } : { sectionId: Number(sp.section) || -1 });
  const [s, year] = await Promise.all([getSettings(), getCurrentYear()]);
  if (!year) return <p className="p-8">Create an academic year first.</p>;
  await audit(user.id, 'idcards.print', 'student', ids?.join(',').slice(0, 200) ?? `section:${sp.section}`, { count: list.length, mode });
  const q = (patch: Record<string, string>) => '?' + new URLSearchParams({ ...(sp as Record<string, string>), ...patch }).toString();
  const PER_PAGE = 5; const pages: (typeof list)[] = []; for (let i = 0; i < list.length; i += PER_PAGE) pages.push(list.slice(i, i + PER_PAGE));
  return (
    <>
      <PrintToolbar title={`${list.length} ID card${list.length === 1 ? '' : 's'}${mode === 'a4' ? ` · ${pages.length} A4 page${pages.length === 1 ? '' : 's'}` : ''}`}>
        <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
          <Link href={q({ mode: 'a4' })} className={cn('rounded-md px-3 py-1', mode === 'a4' && 'bg-white shadow-xs')}>A4 sheet (5 per page)</Link>
          <Link href={q({ mode: 'cr80' })} className={cn('rounded-md px-3 py-1', mode === 'cr80' && 'bg-white shadow-xs')}>PVC card printer</Link>
        </div>
        {mode === 'cr80' && <Link href={q({ backs: backs ? '0' : '1' })} className="text-sm text-muted-foreground hover:text-foreground">{backs ? 'Hide backs' : 'Include backs'}</Link>}
      </PrintToolbar>
      {mode === 'cr80' ? (
        <>
          <style>{`@media print { @page { size: 85.6mm 54mm; margin: 0 } .cr80 { break-after: page } .idcard { border: 0 !important; border-radius: 0 !important } }`}</style>
          <div className="flex flex-wrap justify-center gap-6 p-8 print:block print:p-0">
            {list.map(st => <div key={st.id} className="contents">
              <div className="cr80"><IdCardFront s={s} st={st} year={year} /></div>
              {backs && <div className="cr80"><IdCardBack s={s} st={st} year={year} /></div>}
            </div>)}
          </div>
        </>
      ) : (
        <>
          {/* A4 portrait, no printer margins: 5 rows, each row = front (left) + back (right) of the same student. */}
          <style>{`@media print { @page { size: A4 portrait; margin: 0 } html, body { width: 210mm } }`}</style>
          <div className="mx-auto w-[210mm] py-8 print:py-0">
            {pages.map((pg, i) => (
              <div key={i} className="mb-8 box-border h-[297mm] w-[210mm] overflow-hidden bg-white px-[16.4mm] pt-[7.5mm] shadow-sm [break-after:page] last:[break-after:auto] print:mb-0 print:shadow-none">
                <div className="grid grid-cols-[85.6mm_85.6mm] gap-x-[6mm] gap-y-[3mm]">
                  {pg.map(st => <div key={st.id} className="contents"><IdCardFront s={s} st={st} year={year} /><IdCardBack s={s} st={st} year={year} /></div>)}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
