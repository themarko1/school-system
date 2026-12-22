import { SCHOOL_DAYS, type listPeriods, type Slot } from '@/lib/timetable';

/** A week as a table: periods down, days across. `cell` draws the content of one lesson. */
export function TimetableGrid({ periods, slots, mode, cell }: { periods: Awaited<ReturnType<typeof listPeriods>>; slots: Slot[]; mode: 'class' | 'teacher'; cell?: (day: number, periodId: number, slot?: Slot) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto"><table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
      <thead><tr className="border-b"><th className="h-10 w-28 px-3 text-left text-xs font-medium text-muted-foreground">Period</th>{SCHOOL_DAYS.map(([d, n]) => <th key={d} className="px-2 text-left text-xs font-medium text-muted-foreground">{n}</th>)}</tr></thead>
      <tbody>{periods.map(p => p.isBreak ? <tr key={p.id} className="border-b bg-muted/50"><td className="px-3 py-1.5 text-xs text-muted-foreground tabular-nums">{p.startsAt}–{p.endsAt}</td><td colSpan={5} className="px-2 py-1.5 text-center text-xs text-muted-foreground">{p.label}</td></tr> : (
        <tr key={p.id} className="border-b last:border-0"><td className="px-3 py-2 align-top"><div className="font-medium">{p.label}</div><div className="text-xs text-muted-foreground tabular-nums">{p.startsAt}–{p.endsAt}</div></td>
          {SCHOOL_DAYS.map(([d]) => { const here = slots.filter(s => s.day === d && s.periodId === p.id); return <td key={d} className="px-2 py-2 align-top">{cell ? cell(d, p.id, here[0]) : here.length === 0 ? <span className="text-muted-foreground">—</span> : here.map(s => <div key={s.sectionId}><div className="font-medium">{mode === 'class' ? s.subject : `${s.grade} ${s.section}`}</div><div className="text-xs text-muted-foreground">{mode === 'class' ? s.teacher ?? 'No teacher yet' : [s.subject, s.room].filter(Boolean).join(' · ')}</div></div>)}</td>; })}</tr>
      ))}</tbody></table></div>
  );
}
