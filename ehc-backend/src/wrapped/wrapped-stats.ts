/** Africa/Lagos is UTC+1 all year (no daylight saving). */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

const lagos = (at: Date) => new Date(at.getTime() + LAGOS_OFFSET_MS);

/**
 * Which year's Wrapped is open now: December shows that year, January the year
 * just ended. Closed (null) the rest of the year.
 */
export function wrappedYear(now: Date): number | null {
  const d = lagos(now);
  const month = d.getUTCMonth() + 1;
  if (month === 12) return d.getUTCFullYear();
  if (month === 1) return d.getUTCFullYear() - 1;
  return null;
}

/** 1 January 00:00 Lagos to the next 1 January 00:00 Lagos, as instants. */
export function yearBounds(year: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, 0, 1) - LAGOS_OFFSET_MS),
    end: new Date(Date.UTC(year + 1, 0, 1) - LAGOS_OFFSET_MS),
  };
}

/** The most services attended in a row, over the services held in order. */
export function longestRun(heldInOrder: string[], attended: ReadonlySet<string>): number {
  let best = 0;
  let run = 0;
  for (const id of heldInOrder) {
    run = attended.has(id) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** The Lagos month (1–12) with most dates; the earliest month wins a tie. */
/** The Lagos month of an instant, 0 for January. */
export const lagosMonth = (d: Date) => lagos(d).getUTCMonth();

export function bestMonth(dates: Date[]): { month: number; count: number } | null {
  const counts = new Array<number>(12).fill(0);
  for (const d of dates) counts[lagos(d).getUTCMonth()]++;
  let best = -1;
  counts.forEach((n, i) => {
    if (n > 0 && (best < 0 || n > counts[best])) best = i;
  });
  return best < 0 ? null : { month: best + 1, count: counts[best] };
}

/**
 * "Top X%" among members above zero, rounded up to the nearest 5% (5–100).
 * `positives` is every member's value above zero. Zero has no rank: null.
 */
export function topPercent(value: number, positives: number[]): number | null {
  if (value <= 0 || positives.length === 0) return null;
  const rank = positives.filter((v) => v > value).length;
  const pct = Math.ceil((((rank + 1) / positives.length) * 100) / 5) * 5;
  return Math.min(100, Math.max(5, pct));
}

/** Everyone tied at the top (above zero): the first `show` of them by id, and how many more. */
export function pickWinners(totals: Map<string, number>, show = 3): { ids: string[]; othersCount: number; value: number } | null {
  let value = 0;
  for (const v of totals.values()) value = Math.max(value, v);
  if (value <= 0) return null;
  const tied = [...totals].filter(([, v]) => v === value).map(([id]) => id).sort();
  return { ids: tied.slice(0, show), othersCount: Math.max(0, tied.length - show), value };
}
