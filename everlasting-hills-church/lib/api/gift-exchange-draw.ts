"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";

// ── Admin: gift exchange pairing ────────────────────────────────────────────────────────────

export type GiftPairGroup = "GIFT_ONLY" | "PICNIC";

export interface GiftPair {
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
}

export interface GiftDraw {
  id: string;
  status: "DRAFT" | "APPROVED";
  targetDate: string;
  createdAt: string;
  approvedAt: string | null;
  /** Gift exchange only, then gift exchange + picnic; each a one-way circle in order. */
  groups: { group: GiftPairGroup; pairs: GiftPair[] }[];
  /** Signed up (or switched group) after the draw, or alone in their group. */
  notInDraw: { memberId: string; name: string; group: GiftPairGroup }[];
  /** In the draw but withdrew, were rejected, or switched group since. */
  noLongerIn: { memberId: string; name: string }[];
}

export interface GiftDrawResponse {
  /** When pairing happens (the countdown target). */
  opensAt: string;
  draw: GiftDraw | null;
}

/** Under the gift exchange root, so actions that invalidate it refresh the pairs too. */
const DRAW = ["gift-exchange", "draw"] as const;

export function useGiftDraw() {
  return useQuery({ queryKey: DRAW, queryFn: () => api.get<GiftDrawResponse>("/admin/gift-exchange/draw") });
}

/** Every pairing action answers with the whole draw, which replaces the cached one. */
function useDrawAction<V>(fn: (v: V) => Promise<GiftDrawResponse>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.setQueryData(DRAW, res);
      void qc.invalidateQueries({ queryKey: ["gift-exchange"] });
    },
  });
}

export const useStartGiftCountdown = () =>
  useDrawAction(() => api.post<GiftDrawResponse>("/admin/gift-exchange/draw/start", {}));

export const useSetGiftDrawTarget = () =>
  useDrawAction((targetDate: string) => api.patch<GiftDrawResponse>("/admin/gift-exchange/draw/target", { targetDate }));

export const useShuffleGiftDrawNow = () =>
  useDrawAction(() => api.post<GiftDrawResponse>("/admin/gift-exchange/draw/shuffle", {}));

export const useRedoGiftDraw = () =>
  useDrawAction((group?: GiftPairGroup) => api.post<GiftDrawResponse>("/admin/gift-exchange/draw/redo", group ? { group } : {}));

export const useSetGiftReceiver = () =>
  useDrawAction(({ giverId, receiverId }: { giverId: string; receiverId: string }) =>
    api.patch<GiftDrawResponse>(`/admin/gift-exchange/draw/pairs/${encodeURIComponent(giverId)}`, { receiverId }));

export const useApproveGiftDraw = () => useDrawAction(() => api.post<GiftDrawResponse>("/admin/gift-exchange/draw/approve", {}));

export const useReopenGiftDraw = () => useDrawAction(() => api.post<GiftDrawResponse>("/admin/gift-exchange/draw/reopen", {}));

export interface GiftChangeResponse extends GiftDrawResponse {
  /** Everyone whose partner is new; `emailed` is false when they could not be, or partners were never emailed. */
  changes: { giverName: string; receiverName: string; emailed: boolean }[];
  partnersEmailed: boolean;
}

/** One change to the approved pairs. Only the people whose partner changes are emailed. */
export type GiftMemberChange =
  | { action: "remove"; memberId: string }
  | { action: "replace"; memberId: string; replacementId: string }
  | { action: "move"; memberId: string; group: GiftPairGroup };

export function useChangeGiftMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, memberId, ...body }: GiftMemberChange) =>
      api.post<GiftChangeResponse>(`/admin/gift-exchange/draw/pairs/${encodeURIComponent(memberId)}/${action}`, body),
    onSuccess: ({ opensAt, draw }) => {
      qc.setQueryData(DRAW, { opensAt, draw });
      void qc.invalidateQueries({ queryKey: ["gift-exchange"] });
    },
  });
}

/** Active members not in the pairs, by name, to replace someone. */
export function useGiftCandidates(q: string) {
  return useQuery({
    queryKey: [...DRAW, "candidates", q],
    queryFn: () => api.get<{ id: string; name: string }[]>("/admin/gift-exchange/draw/candidates", { q }),
    enabled: q.length >= 2,
  });
}

// ── Emailing members their partner ──────────────────────────────────────────────────────────

const EMAILS = [...DRAW, "emails"] as const;

export interface GiftEmailResult {
  emailedAt: string;
  sent: number;
  /** Names of members in the draw with no email address or an inactive membership. */
  notEmailed: string[];
}

/** When members were emailed their partner for the current approval; null when not yet. */
export function useGiftEmailStatus() {
  return useQuery({ queryKey: EMAILS, queryFn: () => api.get<{ emailedAt: string | null }>("/admin/gift-exchange/draw/emails") });
}

export function useEmailGiftPartners() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (date: string) => api.post<GiftEmailResult>("/admin/gift-exchange/draw/emails", { date }),
    onSuccess: (res) => qc.setQueryData(EMAILS, { emailedAt: res.emailedAt }),
  });
}
