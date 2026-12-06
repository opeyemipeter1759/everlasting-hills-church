/** The four awards, in the order they are shown. */
export type AwardKey = 'FAITHFUL' | 'LISTENER' | 'IN_THE_WORD' | 'BOOKWORM' | 'TOP_WRITER' | 'MOST_COMMENTED' | 'BEST_ARTICLE';

export const AWARDS: { key: AwardKey; title: string; unit: string }[] = [
  { key: 'FAITHFUL', title: 'Most Faithful in the House', unit: 'services' },
  { key: 'LISTENER', title: 'Top Listener', unit: 'minutes' },
  { key: 'IN_THE_WORD', title: 'In the Word', unit: 'reading plan days' },
  { key: 'BOOKWORM', title: 'Bookworm', unit: 'books' },
  { key: 'TOP_WRITER', title: 'Most Articles', unit: 'articles' },
  { key: 'MOST_COMMENTED', title: 'Most Talked About', unit: 'comments' },
  { key: 'BEST_ARTICLE', title: 'Article of the Year', unit: 'likes' },
];

export interface WrappedAward {
  key: AwardKey;
  title: string;
  unit: string;
  /** Up to three tied winners; empty when nobody is above zero. */
  /** `detail` is the winning article's title for Article of the Year, otherwise null. */
  winners: { name: string; photoUrl: string | null; value: number; detail: string | null }[];
  /** More tied winners not shown. */
  othersCount: number;
  /** The member's own figure, and "Top X%" (null at zero). */
  mine: { value: number; topPercent: number | null };
}

export interface WrappedGathering {
  attended: number;
  held: number;
  longestRun: number;
  bestMonth: { month: number; count: number } | null;
  sunday: number;
  midweek: number;
  /** Services attended in each month, January first. */
  byMonth: number[];
  /** When the member first came this year (ISO), or null. */
  firstService: string | null;
}

export interface WrappedWord {
  sermonsStarted: number;
  sermonsFinished: number;
  /** About how many minutes: from how far into each sermon the member got. */
  minutes: number;
  topSpeaker: string | null;
  topSeries: string | null;
  planDays: number;
  booksRead: number;
  /** The member's most-listened sermons, up to three. */
  topSermons: { title: string; speaker: string; thumbnailUrl: string | null; minutes: number }[];
}

/** The member's articles this year. Comments are those received this year on any of their articles. */
export interface WrappedWriting {
  published: number;
  likes: number;
  reads: number;
  commentsReceived: number;
  commentsMade: number;
  topArticle: { title: string; likes: number; coverImageUrl: string | null } | null;
}

/** The whole church this year, for the "together" slide: no names. */
export interface WrappedChurch {
  people: number;
  checkIns: number;
  minutes: number;
  planDays: number;
  books: number;
  articles: number;
  comments: number;
}

export interface WrappedResponse {
  /** Open from 1 December to 31 January. */
  open: boolean;
  year: number | null;
  member: { firstName: string; photoUrl: string | null } | null;
  gathering: WrappedGathering | null;
  word: WrappedWord | null;
  writing: WrappedWriting | null;
  church: WrappedChurch | null;
  awards: WrappedAward[];
}

/** Each active member's figure for each award (memberId → value). */
export type AwardTotals = Record<AwardKey, Map<string, number>>;
