import type { WrappedAward, WrappedResponse } from "@/lib/api/wrapped";

/** Test data: a member with nothing yet this year. */
export const zeroYear: WrappedResponse = {
  open: true,
  year: 2026,
  member: { firstName: "Kemi", photoUrl: null },
  gathering: { attended: 0, held: 12, longestRun: 0, bestMonth: null, sunday: 0, midweek: 0 },
  word: { sermonsStarted: 0, sermonsFinished: 0, minutes: 0, topSpeaker: null, topSeries: null, planDays: 0, booksRead: 0 },
  awards: (["FAITHFUL", "LISTENER", "IN_THE_WORD", "BOOKWORM"] as const).map((key) => ({
    key, title: key, unit: "things", winners: [], othersCount: 0, mine: { value: 0, topPercent: null },
  })),
};

export const faithful: WrappedAward = {
  key: "FAITHFUL",
  title: "Most Faithful in the House",
  unit: "services",
  winners: [{ name: "Ada Obi", photoUrl: "https://img/ada.jpg", value: 25 }],
  othersCount: 0,
  mine: { value: 18, topPercent: 15 },
};

/** Test data: a member with a full year. */
export const sampleYear: WrappedResponse = {
  ...zeroYear,
  gathering: { attended: 18, held: 75, longestRun: 6, bestMonth: { month: 9, count: 8 }, sunday: 12, midweek: 6 },
  word: { sermonsStarted: 4, sermonsFinished: 2, minutes: 116, topSpeaker: "Pastor Tunde", topSeries: "Faith", planDays: 25, booksRead: 1 },
  awards: [faithful, ...zeroYear.awards.slice(1)],
};
