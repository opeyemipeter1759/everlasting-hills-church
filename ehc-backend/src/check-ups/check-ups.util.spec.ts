import { deal, monthLabel, monthRange, normalizeGender, type DealLeader, type DealSubject } from './check-ups.util';

const subjects = (n: number, gender: DealSubject['gender'], category: DealSubject['category'] = 'MEMBER'): DealSubject[] =>
  Array.from({ length: n }, (_, i) => ({ kind: 'MEMBER' as const, id: `${gender}-${category}-${i}`, category, gender }));

describe('normalizeGender', () => {
  it.each([
    ['Male', 'MALE'], [' m ', 'MALE'], ['MAN', 'MALE'],
    ['Female', 'FEMALE'], ['f', 'FEMALE'], ['woman', 'FEMALE'],
    ['', null], [null, null], ['prefer not to say', null],
  ])('%p → %p', (raw, want) => expect(normalizeGender(raw as string | null)).toBe(want));
});

describe('deal', () => {
  const leaders: DealLeader[] = [
    { id: 'bro-1', gender: 'MALE' }, { id: 'bro-2', gender: 'MALE' }, { id: 'bro-3', gender: 'MALE' },
    { id: 'sis-1', gender: 'FEMALE' }, { id: 'sis-2', gender: 'FEMALE' },
    { id: 'nobody', gender: null },
  ];
  const gender = new Map(leaders.map((l) => [l.id, l.gender]));

  it('only ever pairs men with men and women with women', () => {
    for (let run = 0; run < 20; run++) {
      const out = deal([...subjects(10, 'MALE'), ...subjects(7, 'FEMALE', 'WORKER'), ...subjects(4, 'FEMALE', 'VISITOR')], leaders);
      expect(out).toHaveLength(21);
      for (const d of out) expect(gender.get(d.leaderId!)).toBe(d.subject.gender);
    }
  });

  it('shares people out evenly, within one of each other', () => {
    const out = deal([...subjects(5, 'MALE'), ...subjects(6, 'MALE', 'WORKER'), ...subjects(3, 'MALE', 'VISITOR')], leaders);
    const load = new Map<string, number>();
    for (const d of out) load.set(d.leaderId!, (load.get(d.leaderId!) ?? 0) + 1);
    expect([...load.keys()].sort()).toEqual(['bro-1', 'bro-2', 'bro-3']);
    const counts = [...load.values()];
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it('leaves people with no gender on record, or no leader of their gender, unassigned', () => {
    const out = deal([...subjects(2, null), ...subjects(3, 'FEMALE')], [{ id: 'bro-1', gender: 'MALE' }]);
    expect(out).toHaveLength(5);
    expect(out.every((d) => d.leaderId === null)).toBe(true);
  });

  it('never uses a leader whose own gender is unknown', () => {
    const out = deal(subjects(30, 'MALE'), leaders);
    expect(out.some((d) => d.leaderId === 'nobody')).toBe(false);
  });
});

describe('monthRange / monthLabel', () => {
  it('runs from midnight on the 1st in Lagos to midnight on the next 1st', () => {
    const { start, end } = monthRange('2026-12');
    expect(start.toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-31T23:00:00.000Z');
  });

  it('names the month', () => {
    expect(monthLabel('2027-01')).toBe('January 2027');
  });
});
