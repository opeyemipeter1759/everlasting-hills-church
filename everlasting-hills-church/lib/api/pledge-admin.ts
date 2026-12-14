"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";
import { LIVE_REFRESH_MS } from "@/lib/api/live-refresh";
import type { MonthStatus, PledgeStatus } from "@/lib/api/leader-pledges";

export interface Campaign {
  id: string;
  title: string;
  description: string | null;
  /** Null when the campaign has no monthly target. */
  targetMonthlyKobo: number | null;
  minPledgeKobo: number;
  startMonth: string;
  endMonth: string | null;
  status: "DRAFT" | "ACTIVE" | "CLOSED";
}

export interface PledgeRow {
  id: string;
  profileId: string;
  name: string;
  email: string | null;
  phone: string | null;
  pledgeStatus: PledgeStatus;
  startMonth: string;
  monthlyAmountKobo: number;
  dueDay: number | null;
  dueDate: string | null;
  expectedKobo: number;
  receivedKobo: number;
  status: MonthStatus;
}

export interface Overview {
  campaign: Campaign | null;
  month?: string;
  headline?: { targetMonthlyKobo: number | null; pledgedMonthlyKobo: number; gapKobo: number | null; percentCovered: number | null; leadersPledged: number; leadersPaying: number; leadersEligible: number };
  thisMonth?: { expectedKobo: number; receivedKobo: number; outstandingKobo: number };
  pledges?: PledgeRow[];
  notPledged?: { profileId: string; name: string }[];
}

export interface History {
  campaign: Campaign | null;
  months: { month: string; expectedKobo: number; receivedKobo: number; targetKobo: number | null }[];
  toDate?: { targetKobo: number | null; expectedKobo: number; receivedKobo: number };
}

export interface CampaignInput { title: string; description?: string; minPledge: number; startMonth: string; endMonth?: string | null }
export interface PaymentInput { pledgeId: string; periodMonth: string; amount: number; method: "TRANSFER" | "CASH" | "OTHER"; reference?: string; paidAt: string; note?: string }

const KEY = ["leader-pledges", "admin"] as const;
const qs = (o: Record<string, string | undefined>) => {
  const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
  return p ? `?${p}` : "";
};

export function usePledgeOverview(month?: string, campaignId?: string) {
  return useQuery({ queryKey: [...KEY, "overview", month, campaignId], queryFn: () => api.get<Overview>(`/leader-pledges/admin/overview${qs({ month, campaignId })}`), refetchInterval: LIVE_REFRESH_MS });
}

export function usePledgeHistory(campaignId?: string) {
  return useQuery({ queryKey: [...KEY, "history", campaignId], queryFn: () => api.get<History>(`/leader-pledges/admin/history${qs({ campaignId })}`), refetchInterval: LIVE_REFRESH_MS });
}

export function useCampaigns() {
  return useQuery({ queryKey: [...KEY, "campaigns"], queryFn: () => api.get<Campaign[]>("/leader-pledges/admin/campaigns") });
}

export function useEligibleRoles() {
  return useQuery({ queryKey: [...KEY, "settings"], queryFn: () => api.get<{ eligibleRoles: string[] }>("/leader-pledges/admin/settings") });
}

function useAdminMutation<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ["leader-pledges"] }) });
}

export const useSaveCampaign = () =>
  useAdminMutation(({ id, ...body }: CampaignInput & { id?: string }) =>
    id ? api.put<Campaign>(`/leader-pledges/admin/campaigns/${id}`, body) : api.post<Campaign>("/leader-pledges/admin/campaigns", body),
  );
export const useCampaignStatus = () =>
  useAdminMutation(({ id, action }: { id: string; action: "activate" | "close" }) => api.post(`/leader-pledges/admin/campaigns/${id}/${action}`));
export const useRecordPayment = () => useAdminMutation((input: PaymentInput) => api.post("/leader-pledges/admin/payments", input));
export const useSaveEligibleRoles = () => useAdminMutation((eligibleRoles: string[]) => api.put("/leader-pledges/admin/settings", { eligibleRoles }));
