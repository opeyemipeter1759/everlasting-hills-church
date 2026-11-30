"use client";

import { useMe } from "@/lib/api";

const NOT_LEADERS = new Set(["MEMBER", "VISITOR"]);

/**
 * Whether the signed-in person holds any role beyond member or visitor:
 * unit leads, HODs, head ushers, admins, pastors and the rest. These are the
 * people who check in on the church. The API enforces the same rule.
 */
export function isLeaderRoles(roles: readonly (string | null | undefined)[]): boolean {
  return roles.some((r) => !!r && !NOT_LEADERS.has(r.toUpperCase()));
}

export function useIsLeader(): boolean {
  const { data } = useMe();
  if (!data) return false;
  return isLeaderRoles(data.effectiveRoles?.length ? data.effectiveRoles : [data.role]);
}
