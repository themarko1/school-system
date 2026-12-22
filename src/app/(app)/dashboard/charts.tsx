'use client';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const H = 176; // plot height in pixels

/** The figure above a chart: the summary, or the item being pointed at. */
function Readout({ value, label, children }: { value: string; label: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div><div className="text-3xl font-semibold tracking-tight tabular-nums">{value}</div><div className="mt-0.5 text-xs text-muted-foreground">{label}</div></div>
      <div className="flex min-h-4 gap-4 text-xs text-muted-foreground tabular-nums max-sm:w-full">{children}</div>
    </div>
  );
}

export type AttendanceDay = { date: string; label: string; tick: string; rate: number; present: number; late: number; absent: number; excused: number };

export function AttendanceChart({ days }: { days: AttendanceDay[] }) {
  const [at, setAt] = useState<number | null>(null);
  const n = days.length, avg = Math.round((days.reduce((a, d) => a + d.rate, 0) / n) * 10) / 10;
  // the scale starts at a round number just under the lowest day, and is always labelled
  const low = Math.max(0, Math.floor((Math.min(...days.map(d => d.rate)) - 5) / 10) * 10), ticks = [100, (100 + low) / 2, low];
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100), y = (v: number) => ((100 - v) / (100 - low)) * 100;
  const line = days.map((d, i) => { if (!i) return `M${x(0)},${y(d.rate)}`; const m = (x(i - 1) + x(i)) / 2; return `C${m},${y(days[i - 1].rate)} ${m},${y(d.rate)} ${x(i)},${y(d.rate)}`; }).join('');
  const d = at === null ? null : days[at], dot = at ?? n - 1;
  const point = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))); };
  return (
    <div>
      <Readout value={`${d ? d.rate : avg}%`} label={d ? d.label : `Average of the last ${n === 1 ? 'day' : `${n} days`}`}>{d && <><span>{d.present} present</span><span>{d.late} late</span><span>{d.absent} absent</span>{d.excused > 0 && <span>{d.excused} excused</span>}</>}</Readout>
      <div aria-hidden className="grid grid-cols-[auto_1fr] gap-x-3">
        <div className="relative w-8 text-right text-[11px] text-muted-foreground tabular-nums" style={{ height: H }}>{ticks.map(t => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(t)}%` }}>{t}%</span>)}</div>
        <div className="relative mx-1.5 cursor-crosshair touch-pan-y" style={{ height: H }} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
          {ticks.map(t => <div key={t} className="absolute inset-x-0 border-t" style={{ top: `${y(t)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs><linearGradient id="attendance-fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--color-brand)" stopOpacity=".28" /><stop offset="1" stopColor="var(--color-brand)" stopOpacity="0" /></linearGradient></defs>
            {n > 1 && <><path d={`${line}L100,100L0,100Z`} fill="url(#attendance-fill)" /><path d={line} fill="none" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></>}
          </svg>
          {d && <div className="absolute inset-y-0 w-px bg-foreground/25" style={{ left: `${x(dot)}%` }} />}
          <div className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-3 ring-background" style={{ left: `${x(dot)}%`, top: `${y(days[dot].rate)}%` }} />
        </div>
        <span /><div className="relative mx-1.5 mt-2 h-4 text-[11px] text-muted-foreground tabular-nums">{days.map((t, i) => <span key={t.date} className={cn('absolute -translate-x-1/2', at === i ? 'font-semibold text-foreground' : (n - 1 - i) % 2 === 1 && 'max-sm:hidden')} style={{ left: `${x(i)}%` }}>{t.tick}</span>)}</div>
      </div>
      <div className="sr-only"><table><caption>Attendance by day</caption><tbody>{days.map(t => <tr key={t.date}><th>{t.label}</th><td>{t.rate}% ({t.present} present, {t.late} late, {t.absent} absent, {t.excused} excused)</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function EnrollmentChart({ grades }: { grades: { grade: string; m: number; f: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...grades.map(g => g.m + g.f)), g = at === null ? null : grades[at];
  const m = g ? g.m : grades.reduce((a, x) => a + x.m, 0), f = g ? g.f : grades.reduce((a, x) => a + x.f, 0);
  const bar = (v: number) => (v / max) * (H - 22);
  return (
    <div>
      <Readout value={String(m + f)} label={g ? g.grade : 'Active students'}>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-brand" />{m} {m === 1 ? 'boy' : 'boys'}</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#2a78d6]" />{f} {f === 1 ? 'girl' : 'girls'}</span>
      </Readout>
      <div aria-hidden className="flex items-end gap-1 border-b sm:gap-2" style={{ height: H }} onPointerLeave={() => setAt(null)}>
        {grades.map((x, i) => (
          <div key={x.grade} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className={cn('flex h-full min-w-0 flex-1 flex-col items-center justify-end transition-opacity', at !== null && at !== i && 'opacity-40')}>
            <span className="mb-1 text-xs font-semibold tabular-nums">{x.m + x.f}</span>
            <div className="flex w-full max-w-14 flex-col gap-0.5 overflow-hidden rounded-t-md">{x.f > 0 && <div className="bg-[#2a78d6]" style={{ height: bar(x.f) }} />}{x.m > 0 && <div className="bg-brand" style={{ height: bar(x.m) }} />}</div>
          </div>))}
      </div>
      <div aria-hidden className="mt-2 flex gap-1 sm:gap-2">{grades.map((x, i) => <span key={x.grade} className={cn('min-w-0 flex-1 text-center text-[11px] leading-4 text-muted-foreground', at === i && 'font-semibold text-foreground')}>{grades.length > 6 ? x.grade.replace(/^Grade\s+/i, '') : x.grade}</span>)}</div>
      <div className="sr-only"><table><caption>Students by grade</caption><tbody>{grades.map(x => <tr key={x.grade}><th>{x.grade}</th><td>{x.m} boys, {x.f} girls</td></tr>)}</tbody></table></div>
    </div>
  );
}
