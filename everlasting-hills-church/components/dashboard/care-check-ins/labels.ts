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

/** How the person seemed. Each has its own colour so a struggling person stands out in any list. */
export const MOODS: { value: CheckInMood; label: string; emoji: string; chip: string; ring: string }[] = [
  {
    value: "GOOD",
    label: "Doing well",
    emoji: "😊",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25",
    ring: "ring-emerald-500",
  },
  {
    value: "OKAY",
    label: "Doing okay",
    emoji: "🙂",
    chip: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/25",
    ring: "ring-sky-500",
  },
  {
    value: "STRUGGLING",
    label: "Struggling",
    emoji: "😟",
    chip: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25",
    ring: "ring-amber-500",
  },
  {
    value: "URGENT",
    label: "Needs urgent care",
    emoji: "🚨",
    chip: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25",
    ring: "ring-rose-500",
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
