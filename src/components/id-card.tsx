import QRCode from 'qrcode';
import { cardUrl } from '@/lib/sign';
import { code39 } from '@/lib/barcode';
import { formatEth } from '@/lib/ethiopian';
import { initials } from '@/lib/utils';
import type { Settings } from '@/lib/school';

export type CardStudent = {
  id: string; studentNo: string; firstName: string; fatherName: string; grandfatherName: string; firstNameAm: string; fatherNameAm: string; grandfatherNameAm: string;
  sex: 'M' | 'F'; dateOfBirth: string; bloodGroup: string; medicalNotes: string; subcity: string; woreda: string; photoV: number;
  grade: string; section: string; stream: string; guardianName: string; guardianPhone: string; guardianRelation: string;
};
type Year = { ecYear: number; endsOn: string };

/** Fine wave lines ("guilloche") used as a security background, drawn once. */
const GUILLOCHE = (() => {
  let d = '';
  for (let k = 0; k < 22; k++) {
    const y0 = 10 + k * 24, amp = 10 + (k % 4) * 3, ph = k * 0.55;
    let p = `M0 ${y0.toFixed(1)}`;
    for (let x = 8; x <= 860; x += 8) p += ` L${x} ${(y0 + Math.sin(x / 38 + ph) * amp + Math.sin(x / 13 + ph * 2) * 2).toFixed(1)}`;
    d += `<path d="${p}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" preserveAspectRatio="none" style="width:100%;height:100%" fill="none" stroke="currentColor" stroke-width="0.9">${d}</svg>`;
})();

function Background({ seal = true }: { seal?: boolean }) {
  return (
    <>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #ffffff 0%, var(--color-brand-soft) 55%, #ffffff 100%)' }} />
      <div className="absolute inset-0 opacity-[0.16]" style={{ color: 'var(--color-brand)' }} dangerouslySetInnerHTML={{ __html: GUILLOCHE }} />
      {seal && <div className="absolute -right-[9mm] top-[13mm] size-[38mm] rounded-full border-[0.6mm] opacity-[0.07]" style={{ borderColor: 'var(--color-brand)', boxShadow: 'inset 0 0 0 2.4mm white, inset 0 0 0 3mm var(--color-brand)' }} />}
    </>
  );
}

function Logo({ s, size = '8.5mm' }: { s: Settings; size?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return s.hasLogo ? <img src={`/api/logo?v=${s.updatedAt.getTime()}`} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white object-contain p-[0.5mm]" />
    : <div style={{ width: size, height: size, color: 'var(--color-brand-dark)' }} className="grid shrink-0 place-items-center rounded-full bg-white text-[3mm] font-extrabold">{initials(s.name)}</div>;
}

const shortDate = (iso: string) => formatEth(iso, 'short');
const classOf = (st: CardStudent) => (st.grade ? `${st.grade}${st.section ? ` – ${st.section}` : ''}` : '—');

export async function IdCardFront({ s, st, year }: { s: Settings; st: CardStudent; year: Year }) {
  const am = [st.firstNameAm, st.fatherNameAm, st.grandfatherNameAm].filter(Boolean).join(' ');
  const photo = `/api/photos/${st.id}?v=${st.photoV}`;
  return (
    <div className="idcard relative h-[54mm] w-[85.6mm] shrink-0 overflow-hidden rounded-[3mm] border border-zinc-300 bg-white text-zinc-950 shadow-sm print:shadow-none">
      <Background />
      {/* Header */}
      <div className="absolute inset-x-0 top-0 flex h-[11.5mm] items-center gap-[2mm] pl-[3mm] pr-[3mm] text-white" style={{ background: 'linear-gradient(100deg, var(--color-brand-dark) 0%, var(--color-brand) 100%)' }}>
        <Logo s={s} />
        <div className="min-w-0 flex-1 leading-[1.15]">
          <div className="truncate text-[3.3mm] font-extrabold uppercase tracking-[0.06em]">{s.name}</div>
          <div className="truncate text-[2.1mm] opacity-90">{s.nameAm || s.motto || 'High School'}</div>
        </div>
        <div className="text-right leading-[1.15]">
          <div className="text-[2.2mm] font-bold uppercase tracking-[0.08em]">Student ID</div>
          <div className="text-[1.8mm] opacity-90">የተማሪ መታወቂያ</div>
        </div>
      </div>
      <div className="absolute inset-x-0 top-[11.5mm] h-[0.6mm]" style={{ background: 'linear-gradient(90deg, #f59e0b, #fde047, #f59e0b)' }} />

      {/* Vertical validity strip */}
      <div className="absolute bottom-[3mm] left-[1.2mm] top-[14mm] flex w-[3mm] items-center justify-center">
        <div className="whitespace-nowrap text-[1.7mm] font-semibold tracking-[0.04em] text-zinc-600 [writing-mode:vertical-rl] rotate-180">
          <span style={{ color: 'var(--color-brand-dark)' }}>VALID UNTIL</span> {shortDate(year.endsOn)} · {year.ecYear} E.C.
        </div>
      </div>

      {/* Photo + class */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" className="absolute left-[5.5mm] top-[14mm] h-[26mm] w-[21mm] rounded-[1.8mm] border-[0.5mm] border-white bg-zinc-100 object-cover shadow-[0_0_0_0.25mm_rgba(0,0,0,0.15)]" />
      <div className="absolute left-[5.5mm] top-[41.5mm] w-[21mm] rounded-[1.2mm] py-[0.8mm] text-center text-white" style={{ background: 'var(--color-brand)' }}>
        <div className="text-[1.5mm] uppercase leading-none tracking-[0.1em] opacity-90">Grade</div>
        <div className="truncate px-[0.8mm] text-[2.6mm] font-bold leading-tight">{st.grade ? `${st.grade.replace(/^Grade\s*/i, '')}${st.section ? ` ${st.section}` : ''}` : '—'}</div>
      </div>
      {st.stream && <div className="absolute left-[5.5mm] top-[49.2mm] w-[21mm] text-center text-[1.7mm] font-semibold uppercase tracking-wide" style={{ color: 'var(--color-brand-dark)' }}>{st.stream} stream</div>}

      {/* Details */}
      <div className="absolute left-[29.5mm] right-[3.5mm] top-[13.6mm]">
        <L am="ሙሉ ስም" en="Full name" />
        {am && <div className="truncate text-[2.6mm] font-semibold leading-tight">{am}</div>}
        <div className="truncate text-[3mm] font-bold leading-tight">{st.firstName} {st.fatherName} {st.grandfatherName}</div>
        <div className="mt-[1.4mm] grid grid-cols-[1.15fr_1fr] gap-x-[2mm] gap-y-[1.1mm]">
          <V am="ክፍል" en="Class" v={classOf(st)} />
          <V am="ፆታ" en="Sex" v={st.sex === 'M' ? 'ወንድ | Male' : 'ሴት | Female'} />
          <V am="የትውልድ ቀን" en="Date of birth" v={shortDate(st.dateOfBirth)} />
          <V am="የደም ዓይነት" en="Blood group" v={st.bloodGroup || '—'} />
        </div>
      </div>

      {/* ID number + barcode */}
      <div className="absolute bottom-[2.6mm] left-[29.5mm] flex h-[10mm] w-[40mm] flex-col justify-center rounded-[1.2mm] bg-white px-[1.6mm] shadow-[0_0_0_0.2mm_rgba(0,0,0,0.12)]">
        <div className="flex items-baseline justify-between leading-none">
          <span className="text-[1.5mm] font-semibold uppercase tracking-wide text-zinc-500">ID No.</span>
          <span className="font-mono text-[2.7mm] font-bold tracking-[0.04em]">{st.studentNo}</span>
        </div>
        <div className="mt-[0.8mm] h-[4.6mm]" dangerouslySetInnerHTML={{ __html: code39(st.studentNo) }} />
      </div>

      {/* Ghost photo (security feature) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" className="absolute bottom-[2.6mm] right-[3.5mm] h-[11mm] w-[9mm] rounded-[1mm] object-cover opacity-45 grayscale" />
    </div>
  );
}
function L({ am, en }: { am: string; en: string }) {
  return <div className="truncate text-[1.6mm] leading-tight" style={{ color: 'var(--color-brand-dark)' }}>{am} <span className="opacity-60">|</span> {en}</div>;
}
function V({ am, en, v }: { am: string; en: string; v: string }) {
  return <div className="min-w-0"><L am={am} en={en} /><div className="truncate text-[2.35mm] font-semibold leading-tight">{v}</div></div>;
}

export async function IdCardBack({ s, st, year }: { s: Settings; st: CardStudent; year: Year }) {
  const qr = await QRCode.toString(cardUrl(st.studentNo, year.ecYear), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#09090b', light: '#ffffff' } });
  const address = [st.subcity && `${st.subcity} Sub-city`, st.woreda && `Woreda ${st.woreda}`].filter(Boolean).join(', ');
  return (
    <div className="idcard relative h-[54mm] w-[85.6mm] shrink-0 overflow-hidden rounded-[3mm] border border-zinc-300 bg-white text-zinc-950 shadow-sm print:shadow-none">
      <Background seal={false} />
      <div className="absolute left-[4mm] right-[42mm] top-[3.6mm] grid gap-[1.5mm]">
        <div>
          <L am="ለአደጋ ጊዜ ተጠሪ" en="Emergency contact" />
          <div className="truncate text-[2.6mm] font-bold leading-tight">{st.guardianName || '—'}</div>
          {st.guardianRelation && <div className="truncate text-[2mm] leading-tight text-zinc-600">{st.guardianRelation}</div>}
          <div className="text-[2.9mm] font-bold leading-tight tracking-[0.02em]">{st.guardianPhone || '—'}</div>
        </div>
        <div>
          <L am="አድራሻ" en="Address" />
          <div className="line-clamp-2 text-[2.3mm] font-semibold leading-tight">{address || '—'}</div>
        </div>
        {st.medicalNotes ? (
          <div className="rounded-[1mm] bg-red-50 px-[1.2mm] py-[0.6mm] shadow-[0_0_0_0.2mm_#fecaca]">
            <div className="text-[1.6mm] font-semibold uppercase tracking-wide text-red-700">የጤና ማስታወሻ | Medical</div>
            <div className="line-clamp-2 text-[2.1mm] font-semibold leading-tight text-red-800">{st.medicalNotes}</div>
          </div>
        ) : (
          <div>
            <L am="የትምህርት ዘመን" en="Academic year" />
            <div className="text-[2.3mm] font-semibold leading-tight">{year.ecYear} E.C.</div>
          </div>
        )}
      </div>

      {/* Signature */}
      <div className="absolute bottom-[8.2mm] left-[4mm] w-[30mm] text-[1.7mm] leading-tight text-zinc-600">
        <div className="mb-[0.5mm] border-t border-zinc-500" />
        <div className="truncate font-semibold text-zinc-800">{s.directorName || ' '}</div>
        <div>ርዕሰ መምህር | Director</div>
      </div>

      {/* QR */}
      <div className="absolute right-[3.5mm] top-[3.5mm] w-[35mm]">
        <div className="rounded-[1.6mm] bg-white p-[1.5mm] shadow-[0_0_0_0.25mm_rgba(0,0,0,0.15)]">
          <div className="aspect-square w-full [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
        <div className="mt-[0.8mm] text-center text-[1.6mm] font-semibold uppercase tracking-[0.08em] text-zinc-600">Scan to verify</div>
      </div>

      {/* Footer */}
      <div className="absolute inset-x-0 bottom-0 flex h-[6.4mm] items-center gap-[2mm] px-[4mm] text-white" style={{ background: 'linear-gradient(100deg, var(--color-brand-dark) 0%, var(--color-brand) 100%)' }}>
        <div className="min-w-0 flex-1 text-[1.6mm] leading-[1.25]">
          <div className="truncate">This card is school property. If found, please return it to {s.name}.</div>
          <div className="truncate opacity-90">{[s.address, s.phone].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="shrink-0 rounded-[0.8mm] bg-white px-[1.4mm] py-[0.4mm] font-mono text-[2.2mm] font-bold" style={{ color: 'var(--color-brand-dark)' }}>{st.studentNo}</div>
      </div>
    </div>
  );
}
