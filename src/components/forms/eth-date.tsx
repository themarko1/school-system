'use client';
import { MONTHS, toEth } from '@/lib/ethiopian';
import { Select } from '@/components/ui/input';

/** Three selects (day / month / year) in the Ethiopian calendar. Posts name_d, name_m, name_y. */
export function EthDateInput({ name, value, fromYear, toYear, required }: { name: string; value?: string | null; fromYear: number; toYear: number; required?: boolean }) {
  const e = value ? toEth(value) : null;
  const years = []; for (let y = toYear; y >= fromYear; y--) years.push(y);
  return (
    <div className="grid grid-cols-[72px_1fr_92px] gap-2">
      <Select name={`${name}_d`} defaultValue={e?.day ?? ''} required={required} aria-label="Day"><option value="">Day</option>{Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>
      <Select name={`${name}_m`} defaultValue={e?.month ?? ''} required={required} aria-label="Month"><option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select>
      <Select name={`${name}_y`} defaultValue={e?.year ?? ''} required={required} aria-label="Year"><option value="">Year</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</Select>
    </div>
  );
}
