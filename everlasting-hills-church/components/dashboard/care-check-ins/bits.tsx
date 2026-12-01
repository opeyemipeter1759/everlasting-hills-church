"use client";

import { Flag } from "lucide-react";
import { MemberAvatar } from "@/components/ui/display/MemberAvatar";
import type { CheckInPerson } from "@/lib/api/care-check-ins";
import { channelOf, moodOf, topicLabel } from "./labels";

/** "Doing well" with its coloured dot. */
export function MoodBadge({ mood, size = "sm" }: { mood: string; size?: "sm" | "md" }) {
  const m = moodOf(mood);
  const pad = size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${pad} ${m.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} aria-hidden="true" />
      {m.label}
    </span>
  );
}

/** How they were reached: an icon and a word, quiet. */
export function ChannelTag({ channel }: { channel: string }) {
  const c = channelOf(channel);
  const Icon = c.icon;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-white/50">
      <Icon size={12} strokeWidth={2} aria-hidden="true" /> {c.label}
    </span>
  );
}

/** A face with a dot in the corner for how they were last time. */
export function MoodAvatar({ name, photoUrl, mood, size = "md" }: { name: string; photoUrl?: string | null; mood?: string; size?: "sm" | "md" | "lg" }) {
  const dot = size === "lg" ? "h-3.5 w-3.5" : "h-2.5 w-2.5";
  return (
    <span className="relative inline-flex shrink-0">
      <MemberAvatar name={name} photoUrl={photoUrl} size={size} />
      {mood && (
        <span className={`absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-white dark:ring-[#141416] ${dot} ${moodOf(mood).dot}`} aria-hidden="true" />
      )}
    </span>
  );
}

export function TopicTags({ topics }: { topics: string[] }) {
  if (!topics.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {topics.map((t) => (
        <span key={t} className="rounded-md border border-black/[0.06] bg-gray-50 px-1.5 py-0.5 text-[11px] font-medium text-gray-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/60">
          {topicLabel(t)}
        </span>
      ))}
    </div>
  );
}

export function FollowUpFlag({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Needs a follow-up"
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#87102C]/[0.08] px-2 py-0.5 text-[11px] font-semibold text-[#87102C] ring-1 ring-inset ring-[#87102C]/15 dark:bg-[#87102C]/25 dark:text-[#FFB3C1] dark:ring-[#FFB3C1]/20"
    >
      <Flag size={10} strokeWidth={2.5} aria-hidden="true" />
      {!compact && "Follow up"}
    </span>
  );
}

/** "Member" / "First-timer" as a quiet label. */
export function KindLabel({ person }: { person: Pick<CheckInPerson, "kind" | "label"> }) {
  const tone =
    person.kind === "VISITOR"
      ? "text-violet-700 bg-violet-50 ring-violet-600/15 dark:text-violet-300 dark:bg-violet-500/10 dark:ring-violet-400/20"
      : "text-gray-600 bg-gray-50 ring-gray-500/15 dark:text-white/60 dark:bg-white/[0.05] dark:ring-white/10";
  return <span className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ring-1 ring-inset ${tone}`}>{person.label}</span>;
}

/** "just now", "5m ago", "3h ago", "2d ago", then a date. */
export function agoText(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
