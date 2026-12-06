"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/request";

/** The four awards, in the order they are shown. */
export type AwardKey = "FAITHFUL" | "LISTENER" | "IN_THE_WORD" | "BOOKWORM";

export interface WrappedAward {
  key: AwardKey;
  title: string;
  unit: string;
  /** Up to three tied winners; empty when nobody is above zero. */
  winners: { name: string; photoUrl: string | null; value: number }[];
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

/** The whole church this year (super admins left out): no names. */
export interface WrappedChurch {
  people: number;
  checkIns: number;
  minutes: number;
  planDays: number;
  books: number;
}

/** GET /wrapped/me. Open from 1 December to 31 January. */
export interface WrappedResponse {
  open: boolean;
  year: number | null;
  member: { firstName: string; photoUrl: string | null } | null;
  gathering: WrappedGathering | null;
  word: WrappedWord | null;
  church: WrappedChurch | null;
  awards: WrappedAward[];
}

export function useWrapped() {
  return useQuery({ queryKey: ["wrapped", "me"], queryFn: () => api.get<WrappedResponse>("/wrapped/me") });
}
