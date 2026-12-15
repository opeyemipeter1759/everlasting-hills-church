/**
 * Month and due-date rules for leaders' pledges, all in Africa/Lagos (UTC+1
 * all year, no daylight saving). Months are "YYYY-MM", days "YYYY-MM-DD".
 */

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Today in Lagos, "2026-12-14". */
export function lagosToday(now = new Date()): string {
  return new Date(now.getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

/** This month in Lagos, "2026-12". */
export function lagosMonth(now = new Date()): string {
  return lagosToday(now).slice(0, 7);
}

/** "2026-12" plus 2 → "2027-02". */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** "2026-12-14" plus 3 → "2026-12-17". */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The day a pledge falls due in a month: its due day, or the last day of a shorter month (31st in February → 28th or 29th). */
export function dueDateFor(month: string, dueDay: number): string {
  return `${month}-${String(Math.min(dueDay, daysInMonth(month))).padStart(2, '0')}`;
}

/** The first month a new pledge counts for: this month, unless its due day has already passed, then next month. */
export function defaultStartMonth(dueDay: number, now = new Date()): string {
  const month = lagosMonth(now);
  return lagosToday(now) > dueDateFor(month, dueDay) ? addMonths(month, 1) : month;
}

export interface Terms {
  monthlyAmountKobo: bigint;
  dueDay: number;
  status: 'ACTIVE' | 'PAUSED' | 'CANCELLED';
  effectiveFromMonth: string;
  createdAt: Date;
}

/** The terms in force for a month: the latest revision effective on or before it. */
export function termsFor<T extends Terms>(revisions: T[], month: string): T | null {
  let best: T | null = null;
  for (const r of revisions) {
    if (r.effectiveFromMonth > month) continue;
    if (
      !best ||
      r.effectiveFromMonth > best.effectiveFromMonth ||
      (r.effectiveFromMonth === best.effectiveFromMonth && r.createdAt > best.createdAt)
    ) {
      best = r;
    }
  }
  return best;
}

/** What a leader owes for a month under its terms: nothing when paused, cancelled or not yet started. */
export function expectedFor(terms: Pick<Terms, 'monthlyAmountKobo' | 'status'> | null): bigint {
  return terms?.status === 'ACTIVE' ? terms.monthlyAmountKobo : 0n;
}

export type MonthStatus = 'PAID' | 'PARTIAL' | 'DUE' | 'OVERDUE' | 'NONE';

/**
 * Paid when everything owed has come in (more counts as paid); Partial when
 * some has; Overdue once the due date has passed with nothing; Due before it.
 * NONE when nothing is owed that month.
 */
export function monthStatus(expected: bigint, received: bigint, dueDate: string, today: string): MonthStatus {
  if (expected <= 0n) return received > 0n ? 'PAID' : 'NONE';
  if (received >= expected) return 'PAID';
  if (received > 0n) return 'PARTIAL';
  return today > dueDate ? 'OVERDUE' : 'DUE';
}

/** Where an edit, pause or cancellation takes effect: the first month from now (or the start) with nothing paid. */
export function nextUnpaidMonth(startMonth: string, paidMonths: Iterable<string>, now = new Date()): string {
  const paid = new Set(paidMonths);
  let month = startMonth > lagosMonth(now) ? startMonth : lagosMonth(now);
  while (paid.has(month)) month = addMonths(month, 1);
  return month;
}

/**
 * The month a leader's own payment counts towards: the oldest month from the
 * start still short of what was pledged, looking up to two years ahead so a
 * payment made early lands on the next month owed. Before the pledge begins,
 * that is its first month.
 */
export function monthToCredit(
  startMonth: string,
  revisions: Terms[],
  payments: { periodMonth: string; amountKobo: bigint }[],
  now = new Date(),
): string {
  const current = lagosMonth(now);
  const from = startMonth;
  const until = addMonths(startMonth > current ? startMonth : current, 24);
  for (let m = from; m <= until; m = addMonths(m, 1)) {
    const received = payments.filter((p) => p.periodMonth === m).reduce((s, p) => s + p.amountKobo, 0n);
    if (expectedFor(termsFor(revisions, m)) > received) return m;
  }
  return startMonth > current ? startMonth : current;
}

/** Whole naira to kobo. */
export const toKobo = (naira: number): bigint => BigInt(Math.round(naira)) * 100n;
