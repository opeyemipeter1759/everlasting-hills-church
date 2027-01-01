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
  /** Everything this leader has given, all months. */
  totalGivenKobo: number;
  status: MonthStatus;
}

/** The whole campaign, whatever month is picked. */
export interface Summary {
  leadersPledged: number;
  monthlyKobo: number;
  yearlyKobo: number;
  /** Null when the campaign has no end month. */
  campaignTotalKobo: number | null;
  dueToDateKobo: number;
  receivedKobo: number;
  outstandingKobo: number;
}

export interface AdminPayment {
  id: string;
  periodMonth: string;
  amountKobo: number;
  method: string;
  reference: string | null;
  note: string | null;
  paidAt: string;
  recordedBy: "online" | "leader" | "admin";
  hasStatement: boolean;
}

export interface Overview {
  campaign: Campaign | null;
  month?: string;
  headline?: { targetMonthlyKobo: number | null; pledgedMonthlyKobo: number; gapKobo: number | null; percentCovered: number | null; leadersPledged: number; leadersPaying: number; leadersEligible: number };
  summary?: Summary;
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
export function usePledgePayments(pledgeId: string | null) {
  return useQuery({ queryKey: [...KEY, "payments", pledgeId], enabled: !!pledgeId, queryFn: () => api.get<AdminPayment[]>(`/leader-pledges/admin/pledges/${pledgeId}/payments`) });
}
/** Remove a payment recorded by mistake (not an online one: the gateway holds that money). */
export const useDeletePledgePayment = () => useAdminMutation((id: string) => api.delete(`/leader-pledges/admin/payments/${id}`));
/** A ten-minute link to a statement a leader attached. */
export const adminStatementUrl = (id: string) => api.get<{ url: string }>(`/leader-pledges/admin/payments/${id}/statement`).then((r) => r.url);

export const useSaveEligibleRoles = () => useAdminMutation((eligibleRoles: string[]) => api.put("/leader-pledges/admin/settings", { eligibleRoles }));

/** Leaders added by name, who hold no role or unit. */
export function useNamedLeaders() {
  return useQuery({ queryKey: [...KEY, "leaders"], queryFn: () => api.get<{ profileId: string; name: string }[]>("/leader-pledges/admin/leaders") });
}
export const useAddLeader = () => useAdminMutation((profileId: string) => api.post("/leader-pledges/admin/leaders", { profileId }));
export const useRemoveLeader = () => useAdminMutation((profileId: string) => api.delete(`/leader-pledges/admin/leaders/${profileId}`));
