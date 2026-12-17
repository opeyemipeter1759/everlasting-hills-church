"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";
import { datedFilename } from "@/lib/export-date";
import type { CheckInMood, CheckInPerson, SubjectKind } from "@/lib/api/care-check-ins";

export type CheckUpGroup = "MEMBER" | "WORKER" | "VISITOR";
export type CheckUpGender = "MALE" | "FEMALE";

export interface CheckUpRound {
  id: string;
  status: "DRAFT" | "APPROVED";
  groups: CheckUpGroup[];
  visitorDays: number;
  createdAt: string;
  approvedAt: string | null;
}

/** What the leader has sent back about this person since the round was approved. */
export interface CheckUpFeedback {
  count: number;
  lastAt: string | null;
  lastMood: CheckInMood | null;
  lastNote: string | null;
  needsFollowUp: boolean;
}

export interface CheckUpLeader {
  id: string;
  name: string;
  photoUrl: string | null;
  gender: CheckUpGender | null;
  /** How many people they have in the round on screen. */
  count?: number;
}

export interface CheckUpAssignment {
  id: string;
  category: CheckUpGroup;
  gender: CheckUpGender | null;
  notifiedAt: string | null;
  subject: { kind: SubjectKind; id: string };
  person: CheckInPerson | null;
  leader: CheckUpLeader | null;
  feedback: CheckUpFeedback;
}

export interface CheckUpsAdminView {
  round: CheckUpRound | null;
  /** While a draft is under review: the approved round leaders still see. */
  inForce: (CheckUpRound & { count: number }) | null;
  leaders: CheckUpLeader[];
  items?: CheckUpAssignment[];
  /** After approving: how many leaders are being emailed. */
  emailing?: number;
}

export interface MyCheckUps {
  round: CheckUpRound | null;
  items: Omit<CheckUpAssignment, "leader">[];
}

export interface GenerateCheckUps {
  groups: CheckUpGroup[];
  visitorDays: number;
  excludeLeaderIds: string[];
}

// Under the check-ins root: logging a check-in refreshes the feedback shown here.
const ADMIN = ["care-check-ins", "check-ups", "admin"] as const;
const MINE = ["care-check-ins", "check-ups", "mine"] as const;

export const useCheckUpsAdmin = () =>
  useQuery({ queryKey: ADMIN, queryFn: () => api.get<CheckUpsAdminView>("/check-ups/admin") });

export const useMyCheckUps = () => useQuery({ queryKey: MINE, queryFn: () => api.get<MyCheckUps>("/check-ups/mine") });

/** Every admin action answers with the whole round, which replaces the cached one. */
function useAdminAction<V>(fn: (v: V) => Promise<CheckUpsAdminView>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.setQueryData(ADMIN, res);
      void qc.invalidateQueries({ queryKey: MINE });
    },
  });
}

export const useGenerateCheckUps = () =>
  useAdminAction((body: GenerateCheckUps) => api.post<CheckUpsAdminView>("/check-ups/admin/generate", body));

export const useSetCheckUpLeader = () =>
  useAdminAction(({ id, leaderId }: { id: string; leaderId: string | null }) =>
    api.patch<CheckUpsAdminView>(`/check-ups/admin/assignments/${encodeURIComponent(id)}`, { leaderId }));

export const useRemoveCheckUp = () =>
  useAdminAction((id: string) => api.delete<CheckUpsAdminView>(`/check-ups/admin/assignments/${encodeURIComponent(id)}`));

export const useApproveCheckUps = () => useAdminAction(() => api.post<CheckUpsAdminView>("/check-ups/admin/approve", {}));

export const useDiscardCheckUps = () => useAdminAction(() => api.post<CheckUpsAdminView>("/check-ups/admin/discard", {}));

/** The round on screen as an Excel file: everyone, their leader and feedback, and a sheet per leader. */
export async function downloadCheckUpsXlsx() {
  const { apiClient } = await import("@/lib/api/axios");
  const res = await apiClient.get("/check-ups/admin/export", { responseType: "blob" });
  const blob = new Blob([res.data as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = datedFilename("check-ups", "xlsx");
  a.click();
  URL.revokeObjectURL(href);
}
