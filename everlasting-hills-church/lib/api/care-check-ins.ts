"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";
import { showToast } from "@/components/ui/toast/toast";

export type SubjectKind = "MEMBER" | "VISITOR";
export type CheckInChannel = "CALL" | "WHATSAPP" | "SMS" | "VISIT" | "IN_PERSON" | "OTHER";
export type CheckInMood = "GOOD" | "OKAY" | "STRUGGLING" | "URGENT";
export type CheckInTopic = "PRAYER" | "WELFARE" | "ATTENDANCE" | "SPIRITUAL_GROWTH" | "FAMILY" | "HEALTH" | "WORK" | "SERVING" | "OTHER";

/** A member or first-timer a check-in can be about. */
export interface CheckInPerson {
  kind: SubjectKind;
  id: string;
  name: string;
  photoUrl: string | null;
  phone: string | null;
  email: string | null;
  /** Units they serve in, or the team following them up. */
  groups: string[];
  label: string;
  lastCheckInAt: string | null;
  checkInCount: number;
}

export interface CheckIn {
  id: string;
  channel: CheckInChannel;
  mood: CheckInMood;
  topics: CheckInTopic[];
  note: string;
  needsFollowUp: boolean;
  contactedAt: string;
  createdAt: string;
  person: CheckInPerson | null;
  subject: { kind: SubjectKind; id: string };
  author: { profileId: string; name: string; photoUrl: string | null };
}

export interface NewCheckIn {
  subjectKind: SubjectKind;
  subjectId: string;
  channel: CheckInChannel;
  mood: CheckInMood;
  topics: CheckInTopic[];
  note: string;
  needsFollowUp: boolean;
  contactedAt?: string;
}

export interface CheckInFilters {
  search?: string;
  author?: string;
  mood?: CheckInMood | "";
  channel?: CheckInChannel | "";
  kind?: SubjectKind | "";
  needsFollowUp?: "true" | "false" | "";
  from?: string;
  to?: string;
}

interface CheckInPage {
  items: CheckIn[];
  nextCursor: string | null;
}

export interface CheckInSummary {
  days: number;
  total: number;
  needsFollowUp: number;
  struggling: number;
  people: number;
  leaders: number;
  byMood: Record<CheckInMood, number>;
}

export interface MyCheckInSummary {
  week: number;
  month: number;
  flagged: number;
  people: number;
}

const ROOT = ["care-check-ins"] as const;
const clean = (f: object) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== ""));

/** Members and first-timers matching a search. */
export function useCheckInPeople(search: string, enabled = true) {
  return useQuery({
    queryKey: [...ROOT, "people", search],
    queryFn: () => api.get<CheckInPerson[]>("/care-check-ins/people", clean({ search, take: 20 })),
    enabled,
    staleTime: 30_000,
  });
}

/** One person and every check-in about them. */
export function usePersonCheckIns(kind: SubjectKind | undefined, id: string | undefined) {
  return useQuery({
    queryKey: [...ROOT, "person", kind, id],
    queryFn: () => api.get<{ person: CheckInPerson; items: CheckIn[] }>(`/care-check-ins/people/${kind}/${id}`),
    enabled: !!kind && !!id,
  });
}

function useFeed(path: string, filters: CheckInFilters, take: number) {
  const params = clean({ ...filters, take });
  return useInfiniteQuery({
    queryKey: [...ROOT, path, params],
    queryFn: ({ pageParam }) => api.get<CheckInPage>(path, { ...params, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** The caller's own check-ins, newest first. */
export const useMyCheckIns = (take = 5) => useFeed("/care-check-ins/mine", {}, take);

/** Every check-in (Audit Log). */
export const useAllCheckIns = (filters: CheckInFilters) => useFeed("/care-check-ins", filters, 30);

export function useCheckInSummary() {
  return useQuery({ queryKey: [...ROOT, "summary"], queryFn: () => api.get<CheckInSummary>("/care-check-ins/summary") });
}

export function useMyCheckInSummary() {
  return useQuery({ queryKey: [...ROOT, "mine", "summary"], queryFn: () => api.get<MyCheckInSummary>("/care-check-ins/mine/summary") });
}

export function useCheckInAuthors() {
  return useQuery({
    queryKey: [...ROOT, "authors"],
    queryFn: () => api.get<{ profileId: string; name: string; count: number }[]>("/care-check-ins/authors"),
  });
}

/** Log a check-in; refreshes every list it appears on, the person's Follow Up thread included. */
export function useLogCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewCheckIn) => api.post<CheckIn>("/care-check-ins", body),
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ROOT });
      void qc.invalidateQueries({ queryKey: ["follow-up", "notes", saved.subject.kind, saved.subject.id] });
      showToast.success(`Check-in with ${saved.person?.name ?? "them"} saved`);
    },
    onError: (err) => showToast.error((err as { message?: string })?.message || "The check-in could not be saved"),
  });
}
