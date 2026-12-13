"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/request";

/** A leader's commitment to the building project. One each; saving again changes it. */
export interface LeaderPledge {
  id: string;
  profileId: string;
  name: string;
  email: string;
  role: string | null;
  amount: number;
  note: string | null;
  completeBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderPledgeInput {
  amount: number;
  note?: string;
  completeBy?: string;
}

export interface LeaderPledgeList {
  totals: { pledges: number; amount: number };
  pledges: LeaderPledge[];
}

const BASE = "/leader-pledges/building";
const mineKey = ["leader-pledges", "building", "mine"] as const;
const allKey = ["leader-pledges", "building", "all"] as const;

/** The signed-in leader's own pledge, or null before they make one. */
export function useMyBuildingPledge(enabled = true) {
  return useQuery({ queryKey: mineKey, queryFn: () => api.get<LeaderPledge | null>(`${BASE}/mine`), enabled });
}

export function useSaveBuildingPledge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LeaderPledgeInput) => api.put<LeaderPledge>(`${BASE}/mine`, input),
    onSuccess: (pledge) => {
      qc.setQueryData(mineKey, pledge);
      qc.invalidateQueries({ queryKey: allKey });
    },
  });
}

/** Every leader's pledge, with the total. Super Admin only. */
export function useBuildingPledges() {
  return useQuery({ queryKey: allKey, queryFn: () => api.get<LeaderPledgeList>(BASE) });
}
