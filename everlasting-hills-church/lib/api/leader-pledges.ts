"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/axios";
import { api } from "@/lib/api/request";
import { LIVE_REFRESH_MS } from "@/lib/api/live-refresh";

export type MonthStatus = "PAID" | "PARTIAL" | "DUE" | "OVERDUE" | "NONE";
export type PledgeStatus = "ACTIVE" | "PAUSED" | "CANCELLED";
export type ProviderId = "paystack" | "flutterwave" | "opay";
export interface Provider { id: ProviderId; label: string }

export interface MyPledge {
  id: string;
  monthlyAmountKobo: number;
  dueDay: number;
  startMonth: string;
  status: PledgeStatus;
  note: string | null;
  nextDueDate: string | null;
  thisMonth: { month: string; expectedKobo: number; receivedKobo: number; dueDate: string; status: MonthStatus };
  upcomingChange: { fromMonth: string; monthlyAmountKobo: number; dueDay: number; status: PledgeStatus } | null;
  payments: OwnPayment[];
}

export interface OwnPayment { id: string; periodMonth: string; amountKobo: number; method: string; paidAt: string; note: string | null; reference: string | null; recordedByYou: boolean; hasStatement: boolean }
export interface OwnPaymentInput { amount: number; method: "TRANSFER" | "CASH" | "OTHER"; paidAt: string; reference?: string; note?: string; statement?: File | null }

/** Every leader's pledge added up: no names. */
export interface Together { pledgedMonthlyKobo: number; givenKobo: number }

export type Me =
  | { eligible: false }
  | {
      eligible: true;
      campaign: { id: string; title: string; description: string | null; minPledgeKobo: number; startMonth: string; endMonth: string | null } | null;
      pledge: MyPledge | null;
      together?: Together;
      prompt: boolean;
      providers: Provider[];
      today?: string;
    };

export interface PledgeInput { campaignId: string; monthlyAmount: number; dueDay: number; startMonth?: string; note?: string }

const ME = ["leader-pledges", "me"] as const;
const ADMIN = ["leader-pledges", "admin"] as const;

/** The signed-in person's pledge view. { eligible: false } for anyone who is not a leader. */
export function useMyPledge() {
  return useQuery({ queryKey: ME, queryFn: () => api.get<Me>("/leader-pledges/me"), refetchInterval: LIVE_REFRESH_MS });
}

/** Whether this person pledges as a leader, for the sidebar: the same answer as useMyPledge, without its polling. */
export function usePledgeEligible(enabled: boolean) {
  return useQuery({ queryKey: ME, queryFn: () => api.get<Me>("/leader-pledges/me"), select: (me) => me.eligible, staleTime: 300_000, enabled });
}

function useMeMutation<T, R = unknown>(fn: (input: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => { qc.invalidateQueries({ queryKey: ME }); qc.invalidateQueries({ queryKey: ADMIN }); } });
}

export const useCreatePledge = () => useMeMutation((input: PledgeInput) => api.post("/leader-pledges/me", input));
export const useUpdatePledge = () => useMeMutation((input: { monthlyAmount?: number; dueDay?: number; note?: string | null }) => api.patch("/leader-pledges/me", input));
export const usePledgeAction = () => useMeMutation((action: "pause" | "resume" | "cancel" | "snooze") => api.post(`/leader-pledges/me/${action}`));
export function usePayPledge() {
  return useMutation({
    mutationFn: (input: { provider?: ProviderId; month?: string; amount?: number }) => api.post<{ authorizationUrl: string }>("/leader-pledges/me/pay", input),
  });
}

/** Records a transfer or cash gift, then attaches the bank statement if one was chosen. The server picks the month. */
export const useRecordOwnPayment = () =>
  useMeMutation(async ({ statement, ...input }: OwnPaymentInput) => {
    const row = await api.post<{ id: string; periodMonth: string }>("/leader-pledges/me/payments", input);
    if (statement) {
      const fd = new FormData();
      fd.append("file", statement);
      await apiClient.post(`/leader-pledges/me/payments/${row.id}/statement`, fd, { headers: { "Content-Type": undefined as unknown as string }, timeout: 120_000 });
    }
    return row;
  });
/** A ten-minute link to a statement the leader attached. */
export const ownStatementUrl = (id: string) => api.get<{ url: string }>(`/leader-pledges/me/payments/${id}/statement`).then((r) => r.url);

// ── The pledge form's rules: the server's createPledgeSchema says the same ──

export const PLEDGE_RULES = { minAmount: 1, maxAmount: 100_000_000_000, minDay: 1, maxDay: 31, noteMax: 500 } as const;

/** Problems with a pledge form, by field. Matches the server's checks so mistakes show before submit. */
export function pledgeErrors(v: { monthlyAmount: number | null; dueDay: number | null; minPledgeKobo?: number }) {
  const e: Partial<Record<"monthlyAmount" | "dueDay", string>> = {};
  if (!v.monthlyAmount || !Number.isInteger(v.monthlyAmount) || v.monthlyAmount < PLEDGE_RULES.minAmount) e.monthlyAmount = "Enter the monthly amount in whole naira";
  else if (v.minPledgeKobo && v.monthlyAmount * 100 < v.minPledgeKobo) e.monthlyAmount = `The smallest monthly pledge is ${naira(v.minPledgeKobo)}`;
  if (!v.dueDay || v.dueDay < PLEDGE_RULES.minDay || v.dueDay > PLEDGE_RULES.maxDay) e.dueDay = "Choose a day from 1 to 31";
  return e;
}

// ── Months and money ────────────────────────────────────────────────────────

export const naira = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Math.round(kobo / 100));

export function lagosToday(now = new Date()) {
  return new Date(now.getTime() + 3_600_000).toISOString().slice(0, 10);
}

export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
}

export function dayLabel(day: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

export function ordinalDay(day: number) {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${day}${suffix}`;
}

/** This month, or next month once this month's due day has passed (a short month's due day is its last day). */
export function defaultStartMonth(dueDay: number, now = new Date()) {
  const today = lagosToday(now);
  const month = today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const due = `${month}-${String(Math.min(dueDay, last)).padStart(2, "0")}`;
  return today > due ? addMonths(month, 1) : month;
}

/** "I commit to give ₦50,000 on the 5th of every month, starting January 2027." */
export function commitmentLine(amountNaira: number, dueDay: number, startMonth: string) {
  return `I commit to give ${naira(amountNaira * 100)} on the ${ordinalDay(dueDay)} of every month, starting ${monthLabel(startMonth)}.`;
}
