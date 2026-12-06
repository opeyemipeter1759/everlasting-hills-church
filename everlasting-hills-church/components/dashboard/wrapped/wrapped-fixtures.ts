import type { WrappedAward, WrappedResponse } from "@/lib/api/wrapped";

const church = { people: 68, checkIns: 747, minutes: 176, planDays: 537, books: 2, articles: 19, comments: 3 };

/** Test data: a member with nothing yet this year. */
export const zeroYear: WrappedResponse = {
  open: true,
  year: 2026,
  member: { firstName: "Kemi", photoUrl: null },
  gathering: { attended: 0, held: 12, longestRun: 0, bestMonth: null, sunday: 0, midweek: 0, byMonth: new Array(12).fill(0), firstService: null },
  word: { sermonsStarted: 0, sermonsFinished: 0, minutes: 0, topSpeaker: null, topSeries: null, planDays: 0, booksRead: 0, topSermons: [] },
  writing: { published: 0, likes: 0, reads: 0, commentsReceived: 0, mostComments: 0, commentsMade: 0, topArticle: null },
  church,
  awards: (["FAITHFUL", "LISTENER", "IN_THE_WORD", "BOOKWORM", "TOP_WRITER", "MOST_COMMENTED", "BEST_ARTICLE"] as const).map((key) => ({
    key, title: key, unit: "things", winners: [], othersCount: 0, mine: { value: 0, topPercent: null },
  })),
};

export const faithful: WrappedAward = {
  key: "FAITHFUL",
  title: "Most Faithful in the House",
  unit: "services",
  winners: [{ name: "Ada Obi", photoUrl: "https://img/ada.jpg", value: 25, detail: null }],
  othersCount: 0,
  mine: { value: 18, topPercent: 15 },
};

/** Test data: a member with a full year. */
export const sampleYear: WrappedResponse = {
  ...zeroYear,
  gathering: {
    attended: 18, held: 75, longestRun: 6, bestMonth: { month: 9, count: 8 }, sunday: 12, midweek: 6,
    byMonth: [1, 0, 0, 1, 0, 2, 1, 2, 8, 2, 1, 0], firstService: "2026-01-11T09:00:00.000Z",
  },
  word: {
    sermonsStarted: 4, sermonsFinished: 2, minutes: 116, topSpeaker: "Pastor Tunde", topSeries: "Faith", planDays: 25, booksRead: 1,
    topSermons: [
      { title: "Walking by Faith", speaker: "Pastor Tunde", thumbnailUrl: "https://img/s1.jpg", minutes: 52 },
      { title: "Grace Abounds", speaker: "Pastor Ada", thumbnailUrl: null, minutes: 38 },
    ],
  },
  writing: { published: 2, likes: 9, reads: 120, commentsReceived: 3, mostComments: 2, commentsMade: 5, topArticle: { title: "My journey of the gospel", likes: 7, coverImageUrl: null } },
  awards: [faithful, ...zeroYear.awards.slice(1)],
};
