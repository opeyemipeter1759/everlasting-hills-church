import type { AudienceMode } from "@/lib/api/emails";

/** Who an email can go to, in the order the send dialog lists them. */
export const MODES: { value: AudienceMode; label: string }[] = [
  { value: "ALL", label: "All members" },
  { value: "WORKERS", label: "All workers" },
  { value: "FIRST_TIMERS", label: "First-timers" },
  { value: "UNIT", label: "A unit" },
  { value: "ROLE", label: "A role" },
  { value: "SPECIFIC", label: "Specific people" },
];
