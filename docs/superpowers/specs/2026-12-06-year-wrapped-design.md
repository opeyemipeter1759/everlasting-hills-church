# Year Wrapped: design

Date: 2026-12-06
Status: approved 2026-12-06

## Intent

A Spotify/YouTube-style "Wrapped" for each member: tap-through story slides showing their year
at Everlasting Hills, then the church's winners. It celebrates faithfulness and gives members a
reason to come back to the app at the end of the year.

## Goals

- Each member sees their own year in two areas: **Gathering** (coming to church) and **The Word**
  (sermons, reading plan, books).
- Each award has an **overall winner** shown to everyone **by name and photo**, and each member sees
  where they placed.
- It feels like Wrapped: full-screen story slides, bold numbers, light motion, a card to share.

## Non-goals

- Other areas (prayer, serving, growth, fellowship). Possible later.
- Giving and prayer requests: private, never shown.
- Admin review or publishing step (option 1 was chosen: everything is live).
- Emails, push notifications, or a public page.

## Anti-goals (a failure even if it works)

- Shaming: never "you missed 40 services". Low numbers are framed warmly ("Every visit counts").
- Showing anyone's numbers except a winner's winning figure and the member's own.

## Constraints

- Lagos time (UTC+1, no daylight saving) for the year boundaries, months and "today".
- Frontend files must be 150 lines or fewer (pre-commit check); test files too.
- **Online check-ins cannot be used**: `OnlineCheckIn` is keyed by email with a running visit count,
  not per service and not linked to members. Gathering is in-person attendance (`AttendanceRecord`).
- **Listening is approximate**: `ListenProgress` keeps one row per member per sermon with the furthest
  point reached (`positionSec`) and `updatedAt`, not total time listened. A sermon counts for the
  year its row was last updated in.
- Data so far in 2026: 77 services, 825 attendance records, 23 listening rows (~5 hours in all),
  569 reading-plan days, 2 books marked read, 85 active members. Listening and books are thin.

## Approaches

1. **Calculated live (chosen).** The backend counts on request; winners are worked out the same way.
   Simplest; numbers move until the year ends and nobody reviews winners before they are shown.
2. Snapshot, admin reviews and publishes. Frozen numbers, winners checked first; one more admin screen.
3. A year-end script. Least to build; needs a developer every year and gives admins no control.

The church picked **1**.

## What members see

### When

Available from **1 December to 31 January** (my call), always for the December's year (in January it
shows the year just ended). Outside that window the endpoint answers "not open" and nothing shows.

- A **dashboard card** on member home ("Your 2026 Wrapped is here") opens the story.
- A page at **/dashboard/wrapped** plays it full-screen.

### The year

1 January 00:00 to 31 December 24:00 Lagos time, counted up to now.

### Slides (in order)

1. Intro: "Your 2026 at Everlasting Hills", first name and photo.
2. **Gathering**
   - Services attended (present `AttendanceRecord` rows whose `Service.scheduledAt` falls in the year
     and the service was not cancelled), and out of how many services were held so far.
   - Longest run: the most consecutive services attended, in order of `scheduledAt` among the
     services held.
   - Best month: the month with most services attended. Sunday vs midweek split (`serviceType`).
3. **The Word**
   - Sermons listened to (rows with `positionSec > 0`), sermons finished (`completed`), about how many
     minutes (sum of `positionSec`, shown as "about").
   - Top preacher and top series by minutes (from `Sermon.speaker` / `Sermon.series`).
   - Reading plan days completed (`MemberPlanProgress.completedOn` in the year, by the member's
     profile) and books finished (`MemberBookRead.readAt` in the year).
4. **Awards**: one slide each, winner's photo and name with their figure, then "You: 18 services ·
   Top 15%".
5. Outro: a share card image of the member's headline numbers, with Download and Share.

A member with no activity in an area still sees that area's slides with their real numbers, zeros
included (the church's decision).

### Awards

| Award | Measure |
|---|---|
| Most Faithful in the House | services attended |
| Top Listener | sermon minutes |
| In the Word | reading plan days completed |
| Bookworm | books finished |

- Eligible: active members (`Member.status = ACTIVE`). Nobody is excluded (no review step).
- **Ties**: show up to three tied winners' faces and names, then "and N others". No tie-break.
- Nobody above zero: the award shows "No winner yet" and the member's own slide still shows.
- **Placement**: "Top X%" among active members with more than zero, rounded up to the nearest 5%;
  a member at zero sees their zero ("You: 0 services") with no rank.

## How it is built

### Backend (NestJS, new `wrapped` module)

- `GET /wrapped/me` (MEMBER): `{ open, year, member: { firstName, photoUrl }, gathering, word, awards }`.
  `awards[]`: `{ key, title, winners: [{ name, photoUrl, value }], othersCount, mine: { value, topPercent } }`.
- The church-wide part (each member's totals per award, and the winners) is computed with grouped
  queries and **cached in memory for 10 minutes** (my call), so 85 members opening it at once is one
  computation. The member's own detail is computed per request.
- Photos go through the existing signed photo URL handling, as member photos do elsewhere.
- Pure functions for streaks, best month, ties and percentiles, unit-tested; the service tested with a
  mocked Prisma, like the gift exchange.

### Frontend (Next.js)

- `lib/api/wrapped.ts`: types and `useWrapped()`.
- `components/dashboard/wrapped/`: the story player (progress bars, tap left/right and arrow keys,
  auto-advance about 6 s, pause on hold, respects reduced motion) and one small file per slide.
- Share card: drawn on a canvas, like the picnic's status image (`components/picnic/status-canvas.ts`),
  shared with the Web Share API where available, otherwise downloaded.
- Dashboard card added to member home during the window.

## Left to the builder

- Exact copy and colours within the existing brand (`#87102C` and friends).
- Slide timing and motion details.
- File splits to stay under 150 lines.
