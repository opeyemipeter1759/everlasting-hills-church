import type { AudienceFilter, AudienceMode, AudienceRole } from "@/lib/api/emails";
import { ROLE_LABEL } from "@/components/dashboard/admin/people/peopleShared/roleMeta";

/** Who an email can go to, in the order the send dialog lists them. */
export const MODES: { value: AudienceMode; label: string }[] = [
  { value: "ALL", label: "All members" },
  { value: "WORKERS", label: "All workers" },
  { value: "GROUPS", label: "Choose groups" },
];

/** Leaders first, then each role. Visitor is left out: visitors have no
 * account, so the role matches nobody. The First-timers tick reaches them. */
export const ROLE_OPTIONS: { value: AudienceRole; label: string }[] = [
  { value: "LEADERS", label: "Leaders (all)" },
  ...Object.entries(ROLE_LABEL)
    .filter(([value]) => value !== "VISITOR")
    .map(([value, label]) => ({ value: value as AudienceRole, label })),
];

/** What to send to the API: group picks only count while "Choose groups" is
 * selected, and empty lists are left out. Null when nobody is chosen yet. */
export function toAudience(filter: AudienceFilter): AudienceFilter | null {
  if (filter.mode !== "GROUPS") return { mode: filter.mode };
  const { roles, unitIds, firstTimers, memberIds } = filter;
  if (!roles?.length && !unitIds?.length && !firstTimers && !memberIds?.length) return null;
  return {
    mode: "GROUPS",
    ...(roles?.length && { roles }),
    ...(unitIds?.length && { unitIds }),
    ...(firstTimers && { firstTimers }),
    ...(memberIds?.length && { memberIds }),
  };
}

export function toggle<T>(list: T[] | undefined, item: T): T[] {
  return list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];
}
