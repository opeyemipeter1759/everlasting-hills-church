# Year Wrapped Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Spotify-style "Wrapped" for each member: their year in Gathering and The Word as story slides, then four church-wide awards with the winners' names and photos.

**Architecture:** A new NestJS `wrapped` module serves `GET /wrapped/me`, calculated live: church-wide award totals come from grouped Prisma queries cached in memory for 10 minutes, and the member's own detail is computed per request. Pure functions (year window, streaks, best month, ties, percentiles) hold the logic and are unit-tested. The Next.js frontend plays the response as tap-through slides at `/dashboard/wrapped`, with a dashboard card and a canvas share image.

**Tech Stack:** NestJS 10 + Prisma 6 + Jest (ehc-backend); Next.js 14 + React Query + framer-motion + Vitest/Testing Library (everlasting-hills-church).

**Spec:** `docs/superpowers/specs/2026-12-06-year-wrapped-design.md`

## Global Constraints

- Lagos time is UTC+1 all year, no daylight saving. Year = 1 Jan 00:00 to 31 Dec 24:00 Lagos.
- Open from 1 December to 31 January, for the December's year (in January: the year just ended).
- Awards, in this order: `FAITHFUL` "Most Faithful in the House" (services), `LISTENER` "Top Listener" (minutes), `IN_THE_WORD` "In the Word" (reading plan days), `BOOKWORM` "Bookworm" (books).
- Eligible for awards and percentiles: members with `status: 'ACTIVE'` in `DEFAULT_TENANT_ID`. Nobody else is excluded.
- Ties: show up to three tied winners, then `othersCount`. No tie-break. Nobody above zero: no winners.
- Placement: "Top X%" among active members above zero, rounded up to the nearest 5%; at zero, show the zero and no rank.
- Zeros are shown as zeros. Never say what a member missed ("you missed 40 services").
- Never show anyone's numbers but the member's own and a winner's winning figure. Never giving or prayer.
- Gathering is in-person `AttendanceRecord` (present) only; `OnlineCheckIn` is not used.
- Listening minutes are the sum of `ListenProgress.positionSec` / 60, rounded, shown as "about"; a row counts in the year of its `updatedAt`.
- Church-wide totals cache: 10 minutes (`600_000` ms), keyed by year.
- Frontend files, test files included, must be 150 lines or fewer (pre-commit check fails the commit otherwise).

## Review Focus

- **January viewing:** on 15 January 2027 a member sees 2026, and the year bounds are 2026's, not 2027's. Pinned in Task 1 (`wrappedYear`) and Task 2 (service uses `wrappedYear(now)` for every query).
- **Services not yet held:** in December, services scheduled later this month must not count as "held" or break a run. Pinned in Task 2 (`held` counts only `scheduledAt <= now`).
- **A member with no account link** (`actor.memberId` null): the endpoint answers with zeros and `member: null`, not a 500. Pinned in Task 2.
- **Winner without a photo:** the award slide shows initials, and the share card still draws. Pinned in Task 4 (AwardSlide test) and Task 5 (`drawShareCard` tolerates `photoUrl: null`).
- **Closed outside the window:** in July the dashboard card renders nothing and `/dashboard/wrapped` shows "Wrapped opens on 1 December". Pinned in Task 5.

---

### Task 1: Pure year, streak, tie and percentile logic

**Files:**
- Create: `ehc-backend/src/wrapped/wrapped-stats.ts`
- Test: `ehc-backend/src/wrapped/wrapped-stats.spec.ts`

**Interfaces:**
- Produces:
  - `wrappedYear(now: Date): number | null` — Lagos month 12 → that year; month 1 → year − 1; otherwise null.
  - `yearBounds(year: number): { start: Date; end: Date }` — Lagos 1 Jan 00:00 as UTC (`Date.UTC(year,0,1) − 1h`) and the next year's.
  - `longestRun(heldInOrder: string[], attended: ReadonlySet<string>): number` — most consecutive held service ids that were attended.
  - `bestMonth(dates: Date[]): { month: number; count: number } | null` — month 1–12 in Lagos time; ties go to the earliest month; empty → null.
  - `topPercent(value: number, positives: number[]): number | null` — `positives` = every active member's value above zero; 0 → null; `rank = positives.filter(v => v > value).length`; result `min(100, max(5, ceil(((rank + 1) / positives.length) * 100 / 5) * 5))`.
  - `pickWinners(totals: Map<string, number>, show = 3): { ids: string[]; othersCount: number; value: number } | null` — all ids tied at the maximum (> 0), first `show` of them (sorted by id for stable output), `othersCount` = the rest; none above zero → null.

- [ ] **Step 1: Write the failing tests**

```ts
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
it('longestRun counts consecutive attended services', () =>
  expect(longestRun(['a', 'b', 'c', 'd', 'e', 'f'], new Set(['a', 'b', 'd', 'e', 'f']))).toBe(3));
it('longestRun is 0 with nothing attended', () => expect(longestRun(['a'], new Set())).toBe(0));
it('bestMonth uses Lagos months and the earliest on a tie', () => {
  expect(bestMonth([new Date('2026-01-31T23:30:00Z'), new Date('2026-02-10T09:00:00Z'), new Date('2026-03-01T09:00:00Z')]))
    .toEqual({ month: 2, count: 2 });
  expect(bestMonth([])).toBeNull();
});
it('topPercent rounds up to 5% and is null at zero', () => {
  expect(topPercent(25, [25, 20, 10, 5])).toBe(25);
  expect(topPercent(5, [25, 20, 10, 5])).toBe(100);
  expect(topPercent(40, Array.from({ length: 100 }, (_, i) => i + 1).concat(40))).toBe(65);
  expect(topPercent(0, [3, 2])).toBeNull();
});
it('pickWinners shows up to three tied and counts the rest', () => {
  const totals = new Map([['e', 9], ['a', 9], ['b', 9], ['c', 9], ['d', 2]]);
  expect(pickWinners(totals)).toEqual({ ids: ['a', 'b', 'c'], othersCount: 1, value: 9 });
  expect(pickWinners(new Map([['a', 0]]))).toBeNull();
});
```

- [ ] **Step 2: Run to see them fail**

Run: `cd ehc-backend && npx jest src/wrapped/wrapped-stats.spec.ts`
Expected: FAIL, cannot find module `./wrapped-stats`.

- [ ] **Step 3: Implement the six functions in `wrapped-stats.ts`** with `LAGOS_OFFSET_MS = 60 * 60 * 1000` (Lagos date = `new Date(t + LAGOS_OFFSET_MS)` read with `getUTC*`).

- [ ] **Step 4: Run the tests**

Run: `npx jest src/wrapped/wrapped-stats.spec.ts`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add ehc-backend/src/wrapped/wrapped-stats.ts ehc-backend/src/wrapped/wrapped-stats.spec.ts
git commit -m "Add Year Wrapped year, streak, tie and percentile logic"
```

---

### Task 2: `GET /wrapped/me`

**Files:**
- Create: `ehc-backend/src/wrapped/wrapped.types.ts`, `wrapped-totals.service.ts`, `wrapped.service.ts`, `wrapped.controller.ts`, `wrapped.module.ts` (all under `ehc-backend/src/wrapped/`)
- Modify: `ehc-backend/src/app.module.ts` (import `WrappedModule` beside `GiftExchangeModule`)
- Test: `ehc-backend/src/wrapped/wrapped.service.spec.ts`

**Interfaces:**
- Consumes: Task 1's functions.
- Produces (in `wrapped.types.ts`, mirrored by Task 3):

```ts
export type AwardKey = 'FAITHFUL' | 'LISTENER' | 'IN_THE_WORD' | 'BOOKWORM';
export interface WrappedAward {
  key: AwardKey; title: string; unit: string;
  winners: { name: string; photoUrl: string | null; value: number }[];
  othersCount: number;
  mine: { value: number; topPercent: number | null };
}
export interface WrappedGathering { attended: number; held: number; longestRun: number; bestMonth: { month: number; count: number } | null; sunday: number; midweek: number }
export interface WrappedWord { sermonsStarted: number; sermonsFinished: number; minutes: number; topSpeaker: string | null; topSeries: string | null; planDays: number; booksRead: number }
export interface WrappedResponse {
  open: boolean; year: number | null;
  member: { firstName: string; photoUrl: string | null } | null;
  gathering: WrappedGathering | null; word: WrappedWord | null; awards: WrappedAward[];
}
```

- `WrappedTotalsService.forYear(year: number, now: Date): Promise<Record<AwardKey, Map<string, number>>>` — memberId → value for active members, cached `600_000` ms per year. Queries (all `tenantId` scoped, `Member.status = 'ACTIVE'`, within `yearBounds(year)` and `≤ now`):
  - FAITHFUL: `attendanceRecord.groupBy(['memberId'])` count, `present: true`, `Service: { scheduledAt, cancelledAt: null }`.
  - LISTENER: `listenProgress.groupBy(['memberId'])` `_sum.positionSec`, `updatedAt` in year → `Math.round(sum / 60)`.
  - IN_THE_WORD: `memberPlanProgress.groupBy(['profileId'])` count, `completedOn` in year → map to memberId through `member.findMany({ select: { id, profileId } })`.
  - BOOKWORM: `memberBookRead.groupBy(['memberId'])` count, `readAt` in year.
- `WrappedService.me(actor: AuthUser, now = new Date()): Promise<WrappedResponse>`.
- `GET /wrapped/me`, `@Roles(Role.MEMBER)`, `Cache-Control: no-store`.

Rules for `me`:
- `wrappedYear(now)` null → `{ open: false, year: null, member: null, gathering: null, word: null, awards: [] }`.
- `held` = non-cancelled services with `scheduledAt` in the year and `≤ now`. `longestRun` runs over those, ordered by `scheduledAt`. `sunday` = attended `SUNDAY`; `midweek` = attended `WEDNESDAY` or `SPECIAL`.
- `sermonsStarted` = the member's `ListenProgress` rows in the year with `positionSec > 0`; `sermonsFinished` = those `completed`; `topSpeaker` / `topSeries` = the `Sermon.speaker` / `Sermon.series` with most `positionSec` (null when none).
- Winners: `pickWinners` on each award's totals; names `firstName lastName` and `photoUrl` from `member.findMany`. `mine.value` = the member's total (0 if absent), `mine.topPercent` = `topPercent(value, positive totals)`.
- `actor.memberId` null → open response with zeros, `member: null`, awards with `mine: { value: 0, topPercent: null }`.

- [ ] **Step 1: Write the failing tests** (mocked Prisma and a stub `WrappedTotalsService`, as in `gift-exchange-draw.service.spec.ts`)

```ts
it('is closed outside December and January', async () => {
  expect(await build().svc.me(member, new Date('2026-07-01T12:00:00Z'))).toEqual(
    { open: false, year: null, member: null, gathering: null, word: null, awards: [] });
});
it('counts only services already held, and the run across them', async () => {
  // services s1..s4 held before now, s5 later in December; attended s1, s2, s4, s5 record exists for s5
  const res = await build({ held: ['s1', 's2', 's3', 's4'], attended: ['s1', 's2', 's4'] }).svc.me(member, DEC_6);
  expect(res.gathering).toMatchObject({ attended: 3, held: 4, longestRun: 2 });
});
it('names up to three tied winners with photos and counts the rest', async () => {
  const res = await build({ faithful: { a: 9, b: 9, c: 9, d: 9, m1: 4 } }).svc.me(member, DEC_6);
  expect(res.awards[0]).toMatchObject({ key: 'FAITHFUL', title: 'Most Faithful in the House', unit: 'services', othersCount: 1 });
  expect(res.awards[0].winners).toHaveLength(3);
  expect(res.awards[0].mine).toEqual({ value: 4, topPercent: 100 });
});
it('shows a zero with no rank, and no winner when nobody has any', async () => {
  const res = await build({ bookworm: {} }).svc.me(member, DEC_6);
  const books = res.awards.find((a) => a.key === 'BOOKWORM')!;
  expect(books).toMatchObject({ winners: [], othersCount: 0, mine: { value: 0, topPercent: null } });
});
it('in January shows the year just ended', async () => {
  const { svc, totals } = build();
  expect((await svc.me(member, new Date('2027-01-15T10:00:00Z'))).year).toBe(2026);
  expect(totals.forYear).toHaveBeenCalledWith(2026, expect.any(Date));
});
it('answers with zeros for an account without a member record', async () => {
  const res = await build().svc.me({ ...member, memberId: null }, DEC_6);
  expect(res).toMatchObject({ open: true, member: null, gathering: { attended: 0 } });
});
it('totals are cached for 10 minutes', async () => { /* WrappedTotalsService: two calls 9 min apart query once; 11 min apart query twice (jest fake timers) */ });
```

- [ ] **Step 2: Run to see them fail**

Run: `npx jest src/wrapped`
Expected: FAIL, cannot find module `./wrapped.service`.

- [ ] **Step 3: Implement the types, both services, the controller and the module; register the module in `app.module.ts`**

- [ ] **Step 4: Run the tests and the type check**

Run: `npx jest src/wrapped && npx tsc --noEmit -p tsconfig.json`
Expected: PASS, no type errors.

- [ ] **Step 5: Check against real data** with a scratch script (outside the repo) calling `WrappedService.me` for one active member at `2026-12-06`.
Expected: `held` 77 or fewer, `attended` ≤ 25, four awards; FAITHFUL's winning value 25.

- [ ] **Step 6: Regenerate the API description and frontend types, then commit**

```bash
cd ehc-backend && npm run openapi:generate && cd ../everlasting-hills-church && npm run gen:api && cd ..
git add ehc-backend/src/wrapped ehc-backend/src/app.module.ts ehc-backend/openapi/openapi.json everlasting-hills-church/lib/api/generated/schema.d.ts
git commit -m "Add GET /wrapped/me: a member's year and the church's award winners"
```

---

### Task 3: Frontend data and the story player

**Files:**
- Create: `everlasting-hills-church/lib/api/wrapped.ts`
- Create: `everlasting-hills-church/components/dashboard/wrapped/useStoryPlayer.ts`, `wrapped-slides.ts`, `WrappedStory.tsx`
- Test: `everlasting-hills-church/components/dashboard/wrapped/useStoryPlayer.test.ts`, `wrapped-slides.test.ts`

**Interfaces:**
- Consumes: Task 2's `WrappedResponse` (mirror the types in `lib/api/wrapped.ts`).
- Produces:
  - `useWrapped()` — React Query, key `["wrapped", "me"]`, `GET /wrapped/me`.
  - `useStoryPlayer(count: number, { autoMs = 6000 }?): { index: number; next(): void; prev(): void; paused: boolean; setPaused(p: boolean): void; done: boolean }` — auto-advances every `autoMs` unless paused or reduced motion is on; `next` on the last slide sets `done`.
  - `type SlideKey = 'intro' | 'attended' | 'run' | 'month' | 'sermons' | 'speaker' | 'reading' | `award-${AwardKey}` | 'outro'`.
  - `buildSlides(data: WrappedResponse): SlideKey[]` — that order; `speaker` only when `topSpeaker` or `topSeries` is set; one award slide per award in response order.
  - `<WrappedStory data={WrappedResponse} onClose={() => void} />` — progress bars (one per slide), tap left third = prev, rest = next, `ArrowLeft`/`ArrowRight`, hold to pause, a close button; renders the current slide from Task 4's components by key.

- [ ] **Step 1: Write the failing tests**

```ts
it('builds slides in order, zeros included', () => {
  expect(buildSlides(zeroYear)).toEqual(['intro', 'attended', 'run', 'month', 'sermons', 'reading',
    'award-FAITHFUL', 'award-LISTENER', 'award-IN_THE_WORD', 'award-BOOKWORM', 'outro']);
  expect(buildSlides({ ...zeroYear, word: { ...zeroYear.word!, topSpeaker: 'Pastor Tunde' } })).toContain('speaker');
});
it('advances on its own and stops at the end', () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useStoryPlayer(2));
  act(() => vi.advanceTimersByTime(6000));
  expect(result.current.index).toBe(1);
  act(() => result.current.next());
  expect(result.current.done).toBe(true);
});
it('does not advance while paused', () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useStoryPlayer(3));
  act(() => result.current.setPaused(true));
  act(() => vi.advanceTimersByTime(20000));
  expect(result.current.index).toBe(0);
});
```

- [ ] **Step 2: Run to see them fail**

Run: `cd everlasting-hills-church && npx vitest run components/dashboard/wrapped`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement `wrapped.ts`, `useStoryPlayer.ts`, `wrapped-slides.ts`, and `WrappedStory.tsx`** (WrappedStory may render a plain placeholder per key until Task 4 lands).

- [ ] **Step 4: Run the tests and type check**

Run: `npx vitest run components/dashboard/wrapped && npx tsc --noEmit -p .`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add everlasting-hills-church/lib/api/wrapped.ts everlasting-hills-church/components/dashboard/wrapped
git commit -m "Add the Year Wrapped story player"
```

---

### Task 4: The slides

**Files:**
- Create under `everlasting-hills-church/components/dashboard/wrapped/slides/`: `IntroSlide.tsx`, `GatheringSlides.tsx` (attended, run, month), `WordSlides.tsx` (sermons, speaker, reading), `AwardSlide.tsx`, `SlideFrame.tsx` (shared full-screen layout, brand gradient, big number), `copy.ts` (month names, `plural(n, word)`)
- Modify: `WrappedStory.tsx` to render these by key
- Test: `slides/slides.test.tsx`, `slides/AwardSlide.test.tsx`

**Interfaces:**
- Consumes: Task 3's `SlideKey`, `WrappedResponse`, `WrappedAward`.
- Produces: `<IntroSlide data />`, `<GatheringSlide kind="attended"|"run"|"month" data />`, `<WordSlide kind="sermons"|"speaker"|"reading" data />`, `<AwardSlide award={WrappedAward} />`.

Copy the spec fixes: attended slide "You came to {attended} of {held} services"; minutes always "about {minutes} minutes"; award "You: {value} {unit}" plus " · Top {topPercent}%" only when not null. No slide mentions services missed.

- [ ] **Step 1: Write the failing tests**

```tsx
it('shows zeros as zeros, with no missed count', () => {
  render(<GatheringSlide kind="attended" data={zeroYear} />);
  expect(screen.getByText(/You came to 0 of 12 services/)).toBeInTheDocument();
  expect(screen.queryByText(/missed/i)).not.toBeInTheDocument();
});
it('says "about" for minutes', () => {
  render(<WordSlide kind="sermons" data={{ ...zeroYear, word: { ...zeroYear.word!, minutes: 116 } }} />);
  expect(screen.getByText(/about 116 minutes/)).toBeInTheDocument();
});
it('names winners with photos, initials without, and the others count', () => {
  render(<AwardSlide award={{ ...faithful, winners: [{ name: 'Ada Obi', photoUrl: 'https://x/a.jpg', value: 25 }, { name: 'Tunde Bello', photoUrl: null, value: 25 }], othersCount: 4 }} />);
  expect(screen.getByRole('img', { name: 'Ada Obi' })).toBeInTheDocument();
  expect(screen.getByText('TB')).toBeInTheDocument();
  expect(screen.getByText(/and 4 others/)).toBeInTheDocument();
});
it('shows the member placing, or just the zero', () => {
  const { rerender } = render(<AwardSlide award={{ ...faithful, mine: { value: 18, topPercent: 15 } }} />);
  expect(screen.getByText('You: 18 services · Top 15%')).toBeInTheDocument();
  rerender(<AwardSlide award={{ ...faithful, mine: { value: 0, topPercent: null } }} />);
  expect(screen.getByText('You: 0 services')).toBeInTheDocument();
});
it('says no winner yet when nobody has any', () => {
  render(<AwardSlide award={{ ...faithful, winners: [], othersCount: 0 }} />);
  expect(screen.getByText('No winner yet')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run components/dashboard/wrapped/slides`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement the slides and wire them into `WrappedStory.tsx`**; motion via framer-motion, skipped when `useReducedMotion()` is true.

- [ ] **Step 4: Run the tests, type check and lint**

Run: `npx vitest run components/dashboard/wrapped && npx tsc --noEmit -p . && npx eslint components/dashboard/wrapped`
Expected: PASS, no errors.

- [ ] **Step 5: Commit**

```bash
git add everlasting-hills-church/components/dashboard/wrapped
git commit -m "Add the Year Wrapped slides"
```

---

### Task 5: Share card, page and dashboard card

**Files:**
- Create: `everlasting-hills-church/components/dashboard/wrapped/share-card.ts`, `slides/OutroSlide.tsx`, `WrappedDashboardCard.tsx`, `WrappedPage.tsx`
- Create: `everlasting-hills-church/app/dashboard/(member)/wrapped/page.tsx`
- Modify: `everlasting-hills-church/components/dashboard/member/member-home/MemberHome.tsx` (add `<Tile order={1}><WrappedDashboardCard /></Tile>` at the top of `SideColumn`)
- Test: `components/dashboard/wrapped/share-card.test.ts`, `WrappedDashboardCard.test.tsx`

**Interfaces:**
- Consumes: Task 3's `useWrapped`, `WrappedStory`; `loadImage`, `cssFont` from `components/picnic/status-canvas.ts`.
- Produces:
  - `drawShareCard(ctx: CanvasRenderingContext2D, data: WrappedResponse, photo: HTMLImageElement | null): void` — 1080×1920; year, first name, services attended, longest run, about minutes, reading plan days, church name; no other member's data.
  - `shareWrapped(data: WrappedResponse): Promise<'shared' | 'downloaded'>` — builds the PNG; `navigator.share({ files })` when `navigator.canShare` accepts it, else downloads `ehc-wrapped-{year}.png`. A photo that fails to load is drawn as initials.
  - `<WrappedDashboardCard />` — renders nothing unless `data.open`; then "Your {year} Wrapped is here" linking to `/dashboard/wrapped`.
  - `/dashboard/wrapped` — loads `useWrapped()`; open → `<WrappedStory onClose={() => router.push('/dashboard')} />`; closed → "Wrapped opens on 1 December".

- [ ] **Step 1: Write the failing tests**

```ts
it('draws the member’s own numbers and nobody else’s', () => {
  const ctx = fakeCanvasContext(); // records fillText calls
  drawShareCard(ctx, sampleYear, null);
  const text = ctx.texts.join(' ');
  expect(text).toContain('2026');
  expect(text).toContain('18');          // services attended
  expect(text).not.toContain('Ada Obi'); // a winner
});
it('draws initials when there is no photo', () => {
  const ctx = fakeCanvasContext();
  drawShareCard(ctx, { ...sampleYear, member: { firstName: 'Kemi', photoUrl: null } }, null);
  expect(ctx.texts).toContain('K');
});
```
```tsx
it('shows the card only while Wrapped is open', () => {
  mockWrapped({ ...sampleYear, open: true });
  render(<WrappedDashboardCard />);
  expect(screen.getByRole('link', { name: /Your 2026 Wrapped is here/ })).toHaveAttribute('href', '/dashboard/wrapped');
  cleanup();
  mockWrapped({ open: false, year: null, member: null, gathering: null, word: null, awards: [] });
  const { container } = render(<WrappedDashboardCard />);
  expect(container).toBeEmptyDOMElement();
});
```

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run components/dashboard/wrapped`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement the share card, outro slide, page, dashboard card, and add the card to `MemberHome.tsx`**

- [ ] **Step 4: Run all checks**

Run: `npx vitest run components/dashboard/wrapped components/dashboard/member/member-home && npx tsc --noEmit -p . && npx eslint components/dashboard/wrapped "app/dashboard/(member)/wrapped"`
Expected: PASS, no errors.

- [ ] **Step 5: See it in the app** — run the frontend and backend, sign in as a member, open `/dashboard`, tap the card, play every slide, press Share.
Expected: the card shows; slides play with real numbers; the image downloads or the share sheet opens.

- [ ] **Step 6: Commit**

```bash
git add everlasting-hills-church/components/dashboard/wrapped "everlasting-hills-church/app/dashboard/(member)/wrapped" everlasting-hills-church/components/dashboard/member/member-home/MemberHome.tsx
git commit -m "Add the Year Wrapped page, dashboard card and share image"
```
