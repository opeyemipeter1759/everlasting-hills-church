import { ServiceType } from '@prisma/client';
import { WrappedService } from './wrapped.service';
import { WrappedTotalsService } from './wrapped-totals.service';
import type { AwardKey } from './wrapped.types';

const DEC_6 = new Date('2026-12-06T10:00:00Z');
const config = { get: () => 'tenant' };
const member = { memberId: 'm1', profileId: 'p1' } as never;

interface Opts {
  held?: string[];
  attended?: string[];
  faithful?: Record<string, number>;
  bookworm?: Record<string, number>;
  best?: Record<string, number>;
  commented?: Record<string, number>;
}

function build(o: Opts = {}) {
  const held = o.held ?? ['s1', 's2'];
  const services = held.map((id, i) => ({ id, scheduledAt: new Date(Date.UTC(2026, 0, 4 + i * 7, 9)), serviceType: i % 2 ? ServiceType.WEDNESDAY : ServiceType.SUNDAY }));
  const attended = (o.attended ?? []).map((id) => {
    const s = services.find((x) => x.id === id) ?? { id, scheduledAt: new Date('2026-12-20T09:00:00Z'), serviceType: ServiceType.SUNDAY };
    return { serviceId: id, Service: { scheduledAt: s.scheduledAt, serviceType: s.serviceType } };
  });
  const map = (r: Record<string, number> = {}) => new Map(Object.entries(r));
  const totalsByKey: Record<AwardKey, Map<string, number>> = {
    FAITHFUL: map(o.faithful), LISTENER: map(), IN_THE_WORD: map(), BOOKWORM: map(o.bookworm),
    TOP_WRITER: map(), MOST_COMMENTED: map(o.commented), BEST_ARTICLE: map(o.best),
  };
  const prisma = {
    member: {
      findUnique: jest.fn().mockResolvedValue({ firstName: 'Kemi', photoUrl: null, profileId: 'p1' }),
      findMany: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve(where.id.in.map((id: string) => ({ id, profileId: `p-${id}`, firstName: id.toUpperCase(), lastName: 'X', photoUrl: `https://img/${id}` })))),
    },
    service: { findMany: jest.fn().mockResolvedValue(services) },
    attendanceRecord: { findMany: jest.fn().mockResolvedValue(attended) },
    listenProgress: { findMany: jest.fn().mockResolvedValue([]) },
    memberPlanProgress: { count: jest.fn().mockResolvedValue(0) },
    memberBookRead: { count: jest.fn().mockResolvedValue(0) },
    memberArticle: { findMany: jest.fn().mockResolvedValue([]) },
    articleComment: { count: jest.fn().mockResolvedValue(0) },
  };
  const totals = { forYear: jest.fn().mockResolvedValue(totalsByKey) };
  return { svc: new WrappedService(prisma as never, config as never, totals as never), prisma, totals };
}

describe('WrappedService.me', () => {
  it('is closed outside December and January', async () => {
    expect(await build().svc.me(member, new Date('2026-07-01T12:00:00Z'))).toEqual(
      { open: false, year: null, member: null, gathering: null, word: null, writing: null, church: null, awards: [] });
  });

  it('counts only services already held, and the run across them', async () => {
    const res = await build({ held: ['s1', 's2', 's3', 's4'], attended: ['s1', 's2', 's4', 's5'] }).svc.me(member, DEC_6);
    expect(res.gathering).toMatchObject({ attended: 3, held: 4, longestRun: 2, sunday: 1, midweek: 2 });
  });

  it('names up to three tied winners with photos and counts the rest', async () => {
    const res = await build({ attended: ['s1'], faithful: { a: 9, b: 9, c: 9, d: 9, m1: 1 } }).svc.me(member, DEC_6);
    expect(res.awards[0]).toMatchObject({ key: 'FAITHFUL', title: 'Most Faithful in the House', unit: 'services', othersCount: 1 });
    expect(res.awards[0].winners).toEqual([
      { name: 'A X', photoUrl: 'https://img/a', value: 9, detail: null },
      { name: 'B X', photoUrl: 'https://img/b', value: 9, detail: null },
      { name: 'C X', photoUrl: 'https://img/c', value: 9, detail: null },
    ]);
    expect(res.awards[0].mine).toEqual({ value: 1, topPercent: 100 });
  });

  it('shows a zero with no rank, and no winner when nobody has any', async () => {
    const res = await build({ bookworm: {} }).svc.me(member, DEC_6);
    expect(res.awards.map((a) => a.key)).toEqual(['FAITHFUL', 'LISTENER', 'IN_THE_WORD', 'BOOKWORM', 'TOP_WRITER', 'MOST_COMMENTED', 'BEST_ARTICLE']);
    expect(res.awards[3]).toMatchObject({ winners: [], othersCount: 0, mine: { value: 0, topPercent: null } });
  });

  it('in January shows the year just ended', async () => {
    const { svc, totals } = build();
    expect((await svc.me(member, new Date('2027-01-15T10:00:00Z'))).year).toBe(2026);
    expect(totals.forYear).toHaveBeenCalledWith(2026, expect.any(Date));
  });

  it('adds attendance by month, the first service, top sermons and the church together', async () => {
    const { svc, prisma } = build({ held: ['s1', 's2', 's3'], attended: ['s1', 's3'], faithful: { a: 9, b: 4 } });
    prisma.listenProgress.findMany.mockResolvedValue([
      { positionSec: 600, completed: false, Sermon: { title: 'Grace', speaker: 'P', series: 'S', thumbnailUrl: null } },
      { positionSec: 3000, completed: true, Sermon: { title: 'Faith', speaker: 'Q', series: 'S', thumbnailUrl: 'https://t/f' } },
    ]);
    const res = await svc.me(member, DEC_6);
    expect(res.gathering!.byMonth).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(res.gathering!.firstService).toBe('2026-01-04T09:00:00.000Z');
    expect(res.word!.topSermons).toEqual([
      { title: 'Faith', speaker: 'Q', thumbnailUrl: 'https://t/f', minutes: 50 },
      { title: 'Grace', speaker: 'P', thumbnailUrl: null, minutes: 10 },
    ]);
    expect(res.church).toEqual({ people: 2, checkIns: 13, minutes: 0, planDays: 0, books: 0, articles: 0, comments: 0 });
  });

  it("adds the member's writing, and names the winning articles", async () => {
    const { svc, prisma } = build({ best: { a: 12 }, commented: { a: 4 } });
    prisma.memberArticle.findMany.mockImplementation(({ where }) => Promise.resolve(where.authorId === 'p1'
      ? [
          { title: 'Mine', likeCount: 5, viewCount: 40, coverImageUrl: null, publishedAt: new Date('2026-03-01T10:00:00Z'), _count: { Comments: 3 } },
          { title: 'Old', likeCount: 9, viewCount: 90, coverImageUrl: null, publishedAt: new Date('2025-03-01T10:00:00Z'), _count: { Comments: 2 } },
        ]
      : [{ authorId: 'p-a', title: 'Grace upon grace', likeCount: 12, _count: { Comments: 1 } }, { authorId: 'p-a', title: 'Talked about', likeCount: 2, _count: { Comments: 4 } }]));
    prisma.articleComment.count.mockResolvedValue(4);
    const res = await svc.me(member, DEC_6);
    expect(res.writing).toEqual({ published: 1, likes: 5, reads: 40, commentsReceived: 5, mostComments: 3, commentsMade: 4, topArticle: { title: 'Mine', likes: 5, coverImageUrl: null } });
    const best = res.awards.find((a) => a.key === 'BEST_ARTICLE')!;
    expect(best.winners).toEqual([{ name: 'A X', photoUrl: 'https://img/a', value: 12, detail: 'Grace upon grace' }]);
    expect(best).toMatchObject({ title: 'Most Loved Article', mine: { value: 5 } });
    const talked = res.awards.find((a) => a.key === 'MOST_COMMENTED')!;
    expect(talked).toMatchObject({ title: 'Most Commented Article', mine: { value: 3 } });
    expect(talked.winners[0].detail).toBe('Talked about');
  });

  it('answers with zeros for an account without a member record', async () => {
    const res = await build().svc.me({ memberId: null, profileId: 'p1' } as never, DEC_6);
    expect(res).toMatchObject({ open: true, year: 2026, member: null, gathering: { attended: 0, held: 2 }, word: { minutes: 0 } });
    expect(res.awards[0].mine).toEqual({ value: 0, topPercent: null });
  });
});

describe('WrappedTotalsService', () => {
  function totals() {
    const groupBy = () => jest.fn().mockResolvedValue([]);
    const prisma = {
      member: { findMany: jest.fn().mockResolvedValue([]) },
      attendanceRecord: { groupBy: groupBy() }, listenProgress: { groupBy: groupBy() },
      memberPlanProgress: { groupBy: groupBy() }, memberBookRead: { groupBy: groupBy() },
      memberArticle: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { svc: new WrappedTotalsService(prisma as never, config as never), prisma };
  }
  afterEach(() => jest.useRealTimers());

  it('is cached for 10 minutes', async () => {
    jest.useFakeTimers({ now: DEC_6 });
    const { svc, prisma } = totals();
    await svc.forYear(2026, DEC_6);
    jest.setSystemTime(DEC_6.getTime() + 9 * 60_000);
    await svc.forYear(2026, DEC_6);
    expect(prisma.member.findMany).toHaveBeenCalledTimes(1);
    jest.setSystemTime(DEC_6.getTime() + 11 * 60_000);
    await svc.forYear(2026, DEC_6);
    expect(prisma.member.findMany).toHaveBeenCalledTimes(2);
  });

  it('counts articles written this year, comments received this year, and the best article by likes', async () => {
    const { svc, prisma } = totals();
    prisma.member.findMany.mockResolvedValue([{ id: 'm1', profileId: 'p1' }, { id: 'm2', profileId: 'p2' }]);
    prisma.memberArticle.findMany.mockResolvedValue([
      { authorId: 'p1', likeCount: 7, publishedAt: new Date('2026-02-01T10:00:00Z'), _count: { Comments: 2 } },
      { authorId: 'p1', likeCount: 3, publishedAt: new Date('2026-05-01T10:00:00Z'), _count: { Comments: 1 } },
      { authorId: 'p2', likeCount: 50, publishedAt: new Date('2025-05-01T10:00:00Z'), _count: { Comments: 6 } },
    ]);
    const t = await svc.forYear(2026, DEC_6);
    expect(t.TOP_WRITER.get('m1')).toBe(2);
    expect(t.TOP_WRITER.has('m2')).toBe(false);
    expect(t.MOST_COMMENTED.get('m2')).toBe(6); // one article's comments, not the sum
    expect(t.MOST_COMMENTED.get('m1')).toBe(2);
    expect(t.BEST_ARTICLE.get('m1')).toBe(7);
    expect(t.BEST_ARTICLE.has('m2')).toBe(false); // published last year
  });

  it('leaves super admins out of every award', async () => {
    const { svc, prisma } = totals();
    await svc.forYear(2026, DEC_6);
    expect(prisma.member.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'ACTIVE', Profile: { RoleGrantOf: { none: { role: 'SUPER_ADMIN' } } } }),
    }));
  });

  it('turns listening seconds into minutes and reading plan days onto members', async () => {
    const { svc, prisma } = totals();
    prisma.member.findMany.mockResolvedValue([{ id: 'm1', profileId: 'p1' }]);
    prisma.listenProgress.groupBy.mockResolvedValueOnce([{ memberId: 'm1', _sum: { positionSec: 150 } }]);
    prisma.attendanceRecord.groupBy.mockResolvedValueOnce([{ memberId: 'm1', _count: { _all: 4 } }, { memberId: 'gone', _count: { _all: 9 } }]);
    prisma.memberPlanProgress.groupBy.mockResolvedValueOnce([{ profileId: 'p1', _count: { _all: 12 } }]);
    const t = await svc.forYear(2026, DEC_6);
    expect(t.LISTENER.get('m1')).toBe(3);
    expect(t.IN_THE_WORD.get('m1')).toBe(12);
    expect(t.FAITHFUL.get('m1')).toBe(4);
    expect(t.FAITHFUL.has('gone')).toBe(false); // not an active member
  });
});
