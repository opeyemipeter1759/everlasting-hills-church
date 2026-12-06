"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/request";

/** The awards, in the order they are shown. */
export type AwardKey = "FAITHFUL" | "LISTENER" | "IN_THE_WORD" | "BOOKWORM" | "TOP_WRITER" | "MOST_COMMENTED" | "BEST_ARTICLE";

export interface WrappedAward {
  key: AwardKey;
  title: string;
  unit: string;
  /** Up to three tied winners; empty when nobody is above zero. */
  /** `detail` is the winning article's title for the two article awards, otherwise null. */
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

/** The member's articles this year; comments are those received this year. */
export interface WrappedWriting {
  published: number;
  likes: number;
  reads: number;
  commentsReceived: number;
  /** Comments this year on the member's most-commented article. */
  mostComments: number;
  commentsMade: number;
  topArticle: { title: string; likes: number; coverImageUrl: string | null } | null;
}

/** The whole church this year (super admins left out): no names. */
export interface WrappedChurch {
  people: number;
  checkIns: number;
  minutes: number;
  planDays: number;
  books: number;
  articles: number;
  comments: number;
}

/** GET /wrapped/me. Open from 1 December to 31 January. */
export interface WrappedResponse {
  open: boolean;
  year: number | null;
  member: { firstName: string; photoUrl: string | null } | null;
  gathering: WrappedGathering | null;
  word: WrappedWord | null;
  writing: WrappedWriting | null;
  church: WrappedChurch | null;
  awards: WrappedAward[];
}

/** The signed-in member's Wrapped; pass `enabled: false` for a visitor. */
export function useWrapped(enabled = true) {
  return useQuery({ queryKey: ["wrapped", "me"], queryFn: () => api.get<WrappedResponse>("/wrapped/me"), enabled });
}
