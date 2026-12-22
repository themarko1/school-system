/** Ranking and promotion rules, free of any database code. */
export function rankRows<T extends { average: number | null; rank: number | null }>(rows: T[]) {
  const sorted = rows.filter(r => r.average !== null).sort((a, b) => b.average! - a.average!);
  sorted.forEach((r, i) => { r.rank = i > 0 && sorted[i - 1].average === r.average ? sorted[i - 1].rank : i + 1; });
}

export function promotion(avg: number | null, failed: number, passMark: number, maxFails: number) {
  if (avg === null) return { label: 'Pending', tone: 'neutral' as const };
  if (avg >= passMark && failed <= maxFails) return { label: 'Promoted', tone: 'success' as const };
  if (avg >= passMark) return { label: 'Supplementary exam', tone: 'warning' as const };
  return { label: 'Not promoted', tone: 'danger' as const };
}
