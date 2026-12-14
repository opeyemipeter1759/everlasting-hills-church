import type { MonthStatus } from "@/lib/api/leader-pledges";

const STYLE: Record<MonthStatus, { label: string; cls: string }> = {
  PAID: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  PARTIAL: { label: "Partial", cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  DUE: { label: "Due", cls: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  OVERDUE: { label: "Overdue", cls: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  NONE: { label: "Nothing due", cls: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-white/60" },
};

/** Paid, Partial, Due, Overdue: one month's standing on a pledge. */
export function StatusBadge({ status }: { status: MonthStatus }) {
  const s = STYLE[status];
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${s.cls}`}>{s.label}</span>;
}
