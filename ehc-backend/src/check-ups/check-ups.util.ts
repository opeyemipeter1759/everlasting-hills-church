export const CATEGORIES = ['MEMBER', 'WORKER', 'VISITOR'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Gender = 'MALE' | 'FEMALE';

/**
 * Gender is free text on members and first-timers ("Male", "M", "female",
 * "Woman"…). Anything we cannot read as one or the other is null, and that
 * person is left for the admins to place by hand.
 */
export function normalizeGender(raw: string | null | undefined): Gender | null {
  const g = (raw ?? '').trim().toLowerCase();
  if (!g) return null;
  if (['m', 'male', 'man', 'boy', 'brother', 'mr'].includes(g)) return 'MALE';
  if (['f', 'female', 'woman', 'girl', 'lady', 'sister', 'mrs', 'miss', 'ms'].includes(g)) return 'FEMALE';
  return null;
}

/** Fisher–Yates, on a copy. `rand` is injectable for tests. */
export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface DealSubject {
  kind: 'MEMBER' | 'VISITOR';
  id: string;
  category: Category;
  gender: Gender | null;
}

export interface DealLeader {
  id: string;
  gender: Gender | null;
}

export interface Dealt<S extends DealSubject> {
  subject: S;
  /** Null: nobody could be matched (no gender on record, or no leader of that gender). */
  leaderId: string | null;
}

/**
 * Shares people out among leaders of their own gender, at random and evenly.
 * Within each gender the leaders are shuffled, then each group (members,
 * workers, first-timers), itself shuffled, is dealt round the leaders like
 * cards, carrying on from where the last group stopped. So every leader ends
 * up within one person of every other, with a fair mix of each group.
 */
export function deal<S extends DealSubject>(
  subjects: readonly S[],
  leaders: readonly DealLeader[],
  rand: () => number = Math.random,
): Dealt<S>[] {
  const out: Dealt<S>[] = [];
  for (const gender of ['MALE', 'FEMALE'] as const) {
    const pool = shuffle(leaders.filter((l) => l.gender === gender).map((l) => l.id), rand);
    let at = 0;
    for (const category of CATEGORIES) {
      const group = shuffle(subjects.filter((s) => s.gender === gender && s.category === category), rand);
      for (const subject of group) {
        out.push({ subject, leaderId: pool.length ? pool[at++ % pool.length] : null });
      }
    }
  }
  for (const subject of subjects) if (!subject.gender) out.push({ subject, leaderId: null });
  return out;
}

/** The instants a "YYYY-MM" month starts and ends in Africa/Lagos (UTC+1, no daylight saving). */
export function monthRange(month: string): { start: Date; end: Date } {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { start: new Date(`${month}-01T00:00:00+01:00`), end: new Date(`${next}-01T00:00:00+01:00`) };
}

/** "2027-01" → "January 2027". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
