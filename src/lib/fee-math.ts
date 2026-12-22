/** Pure payment planning, shared by the collect screen and the server so both always agree on the amount. */
export type ChargeLite = { id: string; academicYearId: number; kind: 'REGISTRATION' | 'TUITION' | 'TRANSPORT' | 'PENALTY' | 'OTHER'; month: number; amount: number; paid: number; dueDate: string; voided: boolean; waived: boolean };
export type PlanLine = { chargeId: string | null; outstanding: number; pay: number; newPenalty?: { academicYearId: number; month: number; amount: number; reuseId: string | null } };

const owed = (c: ChargeLite) => (c.voided ? 0 : Math.max(0, c.amount - c.paid));
export const penaltyRow = (all: ChargeLite[], c: ChargeLite) => all.find(p => p.kind === 'PENALTY' && p.month === c.month && p.academicYearId === c.academicYearId);

/** Penalty that would newly be billed if this overdue tuition were paid today (0 when already billed or waived). */
export function penaltyToAdd(all: ChargeLite[], c: ChargeLite, pct: number, today: string) {
  if (c.kind !== 'TUITION' || c.dueDate >= today || owed(c) === 0 || pct <= 0) return 0;
  const p = penaltyRow(all, c);
  return p && (p.waived || !p.voided) ? 0 : Math.round((owed(c) * pct) / 100);
}

/**
 * Splits an amount over the selected charges, oldest first, each overdue tuition followed by its late penalty.
 * `amount` null means pay everything selected.
 */
export function planPayment({ charges, selected, amount, today, penaltyPct, waive }: { charges: ChargeLite[]; selected: Iterable<string>; amount: number | null; today: string; penaltyPct: number; waive: boolean }) {
  const sel = new Set(selected); const used = new Set<string>(); const waived: { academicYearId: number; month: number; chargeId: string | null }[] = [];
  const lines: PlanLine[] = [];
  const push = (c: ChargeLite) => { if (!used.has(c.id) && owed(c) > 0) { used.add(c.id); lines.push({ chargeId: c.id, outstanding: owed(c), pay: 0 }); } };
  const ordered = charges.filter(c => sel.has(c.id) && owed(c) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.kind.localeCompare(b.kind));
  for (const c of ordered.filter(c => c.kind !== 'PENALTY')) {
    push(c);
    if (c.kind !== 'TUITION') continue;
    const p = penaltyRow(charges, c); const extra = penaltyToAdd(charges, c, penaltyPct, today);
    if (waive) { if (extra || (p && owed(p) > 0 && p.paid === 0)) { waived.push({ academicYearId: c.academicYearId, month: c.month, chargeId: p?.id ?? null }); if (p) used.add(p.id); } else if (p) push(p); }
    else if (extra) lines.push({ chargeId: null, outstanding: extra, pay: 0, newPenalty: { academicYearId: c.academicYearId, month: c.month, amount: extra, reuseId: p?.id ?? null } });
    else if (p) push(p);
  }
  for (const p of ordered.filter(c => c.kind === 'PENALTY')) {
    if (used.has(p.id)) continue;
    if (waive && p.paid === 0) { used.add(p.id); waived.push({ academicYearId: p.academicYearId, month: p.month, chargeId: p.id }); } else push(p);
  }
  const fullTotal = lines.reduce((a, l) => a + l.outstanding, 0);
  let left = amount === null ? fullTotal : Math.min(amount, fullTotal);
  for (const l of lines) { l.pay = Math.min(left, l.outstanding); left -= l.pay; }
  // a new penalty is billed only when its tuition line (always the line before it) receives money
  const kept = lines.filter((l, i) => l.pay > 0 || (l.newPenalty && lines[i - 1].pay > 0));
  return { lines: kept, waived, fullTotal, total: kept.reduce((a, l) => a + l.pay, 0) };
}
