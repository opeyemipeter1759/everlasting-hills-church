import { Home, MessageCircle, MessageSquareText, MoreHorizontal, Phone, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CheckInChannel, CheckInMood, CheckInTopic } from "@/lib/api/care-check-ins";

export const CHANNELS: { value: CheckInChannel; label: string; icon: LucideIcon }[] = [
  { value: "CALL", label: "Phone call", icon: Phone },
  { value: "WHATSAPP", label: "WhatsApp", icon: MessageCircle },
  { value: "SMS", label: "Text", icon: MessageSquareText },
  { value: "VISIT", label: "Home visit", icon: Home },
  { value: "IN_PERSON", label: "In person", icon: Users },
  { value: "OTHER", label: "Other", icon: MoreHorizontal },
];

/**
 * How the person seemed. Each mood has a dot, a soft badge, an accent edge and
 * a bar colour, so a struggling person stands out in any list or chart.
 */
export const MOODS: {
  value: CheckInMood;
  label: string;
  hint: string;
  emoji: string;
  dot: string;
  badge: string;
  edge: string;
  bar: string;
}[] = [
  {
    value: "GOOD", label: "Doing well", hint: "Thriving, settled, encouraged", emoji: "😊",
    dot: "bg-emerald-500", edge: "before:bg-emerald-500", bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  },
  {
    value: "OKAY", label: "Doing okay", hint: "Fine, nothing pressing", emoji: "🙂",
    dot: "bg-sky-500", edge: "before:bg-sky-500", bar: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20",
  },
  {
    value: "STRUGGLING", label: "Struggling", hint: "Going through something hard", emoji: "😟",
    dot: "bg-amber-500", edge: "before:bg-amber-500", bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  },
  {
    value: "URGENT", label: "Needs urgent care", hint: "Crisis, sickness, bereavement", emoji: "🚨",
    dot: "bg-rose-500", edge: "before:bg-rose-500", bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  },
];

export const TOPICS: { value: CheckInTopic; label: string }[] = [
  { value: "PRAYER", label: "Prayer" },
  { value: "WELFARE", label: "Welfare" },
  { value: "ATTENDANCE", label: "Attendance" },
  { value: "SPIRITUAL_GROWTH", label: "Spiritual growth" },
  { value: "FAMILY", label: "Family" },
  { value: "HEALTH", label: "Health" },
  { value: "WORK", label: "Work & finances" },
  { value: "SERVING", label: "Serving" },
  { value: "OTHER", label: "Other" },
];

export const channelOf = (v: string) => CHANNELS.find((c) => c.value === v) ?? CHANNELS[CHANNELS.length - 1];
export const moodOf = (v: string) => MOODS.find((m) => m.value === v) ?? MOODS[1];
export const topicLabel = (v: string) => TOPICS.find((t) => t.value === v)?.label ?? v;

/** "Today, 14:05", "Yesterday", "3 Nov", "3 Nov 2025". */
export function whenText(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  const now = new Date();
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  if (days < 7) return `${d.toLocaleDateString("en-GB", { weekday: "long" })}, ${time}`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** A datetime-local input's value for now, in the browser's time zone. */
export function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
