"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";

/** A month where the leader gives a different amount from their regular pledge. */
export interface PledgeMonth {
  /** "2027-02" */
  month: string;
  amount: number;
  note: string | null;
  updatedAt: string;
}

/** A leader's building project pledge: a regular amount every month, the day they pay, and any months that differ. */
export interface LeaderPledge {
  id: string;
  profileId: string;
  name: string;
  email: string;
  role: string | null;
  amount: number;
  /** 1 to 31. Null on pledges made before the day was asked. */
  dayOfMonth: number | null;
  note: string | null;
  /** The first month the pledge counts for. */
  startMonth: string;
  months: PledgeMonth[];
  createdAt: string;
  updatedAt: string;
}

export interface MyPledge {
  /** The current month in Lagos, "2026-12". */
  month: string;
  pledge: LeaderPledge | null;
}

export interface PledgeList {
  month: string;
  pledges: LeaderPledge[];
}

const BASE = "/leader-pledges/building";
const mineKey = ["leader-pledges", "building", "mine"] as const;
const allKey = ["leader-pledges", "building", "all"] as const;

export function useMyBuildingPledge() {
  return useQuery({ queryKey: mineKey, queryFn: () => api.get<MyPledge>(`${BASE}/mine`) });
}

function useMinePledgeMutation<T>(fn: (input: T) => Promise<LeaderPledge>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (pledge) => {
      qc.setQueryData<MyPledge>(mineKey, (cur) => (cur ? { ...cur, pledge } : cur));
      qc.invalidateQueries({ queryKey: mineKey });
      qc.invalidateQueries({ queryKey: allKey });
    },
  });
}

/** Make or change the regular pledge: the amount every month and the day they pay. */
export function useSaveBuildingPledge() {
  return useMinePledgeMutation((input: { amount: number; dayOfMonth: number; note?: string }) => api.put<LeaderPledge>(`${BASE}/mine`, input));
}

/** Give a different amount in one month. */
export function useSetPledgeMonth() {
  return useMinePledgeMutation(({ month, ...body }: { month: string; amount: number; note?: string }) =>
    api.put<LeaderPledge>(`${BASE}/mine/months/${month}`, body),
  );
}

/** Go back to the regular amount for that month. */
export function useClearPledgeMonth() {
  return useMinePledgeMutation((month: string) => api.delete<LeaderPledge>(`${BASE}/mine/months/${month}`));
}

/** Every leader's pledge. Super Admin only. */
export function useBuildingPledges() {
  return useQuery({ queryKey: allKey, queryFn: () => api.get<PledgeList>(BASE) });
}

// ── Months ──────────────────────────────────────────────────────────────────

/** "2026-12" plus 2 → "2027-02". */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** "2027-02" → "February 2027". */
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinalDay(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${day}${suffix}`;
}

/** What the leader has committed for a month: that month's own amount, else the regular one, from the month they started. */
export function amountFor(pledge: LeaderPledge, month: string): number {
  const own = pledge.months.find((m) => m.month === month);
  if (own) return own.amount;
  return month >= pledge.startMonth ? pledge.amount : 0;
}

/** Everything committed from the start month up to and including `through`. */
export function committedThrough(pledge: LeaderPledge, through: string): number {
  let total = 0;
  for (let m = pledge.startMonth; m <= through; m = addMonths(m, 1)) total += amountFor(pledge, m);
  return total;
}
