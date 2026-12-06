import { bestMonth, longestRun, pickWinners, topPercent, wrappedYear, yearBounds } from './wrapped-stats';

describe('wrappedYear', () => {
  it('is open in December for that year', () => expect(wrappedYear(new Date('2026-12-06T10:00:00Z'))).toBe(2026));
  it('shows the year just ended in January', () => expect(wrappedYear(new Date('2027-01-15T10:00:00Z'))).toBe(2026));
  it('uses Lagos time at the edges', () => {
    expect(wrappedYear(new Date('2026-11-30T23:30:00Z'))).toBe(2026); // 00:30 on 1 Dec in Lagos
    expect(wrappedYear(new Date('2027-01-31T23:30:00Z'))).toBeNull(); // 00:30 on 1 Feb in Lagos
  });
  it('is closed otherwise', () => expect(wrappedYear(new Date('2026-07-01T12:00:00Z'))).toBeNull());
});

it('yearBounds are Lagos midnights', () =>
  expect(yearBounds(2026)).toEqual({ start: new Date('2025-12-31T23:00:00Z'), end: new Date('2026-12-31T23:00:00Z') }));

describe('longestRun', () => {
  it('counts consecutive attended services', () =>
    expect(longestRun(['a', 'b', 'c', 'd', 'e', 'f'], new Set(['a', 'b', 'd', 'e', 'f']))).toBe(3));
  it('is 0 with nothing attended', () => expect(longestRun(['a'], new Set())).toBe(0));
});

it('bestMonth uses Lagos months and the earliest on a tie', () => {
  expect(bestMonth([new Date('2026-01-31T23:30:00Z'), new Date('2026-02-10T09:00:00Z'), new Date('2026-03-01T09:00:00Z')]))
    .toEqual({ month: 2, count: 2 });
  expect(bestMonth([new Date('2026-05-03T09:00:00Z'), new Date('2026-04-05T09:00:00Z')])).toEqual({ month: 4, count: 1 });
  expect(bestMonth([])).toBeNull();
});

it('topPercent rounds up to 5% and is null at zero', () => {
  expect(topPercent(25, [25, 20, 10, 5])).toBe(25);
  expect(topPercent(5, [25, 20, 10, 5])).toBe(100);
  expect(topPercent(40, Array.from({ length: 100 }, (_, i) => i + 1).concat(40))).toBe(65);
  expect(topPercent(100, Array.from({ length: 100 }, (_, i) => i + 1))).toBe(5);
  expect(topPercent(0, [3, 2])).toBeNull();
});

it('pickWinners shows up to three tied and counts the rest', () => {
  const totals = new Map([['e', 9], ['a', 9], ['b', 9], ['c', 9], ['d', 2]]);
  expect(pickWinners(totals)).toEqual({ ids: ['a', 'b', 'c'], othersCount: 1, value: 9 });
  expect(pickWinners(new Map([['a', 4], ['b', 2]]))).toEqual({ ids: ['a'], othersCount: 0, value: 4 });
  expect(pickWinners(new Map([['a', 0]]))).toBeNull();
  expect(pickWinners(new Map())).toBeNull();
});
