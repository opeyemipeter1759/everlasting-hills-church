import type { PersonRole } from "@/lib/api/people";

/** WORKERS = anyone in a unit plus every leader; GROUPS = any mix of the lists below. */
export type AudienceMode = "ALL" | "WORKERS" | "GROUPS";

/** LEADERS = pastors, admins, department heads, unit leads and head ushers. */
export type AudienceRole = PersonRole | "LEADERS";

export interface AudienceFilter {
  mode: AudienceMode;
  roles?: AudienceRole[];
  unitIds?: string[];
  /** First-timers who aren't members yet. */
  firstTimers?: boolean;
  memberIds?: string[];
}

export const EMPTY_AUDIENCE: AudienceFilter = { mode: "ALL" };
