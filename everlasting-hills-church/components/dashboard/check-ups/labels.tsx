import { CheckCircle2, Clock } from "lucide-react";
import { moodOf, whenText } from "@/components/dashboard/care-check-ins/labels";
import { showToast } from "@/components/ui/toast/toast";
import type { CheckUpFeedback, CheckUpGender, CheckUpGroup } from "@/lib/api/check-ups";

export const GROUP_LABEL: Record<CheckUpGroup, string> = { MEMBER: "Member", WORKER: "Worker", VISITOR: "First-timer" };
export const GROUP_PLURAL: Record<CheckUpGroup, string> = { MEMBER: "Members", WORKER: "Workers", VISITOR: "First-timers" };
export const GROUP_HINT: Record<CheckUpGroup, string> = {
  MEMBER: "Active members not serving in a unit",
  WORKER: "Active members on a unit's roster",
  VISITOR: "First-timers who have not become members",
};
export const GENDER_LABEL: Record<CheckUpGender, string> = { MALE: "Male", FEMALE: "Female" };

export const GROUP_CHIP: Record<CheckUpGroup, string> = {
  MEMBER: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
  WORKER: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
  VISITOR: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
};

const btn = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition disabled:opacity-50";
export const btnOutline = `${btn} border border-gray-200 text-gray-700 hover:border-[#87102C]/40 hover:text-[#87102C] dark:border-white/15 dark:text-white/80 dark:hover:text-[#FFB3C1]`;
export const btnSolid = `${btn} bg-[#87102C] text-white hover:bg-[#6E0C24]`;
export const field =
  "h-9 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/85";

export const failed = (err: unknown) => showToast.error((err as { message?: string })?.message ?? "That could not be saved. Please try again.");

/** "2027-01" → "January 2027". */
export const monthText = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** This month in Lagos, "YYYY-MM". */
export const thisMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).slice(0, 7);

export const dayText = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });

/** Whether the leader has sent feedback on this person yet, and how they were. */
export function FeedbackBadge({ feedback, approved }: { feedback: CheckUpFeedback; approved: boolean }) {
  if (!approved) return <span className="text-xs text-gray-400 dark:text-white/35">After approval</span>;
  if (!feedback.count) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:bg-white/[0.06] dark:text-white/55">
        <Clock size={11} aria-hidden="true" /> Waiting
      </span>
    );
  }
  const mood = feedback.lastMood ? moodOf(feedback.lastMood) : null;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 size={11} aria-hidden="true" /> Sent{feedback.count > 1 ? ` ×${feedback.count}` : ""} · {whenText(feedback.lastAt)}
      </span>
      {mood && (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${mood.chip}`}>
          {mood.emoji} {mood.label}
          {feedback.needsFollowUp && " · ⚑ follow up"}
        </span>
      )}
    </span>
  );
}
